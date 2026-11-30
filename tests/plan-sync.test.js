import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {loadPlans, loadOutbox, planStorageKey, removePlan, savePlan, setPlanStep} from '../src/plan-store.js';
import {syncPlans} from '../src/plan-sync.js';

const memory = () => {
 const values = new Map();
 return {
  getItem: key => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => { values.set(key, String(value)); },
  removeItem: key => { values.delete(key); },
  keys: () => [...values.keys()],
  raw: key => values.get(key)
 };
};

const planFor = (scholarshipId = 'clarendon', evaluatedAt = '2026-11-29T00:00:00.000Z') => buildAssessmentPlan({
 scholarshipId,
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt,
 summary: 'unknown',
 results: [
  {requirementId: 'degree', status: 'unknown', reason: 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}},
  {requirementId: 'english', status: 'unknown', reason: 'missing_language_test', source: {url: 'https://example.edu/award', excerpt: 'IELTS Academic 6.5 overall.'}}
 ]
});

// A stand-in for the deployed /api/plans contract: version compare-and-swap,
// request-id replay, tombstones and per-owner isolation.
function fakeAccount(owner = 'alice') {
 const rows = new Map();
 const seen = new Map();
 let failure = null;
 let version = 0;
 const stamp = () => '2026-11-30T10:00:0' + (version % 10) + '.000Z';
 return {
  rows,
  get version() { return version; },
  fail(code) { failure = code; },
  request: async (path, {method = 'GET', body} = {}) => {
   if (failure) { const code = failure; failure = null; throw Object.assign(Error('unavailable'), {code}); }
   if (path === '/api/plans' && method === 'GET') {
    return {plans: [...rows.entries()].map(([id, row]) => ({id, ...row}))};
   }
   const id = path.split('/').pop();
   assert.equal(path, '/api/plans/' + id);
   if (method === 'PUT') {
    assert.equal(body.record.scholarshipId, id);
    const existing = rows.get(id);
    if (existing && seen.get(body.requestId) === existing.version) {
     return {ok: true, replayed: true, version: existing.version, updatedAt: existing.updatedAt, record: existing.record};
    }
    if ((existing?.version ?? 0) !== body.version) {
     throw Object.assign(Error('conflict'), {code: 'conflictError', current: existing ?? null});
    }
    version += 1;
    const next = {version, updatedAt: stamp(), deleted: false, record: body.record};
    rows.set(id, next);
    seen.set(body.requestId, version);
    return {ok: true, version, updatedAt: next.updatedAt, record: body.record};
   }
   assert.equal(method, 'DELETE');
   const existing = rows.get(id);
   if (!existing) return {ok: true, deleted: false, version: 0};
   if (existing.version !== body.version) throw Object.assign(Error('conflict'), {code: 'conflictError'});
   version += 1;
   rows.set(id, {version, updatedAt: stamp(), deleted: true, record: null});
   return {ok: true, deleted: true, version};
  },
  // The account is shared: any device may read it, but only the owner can.
  other: owner
 };
}

const sync = (storage, account, request) => syncPlans({storage, accountId: account, request});

test('a plan created on one device appears on another and edits return', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 const first = await sync(deviceA, 'alice', account.request);
 assert.equal(first.status, 'synced');
 assert.equal(first.pushed, 1);
 assert.equal(account.rows.get('clarendon').version, 1);

 const second = await sync(deviceB, 'alice', account.request);
 assert.equal(second.status, 'synced');
 assert.equal(second.pulled, 1);
 assert.equal(loadPlans(deviceB, 'alice').entries.length, 1);

 const step = loadPlans(deviceB, 'alice').entries[0].record.plan.steps[0].id;
 setPlanStep(deviceB, 'alice', 'clarendon', step, true);
 assert.equal(loadOutbox(deviceB, 'alice').length, 1);
 await sync(deviceB, 'alice', account.request);
 assert.equal(loadOutbox(deviceB, 'alice').length, 0);
 assert.equal(account.rows.get('clarendon').version, 2);

 await sync(deviceA, 'alice', account.request);
 assert.deepEqual(loadPlans(deviceA, 'alice').entries[0].record.done, [step]);
});

test('concurrent edits merge instead of overwriting each other', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 const steps = loadPlans(deviceA, 'alice').entries[0].record.plan.steps;
 assert.ok(steps.length >= 2);

 // Both devices edit from version 1. A reaches the account first.
 setPlanStep(deviceA, 'alice', 'clarendon', steps[0].id, true);
 await sync(deviceA, 'alice', account.request);
 setPlanStep(deviceB, 'alice', 'clarendon', steps[1].id, true);
 const merged = await sync(deviceB, 'alice', account.request);

 assert.equal(merged.status, 'synced');
 const committed = account.rows.get('clarendon');
 assert.equal(committed.version, 3);
 assert.deepEqual(new Set(committed.record.done), new Set([steps[0].id, steps[1].id]));
 // The local device ends on the committed state, with the ancestor updated.
 const local = loadPlans(deviceB, 'alice').entries[0];
 assert.deepEqual(new Set(local.record.done), new Set([steps[0].id, steps[1].id]));
 assert.equal(local.version, 3);
 assert.equal(local.base.done.length, 2);
});

