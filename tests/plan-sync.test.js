import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {loadPlans, loadOutbox, planStorageKey, removePlan, revivePlan, savePlan, setPlanStep} from '../src/plan-store.js';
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

// --- Student-owned preparation tasks -------------------------------------
import {MAX_RECORD_BYTES, addNote, addTask, createPlanRecord, recordBytes, updateTask, tasksOf, isPlanRecord} from '../src/plan-record.js';
import {mergeTasks, mergeRecords} from '../src/plan-sync.js';
import {updatePlan, applyServerRows, settleOp, MAX_PLANS} from '../src/plan-store.js';
import {fitRecord, withConflict, withDeadline} from '../src/plan-record.js';

const stamp = new Date('2026-11-30T12:00:00.000Z');
const addTo = (storage, account, spec, id) => updatePlan(storage, account, 'clarendon', (record, at) => addTask(record, spec, {now: at, id}), {now: stamp});
const edit = (storage, account, id, patch, at = stamp) => updatePlan(storage, account, 'clarendon', record => updateTask(record, id, patch, {now: at}), {now: at});
const tasksIn = (storage, account) => tasksOf(loadPlans(storage, account).entries[0].record);

test('personal tasks travel through the outbox to the account and to another device', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 addTo(deviceA, 'alice', {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, 'task-portfolio');
 addTo(deviceA, 'alice', {title: 'Housing research', state: 'done'}, 'task-housing');
 assert.equal(loadOutbox(deviceA, 'alice').length, 1, 'one pending write carries the latest state');
 assert.equal(loadOutbox(deviceA, 'alice')[0].record.tasks.length, 2);
 await sync(deviceA, 'alice', account.request);
 assert.deepEqual(account.rows.get('clarendon').record.tasks.map(task => task.id), ['task-portfolio', 'task-housing']);

 await sync(deviceB, 'alice', account.request);
 assert.deepEqual(tasksIn(deviceB, 'alice').map(task => [task.id, task.state, task.note]), [
  ['task-portfolio', 'in_progress', '8 of 12 pages drafted'], ['task-housing', 'done', '']
 ]);
});

test('different task fields edited on two devices both survive; the same field is a recorded conflict', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 addTo(deviceA, 'alice', {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, 'task-portfolio');
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);

 edit(deviceA, 'alice', 'task-portfolio', {note: '10 of 12 pages drafted'});
 await sync(deviceA, 'alice', account.request);
 edit(deviceB, 'alice', 'task-portfolio', {state: 'done'}, new Date('2026-11-30T13:00:00.000Z'));
 await sync(deviceB, 'alice', account.request);
 const [merged] = account.rows.get('clarendon').record.tasks;
 assert.deepEqual([merged.state, merged.note], ['done', '10 of 12 pages drafted']);
 assert.equal(account.rows.get('clarendon').record.conflict, null);

 // Both change the note differently: this device keeps its text and records the account's.
 await sync(deviceA, 'alice', account.request);
 edit(deviceA, 'alice', 'task-portfolio', {note: 'final proofread'});
 await sync(deviceA, 'alice', account.request);
 edit(deviceB, 'alice', 'task-portfolio', {note: 'sent to mentor'}, new Date('2026-11-30T14:00:00.000Z'));
 const result = await sync(deviceB, 'alice', account.request);
 assert.ok(result.conflicts >= 1);
 const final = account.rows.get('clarendon').record;
 assert.equal(final.tasks[0].note, 'sent to mentor');
 assert.equal(final.conflict.field, 'tasks');
 assert.equal(final.conflict.accountValue[0].note, 'final proofread');
});

