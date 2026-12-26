// Application records live on this device first and, when the account service
// is configured, in the student's own account.
//
// The device copy is the offline source of truth: the interface renders from it
// without a network round trip, a failed request never loses work, and every
// pending write is queued with a stable request id so a retry is idempotent.
// The v2 envelope carries the server version, the last synced snapshot (used as
// the ancestor for a three-way merge) and an outbox. The v1 key is never
// rewritten or deleted: it is read once, converted, and left in place.
import {
 createPlanRecord, isPlanRecord, migrateLegacyEntry, withReassessment, withStep
} from './plan-record.js';

export const PLAN_STORAGE_VERSION = 2;
export const PLAN_STORAGE_PREFIX = 'bursyar:application-plans:v2:';
export const LEGACY_STORAGE_PREFIX = 'bursyar:application-plans:v1:';
export const MIGRATED_STORAGE_PREFIX = 'bursyar:application-plans:v1-migrated:';
export const OUTBOX_PREFIX = 'bursyar:plan-outbox:v1:';
export const MAX_PLANS = 12;
export const MAX_OUTBOX = 48;
export const MAX_STORED_BYTES = 512 * 1024;
// The outbox is a second key in the same origin store. Bounding it by count
// alone lets 48 maximum-size records exceed the whole quota, so the pending
// queue is also bounded by serialized size; the oldest pending write is dropped
// first because the newest local state is the one the account needs.
export const MAX_OUTBOX_BYTES = 256 * 1024;

const isStorage = storage => storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function';
const keyFor = (prefix, accountId) => (typeof accountId === 'string' && accountId.trim() ? prefix + encodeURIComponent(accountId) : null);

export function planStorageKey(accountId) {
 return keyFor(PLAN_STORAGE_PREFIX, accountId);
}

export function legacyPlanStorageKey(accountId) {
 return keyFor(LEGACY_STORAGE_PREFIX, accountId);
}

export function outboxStorageKey(accountId) {
 return keyFor(OUTBOX_PREFIX, accountId);
}

function requestId() {
 try {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
 } catch { /* non-secure context */ }
 return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

const isEntry = entry => !!entry && typeof entry === 'object' &&
 isPlanRecord(entry.record) &&
 Number.isSafeInteger(entry.version) && entry.version >= 0 &&
 (entry.serverUpdatedAt === null || typeof entry.serverUpdatedAt === 'string') &&
 (entry.base === null || (isPlanRecord(entry.base) && entry.base.scholarshipId === entry.record.scholarshipId));

function parseEnvelope(raw) {
 if (raw === null || raw === undefined) return null;
 try {
  const parsed = JSON.parse(raw);
  if (!parsed || parsed.version !== PLAN_STORAGE_VERSION || !Array.isArray(parsed.entries)) return {invalid: true};
  return {entries: parsed.entries.filter(isEntry).slice(0, MAX_PLANS)};
 } catch {
  return {invalid: true};
 }
}

function readLegacy(storage, accountId) {
 const key = legacyPlanStorageKey(accountId);
 if (!key || !isStorage(storage)) return {entries: [], state: 'missing'};
 let raw;
 try { raw = storage.getItem(key); } catch { return {entries: [], state: 'missing'}; }
 if (raw === null || raw === undefined) return {entries: [], state: 'missing'};
 try {
  const parsed = JSON.parse(raw);
  // A future v1 shape is not converted, and it is not erased either.
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.entries)) return {entries: [], state: 'invalid'};
  const entries = parsed.entries.map(entry => {
   const record = migrateLegacyEntry(entry);
   return record ? {record, version: 0, serverUpdatedAt: null, base: null} : null;
  }).filter(Boolean);
  return {entries: entries.slice(0, MAX_PLANS), state: 'ok'};
 } catch {
  return {entries: [], state: 'invalid'};
 }
}

function write(storage, accountId, entries) {
 const key = planStorageKey(accountId);
 if (!key || !isStorage(storage)) return false;
 let serialized;
 try { serialized = JSON.stringify({version: PLAN_STORAGE_VERSION, entries: entries.slice(0, MAX_PLANS)}); }
 catch { return false; }
 if (serialized.length > MAX_STORED_BYTES) return false;
 try {
  storage.setItem(key, serialized);
  return true;
 } catch {
  // Quota or a blocked partition: the caller keeps its in-memory view and the
  // interface says the record could not be saved.
  return false;
 }
}

function markMigrated(storage, accountId) {
 const key = keyFor(MIGRATED_STORAGE_PREFIX, accountId);
 if (!key || !isStorage(storage)) return;
 try { storage.setItem(key, new Date().toISOString()); } catch { /* a marker is best effort */ }
}

