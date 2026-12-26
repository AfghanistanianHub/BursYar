// Reconciles the device copy of application records with the student's account.
//
// Order is deliberate: pull first, then push. Pulling first means a plan created
// on another device appears before this device writes anything, so the merge
// below always has the account's committed state as its second side. The merge
// is three-way (last-synced ancestor, this device, the account): a field only
// one side changed takes that change, and a field both sides changed keeps this
// device's value while recording the account's value on the record so the
// student can see and reverse the decision. Nothing is deleted to resolve a
// conflict.
import {fitRecord, isPlanRecord, isTaskList, sameRecordContent, withConflict, MAX_NOTES, MAX_HISTORY, MAX_TASKS} from './plan-record.js';
import {applyServerRows, loadOutbox, loadPlans, pendingOp, rebaseOp, saveRecord, settleOp} from './plan-store.js';

const clone = value => (value === undefined ? undefined : structuredClone(value));
const json = value => JSON.stringify(value ?? null);

function unionById(left = [], right = []) {
 const byId = new Map();
 for (const item of [...left, ...right]) if (item && typeof item.id === 'string') byId.set(item.id, item);
 return [...byId.values()].sort((a, b) => Date.parse(a.at ?? a.createdAt) - Date.parse(b.at ?? b.createdAt));
}

const TASK_FIELDS = ['title', 'state', 'note'];

// Personal tasks merge by id and then field by field against the last synced
// ancestor, so a title edited on one device and a progress note written on the
// other both survive. Nothing is deleted to resolve a disagreement: a task
// missing from one side is kept, and a `tasks` field that is absent from the
// account copy means an older client wrote it, never that the tasks were
// removed. Only a field both sides changed differently is a conflict; this
// device's value is kept and the account's task is returned to be recorded.
export function mergeTasks(base, local, remote) {
 if (!Array.isArray(remote)) return {tasks: Array.isArray(local) ? clone(local) : undefined, conflicts: []};
 const ours = Array.isArray(local) ? local : [];
 const ancestors = new Map((Array.isArray(base) ? base : []).map(task => [task.id, task]));
 const remoteById = new Map(remote.map(task => [task.id, task]));
 const conflicts = [];
 const merged = ours.map(task => {
  const theirs = remoteById.get(task.id);
  remoteById.delete(task.id);
  if (!theirs) return clone(task);
  const ancestor = ancestors.get(task.id);
  const next = clone(task);
  let disagreed = false;
  for (const field of TASK_FIELDS) {
   if (task[field] === theirs[field]) continue;
   if (ancestor && task[field] === ancestor[field]) next[field] = theirs[field];
   else if (ancestor && theirs[field] === ancestor[field]) continue;
   else disagreed = true;
  }
  if (disagreed) conflicts.push(clone(theirs));
  next.updatedAt = Date.parse(theirs.updatedAt) > Date.parse(task.updatedAt) ? theirs.updatedAt : task.updatedAt;
  next.createdAt = Date.parse(theirs.createdAt) < Date.parse(task.createdAt) ? theirs.createdAt : task.createdAt;
  return next;
 });
 const added = [...remoteById.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
 // A union larger than a record can hold cannot be uploaded without deleting
 // someone's task. Report it as a capacity problem for the student to resolve
 // instead of truncating either side.
 if (merged.length + added.length > MAX_TASKS) return {tasks: Array.isArray(local) ? clone(local) : undefined, conflicts, overflow: true};
 const tasks = [...merged, ...clone(added)];
 return {tasks: isTaskList(tasks) ? tasks : ours, conflicts: conflicts.slice(0, 5), overflow: false};
}

// `base` is the record last synced with the account. A missing base means this
// device has never seen the account's version, so a differing field cannot be
// attributed and the local value is kept with the account value recorded beside
// it rather than silently overwritten.
export function mergeRecords(base, local, remote, { now = new Date() } = {}) {
 if (!isPlanRecord(local)) return {record: isPlanRecord(remote) ? remote : null, conflicts: []};
 if (!isPlanRecord(remote)) return {record: local, conflicts: []};
 if (sameRecordContent(local, remote)) return {record: remote, conflicts: []};
 const ancestor = isPlanRecord(base) ? base : null;
 const merged = clone(local);
 const conflicts = [];
 let capacity = false;
 for (const field of ['done', 'status', 'statusSetAt', 'deadline', 'notes']) {
  const remoteChanged = !ancestor || json(ancestor[field]) !== json(remote[field]);
  if (!remoteChanged) continue;
  if (json(local[field]) === json(remote[field])) continue;
  // Without an ancestor nothing says which side changed. Only a field this
  // device never filled in can take the account's value without a decision.
  const untouched = ancestor ? json(local[field]) === json(ancestor[field]) : isEmptyField(field, local[field]);
  if (untouched) {
   merged[field] = clone(remote[field]);
   continue;
  }
  if (field === 'statusSetAt') continue; // follows the status decision below
  if (field === 'done') {
   // A step completed on either device is completed; unchecking one must not
   // erase the other device's completion without a human deciding.
   merged.done = [...new Set([...(local.done ?? []), ...(remote.done ?? [])])].slice(0, 100);
   conflicts.push({field: 'done', accountValue: clone(remote.done)});
  } else if (field === 'notes') {
   const union = unionById(remote.notes ?? [], local.notes ?? []);
   // Keep whole note records so "Use the account version" yields a valid
   // record; an over-full union is a capacity problem, never a truncation.
   if (union.length > MAX_NOTES) capacity = true;
   else merged.notes = union;
   conflicts.push({field: 'notes', accountValue: clone(remote.notes ?? [])});
  } else {
   conflicts.push({field, accountValue: clone(remote[field])});
  }
 }
 const taskMerge = mergeTasks(ancestor?.tasks, local.tasks, remote.tasks);
 if (taskMerge.overflow) capacity = true;
 else if (taskMerge.tasks !== undefined && json(taskMerge.tasks) !== json(local.tasks)) merged.tasks = taskMerge.tasks;
 if (taskMerge.conflicts.length) conflicts.push({field: 'tasks', accountValue: taskMerge.conflicts});
 if (capacity) {
  // Nothing is uploaded: the device keeps its own record and says why, and the
  // queued write stays queued until the student makes room.
  const counts = {notes: (remote.notes ?? []).length, tasks: Array.isArray(remote.tasks) ? remote.tasks.length : 0};
  return {record: withConflict(local, {field: 'capacity', accountValue: counts}, {now}), conflicts: [...conflicts, {field: 'capacity', accountValue: counts}], blocked: true};
 }
 // The evaluated plan is replaced whole by the newer evaluation. Two different
 // evaluations with the same timestamp keep the local one and record the
 // account's, because choosing silently would hide that they disagree.
 const localAt = Date.parse(local.plan.evaluatedAt);
 const remoteAt = Date.parse(remote.plan.evaluatedAt);
 if (local.plan.sourceDigest !== remote.plan.sourceDigest || localAt !== remoteAt) {
  if (remoteAt > localAt) merged.plan = clone(remote.plan);
  else if (remoteAt === localAt && remote.plan.sourceDigest !== local.plan.sourceDigest) {
   conflicts.push({field: 'plan', accountValue: {evaluatedAt: remote.plan.evaluatedAt, digest: remote.plan.sourceDigest}});
  }
 }
 merged.history = unionById(local.history, remote.history).slice(-MAX_HISTORY);
 merged.createdAt = Date.parse(local.createdAt) <= Date.parse(remote.createdAt) ? local.createdAt : remote.createdAt;
 const marker = conflicts[0] ?? (local.conflict && !conflicts.length ? local.conflict : null);
 return {record: fitRecord(withConflict(merged, marker, {now})), conflicts};
}

function isEmptyField(field, value) {
 if (field === 'done' || field === 'notes') return !Array.isArray(value) || value.length === 0;
 if (field === 'status') return value === 'preparing';
 return value === null || value === undefined;
}

const requestId = () => {
 try { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); } catch { /* non-secure context */ }
 return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
};

