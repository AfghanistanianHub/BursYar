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
import {isPlanRecord, sameRecordContent, withConflict, MAX_NOTES, MAX_HISTORY} from './plan-record.js';
import {applyServerRows, loadOutbox, loadPlans, saveRecord, settleOp} from './plan-store.js';

const clone = value => (value === undefined ? undefined : structuredClone(value));
const json = value => JSON.stringify(value ?? null);

function unionById(left = [], right = []) {
 const byId = new Map();
 for (const item of [...left, ...right]) if (item && typeof item.id === 'string') byId.set(item.id, item);
 return [...byId.values()].sort((a, b) => Date.parse(a.at ?? a.createdAt) - Date.parse(b.at ?? b.createdAt));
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
 for (const field of ['done', 'status', 'statusSetAt', 'deadline', 'notes']) {
  const remoteChanged = !ancestor || json(ancestor[field]) !== json(remote[field]);
  if (!remoteChanged) continue;
  if (!ancestor || json(local[field]) === json(ancestor[field])) {
   merged[field] = clone(remote[field]);
   continue;
  }
  if (json(local[field]) === json(remote[field])) continue;
  if (field === 'done') {
   // A step completed on either device is completed; unchecking one must not
   // erase the other device's completion without a human deciding.
   merged.done = [...new Set([...(local.done ?? []), ...(remote.done ?? [])])].slice(0, 100);
   conflicts.push({field: 'done', accountValue: clone(remote.done)});
  } else if (field === 'notes') {
   merged.notes = unionById(remote.notes ?? [], local.notes ?? []).slice(-MAX_NOTES);
   conflicts.push({field: 'notes', accountValue: (remote.notes ?? []).map(note => note.text).slice(-3)});
  } else {
   conflicts.push({field, accountValue: clone(remote[field])});
  }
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
 return {record: withConflict(merged, marker, {now}), conflicts};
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
    for (let attempt = 0; attempt < 2 && !settled; attempt += 1) {
     try {
      const result = await request(path, {method: 'PUT', body: {version: expected, requestId: attempt === 0 ? op.requestId : requestId(), record, ...(op.confirmNew === true ? {confirmNew: true} : {})}});
      if (!result || result.ok !== true || !isPlanRecord(result.record)) throw Object.assign(Error('malformed'), {code: 'unsupported'});
      saveRecord(storage, accountId, withConflict(result.record, null, {now}), {
       version: result.version, serverUpdatedAt: result.updatedAt, base: result.record
      });
      settleOp(storage, accountId, op.id);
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
       stale += 1;
       conflicts += 1;
       settled = true;
       break;
      }
      const merged = mergeRecords(current.base, current.record, row.record, {now});
      conflicts += merged.conflicts.length;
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
    if (!settled) blocked = 'conflictError';
   } else {
    const result = await request(path, {method: 'DELETE', body: {version: op.version, requestId: op.requestId}});
    if (!result || result.ok !== true) throw Object.assign(Error('malformed'), {code: 'unsupported'});
    settleOp(storage, accountId, op.id);
    removed += 1;
   }
  } catch (error) {
   const code = error?.code ?? 'error';
   if (code === 'conflictError') {
    // A newer version exists. Keep the plan instead of applying a stale
    // deletion, and let the student delete again with the account's version.
    const row = await fetchCurrent(op.id).catch(() => null);
    if (row && !row.deleted && isPlanRecord(row.record)) {
     saveRecord(storage, accountId, withConflict(row.record, {field: 'delete', accountValue: row.version}, {now}), {
      version: row.version, serverUpdatedAt: row.updatedAt, base: row.record
     });
     conflicts += 1;
    }
    settleOp(storage, accountId, op.id);
    continue;
   }
   if (code === 'limitError' || error?.status === 413) {
    // The account refused this record permanently (plan count or snapshot
    // budget). The device copy stays; the operation is settled so it cannot
    // block every later plan in the outbox, and the reason is reported.
    settleOp(storage, accountId, op.id);
    blocked = 'storageFull';
    continue;
   }
   blocked = OFFLINE_CODES.has(code) ? 'offline' : 'partial';
   break;
  }
 }

 entries = loadPlans(storage, accountId).entries;
 return {
  status: blocked ? (blocked === 'offline' ? 'offline' : blocked === 'storageFull' ? 'storageFull' : 'partial') : 'synced',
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