function alreadyMigrated(storage, accountId) {
 const key = keyFor(MIGRATED_STORAGE_PREFIX, accountId);
 if (!key || !isStorage(storage)) return false;
 try { return storage.getItem(key) !== null; } catch { return false; }
}

// Reads the v2 envelope, converting v1 exactly once. A conversion that cannot
// be written leaves the v1 bytes untouched and reports `migrating`, so the next
// load tries again rather than losing the student's plans.
function read(storage, accountId) {
 const key = planStorageKey(accountId);
 if (!key || !isStorage(storage)) return {entries: [], state: 'unavailable', migrated: false};
 let raw;
 try { raw = storage.getItem(key); } catch { return {entries: [], state: 'unavailable', migrated: false}; }
 if (raw !== null && raw !== undefined) {
  const parsed = parseEnvelope(raw);
  if (parsed?.invalid) return {entries: [], state: 'invalid', migrated: false};
  return {entries: parsed.entries, state: 'ok', migrated: false};
 }
 if (alreadyMigrated(storage, accountId)) return {entries: [], state: 'empty', migrated: false};
 const legacy = readLegacy(storage, accountId);
 if (legacy.state === 'invalid') return {entries: [], state: 'invalid', migrated: false};
 if (!legacy.entries.length) return {entries: [], state: 'empty', migrated: false};
 const saved = write(storage, accountId, legacy.entries);
 if (!saved) return {entries: legacy.entries, state: 'migrating', migrated: true};
 markMigrated(storage, accountId);
 // Converted plans belong in the account too. Each one is queued with a stable
 // request id and version 0, so a retried upload creates it exactly once.
 for (const entry of legacy.entries) {
  enqueue(storage, accountId, {id: entry.record.scholarshipId, op: 'put', version: 0, record: entry.record, requestId: requestId()});
 }
 return {entries: legacy.entries, state: 'ok', migrated: true};
}

export function loadPlans(storage, accountId) {
 const {entries, state, migrated} = read(storage, accountId);
 return {entries: entries.map(entry => structuredClone(entry)), state, migrated};
}

export function planEntry(storage, accountId, scholarshipId) {
 return read(storage, accountId).entries.find(entry => entry.record.scholarshipId === scholarshipId) ?? null;
}

function upsert(entries, next) {
 return [next, ...entries.filter(entry => entry.record.scholarshipId !== next.record.scholarshipId)];
}

function enqueue(storage, accountId, op) {
 const key = outboxStorageKey(accountId);
 if (!key || !isStorage(storage)) return false;
 let ops = loadOutbox(storage, accountId);
 // One pending operation per plan: the latest local state is what the account
 // should receive. A delete supersedes a put, and keeps the newest request id.
 ops = ops.filter(item => item.id !== op.id);
 ops.push({...op, at: new Date().toISOString()});
 if (ops.length > MAX_OUTBOX) ops = ops.slice(ops.length - MAX_OUTBOX);
 let serialized = JSON.stringify({version: 1, ops});
 while (serialized.length > MAX_OUTBOX_BYTES && ops.length > 1) {
  ops = ops.slice(1);
  serialized = JSON.stringify({version: 1, ops});
 }
 try { storage.setItem(key, serialized); return true; } catch { return false; }
}

export function loadOutbox(storage, accountId) {
 const key = outboxStorageKey(accountId);
 if (!key || !isStorage(storage)) return [];
 let raw;
 try { raw = storage.getItem(key); } catch { return []; }
 if (!raw) return [];
 try {
  const parsed = JSON.parse(raw);
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.ops)) return [];
  return parsed.ops.filter(op => op && typeof op.id === 'string' &&
   ['put', 'delete'].includes(op.op) &&
   Number.isSafeInteger(op.version) && op.version >= 0 &&
   typeof op.requestId === 'string' && op.requestId.length <= 64 &&
   (op.confirmNew === undefined || typeof op.confirmNew === 'boolean') &&
   (op.op === 'delete' || isPlanRecord(op.record)));
 } catch { return []; }
}

// Points a queued operation at a newer account version, keeping its record and
// request id. Used when an earlier upload for the same plan lands while a newer
// local change is still waiting to be sent.
export function rebaseOp(storage, accountId, id, version, record = null) {
 const key = outboxStorageKey(accountId);
 if (!key || !isStorage(storage) || !Number.isSafeInteger(version) || version < 0) return false;
 if (record !== null && !isPlanRecord(record)) return false;
 const ops = loadOutbox(storage, accountId).map(op => (op.id === id ? {...op, version, ...(record && op.op === 'put' ? {record} : {})} : op));
 try { storage.setItem(key, JSON.stringify({version: 1, ops})); return true; } catch { return false; }
}