test('a task added on each device is kept on both; nothing is deleted to merge', () => {
 const task = (id, extra = {}) => ({id, title: id, state: 'open', note: '', createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z', ...extra});
 const base = [task('task-a')];
 const merged = mergeTasks(base, [task('task-a'), task('task-b')], [task('task-a'), task('task-c', {createdAt: '2026-11-30T11:00:00.000Z'})]);
 assert.deepEqual(merged.tasks.map(item => item.id), ['task-a', 'task-b', 'task-c']);
 assert.deepEqual(merged.conflicts, []);
 // A task absent from the other side is never treated as a deletion.
 assert.deepEqual(mergeTasks(base, [task('task-a')], []).tasks.map(item => item.id), ['task-a']);
});

test('an older account or device copy without the tasks field cannot discard personal tasks', async () => {
 const local = addTask(createPlanRecord(planFor(), {now: stamp}), {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, {now: stamp, id: 'task-portfolio'});
 const {tasks: _dropped, ...older} = local;
 assert.equal(isPlanRecord(older), true);
 const withNote = {...older, status: 'submitted', statusSetAt: stamp.toISOString(), updatedAt: '2026-11-30T15:00:00.000Z'};
 const merged = mergeRecords(local, local, withNote, {now: stamp});
 assert.deepEqual(tasksOf(merged.record), tasksOf(local));
 assert.equal(merged.record.status, 'submitted', 'the older copy still contributes what it did change');

 // The device side: an older local copy picks up the account's tasks.
 const adopted = mergeRecords(older, older, local, {now: stamp});
 assert.deepEqual(tasksOf(adopted.record), tasksOf(local));

 // End to end: a device that only has the older copy syncs and receives them.
 const account = fakeAccount();
 const current = memory(), stale = memory();
 savePlan(current, 'alice', planFor());
 addTo(current, 'alice', {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, 'task-portfolio');
 await sync(current, 'alice', account.request);
 savePlan(stale, 'alice', planFor());
 await sync(stale, 'alice', account.request);
 assert.deepEqual(tasksIn(stale, 'alice').map(item => item.id), ['task-portfolio']);
 assert.deepEqual(account.rows.get('clarendon').record.tasks.map(item => item.id), ['task-portfolio']);
});

test('a merge that cannot fit every task is blocked as a capacity problem; neither side is truncated', () => {
 const task = (id, minute) => ({id, title: id, state: 'open', note: '', createdAt: `2026-11-30T10:${String(minute).padStart(2, '0')}:00.000Z`, updatedAt: `2026-11-30T10:${String(minute).padStart(2, '0')}:00.000Z`});
 const mine = Array.from({length: 12}, (_, i) => task(`task-local-${i}`, i));
 const theirs = Array.from({length: 12}, (_, i) => task(`task-remote-${i}`, 20 + i));
 const result = mergeTasks(null, mine, theirs);
 assert.equal(result.overflow, true);
 assert.deepEqual(result.tasks.map(item => item.id), mine.map(item => item.id), 'this device keeps all of its own tasks');
 const base = createPlanRecord(planFor(), {now: stamp});
 const local = {...base, tasks: mine};
 const remote = {...base, tasks: theirs, updatedAt: '2026-11-30T13:00:00.000Z'};
 const blocked = mergeRecords(null, local, remote, {now: stamp});
 assert.equal(blocked.blocked, true);
 assert.equal(blocked.record.conflict.field, 'capacity');
 assert.deepEqual(tasksOf(blocked.record).map(item => item.id), mine.map(item => item.id));
 const record = mergeRecords(null, addTask(createPlanRecord(planFor(), {now: stamp}), {title: 'x'}, {now: stamp, id: 'task-x'}), createPlanRecord(planFor(), {now: stamp}), {now: stamp});
 assert.deepEqual(tasksOf(record.record).map(item => item.id), ['task-x']);
});

test('a merged record that would exceed the account size limit sheds history, never tasks or notes', () => {
 let local = createPlanRecord(planFor(), {now: stamp});
 for (let i = 0; i < 20; i += 1) local = addTask(local, {title: `Task ${i} ${'ب'.repeat(80)}`, note: 'ن'.repeat(300)}, {now: stamp, id: `task-${i}`});
 for (let i = 0; i < 3; i += 1) local = addNote(local, 'م'.repeat(1000), {now: stamp, id: `note-${i}`});
 assert.ok(recordBytes(local) < MAX_RECORD_BYTES - 1000);
 // The account's copy carries a long audit history this device has not seen.
 const longHistory = Array.from({length: 30}, (_, i) => ({id: `remote-${i}`, kind: 'step', at: `2026-11-30T11:${String(i).padStart(2, '0')}:00.000Z`, detail: 'done:' + 'x'.repeat(150)}));
 const remote = {...local, status: 'submitted', statusSetAt: stamp.toISOString(), updatedAt: '2026-11-30T15:00:00.000Z', history: [...local.history, ...longHistory]};
 assert.equal(isPlanRecord(remote), true);
 const merged = mergeRecords(local, local, remote, {now: stamp}).record;
 assert.ok(recordBytes(merged) <= MAX_RECORD_BYTES, `${recordBytes(merged)} bytes`);
 assert.equal(tasksOf(merged).length, 20);
 assert.equal(merged.notes.length, 3);
 assert.equal(merged.status, 'submitted');
 assert.ok(merged.history.length < local.history.length + longHistory.length, 'history was shortened');
});

// Findings from the PR #136 review: each test reproduces one data-loss path.

test('without a merge ancestor, fields this device filled in are kept and the difference is recorded', () => {
 const base = createPlanRecord(planFor(), {now: stamp});
 const local = addNote({...base, status: 'submitted', statusSetAt: stamp.toISOString()}, '8 of 12 pages drafted', {now: stamp, id: 'note-local'});
 const remote = {...withDeadline(base, {date: '2027-01-15', source: 'student'}, {now: stamp}), status: 'admission_confirmed', statusSetAt: '2026-11-30T13:00:00.000Z', updatedAt: '2026-11-30T13:00:00.000Z'};
 const merged = mergeRecords(null, local, remote, {now: stamp});
 assert.equal(merged.record.status, 'submitted', 'the device status is not silently replaced');
 assert.equal(merged.record.statusSetAt, stamp.toISOString());
 assert.deepEqual(merged.record.notes.map(note => note.id), ['note-local']);
 assert.equal(merged.record.deadline?.date, '2027-01-15', 'a field the device never set takes the account value');
 assert.ok(merged.conflicts.some(item => item.field === 'status'));
 assert.equal(merged.record.conflict.field, 'status');
});

test('a notes conflict stores whole note records so taking the account version stays valid', () => {
 const base = createPlanRecord(planFor(), {now: stamp});
 const ancestor = addNote(base, 'shared', {now: stamp, id: 'note-shared'});
 const local = addNote(ancestor, 'mine', {now: stamp, id: 'note-mine'});
 const remote = addNote(ancestor, 'theirs', {now: stamp, id: 'note-theirs'});
 const merged = mergeRecords(ancestor, local, remote, {now: stamp});
 const marker = merged.conflicts.find(item => item.field === 'notes');
 assert.ok(marker);
 assert.ok(marker.accountValue.every(note => typeof note === 'object' && typeof note.id === 'string'));
 assert.equal(isPlanRecord({...merged.record, notes: marker.accountValue}), true);
});

test('a notes union above the limit blocks the upload instead of truncating', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 for (let i = 0; i < 12; i += 1) updatePlan(deviceA, 'alice', 'clarendon', current => addNote(current, `A${i}`, {now: stamp, id: `note-a-${i}`}));
 await sync(deviceA, 'alice', account.request);
 for (let i = 0; i < 12; i += 1) updatePlan(deviceB, 'alice', 'clarendon', current => addNote(current, `B${i}`, {now: stamp, id: `note-b-${i}`}));
 const result = await sync(deviceB, 'alice', account.request);
 assert.equal(result.status, 'partial');
 assert.equal(result.error, 'capacity');
 assert.equal(account.rows.get('clarendon').record.notes.length, 12, 'the account keeps its notes');
 const local = loadPlans(deviceB, 'alice').entries[0].record;
 assert.equal(local.notes.length, 12, 'this device keeps its notes');
 assert.equal(local.conflict.field, 'capacity');
 assert.equal(loadOutbox(deviceB, 'alice').length, 1, 'the write stays queued');
});

test('a local edit made while an upload is in flight is kept and sent next', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 const step = loadPlans(device, 'alice').entries[0].record.plan.steps[0].id;
 let edited = false;
 const request = async (path, init = {}) => {
  if (init.method === 'PUT' && !edited) {
   edited = true;
   // The student ticks a step after the request left but before it returned.
   setPlanStep(device, 'alice', 'clarendon', step, true);
  }
  return account.request(path, init);
 };
 const first = await sync(device, 'alice', request);
 assert.equal(first.status, 'synced');
 const entry = loadPlans(device, 'alice').entries[0];
 assert.deepEqual(entry.record.done, [step], 'the newer edit survives the upload response');
 assert.equal(entry.version, 1);
 const queued = loadOutbox(device, 'alice');
 assert.equal(queued.length, 1);
 assert.equal(queued[0].version, 1, 'the queued edit is rebased onto the uploaded version');
 const second = await sync(device, 'alice', account.request);
 assert.equal(second.status, 'synced');
 assert.deepEqual(account.rows.get('clarendon').record.done, [step]);
 assert.equal(loadOutbox(device, 'alice').length, 0);
});

test('a plan deleted while its first upload is in flight is not resurrected and is deleted on the account', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 let removed = false;
 const request = async (path, init = {}) => {
  if (init.method === 'PUT' && !removed) { removed = true; removePlan(device, 'alice', 'clarendon'); }
  return account.request(path, init);
 };
 await sync(device, 'alice', request);
 assert.equal(loadPlans(device, 'alice').entries.length, 0);
 await sync(device, 'alice', account.request);
 assert.equal(account.rows.get('clarendon').deleted, true);
 assert.equal(loadPlans(device, 'alice').entries.length, 0);
 assert.equal(loadOutbox(device, 'alice').length, 0);
});

test('a plan deleted after an upload whose answer was lost is still deleted on the account', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 // The account commits the upload, but the response never reaches the device.
 const lost = async (path, init = {}) => {
  const result = await account.request(path, init);
  if (init.method === 'PUT') throw Object.assign(Error('lost'), {code: 'requestNetworkError'});
  return result;
 };
 const first = await sync(device, 'alice', lost);
 assert.equal(first.status, 'offline');
 assert.equal(account.rows.get('clarendon').version, 1);
 removePlan(device, 'alice', 'clarendon');
 assert.equal(loadOutbox(device, 'alice')[0].op, 'delete', 'the deletion intent is queued');
 const second = await sync(device, 'alice', account.request);
 assert.equal(second.status, 'synced');
 assert.equal(account.rows.get('clarendon').deleted, true);
 assert.equal(loadPlans(device, 'alice').entries.length, 0);
});

