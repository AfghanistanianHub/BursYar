import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {createPlanRecord} from '../src/plan-record.js';

function openStore() {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-plan-test-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 return {store, close: () => { store.close(); rmSync(dir, {recursive: true, force: true}); }};
}

const planFor = (scholarshipId = 'clarendon') => buildAssessmentPlan({
 scholarshipId,
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt: '2026-11-29T00:00:00.000Z',
 summary: 'unknown',
 results: [
  {requirementId: 'degree', status: 'unknown', reason: 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}},
  {requirementId: 'english', status: 'unknown', reason: 'missing_language_test', source: {url: 'https://example.edu/award', excerpt: 'IELTS Academic 6.5 overall.'}}
 ]
});

const recordFor = (scholarshipId = 'clarendon', now = new Date('2026-11-30T10:00:00.000Z')) => createPlanRecord(planFor(scholarshipId), {now});

test('a plan write is compare-and-swap and a retried request id is idempotent', () => {
 const {store, close} = openStore();
 try {
  const record = recordFor();
  // A recorded preparation step keeps its `requirement:action` id, colon and
  // all; the server must accept the same grammar the engine generates.
  const stored = {...record, done: [record.plan.steps[0].id] };
  assert.match(stored.done[0], /:/);
  const requestId = randomUUID();
  const created = store.putPlan('alice', 'clarendon', {version: 0, requestId, record: stored});
  assert.equal(created.ok, true);
  assert.equal(created.version, 1);

  // The same request id after a lost response must not create a new version.
  const replay = store.putPlan('alice', 'clarendon', {version: 0, requestId, record: stored});
  assert.equal(replay.ok, true);
  assert.equal(replay.replayed, true);
  assert.equal(replay.version, 1);

  // A stale version is a conflict that names the committed version.
  const stale = store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'conflict');
  assert.equal(stale.current.version, 1);

  const updated = {...stored, updatedAt: '2026-11-30T11:00:00.000Z'};
  const next = store.putPlan('alice', 'clarendon', {version: 1, requestId: randomUUID(), record: updated});
  assert.equal(next.ok, true);
  assert.equal(next.version, 2);
  assert.equal(store.listPlans('alice').length, 1);
 } finally { close(); }
});

test('owners are isolated for reads, writes and deletes', () => {
 const {store, close} = openStore();
 try {
  const alice = recordFor();
  store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: alice});
  // The same scholarship id owned by another account is a separate row.
  const bob = recordFor();
  store.putPlan('bob', 'clarendon', {version: 0, requestId: randomUUID(), record: bob});
  assert.equal(store.listPlans('alice').length, 1);
  assert.equal(store.listPlans('bob').length, 1);

  const removed = store.deletePlan('alice', 'clarendon', {version: 1, requestId: randomUUID()});
  assert.equal(removed.ok, true);
  assert.equal(store.exportPlans('alice').length, 0);
  assert.equal(store.exportPlans('bob').length, 1);
 } finally { close(); }
});

test('a deletion is a tombstone that keeps its version and disappears from export', () => {
 const {store, close} = openStore();
 try {
  const record = recordFor();
  store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
  const deleted = store.deletePlan('alice', 'clarendon', {version: 1, requestId: randomUUID()});
  assert.equal(deleted.ok, true);
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.version, 2);
  const rows = store.listPlans('alice');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].deleted, true);
  assert.equal(rows[0].record, null);
  assert.equal(store.exportPlans('alice').length, 0);
  // Deleting again at the stale version is a conflict, not a silent success.
  assert.equal(store.deletePlan('alice', 'clarendon', {version: 1, requestId: randomUUID()}).ok, false);
 } finally { close(); }
});

test('the active plan limit refuses the thirteenth plan without dropping one', () => {
 const {store, close} = openStore();
 try {
  for (let index = 0; index < 12; index += 1) {
   const id = 'plan-' + index;
   assert.equal(store.putPlan('alice', id, {version: 0, requestId: randomUUID(), record: recordFor(id)}).ok, true);
  }
  const overflow = store.putPlan('alice', 'plan-12', {version: 0, requestId: randomUUID(), record: recordFor('plan-12')});
  assert.equal(overflow.ok, false);
  assert.equal(overflow.code, 'limit');
  assert.equal(store.exportPlans('alice').length, 12);
 } finally { close(); }
});