export function pendingOp(storage, accountId, id) {
 return loadOutbox(storage, accountId).find(op => op.id === id) ?? null;
}

export function settleOp(storage, accountId, id) {
 const key = outboxStorageKey(accountId);
 if (!key || !isStorage(storage)) return [];
 const ops = loadOutbox(storage, accountId).filter(op => op.id !== id);
 try { storage.setItem(key, JSON.stringify({version: 1, ops})); } catch { /* the next pull still reconciles */ }
 return ops;
}

export function writeEntries(storage, accountId, entries) {
 return write(storage, accountId, entries);
}

// The local device is the winner of nothing: a queue entry is only a request to
// make the account match it, and the server decides whether that is allowed.
export function savePlan(storage, accountId, plan, { now = new Date() } = {}) {
 if (!isPlanRecord(createPlanRecord(plan, { now }))) return {ok: false, entries: read(storage, accountId).entries};
 const {entries} = read(storage, accountId);
 const existing = entries.find(entry => entry.record.scholarshipId === plan.scholarshipId) ?? null;
 // A full device never makes room by evicting another saved plan: that plan
 // may hold notes and tasks that exist nowhere else.
 if (!existing && entries.length >= MAX_PLANS) return {ok: false, reason: 'capacity', entries};
 const record = existing
  ? withReassessment(existing.record, plan, { now })
  : createPlanRecord(plan, { now });
 if (!record) return {ok: false, entries};
 const next = upsert(entries, {
  record,
  version: existing?.version ?? 0,
  serverUpdatedAt: existing?.serverUpdatedAt ?? null,
  base: existing?.base ?? null
 });
 const ok = write(storage, accountId, next);
 if (ok) enqueue(storage, accountId, {id: plan.scholarshipId, op: 'put', version: existing?.version ?? 0, record, requestId: requestId()});
 return {ok, replaced: !!existing, record, entries: next};
}

export function saveRecord(storage, accountId, record, { version = 0, serverUpdatedAt = null, base = null } = {}) {
 if (!isPlanRecord(record)) return {ok: false, entries: read(storage, accountId).entries};
 const {entries} = read(storage, accountId);
 const next = upsert(entries, {record, version, serverUpdatedAt, base});
 return {ok: write(storage, accountId, next), entries: next};
}

export function updatePlan(storage, accountId, scholarshipId, updater, { now = new Date() } = {}) {
 const {entries} = read(storage, accountId);
 const existing = entries.find(entry => entry.record.scholarshipId === scholarshipId);
 if (!existing) return {ok: false, entries};
 const record = updater(existing.record, now);
 if (!isPlanRecord(record) || record === existing.record) return {ok: false, entries};
 // Clearing a "the account deleted this" marker is the student choosing to
 // keep the plan. That is the one explicit path that may re-create it.
 const deleted = existing.record.conflict?.field === 'deleted' ? existing.record.conflict.accountValue : null;
 const revived = existing.record.conflict?.field === 'deleted' && !record.conflict;
 const version = revived ? (Number.isSafeInteger(deleted?.version) ? deleted.version : 0) : existing.version;
 const next = upsert(entries, {...existing, record, version});
 const ok = write(storage, accountId, next);
 if (ok) enqueue(storage, accountId, {id: scholarshipId, op: 'put', version, record, requestId: requestId(), ...(revived ? {confirmNew: true} : {})});
 return {ok, record, entries: next};
}

export function setPlanStep(storage, accountId, scholarshipId, stepId, done, { now = new Date() } = {}) {
 return updatePlan(storage, accountId, scholarshipId, (record, at) => {
  if (!record.plan.steps.some(step => step.id === stepId)) return record;
  return withStep(record, stepId, done, {now: at});
 }, {now});
}