test('a queued deletion is not undone by the account row it has not reached yet', () => {
 const device = memory();
 savePlan(device, 'alice', planFor());
 const record = loadPlans(device, 'alice').entries[0].record;
 // Pretend the plan synced at version 1, then the student deletes it offline.
 applyServerRows(device, 'alice', [{id: 'clarendon', version: 1, updatedAt: '2026-11-30T10:00:00.000Z', deleted: false, record}]);
 settleAll(device, 'alice');
 removePlan(device, 'alice', 'clarendon');
 applyServerRows(device, 'alice', [{id: 'clarendon', version: 1, updatedAt: '2026-11-30T10:00:00.000Z', deleted: false, record}]);
 assert.equal(loadPlans(device, 'alice').entries.length, 0);
});

test('a deleted plan is marked for explicit revival instead of silently re-created', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 // B edits, then A deletes before B syncs.
 const step = loadPlans(deviceB, 'alice').entries[0].record.plan.steps[0].id;
 setPlanStep(deviceB, 'alice', 'clarendon', step, true);
 removePlan(deviceA, 'alice', 'clarendon');
 await sync(deviceA, 'alice', account.request);
 assert.equal(account.rows.get('clarendon').deleted, true);
 const result = await sync(deviceB, 'alice', account.request);
 assert.equal(result.status, 'synced');
 assert.equal(result.stale, 1);
 assert.equal(account.rows.get('clarendon').deleted, true, 'a stale device does not silently recreate a deleted plan');
 const kept = loadPlans(deviceB, 'alice').entries[0];
 assert.equal(kept.record.conflict.field, 'deleted');
 assert.deepEqual(kept.record.done, [step], 'the local work is kept for the student to revive');
 // The explicit action re-creates it with confirmNew and the tombstone version.
 assert.equal(revivePlan(deviceB, 'alice', 'clarendon').ok, true);
 await sync(deviceB, 'alice', account.request);
 const row = account.rows.get('clarendon');
 assert.equal(row.deleted, false);
 assert.deepEqual(row.record.done, [step]);
});