test('a malformed record, status or deadline is refused before storage', () => {
 const {store, close} = openStore();
 try {
  const record = recordFor();
  const send = input => store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: input});
  assert.throws(() => send({...record, status: 'accepted'}), error => error.status === 400);
  assert.throws(() => send({...record, deadline: {date: '2026-02-30', source: 'student', sourceUrl: null, recordedAt: '2026-11-30T10:00:00.000Z'}}), error => error.status === 400);
  assert.throws(() => send({...record, deadline: {date: '2027-01-01', source: 'ai', sourceUrl: null, recordedAt: '2026-11-30T10:00:00.000Z'}}), error => error.status === 400);
  assert.throws(() => send({...record, notes: [{id: 'n1', text: 'x'.repeat(1001), createdAt: '2026-11-30T10:00:00.000Z'}]}), error => error.status === 400);
  assert.throws(() => send({...record, scholarshipId: 'other'}), error => error.status === 400);
  assert.throws(() => store.putPlan('alice', 'bad id!', {version: 0, requestId: randomUUID(), record}), error => error.status === 404);
  assert.throws(() => store.putPlan('alice', 'clarendon', {version: 0, requestId: 'not-a-uuid', record}), error => error.status === 400);
  assert.equal(store.listPlans('alice').length, 0);
 } finally { close(); }
});

test('erasing the account removes plans with the documents', () => {
 const {store, close} = openStore();
 try {
  store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: recordFor()});
  store.eraseOwner('alice');
  assert.deepEqual(store.exportPlans('alice'), []);
  assert.deepEqual(store.listPlans('alice'), []);
  const exported = store.export('alice');
  assert.deepEqual(exported, {profile: {}, documents: [], plans: [], issuerAuthenticated: false});
 } finally { close(); }
});

test('plan routes require a signed-in owner and reject guardian scope', async () => {
 const {store, close} = openStore();
 const server = createInferenceServer({
  documents: store,
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}}),
  projectId: 'demo-bursyar', origin: 'http://localhost', quota: {reserve() { throw Error('unused'); }}, infer: async () => { throw Error('no model'); }
 });
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const base = `http://127.0.0.1:${server.address().port}`;
 const request = (path, method = 'GET', body, token = 'alice') => fetch(base + path, {
  method,
  headers: {origin: 'http://localhost', ...(token ? {authorization: `Bearer ${token}`} : {}), 'content-type': 'application/json'},
  ...(body !== undefined ? {body: JSON.stringify(body)} : {})
 });
 try {
  assert.equal((await request('/api/plans', 'GET', undefined, null)).status, 401);
  const capabilities = await (await request('/api/me')).json();
  assert.equal(capabilities.capabilities.plans, true);
  assert.equal((await request('/api/family/child/plans')).status, 403);

  const record = recordFor();
  const created = await request('/api/plans/clarendon', 'PUT', {version: 0, requestId: randomUUID(), record});
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  assert.equal(createdBody.ok, true);
  assert.equal(createdBody.version, 1);

  const listed = await (await request('/api/plans')).json();
  assert.equal(listed.plans.length, 1);
  assert.equal((await request('/api/plans/clarendon', 'GET')).status, 404);

  // A stale version is 409 with the committed row, never a silent overwrite.
  const conflict = await request('/api/plans/clarendon', 'PUT', {version: 0, requestId: randomUUID(), record});
  assert.equal(conflict.status, 409);
  const conflictBody = await conflict.json();
  assert.equal(conflictBody.current.version, 1);

  // A malformed body is a client error, not a service fault.
  assert.equal((await request('/api/plans/clarendon', 'PUT', {version: 1, requestId: randomUUID(), record: {...record, status: 'accepted'}})).status, 400);
  // Anonymous writes never reach storage.
  assert.equal((await request('/api/plans/clarendon', 'PUT', {version: 1, requestId: randomUUID(), record}, null)).status, 401);

  const exported = await (await request('/api/export')).json();
  assert.equal(exported.plans.length, 1);
  assert.equal(exported.plans[0].scholarshipId, 'clarendon');

  const removed = await request('/api/plans/clarendon', 'DELETE', {version: 1, requestId: randomUUID()});
  assert.equal(removed.status, 200);
  assert.equal((await (await request('/api/plans')).json()).plans[0].deleted, true);

  assert.equal((await request('/api/erase', 'DELETE')).status, 200);
  assert.equal((await (await request('/api/plans')).json()).plans.length, 0);
  assert.equal((await (await request('/api/export')).json()).plans.length, 0);
 } finally {
  await new Promise(resolve => server.close(resolve));
  close();
 }
});

