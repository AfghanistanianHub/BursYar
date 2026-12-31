import test, {afterEach, beforeEach, mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {RemoteDocumentStore} from '../engine/remote-documents.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {createPlanRecord} from '../src/plan-record.js';
import {MAX_ACTIVE_PLANS, MAX_PLANS_BYTES, planRecordBytes} from '../engine/plan-record.js';

// The store stamps and prunes with the current time, while the plans below carry
// fixed dates. Left on the real clock, the deletion watermark (now minus 31 days)
// eventually passes their evaluatedAt and the store rightly refuses them as stale.
// Only Date is controlled, so each test sees the same age on any day it runs.
const NOW = new Date('2026-11-30T12:00:00.000Z');
beforeEach(() => mock.timers.enable({apis: ['Date'], now: NOW}));
afterEach(() => mock.timers.reset());

function openStore() {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-plan-limits-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 return {store, close: () => { store.close(); rmSync(dir, {recursive: true, force: true}); }};
}

const planFor = (scholarshipId) => buildAssessmentPlan({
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

// A plausible maximum: twenty notes at the 1000-character limit.
const largeRecord = (id, now = '2026-11-30T10:00:00.000Z') => ({
 ...createPlanRecord(planFor(id), {now: new Date(now)}),
 notes: Array.from({length: 20}, (_, index) => ({
  id: 'note' + index, text: 'x'.repeat(1000), createdAt: now
 })),
 updatedAt: now
});

const put = (store, id, record, version = 0) => store.putPlan('alice', id, {version, requestId: randomUUID(), record});

test('the plan byte budget refuses a write before the shared snapshot ceiling', () => {
 const {store, close} = openStore();
 try {
  let limitAt = 0;
  for (let index = 0; index < MAX_ACTIVE_PLANS; index += 1) {
   const result = put(store, 'award-' + index, largeRecord('award-' + index));
   if (!result.ok) {
    assert.equal(result.code, 'limit');
    limitAt = index;
    break;
   }
  }
  assert.ok(limitAt > 0 && limitAt < MAX_ACTIVE_PLANS, 'the budget must be reached before the plan-count limit');
  const rows = store.listPlans('alice').filter(row => !row.deleted);
  const bytes = rows.reduce((total, row) => total + planRecordBytes(row.record), 0);
  assert.ok(bytes <= MAX_PLANS_BYTES, 'committed plans stay inside the budget');
  assert.equal(rows.length, limitAt);
 } finally { close(); }
});

test('a tombstone survives recent churn and is pruned only after its retention window', () => {
 const {store, close} = openStore();
 try {
  for (let index = 0; index < 6; index += 1) {
   const created = put(store, 'award-' + index, largeRecord('award-' + index));
   assert.equal(created.ok, true);
  }
  for (let index = 0; index < 3; index += 1) {
   const removed = store.deletePlan('alice', 'award-' + index, {version: 1, requestId: randomUUID()});
   assert.equal(removed.ok, true);
   assert.equal(removed.deleted, true);
  }
  // New plans prune by age, not by count: these tombstones are hours old.
  mock.timers.tick(3 * 60 * 60 * 1000);
  for (let index = 6; index < 9; index += 1) assert.equal(put(store, 'award-' + index, largeRecord('award-' + index)).ok, true);
  const stillKnown = store.listPlans('alice').filter(row => row.deleted).map(row => row.id);
  assert.deepEqual(stillKnown.sort(), ['award-0', 'award-1', 'award-2']);

  // Age the tombstones past the 30-day retention and create one more plan.
  const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
  store.db.prepare('UPDATE plans SET updated_at=? WHERE owner=? AND deleted=1').run(old, store.owner('alice'));
  assert.equal(put(store, 'award-9', largeRecord('award-9')).ok, true);
  assert.equal(store.listPlans('alice').filter(row => row.deleted).length, 0);
 } finally { close(); }
});

function database() {
 const rows = new Map();
 return {rows, async fetch(endpoint, options) {
  const body = JSON.parse(options.body);
  const current = rows.get(body.p_owner) ?? {revision: 0, state: null};
  if (endpoint.endsWith('/bursyar_document_read')) return Response.json(structuredClone(current));
  assert.ok(endpoint.endsWith('/bursyar_document_compare'));
  if (current.revision !== body.p_revision) return Response.json(false);
  rows.set(body.p_owner, {revision: current.revision + 1, state: structuredClone(body.p_state)});
  return Response.json(true);
 }};
}
const remote = db => new RemoteDocumentStore({url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'sb_secret_SYNTHETIC_TEST_KEY_ONLY_123456', fetchImpl: db.fetch.bind(db)});

test('a document upload and a plan write interleaved on one snapshot keep both', async () => {
 const db = database();
 const one = remote(db), two = remote(db);
 const [document] = await Promise.all([
  one.upload('alice', {consent: true, mime: 'text/plain', text: 'SYNTHETIC TEST ONLY\nDegree: bachelor'}),
  two.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: createPlanRecord(planFor('clarendon'), {now: new Date('2026-11-30T10:00:00.000Z')})})
 ]);
 assert.equal(document.authenticity, 'not_verified');
 assert.equal((await one.list('alice')).length, 1);
 assert.equal((await two.listPlans('alice')).length, 1);
 assert.equal((await one.get('alice', document.id)).text, 'SYNTHETIC TEST ONLY\nDegree: bachelor');
});

test('a refused plan write does not burn a snapshot revision', async () => {
 const db = database();
 const store = remote(db);
 const record = createPlanRecord(planFor('clarendon'), {now: new Date('2026-11-30T10:00:00.000Z')});
 const created = await store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
 assert.equal(created.version, 1);
 const owner = [...db.rows.keys()][0];
 const before = db.rows.get(owner).revision;
 const stale = await store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
 assert.equal(stale.ok, false);
 assert.equal(stale.code, 'conflict');
 assert.equal(db.rows.get(owner).revision, before, 'a conflict is not a committed revision');
});

test('the remote plan store forwards the prune watermark', async () => {
 const db = database();
 const store = remote(db);
 await store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record: createPlanRecord(planFor('clarendon'), {now: new Date('2026-11-30T10:00:00.000Z')})});
 const meta = await store.listPlanMeta('alice');
 assert.equal(typeof meta, 'object');
 assert.ok(meta && Object.hasOwn(meta, 'prunedThrough'));
});