test('a full device refuses a new plan instead of evicting a saved one', () => {
 const device = memory();
 for (let i = 0; i < MAX_PLANS; i += 1) assert.equal(savePlan(device, 'alice', planFor(`award-${i}`, `2026-11-${String(10 + i).padStart(2, '0')}T00:00:00.000Z`)).ok, true);
 const result = savePlan(device, 'alice', planFor('one-too-many', '2026-11-29T00:00:00.000Z'));
 assert.equal(result.ok, false);
 assert.equal(result.reason, 'capacity');
 const ids = loadPlans(device, 'alice').entries.map(entry => entry.record.scholarshipId);
 assert.equal(ids.length, MAX_PLANS);
 assert.ok(ids.includes('award-0'), 'the oldest plan is still there');
 // Re-saving an existing plan still works when the device is full.
 assert.equal(savePlan(device, 'alice', planFor('award-0', '2026-11-30T00:00:00.000Z')).ok, true);
});

test('pulling more plans than fit never evicts a plan with unsent work', () => {
 const device = memory();
 savePlan(device, 'alice', planFor('local-only', '2026-01-01T00:00:00.000Z'));
 const rows = Array.from({length: MAX_PLANS}, (_, i) => {
  const record = createPlanRecord(planFor(`remote-${i}`, `2026-11-${String(10 + i).padStart(2, '0')}T00:00:00.000Z`), {now: stamp});
  return {id: `remote-${i}`, version: 1, updatedAt: '2026-11-30T10:00:00.000Z', deleted: false, record};
 });
 const result = applyServerRows(device, 'alice', rows);
 const ids = result.entries.map(entry => entry.record.scholarshipId);
 assert.equal(ids.length, MAX_PLANS);
 assert.ok(ids.includes('local-only'), 'the unsynced plan is kept');
 assert.equal(result.overflow, 1);
});