test('personal tasks are validated, stored and not discarded by an older client write', () => {
 const {store, close} = openStore();
 try {
  const record = recordFor();
  const tasks = [
   {id: 'task-portfolio', title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted', createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z'},
   {id: 'task-housing', title: 'Housing research', state: 'done', note: '', createdAt: '2026-11-30T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z'}
  ];
  const send = (input, version = 0) => store.putPlan('alice', 'clarendon', {version, requestId: randomUUID(), record: input});
  for (const bad of [
   [{...tasks[0], state: 'blocked'}], [{...tasks[0], id: 'step:with-colon'}], [{...tasks[0], title: ''}], [{...tasks[0], note: 'x'.repeat(301)}],
   [tasks[0], tasks[0]], Array.from({length: 21}, (_, i) => ({...tasks[0], id: `task-${i}`})), 'not a list'
  ]) assert.throws(() => send({...record, tasks: bad}), error => error.status === 400);
  assert.equal(store.listPlans('alice').length, 0);

  const created = send({...record, tasks});
  assert.equal(created.ok, true);
  // A client that predates tasks writes the record without the field.
  const older = send({...record, status: 'submitted', statusSetAt: '2026-11-30T12:00:00.000Z'}, 1);
  assert.equal(older.ok, true);
  assert.deepEqual(older.record.tasks.map(task => task.id), ['task-portfolio', 'task-housing']);
  assert.deepEqual(store.listPlans('alice')[0].record.tasks, tasks);
  assert.equal(store.listPlans('alice')[0].record.status, 'submitted');
  // An explicit empty list is how a current client removes them.
  assert.deepEqual(send({...record, tasks: []}, 2).record.tasks, []);
 } finally { close(); }
});

test('an older client write that would overflow once tasks are restored sheds history, not tasks', () => {
 const {store, close} = openStore();
 try {
  const base = recordFor();
  const at = '2026-11-30T10:00:00.000Z';
  const tasks = Array.from({length: 20}, (_, i) => ({id: `task-${i}`, title: 'ب'.repeat(100), state: 'open', note: 'ن'.repeat(300), createdAt: at, updatedAt: at}));
  const notes = Array.from({length: 3}, (_, i) => ({id: `n${i}`, text: 'م'.repeat(1000), createdAt: at}));
  const history = Array.from({length: 40}, (_, i) => ({id: `h${i}`, kind: 'step', at, detail: 'done:' + 'x'.repeat(150)}));
  const withTasks = {...base, tasks, notes, history: history.slice(0, 2)};
  assert.equal(store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: withTasks}).ok, true);
  // The older client's own record is valid and under the limit without tasks.
  const older = {...base, notes, history};
  assert.ok(Buffer.byteLength(JSON.stringify(older)) < 32768);
  const result = store.putPlan('alice', 'clarendon', {version: 1, requestId: randomUUID(), record: older});
  assert.equal(result.ok, true);
  assert.equal(result.record.tasks.length, 20);
  assert.equal(result.record.notes.length, 3);
  assert.ok(Buffer.byteLength(JSON.stringify(result.record)) <= 32768);
  assert.ok(result.record.history.length < 40, 'only history was shortened');
 } finally { close(); }
});