test('a failed request keeps the operation queued and a retry is idempotent', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 account.fail('requestNetworkError');
 const offline = await sync(device, 'alice', account.request);
 assert.equal(offline.status, 'offline');
 assert.equal(loadOutbox(device, 'alice').length, 1);
 assert.equal(account.rows.size, 0);

 const recovered = await sync(device, 'alice', account.request);
 assert.equal(recovered.status, 'synced');
 assert.equal(account.rows.size, 1);
 assert.equal(loadOutbox(device, 'alice').length, 0);
 // A stale version after a sync is a conflict the client must resolve, never a
 // silent overwrite of the committed plan.
 await assert.rejects(
  account.request('/api/plans/clarendon', {method: 'PUT', body: {version: 0, requestId: 'req-stale-0000', record: loadPlans(device, 'alice').entries[0].record}}),
  error => error.code === 'conflictError'
 );
 assert.equal(account.rows.size, 1);
 assert.equal(account.rows.get('clarendon').version, 1);
});

test('a deletion propagates to another device as a tombstone', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 assert.equal(loadPlans(deviceB, 'alice').entries.length, 1);

 removePlan(deviceA, 'alice', 'clarendon');
 const removed = await sync(deviceA, 'alice', account.request);
 assert.equal(removed.status, 'synced');
 assert.equal(account.rows.get('clarendon').deleted, true);

 const observed = await sync(deviceB, 'alice', account.request);
 // The tombstone is a visible state change even though nothing was fetched.
 assert.equal(observed.dropped, 1);
 assert.equal(loadPlans(deviceB, 'alice').entries.length, 0);
});

test('a stale deletion never destroys a newer edit from another device', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);

 // A edits, so the account moves ahead of B's copy.
 setPlanStep(deviceA, 'alice', 'clarendon', loadPlans(deviceA, 'alice').entries[0].record.plan.steps[0].id, true);
 await sync(deviceA, 'alice', account.request);

 // B deletes with the stale version. The account refuses; B keeps the plan.
 removePlan(deviceB, 'alice', 'clarendon');
 const result = await sync(deviceB, 'alice', account.request);
 assert.equal(result.conflicts, 1);
 assert.equal(account.rows.get('clarendon').deleted, false);
 const kept = loadPlans(deviceB, 'alice').entries;
 assert.equal(kept.length, 1);
 assert.equal(kept[0].record.conflict.field, 'delete');
});

test('account storage that is not deployed leaves the device copy intact', async () => {
 const device = memory();
 savePlan(device, 'alice', planFor());
 const unavailable = async () => { throw Object.assign(Error('no route'), {status: 503, code: 'unavailableError'}); };
 const result = await sync(device, 'alice', unavailable);
 assert.equal(result.status, 'unsupported');
 assert.equal(loadPlans(device, 'alice').entries.length, 1);
 assert.equal(loadOutbox(device, 'alice').length, 1);
});

test('a signed-out account is never written and reports its state', async () => {
 const device = memory();
 const result = await sync(device, '', async () => ({plans: []}));
 assert.equal(result.status, 'signedOut');
 assert.equal(planStorageKey(''), null);
});

test('an expired session keeps the queue and reports that the student must sign in', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 const expired = async () => { throw Object.assign(Error('sign in'), {code: 'signInRequired'}); };
 const result = await sync(device, 'alice', expired);
 assert.equal(result.status, 'signedOut');
 assert.equal(loadOutbox(device, 'alice').length, 1);
 assert.equal(loadPlans(device, 'alice').entries.length, 1);

 const recovered = await sync(device, 'alice', account.request);
 assert.equal(recovered.status, 'synced');
 assert.equal(account.rows.get('clarendon').version, 1);
});

test('a version 1 device plan is uploaded once after migration', async () => {
 const account = fakeAccount();
 const device = memory();
 const plan = planFor();
 const raw = JSON.stringify({version: 1, entries: [{plan, done: [], previousStatuses: {degree: 'unknown'}, previousDigest: 'b'.repeat(64), previousAt: '2026-11-01T00:00:00.000Z'}]});
 device.setItem('bursyar:application-plans:v1:alice', raw);

 const first = await sync(device, 'alice', account.request);
 assert.equal(first.status, 'synced');
 assert.equal(first.pushed, 1);
 assert.equal(account.rows.get('clarendon').version, 1);
 assert.equal(account.rows.get('clarendon').record.done.length, 0);

 // The legacy bytes are still untouched, and a second sync uploads nothing.
 assert.equal(device.getItem('bursyar:application-plans:v1:alice'), raw);
 const second = await sync(device, 'alice', account.request);
 assert.equal(second.pushed, 0);
 assert.equal(account.rows.get('clarendon').version, 1);
});