test('a deletion conflict whose listing fails stays queued and reports the failure', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 const step = loadPlans(deviceA, 'alice').entries[0].record.plan.steps[0].id;
 setPlanStep(deviceA, 'alice', 'clarendon', step, true);
 await sync(deviceA, 'alice', account.request);
 removePlan(deviceB, 'alice', 'clarendon');
 let lists = 0;
 const flaky = async (path, init = {}) => {
  if (path === '/api/plans' && (init.method ?? 'GET') === 'GET' && ++lists === 2) throw Object.assign(Error('down'), {code: 'requestNetworkError'});
  return account.request(path, init);
 };
 const result = await sync(deviceB, 'alice', flaky);
 assert.equal(result.status, 'offline');
 assert.equal(loadOutbox(deviceB, 'alice').length, 1, 'the deletion is not settled silently');
});

test('a merged record keeps its conflict marker after the retry succeeds', async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 updatePlan(deviceA, 'alice', 'clarendon', current => withDeadline(current, {date: '2027-01-15', source: 'student'}, {now: stamp}));
 await sync(deviceA, 'alice', account.request);
 updatePlan(deviceB, 'alice', 'clarendon', current => withDeadline(current, {date: '2027-02-01', source: 'student'}, {now: stamp}));
 const result = await sync(deviceB, 'alice', account.request);
 assert.equal(result.status, 'synced');
 const local = loadPlans(deviceB, 'alice').entries[0].record;
 assert.equal(local.deadline?.date, '2027-02-01');
 assert.equal(local.conflict?.field, 'deadline', 'the student still sees the decision to review');
});

test('an oversized conflict marker gives up the account copy before any student work', () => {
 let record = createPlanRecord(planFor(), {now: stamp});
 for (let i = 0; i < 15; i += 1) record = addNote(record, 'م'.repeat(900), {now: stamp, id: `note-${i}`});
 const marked = fitRecord(withConflict(record, {field: 'notes', accountValue: record.notes}, {now: stamp}));
 assert.ok(recordBytes(marked) <= MAX_RECORD_BYTES);
 assert.equal(marked.notes.length, record.notes.length);
 assert.equal(marked.conflict.field, 'notes');
 assert.equal(marked.conflict.accountValue, null);
});

function settleAll(storage, accountId) {
 for (const op of loadOutbox(storage, accountId)) settleOp(storage, accountId, op.id);
}

test("a version-0 deletion never removes another device's plan for the same scholarship", async () => {
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceB, 'alice', planFor());
 await sync(deviceB, 'alice', account.request);
 // A creates and deletes the same scholarship offline; its upload never left.
 savePlan(deviceA, 'alice', planFor());
 removePlan(deviceA, 'alice', 'clarendon');
 const result = await sync(deviceA, 'alice', account.request);
 assert.equal(result.status, 'synced');
 const row = account.rows.get('clarendon');
 assert.equal(row.deleted, false, "B's plan is untouched");
 assert.equal(row.version, 1);
 assert.equal(loadOutbox(deviceA, 'alice').length, 0);
});

