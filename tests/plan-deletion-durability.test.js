import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {RemoteDocumentStore} from '../engine/remote-documents.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {createPlanRecord} from '../src/plan-record.js';
import {
 MAX_OUTBOX_BYTES, loadOutbox, outboxStorageKey, revivePlan, saveRecord, savePlan, updatePlan
} from '../src/plan-store.js';
import {syncPlans} from '../src/plan-sync.js';

const DAY = 24 * 60 * 60 * 1000;

function openStore() {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-plan-durability-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 return {store, close: () => { store.close(); rmSync(dir, {recursive: true, force: true}); }};
}

const planFor = (scholarshipId, evaluatedAt = '2026-01-15T00:00:00.000Z') => buildAssessmentPlan({
 scholarshipId,
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt,
 summary: 'unknown',
 results: [
  {requirementId: 'degree', status: 'unknown', reason: 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}}
 ]
});

const recordFor = (id, evaluatedAt = '2026-01-15T00:00:00.000Z', now = new Date('2026-01-15T00:00:00.000Z')) =>
 createPlanRecord(planFor(id, evaluatedAt), {now});

const put = (store, id, record, version = 0, extra = {}) =>
 store.putPlan('alice', id, {version, requestId: randomUUID(), record, ...extra});

const memory = () => {
 const values = new Map();
 return {
  getItem: key => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => { values.set(key, String(value)); },
  removeItem: key => { values.delete(key); },
  raw: key => values.get(key)
 };
};

// A minimal stand-in for the deployed /api/plans contract with a switch for
// what the account does when a write arrives.
function account({rows = [], put = 'conflict'} = {}) {
 const calls = [];
 return {
  calls,
  request: async (path, {method = 'GET', body = {}} = {}) => {
   calls.push({path, method, body});
   if (path === '/api/plans' && method === 'GET') return {plans: rows.map(row => ({...row}))};
   if (method === 'PUT') {
    if (put === 'conflict') throw Object.assign(Error('conflict'), {code: 'conflictError'});
    return {ok: true, version: (body.version ?? 0) + 1, updatedAt: '2026-11-30T12:00:00.000Z', deleted: false, record: body.record};
   }
   if (method === 'DELETE') return {ok: true, version: 1, updatedAt: '2026-11-30T12:00:00.000Z', deleted: true, record: null};
   throw Error('unexpected request');
  }
 };
}

test('a reused request id cannot replay a different put payload', () => {
 const {store, close} = openStore();
 try {
  const requestId = randomUUID();
  const first = recordFor('award-idem');
  const created = store.putPlan('alice', 'award-idem', {version: 0, requestId, record: first});
  assert.equal(created.ok, true);
  const replay = store.putPlan('alice', 'award-idem', {version: 0, requestId, record: first});
  assert.equal(replay.ok, true);
  assert.equal(replay.replayed, true, 'the same operation is idempotent');

  // The same key with a different evaluation is a different operation. It must
  // not be answered with the old record as if the new edit had been saved.
  const changed = recordFor('award-idem', '2026-02-15T00:00:00.000Z');
  const mismatched = store.putPlan('alice', 'award-idem', {version: 0, requestId, record: changed});
  assert.equal(mismatched.ok, false);
  assert.equal(mismatched.code, 'conflict');
  assert.equal(store.listPlans('alice').find(row => row.id === 'award-idem').version, 1);
 } finally {
  close();
 }
});

