import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {
 MAX_PLANS, PLAN_STORAGE_PREFIX, clearPlans, legacyPlanStorageKey, loadOutbox, loadPlans, planEntry,
 planStorageKey, removePlan, savePlan, setPlanStep, settleOp
} from '../src/plan-store.js';

const memory = () => {
 const values = new Map();
 return {
  getItem: key => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => { values.set(key, String(value)); },
  removeItem: key => { values.delete(key); },
  size: () => values.size,
  raw: key => values.get(key)
 };
};

const planFor = (scholarshipId, status = 'unknown', evaluatedAt = '2026-11-29T00:00:00.000Z') => buildAssessmentPlan({
 scholarshipId,
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt,
 summary: status === 'met' ? 'met' : 'unknown',
 results: [
  {requirementId: 'degree', status: status === 'met' ? 'met' : 'unknown', reason: status === 'met' ? 'degree_comparison' : 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'Applicants must hold a bachelor degree.'}},
  {requirementId: 'english', status: 'unknown', reason: 'missing_language_test', source: {url: 'https://example.edu/award', excerpt: 'Applicants must have IELTS Academic 6.5 overall.'}}
 ]
});

test('plans round-trip, replace by scholarship and stay ordered by recency', () => {
 const storage = memory();
 const account = 'student-a';
 assert.equal(loadPlans(storage, account).state, 'empty');
 const first = savePlan(storage, account, planFor('one'));
 assert.equal(first.ok, true);
 assert.equal(first.replaced, false);
 assert.equal(savePlan(storage, account, planFor('two')).ok, true);
 const listed = loadPlans(storage, account);
 assert.deepEqual(listed.entries.map(entry => entry.record.plan.scholarshipId), ['two', 'one']);
 const again = savePlan(storage, account, planFor('one', 'met'));
 assert.equal(again.replaced, true);
 assert.deepEqual(loadPlans(storage, account).entries.map(entry => entry.record.plan.scholarshipId), ['one', 'two']);
});

test('a replacement records the previous statuses and digest for reassessment', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one', 'unknown', '2026-11-20T00:00:00.000Z'));
 savePlan(storage, account, planFor('one', 'met', '2026-11-29T00:00:00.000Z'));
 const [entry] = loadPlans(storage, account).entries;
 assert.deepEqual(entry.record.previous.statuses, {degree: 'unknown', english: 'unknown'});
 assert.equal(entry.record.previous.digest, 'a'.repeat(64));
 assert.equal(entry.record.previous.at, '2026-11-20T00:00:00.000Z');
 assert.equal(entry.record.history.some(item => item.kind === 'reassessed'), true);
 // Re-saving the same evaluation does not erase that history.
 savePlan(storage, account, planFor('one', 'met', '2026-11-29T00:00:00.000Z'));
 const [kept] = loadPlans(storage, account).entries;
 assert.deepEqual(kept.record.previous.statuses, {degree: 'unknown', english: 'unknown'});
});

test('another account on the same browser cannot read or overwrite this account', () => {
 const storage = memory();
 savePlan(storage, 'student-a', planFor('one'));
 assert.equal(loadPlans(storage, 'student-b').entries.length, 0);
 savePlan(storage, 'student-b', planFor('two'));
 assert.deepEqual(loadPlans(storage, 'student-a').entries.map(entry => entry.record.plan.scholarshipId), ['one']);
 assert.deepEqual(loadPlans(storage, 'student-b').entries.map(entry => entry.record.plan.scholarshipId), ['two']);
 assert.notEqual(planStorageKey('student-a'), planStorageKey('student-b'));
 assert.equal(planStorageKey('student-a'), PLAN_STORAGE_PREFIX + 'student-a');
 assert.equal(planStorageKey(''), null);
 assert.equal(planStorageKey(null), null);
});

test('malformed stored records are ignored without overwriting them', () => {
 const storage = memory();
 const key = planStorageKey('student-a');
 storage.setItem(key, '{not json');
 assert.deepEqual(loadPlans(storage, 'student-a'), {entries: [], state: 'invalid', migrated: false});
 assert.equal(storage.getItem(key), '{not json');
 storage.setItem(key, JSON.stringify({version: 1, entries: []}));
 assert.deepEqual(loadPlans(storage, 'student-a'), {entries: [], state: 'invalid', migrated: false});
 storage.setItem(key, JSON.stringify({version: 2, entries: [{record: {version: 1}, version: 0}]}));
 assert.equal(loadPlans(storage, 'student-a').entries.length, 0);
});

test('storage that refuses writes reports failure and keeps the account unchanged', () => {
 const broken = {getItem: () => null, setItem: () => { throw Error('quota'); }};
 const saved = savePlan(broken, 'student-a', planFor('one'));
 assert.equal(saved.ok, false);
 assert.equal(loadPlans(broken, 'student-a').state, 'empty');
 assert.equal(savePlan(null, 'student-a', planFor('one')).ok, false);
 assert.equal(loadPlans(null, 'student-a').state, 'unavailable');
});

test('preparation steps persist per plan and only for listed steps', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one'));
 const plan = planEntry(storage, account, 'one').record.plan;
 const [step] = plan.steps;
 assert.equal(setPlanStep(storage, account, 'one', step.id, true).ok, true);
 assert.deepEqual(planEntry(storage, account, 'one').record.done, [step.id]);
 assert.equal(setPlanStep(storage, account, 'one', 'not-a-step', true).ok, false);
 assert.equal(setPlanStep(storage, account, 'two', step.id, true).ok, false);
 assert.equal(setPlanStep(storage, account, 'one', step.id, false).ok, true);
 assert.deepEqual(planEntry(storage, account, 'one').record.done, []);
});

