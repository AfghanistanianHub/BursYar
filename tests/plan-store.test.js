import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {
 MAX_PLANS, clearPlans, loadPlans, planEntry, planStorageKey, removePlan, savePlan, setPlanStep
} from '../src/plan-store.js';

const memory = () => {
 const values = new Map();
 return {
  getItem: key => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => { values.set(key, String(value)); },
  removeItem: key => { values.delete(key); },
  size: () => values.size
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
 assert.deepEqual(listed.entries.map(entry => entry.plan.scholarshipId), ['two', 'one']);
 const again = savePlan(storage, account, planFor('one', 'met'));
 assert.equal(again.replaced, true);
 assert.deepEqual(loadPlans(storage, account).entries.map(entry => entry.plan.scholarshipId), ['one', 'two']);
});

test('a replacement records the previous statuses and digest for reassessment', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one', 'unknown', '2026-11-20T00:00:00.000Z'));
 savePlan(storage, account, planFor('one', 'met', '2026-11-29T00:00:00.000Z'));
 const [entry] = loadPlans(storage, account).entries;
 assert.deepEqual(entry.previousStatuses, {degree: 'unknown', english: 'unknown'});
 assert.equal(entry.previousDigest, 'a'.repeat(64));
 assert.equal(entry.previousAt, '2026-11-20T00:00:00.000Z');
 // Re-saving the same evaluation does not erase that history.
 savePlan(storage, account, planFor('one', 'met', '2026-11-29T00:00:00.000Z'));
 const [kept] = loadPlans(storage, account).entries;
 assert.deepEqual(kept.previousStatuses, {degree: 'unknown', english: 'unknown'});
});

test('another account on the same browser cannot read or overwrite this account', () => {
 const storage = memory();
 savePlan(storage, 'student-a', planFor('one'));
 assert.equal(loadPlans(storage, 'student-b').entries.length, 0);
 savePlan(storage, 'student-b', planFor('two'));
 assert.deepEqual(loadPlans(storage, 'student-a').entries.map(entry => entry.plan.scholarshipId), ['one']);
 assert.deepEqual(loadPlans(storage, 'student-b').entries.map(entry => entry.plan.scholarshipId), ['two']);
 assert.notEqual(planStorageKey('student-a'), planStorageKey('student-b'));
 assert.equal(planStorageKey('student-a'), 'bursyar:application-plans:v1:student-a');
 assert.equal(planStorageKey(''), null);
 assert.equal(planStorageKey(null), null);
});

test('malformed stored records are ignored without overwriting them', () => {
 const storage = memory();
 const key = planStorageKey('student-a');
 storage.setItem(key, '{not json');
 assert.deepEqual(loadPlans(storage, 'student-a'), {entries: [], state: 'invalid'});
 assert.equal(storage.getItem(key), '{not json');
 storage.setItem(key, JSON.stringify({version: 2, entries: []}));
 assert.deepEqual(loadPlans(storage, 'student-a'), {entries: [], state: 'invalid'});
 storage.setItem(key, JSON.stringify({version: 1, entries: [{plan: {version: 1}, done: []}]}));
 assert.deepEqual(loadPlans(storage, 'student-a'), {entries: [], state: 'ok'});
});

test('storage that refuses writes reports failure and keeps the account unchanged', () => {
 const broken = {getItem: () => null, setItem: () => { throw Error('quota'); }};
 const saved = savePlan(broken, 'student-a', planFor('one'));
 assert.equal(saved.ok, false);
 // The partition is readable but not writable: reading is honestly empty, and
 // the panel must not pretend a plan exists.
 assert.equal(loadPlans(broken, 'student-a').state, 'empty');
 assert.equal(savePlan(null, 'student-a', planFor('one')).ok, false);
});

test('preparation steps persist per plan and only for listed steps', () => {
 const storage = memory();
 const account = 'student-a';
 savePlan(storage, account, planFor('one'));
 const plan = planEntry(storage, account, 'one').plan;
 const [step] = plan.steps;
 assert.equal(setPlanStep(storage, account, 'one', step.id, true).ok, true);
 assert.deepEqual(planEntry(storage, account, 'one').done, [step.id]);
 assert.equal(setPlanStep(storage, account, 'one', 'not-a-step', true).ok, false);
 assert.equal(setPlanStep(storage, account, 'two', step.id, true).ok, false);
 assert.equal(setPlanStep(storage, account, 'one', step.id, false).ok, true);
 assert.deepEqual(planEntry(storage, account, 'one').done, []);
});

test('removal and clearing affect only the named account', () => {
 const storage = memory();
 savePlan(storage, 'student-a', planFor('one'));
 savePlan(storage, 'student-a', planFor('two'));
 savePlan(storage, 'student-b', planFor('three'));
 const removed = removePlan(storage, 'student-a', 'one');
 assert.equal(removed.removed, true);
 assert.deepEqual(loadPlans(storage, 'student-a').entries.map(entry => entry.plan.scholarshipId), ['two']);
 assert.equal(removePlan(storage, 'student-a', 'missing').removed, false);
 assert.equal(clearPlans(storage, 'student-a').ok, true);
 assert.deepEqual(loadPlans(storage, 'student-a').entries, []);
 assert.deepEqual(loadPlans(storage, 'student-b').entries.map(entry => entry.plan.scholarshipId), ['three']);
});

test('the store keeps a bounded list', () => {
 const storage = memory();
 for (let index = 0; index < MAX_PLANS + 4; index += 1) savePlan(storage, 'student-a', planFor('plan-' + index));
 const {entries} = loadPlans(storage, 'student-a');
 assert.equal(entries.length, MAX_PLANS);
 assert.equal(entries[0].plan.scholarshipId, 'plan-' + (MAX_PLANS + 3));
});

test('invalid plans are refused whole', () => {
 const storage = memory();
 assert.equal(savePlan(storage, 'student-a', {version: 1, scholarshipId: 'ok'}).ok, false);
 assert.deepEqual(loadPlans(storage, 'student-a').entries, []);
});