test('a reused request id cannot report a live plan as deleted', () => {
 const {store, close} = openStore();
 try {
  const requestId = randomUUID();
  const rec = recordFor('award-delete-replay');
  assert.equal(store.putPlan('alice', 'award-delete-replay', {version: 0, requestId, record: rec}).ok, true);

  // Reusing the put's key for a delete is a different operation. Reporting
  // success here would tell the device the plan is gone while it is still live.
  const falselyDeleted = store.deletePlan('alice', 'award-delete-replay', {version: 1, requestId});
  assert.equal(falselyDeleted.ok, false);
  assert.equal(falselyDeleted.code, 'conflict');
  assert.equal(store.listPlans('alice').find(row => row.id === 'award-delete-replay').deleted, false);

  // A real delete and its own retry remain idempotent.
  const deleteId = randomUUID();
  const deleted = store.deletePlan('alice', 'award-delete-replay', {version: 1, requestId: deleteId});
  assert.equal(deleted.deleted, true);
  const replayed = store.deletePlan('alice', 'award-delete-replay', {version: 1, requestId: deleteId});
  assert.equal(replayed.ok, true);
  assert.equal(replayed.replayed, true);
  assert.equal(replayed.deleted, true);
 } finally {
  close();
 }
});

test('a plan deleted after the retention window cannot be recreated by a stale device', () => {
 const {store, close} = openStore();
 try {
  const first = recordFor('award-0');
  assert.equal(put(store, 'award-0', first).ok, true);
  assert.equal(store.deletePlan('alice', 'award-0', {version: 1, requestId: randomUUID()}).deleted, true);

  // Age the tombstone past retention, then let a fresh plan trigger pruning.
  const old = new Date(Date.now() - 31 * DAY).toISOString();
  store.db.prepare('UPDATE plans SET updated_at=? WHERE owner=? AND deleted=1').run(old, store.owner('alice'));
  const fresh = recordFor('award-1', new Date().toISOString(), new Date());
  assert.equal(put(store, 'award-1', fresh).ok, true);
  assert.equal(store.listPlans('alice').filter(row => row.deleted).length, 0, 'the expired tombstone is gone');
  const meta = store.listPlanMeta('alice');
  assert.equal(meta.prunedThrough, old, 'pruning records the newest deletion it removed');

  // The old device replays the plan it still has. The row is gone, so the
  // version could look like a first write; the watermark is what refuses it.
  const stale = put(store, 'award-0', first);
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'stale');
  assert.equal(store.listPlans('alice').some(row => row.id === 'award-0'), false);

  // An explicit student choice is the only way past the watermark.
  const revived = put(store, 'award-0', first, 0, {confirmNew: true});
  assert.equal(revived.ok, true);
  assert.equal(revived.version, 1);
 } finally { close(); }
});

test('the tombstone cap advances the same watermark instead of opening a resurrection window', () => {
 const {store, close} = openStore();
 try {
  const now = Date.now();
  let created = 0;
  for (let index = 0; index < 45 && store.listPlanMeta('alice').prunedThrough === null; index += 1) {
   // Each plan is assessed after the previous deletion, which is what an
   // online device does; only the final stale replay is dated before them.
   const at = new Date(now + 60_000).toISOString();
   const id = 'award-' + index;
   const made = put(store, id, recordFor(id, at, new Date(at)));
   assert.equal(made.ok, true, `create ${id}`);
   created += 1;
   assert.equal(store.deletePlan('alice', id, {version: 1, requestId: randomUUID()}).ok, true);
  }
  assert.ok(created > 40, 'the cap is reached by churn alone');
  const meta = store.listPlanMeta('alice');
  assert.notEqual(meta.prunedThrough, null);
  // The cap is enforced on creation, so one more create brings the tombstones
  // back to the bound instead of letting them grow with every deletion.
  assert.equal(put(store, 'award-99', recordFor('award-99', new Date(now + 120_000).toISOString(), new Date(now + 120_000))).ok, true);
  assert.ok(store.listPlans('alice').filter(row => row.deleted).length <= 40);

  const stale = put(store, 'award-0', recordFor('award-0'));
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'stale');
 } finally { close(); }
});