test('a pull that fits keeps every plan even when some have unsent edits', () => {
 const device = memory();
 const rows = Array.from({length: MAX_PLANS}, (_, i) => {
  const record = createPlanRecord(planFor(`award-${i}`, `2026-11-${String(10 + i).padStart(2, '0')}T00:00:00.000Z`), {now: stamp});
  return {id: `award-${i}`, version: 1, updatedAt: '2026-11-30T10:00:00.000Z', deleted: false, record};
 });
 applyServerRows(device, 'alice', rows);
 const newest = `award-${MAX_PLANS - 1}`;
 const step = loadPlans(device, 'alice').entries.find(entry => entry.record.scholarshipId === newest).record.plan.steps[0].id;
 setPlanStep(device, 'alice', newest, step, true);
 const result = applyServerRows(device, 'alice', rows);
 assert.equal(result.entries.length, MAX_PLANS);
 assert.equal(result.overflow, 0);
});

test('an edit made during a conflicting upload keeps the merged account work on the next sync', async () => {
 const {addNote: note} = await import('../src/plan-record.js');
 const {updatePlan} = await import('../src/plan-store.js');
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 // Another device adds a note to the account copy.
 updatePlan(deviceB, 'alice', 'clarendon', (record, now) => note(record, 'account note', {now, id: 'n-account'}));
 await sync(deviceB, 'alice', account.request);
 // This device edits from the older version, so its first upload conflicts.
 updatePlan(deviceA, 'alice', 'clarendon', (record, now) => note(record, 'first local note', {now, id: 'n-local-1'}));
 let edited = false;
 const request = async (path, init = {}) => {
  if (init.method === 'PUT' && !edited) {
   edited = true;
   // The student adds another note while that first upload is in flight.
   updatePlan(deviceA, 'alice', 'clarendon', (record, now) => note(record, 'second local note', {now, id: 'n-local-2'}));
  }
  return account.request(path, init);
 };
 await sync(deviceA, 'alice', request);
 await sync(deviceA, 'alice', account.request);
 assert.equal(loadOutbox(deviceA, 'alice').length, 0);
 const ids = account.rows.get('clarendon').record.notes.map(n => n.id).sort();
 assert.deepEqual(ids, ['n-account', 'n-local-1', 'n-local-2']);
 const local = loadPlans(deviceA, 'alice').entries[0].record.notes.map(n => n.id).sort();
 assert.deepEqual(local, ids);
});

test('a deletion made during a conflicting upload does not delete account work it never saw', async () => {
 const {addNote: note} = await import('../src/plan-record.js');
 const {updatePlan} = await import('../src/plan-store.js');
 const account = fakeAccount();
 const deviceA = memory(), deviceB = memory();
 savePlan(deviceA, 'alice', planFor());
 await sync(deviceA, 'alice', account.request);
 await sync(deviceB, 'alice', account.request);
 updatePlan(deviceB, 'alice', 'clarendon', (record, now) => note(record, 'account note', {now, id: 'n-account'}));
 await sync(deviceB, 'alice', account.request);
 updatePlan(deviceA, 'alice', 'clarendon', (record, now) => note(record, 'local note', {now, id: 'n-local'}));
 let removed = false;
 const request = async (path, init = {}) => {
  if (init.method === 'PUT' && !removed) { removed = true; removePlan(deviceA, 'alice', 'clarendon'); }
  return account.request(path, init);
 };
 await sync(deviceA, 'alice', request);
 const next = await sync(deviceA, 'alice', account.request);
 const row = account.rows.get('clarendon');
 assert.equal(row.deleted, false, 'the account copy with unseen work is kept');
 assert.ok(row.record.notes.some(n => n.id === 'n-account'));
 assert.equal(next.conflicts, 1);
 const local = loadPlans(deviceA, 'alice').entries[0];
 assert.equal(local.record.conflict?.field, 'delete');
});

test('a deletion made during a plain upload still deletes on the next sync', async () => {
 const account = fakeAccount();
 const device = memory();
 savePlan(device, 'alice', planFor());
 await sync(device, 'alice', account.request);
 const step = loadPlans(device, 'alice').entries[0].record.plan.steps[0].id;
 setPlanStep(device, 'alice', 'clarendon', step, true);
 let removed = false;
 const request = async (path, init = {}) => {
  if (init.method === 'PUT' && !removed) { removed = true; removePlan(device, 'alice', 'clarendon'); }
  return account.request(path, init);
 };
 await sync(device, 'alice', request);
 await sync(device, 'alice', account.request);
 assert.equal(account.rows.get('clarendon').deleted, true);
 assert.equal(loadOutbox(device, 'alice').length, 0);
});