export function removePlan(storage, accountId, scholarshipId) {
 const {entries} = read(storage, accountId);
 const existing = entries.find(entry => entry.record.scholarshipId === scholarshipId);
 if (!existing) return {ok: false, removed: false, entries};
 const next = entries.filter(entry => entry !== existing);
 const ok = write(storage, accountId, next);
 // A plan the account has never seen leaves nothing to delete there; one that
 // has synced leaves a tombstone the other devices can observe.
 // A plan with an upload still queued may already exist on the account if that
 // upload's response was lost, so its deletion stays queued as a version-0
 // delete that sync resolves against the account's current row.
 // The delete remembers that upload's request id: only a row the account
 // committed for that exact request may be deleted on this device's behalf.
 const uploading = loadOutbox(storage, accountId).find(op => op.id === scholarshipId && op.op === 'put');
 if (ok && (existing.version > 0 || uploading)) enqueue(storage, accountId, {id: scholarshipId, op: 'delete', version: existing.version, record: null, requestId: requestId(),
  ...(existing.version === 0 && uploading ? {upload: {requestId: uploading.requestId, record: uploading.record}} : {})});
 else if (ok) settleOp(storage, accountId, scholarshipId);
 return {ok, removed: true, entries: next};
}

// Explicitly re-create a plan the account deleted. This is the only caller
// that sets confirmNew, so a silent retry can never reach the account's stale
// write gate.
export function revivePlan(storage, accountId, scholarshipId, { now = new Date() } = {}) {
 const {entries} = read(storage, accountId);
 const existing = entries.find(entry => entry.record.scholarshipId === scholarshipId);
 if (!existing || existing.record.conflict?.field !== 'deleted') return {ok: false, entries};
 const marker = existing.record.conflict.accountValue;
 const version = Number.isSafeInteger(marker?.version) ? marker.version : 0;
 const record = {...existing.record, conflict: null, updatedAt: now.toISOString()};
 const next = upsert(entries, {...existing, record, version});
 const ok = write(storage, accountId, next);
 if (ok) enqueue(storage, accountId, {id: scholarshipId, op: 'put', version, record, requestId: requestId(), confirmNew: true});
 return {ok, record, entries: next};
}

export function clearPlans(storage, accountId) {
 const {entries} = read(storage, accountId);
 const ok = write(storage, accountId, []);
 if (ok) {
  for (const entry of entries) {
   if (entry.version > 0) enqueue(storage, accountId, {id: entry.record.scholarshipId, op: 'delete', version: entry.version, record: null, requestId: requestId()});
   else settleOp(storage, accountId, entry.record.scholarshipId);
  }
 }
 return {ok, removed: entries.length, entries: []};
}

// The account is authoritative for what it has committed; the local copy keeps
// the merge ancestor so the next three-way merge knows what this device changed.
const sameContent = (a, b) => {
 if (!a || !b) return false;
 const {updatedAt: _a, ...left} = a;
 const {updatedAt: _b, ...right} = b;
 return JSON.stringify(left) === JSON.stringify(right);
};

export function applyServerRows(storage, accountId, rows) {
 const {entries} = read(storage, accountId);
 const byId = new Map(entries.map(entry => [entry.record.scholarshipId, entry]));
 for (const row of Array.isArray(rows) ? rows : []) {
  if (!row || typeof row.id !== 'string') continue;
  const op = loadOutbox(storage, accountId).find(item => item.id === row.id);
  const pending = !!op;
  // A deletion this device has queued is the student's latest decision; the
  // account's live row must not bring the plan back before that delete is sent.
  if (op?.op === 'delete' && !row.deleted) continue;
  if (row.deleted) {
   // A local change that has not reached the account yet must not be deleted
   // by a tombstone it has never seen; that write is reconciled on its own.
   if (!pending) byId.delete(row.id);
   continue;
  }
  if (!isPlanRecord(row.record)) continue;
  // Keep the local ancestor for a plan this device still has to write: the
  // three-way merge needs to know what changed here since the last sync.
  const local = byId.get(row.id);
  if (pending && local && !sameContent(local.record, row.record)) continue;
  byId.set(row.id, {
   record: row.record,
   version: Number.isSafeInteger(row.version) ? row.version : 0,
   serverUpdatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : null,
   base: row.record
  });
 }
 const pendingIds = new Set(loadOutbox(storage, accountId).map(op => op.id));
 const sorted = [...byId.values()].sort((a, b) => Date.parse(b.record.plan.evaluatedAt) - Date.parse(a.record.plan.evaluatedAt));
 // When the account and the device together hold more than fit, plans with
 // unsent work are kept first; only already-synced copies are left to the
 // account, where they remain and can be pulled again.
 const pendingFirst = [...sorted.filter(entry => pendingIds.has(entry.record.scholarshipId)), ...sorted.filter(entry => !pendingIds.has(entry.record.scholarshipId))];
 const keep = new Set(pendingFirst.slice(0, MAX_PLANS));
 const next = sorted.filter(entry => keep.has(entry));
 return {ok: write(storage, accountId, next), entries: next, overflow: sorted.length - next.length};
}