test('account erasure is a watermark: old copies cannot migrate back, new plans still can', () => {
 const {store, close} = openStore();
 try {
  assert.equal(put(store, 'award-0', recordFor('award-0')).ok, true);
  assert.equal(store.eraseOwner('alice').deleted, true);
  assert.equal(store.listPlans('alice').length, 0);
  const meta = store.listPlanMeta('alice');
  assert.ok(meta.erasedAt && meta.prunedThrough, 'erasure is durable');

  // A legacy migration replays a plan the student erased.
  const stale = put(store, 'award-0', recordFor('award-0'));
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'stale');
  assert.equal(store.listPlans('alice').length, 0);

  // A plan assessed after the erasure is a new record, not a resurrection.
  const after = new Date().toISOString();
  const fresh = put(store, 'award-1', recordFor('award-1', after, new Date(after)));
  assert.equal(fresh.ok, true);
 } finally { close(); }
});

test('a stale device keeps its copy but never re-creates a deleted plan on its own', async () => {
 const storage = memory();
 const record = recordFor('clarendon', new Date().toISOString(), new Date());
 saveRecord(storage, 'alice', record, {version: 2, serverUpdatedAt: '2026-11-01T00:00:00.000Z', base: record});
 const remote = account();
 const result = await syncPlans({storage, accountId: 'alice', request: remote.request});
 assert.equal(result.status, 'synced');
 assert.equal(result.stale, 1);
 assert.equal(result.conflicts, 1);
 assert.equal(remote.calls.filter(call => call.method === 'PUT').length, 0, 'absence is never turned into a write');
 const kept = result.entries.find(entry => entry.record.scholarshipId === 'clarendon');
 assert.equal(kept.record.conflict.field, 'deleted');
 assert.equal(kept.version, 2, 'the local copy keeps its own version');

 // The explicit action is what re-creates it, with confirmNew on the wire.
 const revived = revivePlan(storage, 'alice', 'clarendon');
 assert.equal(revived.ok, true);
 const accepting = account({put: 'accept'});
 const second = await syncPlans({storage, accountId: 'alice', request: accepting.request});
 assert.equal(second.status, 'synced');
 const writes = accepting.calls.filter(call => call.method === 'PUT');
 assert.equal(writes.length, 1);
 assert.equal(writes[0].body.confirmNew, true);
 assert.equal(writes[0].body.version, 0, 'a pruned deletion has no tombstone version to match');
 assert.equal(loadOutbox(storage, 'alice').length, 0);
});

test('a 409 against an observed tombstone marks the copy instead of retrying with version 0', async () => {
 const storage = memory();
 const record = recordFor('clarendon', new Date().toISOString(), new Date());
 saveRecord(storage, 'alice', record, {version: 4, serverUpdatedAt: '2026-11-01T00:00:00.000Z', base: record});
 // Queue a normal edit, which is what an old client would send.
 updatePlan(storage, 'alice', 'clarendon', current => ({...current, status: 'submitted', statusSetAt: new Date().toISOString(), updatedAt: new Date().toISOString()}));
 const remote = account({rows: [{id: 'clarendon', version: 5, updatedAt: '2026-11-30T10:00:00.000Z', deleted: true, record: null}]});
 const result = await syncPlans({storage, accountId: 'alice', request: remote.request});
 assert.equal(result.stale, 1);
 assert.equal(remote.calls.filter(call => call.method === 'PUT').length, 1, 'one attempt, never a version-0 retry');
 const calls = remote.calls.filter(call => call.method === 'PUT');
 assert.equal(calls[0].body.version, 4);
 const kept = result.entries.find(entry => entry.record.scholarshipId === 'clarendon');
 assert.equal(kept.record.conflict.field, 'deleted');
 assert.equal(kept.record.conflict.accountValue.version, 5);
 assert.equal(loadOutbox(storage, 'alice').length, 0);

 // Reviving against a tombstone uses the tombstone's version, not 0.
 revivePlan(storage, 'alice', 'clarendon');
 const accepting = account({put: 'accept'});
 await syncPlans({storage, accountId: 'alice', request: accepting.request});
 const write = accepting.calls.find(call => call.method === 'PUT');
 assert.equal(write.body.version, 5);
 assert.equal(write.body.confirmNew, true);
});