test('removal and clearing affect only the named account', () => {
 const storage = memory();
 savePlan(storage, 'student-a', planFor('one'));
 savePlan(storage, 'student-a', planFor('two'));
 savePlan(storage, 'student-b', planFor('three'));
 const removed = removePlan(storage, 'student-a', 'one');
 assert.equal(removed.removed, true);
 assert.deepEqual(loadPlans(storage, 'student-a').entries.map(entry => entry.record.plan.scholarshipId), ['two']);
 assert.equal(removePlan(storage, 'student-a', 'missing').removed, false);
 assert.equal(clearPlans(storage, 'student-a').ok, true);
 assert.deepEqual(loadPlans(storage, 'student-a').entries, []);
 assert.deepEqual(loadPlans(storage, 'student-b').entries.map(entry => entry.record.plan.scholarshipId), ['three']);
});

test('the store keeps a bounded list by refusing new plans, never by evicting saved ones', () => {
 const storage = memory();
 const results = [];
 for (let index = 0; index < MAX_PLANS + 4; index += 1) results.push(savePlan(storage, 'student-a', planFor('plan-' + index)));
 const {entries} = loadPlans(storage, 'student-a');
 assert.equal(entries.length, MAX_PLANS);
 assert.equal(entries[0].record.plan.scholarshipId, 'plan-' + (MAX_PLANS - 1));
 assert.ok(entries.some(entry => entry.record.plan.scholarshipId === 'plan-0'));
 assert.deepEqual(results.slice(MAX_PLANS).map(result => result.reason), ['capacity', 'capacity', 'capacity', 'capacity']);
});

test('invalid plans are refused whole', () => {
 const storage = memory();
 assert.equal(savePlan(storage, 'student-a', {version: 1, scholarshipId: 'ok'}).ok, false);
 assert.deepEqual(loadPlans(storage, 'student-a').entries, []);
});

test('a version 1 plan is converted once and the old bytes are left in place', () => {
 const storage = memory();
 const plan = planFor('legacy');
 const raw = JSON.stringify({
  version: 1,
  entries: [{plan, done: [plan.steps[0].id], previousStatuses: {degree: 'unknown'}, previousDigest: 'c'.repeat(64), previousAt: '2026-11-01T00:00:00.000Z'}]
 });
 storage.setItem(legacyPlanStorageKey('student-a'), raw);

 const migrated = loadPlans(storage, 'student-a');
 assert.equal(migrated.migrated, true);
 assert.equal(migrated.entries.length, 1);
 assert.deepEqual(migrated.entries[0].record.done, [plan.steps[0].id]);
 assert.deepEqual(migrated.entries[0].record.previous.statuses, {degree: 'unknown'});
 assert.equal(migrated.entries[0].version, 0);
 assert.equal(storage.getItem(legacyPlanStorageKey('student-a')), raw);

 // A second read uses the converted envelope and does not import again.
 const again = loadPlans(storage, 'student-a');
 assert.equal(again.migrated, false);
 assert.equal(again.entries.length, 1);

 // Clearing the plans must not resurrect the legacy entry.
 clearPlans(storage, 'student-a');
 assert.equal(loadPlans(storage, 'student-a').entries.length, 0);
});

test('saving a plan queues exactly one account write per plan', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one'));
 assert.equal(loadOutbox(storage, account).length, 1);
 const [op] = loadOutbox(storage, account);
 assert.equal(op.op, 'put');
 assert.equal(op.id, 'one');
 assert.equal(op.version, 0);
 assert.equal(typeof op.requestId, 'string');
 savePlan(storage, account, planFor('one', 'met'));
 const updated = loadOutbox(storage, account);
 assert.equal(updated.length, 1);
 assert.notEqual(updated[0].requestId, op.requestId);
 assert.equal(updated[0].record.plan.summary, 'met');
 assert.equal(settleOp(storage, account, 'one').length, 0);
});

test('removing a synced plan queues a tombstone; an unsynced one queues a version-0 delete', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one'));
 removePlan(storage, account, 'one');
 // Its upload may already have reached the account with the answer lost, so
 // the deletion is kept for sync to resolve against the account's row.
 assert.deepEqual(loadOutbox(storage, account).map(op => [op.op, op.version]), [['delete', 0]]);
 settleOp(storage, account, 'one');

 // A synced entry carries its account version, so removal must tell the server.
 storage.setItem(planStorageKey(account), JSON.stringify({
  version: 2,
  entries: [{
   record: (() => {
    const plan = planFor('two');
    return {schema: 1, scholarshipId: 'two', plan, done: [], status: 'preparing', statusSetAt: null, deadline: null, notes: [], history: [{id: 'h1', kind: 'assessed', at: plan.evaluatedAt}], conflict: null, createdAt: plan.evaluatedAt, updatedAt: plan.evaluatedAt};
   })(),
   version: 4,
   serverUpdatedAt: '2026-11-29T00:00:00.000Z',
   base: null
  }]
 }));
 const removed = removePlan(storage, account, 'two');
 assert.equal(removed.removed, true);
 const [op] = loadOutbox(storage, account);
 assert.equal(op.op, 'delete');
 assert.equal(op.version, 4);
});