const OFFLINE_CODES = new Set(['requestNetworkError', 'requestTimedOut', 'mutationUncertain', 'unavailableError', 'signInRequired']);
const UNSUPPORTED_CODES = new Set(['unavailableError']);

async function listing(request) {
 const payload = await request('/api/plans', {method: 'GET'});
 if (!payload || !Array.isArray(payload.plans)) throw Object.assign(Error('Application plan listing unavailable'), {code: 'unsupported'});
 return payload.plans;
}

// One sync pass. A transport failure stops the pass with every unsent operation
// still queued; it never drops an operation or reports success.
export async function syncPlans({storage, accountId, request, now = new Date()} = {}) {
 if (typeof accountId !== 'string' || !accountId) return {status: 'signedOut', entries: [], pushed: 0, pulled: 0, conflicts: 0};
 if (typeof request !== 'function') return {status: 'unavailable', entries: loadPlans(storage, accountId).entries, pushed: 0, pulled: 0, conflicts: 0};
 const loaded = loadPlans(storage, accountId);
 if (loaded.state === 'unavailable') return {status: 'unavailable', entries: loaded.entries, pushed: 0, pulled: 0, conflicts: 0};

 let rows;
 try {
  rows = await listing(request);
 } catch (error) {
  const code = error?.code ?? 'error';
  if (code === 'signInRequired') return {status: 'signedOut', entries: loaded.entries, pushed: 0, pulled: 0, conflicts: 0, error: code};
  if (UNSUPPORTED_CODES.has(code) || error?.status === 404 || error?.status === 503) {
   // The account service is not deployed with plan storage. The device copy
   // stays authoritative and the interface says so instead of failing.
   return {status: 'unsupported', entries: loaded.entries, pushed: 0, pulled: 0, conflicts: 0, error: code};
  }
  return {status: 'offline', entries: loaded.entries, pushed: 0, pulled: 0, conflicts: 0, error: code};
 }

 const before = new Set(loaded.entries.map(entry => entry.record.scholarshipId));
 let entries = applyServerRows(storage, accountId, rows).entries;
 let pulled = rows.filter(row => row && !row.deleted).length;
 // A tombstone removes a plan the student already had on this device. It is a
 // state change the interface must show, even though nothing was fetched.
 const dropped = [...before].filter(id => !entries.some(entry => entry.record.scholarshipId === id)).length;
 let pushed = 0;
 let removed = 0;
 let conflicts = 0;
 let stale = 0;
 let blocked = null;
 // A plan this device synced before is absent from the account. Its tombstone
 // may already be pruned, so "absent" is the only evidence left. The copy is
 // marked, never silently re-uploaded and never silently dropped.
 const listed = new Set(rows.filter(row => row && typeof row.id === 'string').map(row => row.id));
 const queued = new Set(loadOutbox(storage, accountId).map(op => op.id));
 for (const entry of loadPlans(storage, accountId).entries) {
  const id = entry.record.scholarshipId;
  if (entry.version > 0 && !listed.has(id) && !queued.has(id) && entry.record.conflict?.field !== 'deleted') {
   saveRecord(storage, accountId, withConflict(entry.record, {field: 'deleted', accountValue: {version: null}}, {now}), {
    version: entry.version, serverUpdatedAt: entry.serverUpdatedAt, base: entry.base
   });
   stale += 1;
   conflicts += 1;
  }
 }
 entries = loadPlans(storage, accountId).entries;

 const fetchCurrent = async id => {
  const fresh = await listing(request);
  return fresh.find(row => row && row.id === id) ?? null;
 };

 for (const op of loadOutbox(storage, accountId)) {
  const path = '/api/plans/' + op.id;
  try {
   if (op.op === 'put') {
    const current = loadPlans(storage, accountId).entries.find(entry => entry.record.scholarshipId === op.id);
    // A newer local mutation replaced this operation while it was queued.
    if (!current) { settleOp(storage, accountId, op.id); continue; }
    let expected = op.version;
    let record = op.record;
    let settled = false;
    let capacity = false;
    for (let attempt = 0; attempt < 2 && !settled; attempt += 1) {
     try {
      const result = await request(path, {method: 'PUT', body: {version: expected, requestId: attempt === 0 ? op.requestId : requestId(), record, ...(op.confirmNew === true ? {confirmNew: true} : {})}});
      if (!result || result.ok !== true || !isPlanRecord(result.record)) throw Object.assign(Error('malformed'), {code: 'unsupported'});
      const queued = pendingOp(storage, accountId, op.id);
      if (queued && queued.requestId !== op.requestId) {
       // The student changed or deleted this plan while the upload was in
       // flight. Keep that newer change and send it against the new version.
       if (queued.op === 'put' && isPlanRecord(queued.record)) {
        // The newer edit was made from this device's copy before the account
        // answered. When a conflict retry committed a merge, that merge holds
        // account work the newer edit never saw: combine them before the
        // newer edit may pass the version check and overwrite it.
        const combined = mergeRecords(current.record, queued.record, result.record, {now});
        if (combined.blocked) {
         // Leave the queued edit on its old version; the next sync conflicts
         // and reports the capacity problem instead of overwriting anything.
         saveRecord(storage, accountId, queued.record, {version: current.version, serverUpdatedAt: current.serverUpdatedAt, base: current.base});
        } else {
         saveRecord(storage, accountId, combined.record, {version: result.version, serverUpdatedAt: result.updatedAt, base: result.record});
         rebaseOp(storage, accountId, op.id, result.version, combined.record);
        }
       } else if (sameRecordContent(result.record, op.record)) {
        // The account holds exactly what the student last saw, so the
        // deletion may name the new version.
        rebaseOp(storage, accountId, op.id, result.version);
       }
       // Otherwise the upload merged account work the student never saw. The
       // deletion keeps its old version, so it conflicts and the plan stays
       // with a marker for the student to review instead of being deleted.
      } else {
       // A merged record that carried a conflict marker keeps it after the
       // upload succeeds: the student has not reviewed that decision yet.
       const stored = result.record.conflict ? result.record : withConflict(result.record, null, {now});
       saveRecord(storage, accountId, stored, {
        version: result.version, serverUpdatedAt: result.updatedAt, base: result.record
       });
       settleOp(storage, accountId, op.id);
      }
      pushed += 1;
      settled = true;
     } catch (error) {
      if (error?.code !== 'conflictError') throw error;
      const row = await fetchCurrent(op.id);
      if (!row || row.deleted || !isPlanRecord(row.record)) {
       // The account has no live plan. A device that has not synced for a long
       // time must not silently recreate a record the student deleted, so the
       // local copy is kept and marked. Re-creating is an explicit action
       // (plan-store.revivePlan), never an automatic retry.
       saveRecord(storage, accountId, withConflict(current.record, {field: 'deleted', accountValue: {version: row && Number.isSafeInteger(row.version) ? row.version : null}}, {now}), {
        version: current.version, serverUpdatedAt: current.serverUpdatedAt, base: current.base
       });
       settleOp(storage, accountId, op.id);
       conflicts += 1;
       stale += 1;
       settled = true;
       break;
      }
      const merged = mergeRecords(current.base, current.record, row.record, {now});
      conflicts += merged.conflicts.length;
      if (merged.blocked) {
       // Too many notes or tasks to combine. Nothing is uploaded and the write
       // stays queued until the student makes room.
       saveRecord(storage, accountId, merged.record, {version: current.version, serverUpdatedAt: current.serverUpdatedAt, base: current.base});
       capacity = true;
       break;
      }
      if (sameRecordContent(merged.record, row.record)) {
       saveRecord(storage, accountId, withConflict(row.record, null, {now}), {
        version: row.version, serverUpdatedAt: row.updatedAt, base: row.record
       });
       settleOp(storage, accountId, op.id);
       settled = true;
      } else {
       // Retry against the version we just read; the merged record keeps both
       // sides' work and the marker names the field that disagreed.
       expected = row.version;
       record = merged.record;
       saveRecord(storage, accountId, merged.record, {version: row.version, serverUpdatedAt: row.updatedAt, base: row.record});
      }
     }
    }
    if (!settled) blocked = capacity ? 'capacity' : 'conflictError';
   } else {
    let result;
    try {
     result = await request(path, {method: 'DELETE', body: {version: op.version, requestId: op.requestId}});
    } catch (error) {
     // A version-0 delete follows an upload whose answer never arrived; the
     // account may hold that upload. Delete what this device created.
     if (error?.code !== 'conflictError' || op.version !== 0) throw error;
     const row = await fetchCurrent(op.id);
     if (!row || row.deleted || !op.upload || !isPlanRecord(op.upload.record)) result = {ok: true};
     else {
      // Version 0 does not prove this device created the account's row:
      // another device may own it. Replaying the lost upload's request id
      // answers that. The account returns the committed row only if it holds
      // exactly that request; anything else is someone else's plan and stays.
      let mine = null;
      try {
       mine = await request(path, {method: 'PUT', body: {version: 0, requestId: op.upload.requestId, record: op.upload.record}});
      } catch (replayError) {
       if (replayError?.code !== 'conflictError') throw replayError;
      }
      result = mine?.ok === true && mine.replayed === true && Number.isSafeInteger(mine.version)
       ? await request(path, {method: 'DELETE', body: {version: mine.version, requestId: op.requestId}})
       : {ok: true};
     }
    }
    if (!result || result.ok !== true) throw Object.assign(Error('malformed'), {code: 'unsupported'});
    settleOp(storage, accountId, op.id);
    removed += 1;
   }
  } catch (error) {
   const code = error?.code ?? 'error';
   if (code === 'conflictError') {
    // A newer version exists. Keep the plan instead of applying a stale
    // deletion, and let the student delete again with the account's version.
    let row;
    try { row = await fetchCurrent(op.id); } catch (listError) {
     // Without the account's current row the deletion cannot be settled
     // either way, so it stays queued and the pass reports the failure.
     const listCode = listError?.code ?? 'error';
     blocked = OFFLINE_CODES.has(listCode) ? 'offline' : 'partial';
     break;
    }
    if (row && !row.deleted && isPlanRecord(row.record)) {
     saveRecord(storage, accountId, withConflict(row.record, {field: 'delete', accountValue: row.version}, {now}), {
      version: row.version, serverUpdatedAt: row.updatedAt, base: row.record
     });
     conflicts += 1;
    }
    settleOp(storage, accountId, op.id);
    continue;
   }
   blocked = OFFLINE_CODES.has(code) ? 'offline' : 'partial';
   break;
  }
 }

 entries = loadPlans(storage, accountId).entries;
 return {
  status: blocked ? (blocked === 'offline' ? 'offline' : 'partial') : 'synced',
  entries,
  pushed,
  pulled,
  dropped,
  removed,
  conflicts,
  stale,
  error: blocked ?? null
 };
}