test('an account erased through the remote store refuses a migrated snapshot', async () => {
 const rows = new Map();
 const fetch = async (endpoint, options) => {
  const body = JSON.parse(options.body);
  const current = rows.get(body.p_owner) ?? {revision: 0, state: null};
  if (endpoint.endsWith('/bursyar_document_read')) return Response.json(structuredClone(current));
  if (current.revision !== body.p_revision) return Response.json(false);
  rows.set(body.p_owner, {revision: current.revision + 1, state: structuredClone(body.p_state)});
  return Response.json(true);
 };
 const store = new RemoteDocumentStore({url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'sb_secret_SYNTHETIC_TEST_KEY_ONLY_123456', fetchImpl: fetch});
 const record = recordFor('clarendon');
 assert.equal((await store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record})).ok, true);
 await store.eraseOwner('alice');
 assert.deepEqual(await store.listPlans('alice'), []);
 const stale = await store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
 assert.equal(stale.ok, false);
 assert.equal(stale.code, 'stale');
 const after = new Date().toISOString();
 const fresh = await store.putPlan('alice', 'clarendon', {
  version: 0, requestId: randomUUID(), record: recordFor('clarendon', after, new Date(after))
 });
 assert.equal(fresh.ok, true);
 assert.equal((await store.listPlans('alice')).length, 1);
});

test('edit history is bounded by bytes so the shared snapshot stays under its ceiling', () => {
 const {store, close} = openStore();
 try {
  const owner = store.owner('alice');
  const big = 'x'.repeat(100 * 1024);
  for (let index = 0; index < 20; index += 1) {
   store.db.prepare('INSERT INTO profile_history VALUES(?,?)').run(owner, JSON.stringify({
    updatedAt: new Date().toISOString(), previous: {qualificationInstitution: big}, fields: ['qualificationInstitution']
   }));
  }
  const before = store.db.prepare('SELECT count(*) AS n FROM profile_history WHERE owner=?').get(owner).n;
  assert.equal(before, 20);
  store.updateProfile('alice', {consent: true, values: {qualificationInstitution: 'Kabul University'}});
  const rows = store.db.prepare('SELECT LENGTH(CAST(data AS BLOB)) AS bytes FROM profile_history WHERE owner=?').all(owner);
  const total = rows.reduce((sum, row) => sum + Number(row.bytes), 0);
  assert.ok(total <= 64 * 1024, `history stays inside its byte budget (${total})`);
  assert.ok(rows.length >= 1);
  assert.ok(JSON.stringify(store.snapshot('alice')).length < 1024 * 1024, 'the snapshot stays under the transfer ceiling');
 } finally { close(); }
});

test('the client outbox is bounded by bytes as well as by count', () => {
 const storage = memory();
   const huge = id => buildAssessmentPlan({
  scholarshipId: id,
  sourceUrl: 'https://example.edu/award',
  sourceDigest: 'b'.repeat(64),
  evaluatedAt: new Date().toISOString(),
  summary: 'unknown',
  results: Array.from({length: 30}, (_, index) => ({
   requirementId: 'rule_' + index,
   status: 'unknown',
   reason: 'reviewed_rule_comparison',
   source: {url: 'https://example.edu/award', excerpt: 'x'.repeat(1900)}
  }))
 });
 for (const id of ['award-0', 'award-1', 'award-2']) assert.equal(savePlan(storage, 'alice', huge(id)).ok, true);
 const queued = loadOutbox(storage, 'alice');
 assert.ok(queued.length >= 1 && queued.length < 3, 'the oldest pending write is dropped first');
 assert.ok((storage.raw(outboxStorageKey('alice')) ?? '').length <= MAX_OUTBOX_BYTES);
});
