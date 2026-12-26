import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import {addTask, tasksOf, createPlanRecord, withReassessment} from '../src/plan-record.js';
import {reassess} from '../src/assessment-plan.js';
import {loadPlans, saveRecord, savePlan} from '../src/plan-store.js';
import {
 evaluateFixture, KNOWN_STATUS_MISMATCHES, MISMATCH_DIAGNOSIS, UNVERIFIED_BY_CASE
} from './helpers/evaluation-adapter.js';

const fixtureUrl = new URL('./fixtures/evaluation/bursyar-evaluation-cases.json', import.meta.url);
const schemaUrl = new URL('./fixtures/evaluation/bursyar-evaluation-cases.schema.json', import.meta.url);
const suite = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
const schema = JSON.parse(readFileSync(schemaUrl, 'utf8'));
const validateSuite = new Ajv2020({allErrors: true, strict: true}).compile(schema);
const byId = new Map(suite.cases.map(item => [item.id, item]));

test('the 19 evaluation fixtures satisfy their Draft 2020-12 schema', () => {
 assert.equal(suite.cases.length, 19);
 assert.equal(validateSuite(suite), true, JSON.stringify(validateSuite.errors));

 const invalid = structuredClone(suite);
 invalid.cases[0].expected.status = 'eligible';
 assert.equal(validateSuite(invalid), false);
});

test('all canonical English fixtures run against deterministic assessment and plan code', t => {
 const report = [];
 const mismatches = [];

 for (const fixture of suite.cases) {
  const result = evaluateFixture(fixture, 'en');
  const status = result.assessment.summary;
  assert.ok(['met', 'not_met', 'unknown'].includes(status));

  const mismatch = status !== fixture.expected.status;
  if (mismatch) {
   mismatches.push(fixture.id);
   assert.ok(UNVERIFIED_BY_CASE[fixture.id], `${fixture.id} mismatch needs a documented limitation`);
   assert.equal(status, 'unknown', `${fixture.id} must fail closed on unsupported rules`);
  } else {
   assert.equal(status, fixture.expected.status, fixture.id);
  }

  report.push({
   id: fixture.id,
   expected: fixture.expected.status,
   actual: status,
   outcome: mismatch ? 'mismatch / unsupported rule' : 'status matches',
   unverified: UNVERIFIED_BY_CASE[fixture.id] ?? []
  });
  assert.equal(result.plan.summary, result.assessment.summary, `${fixture.id} plan summary`);
 }

 assert.deepEqual(mismatches, KNOWN_STATUS_MISMATCHES);
 t.diagnostic(`Evaluation matrix (locale metadata is not interpreted by this structured evaluator):\n${report
  .map(row => `${row.id} | expected ${row.expected} | actual ${row.actual} | ${row.outcome}`)
  .join('\n')}`);
 t.diagnostic(`Known unsupported-status cases: ${mismatches.join(', ')}`);
});

test('each unsupported-status mismatch is diagnosed and decides only what the engine supports', () => {
 assert.equal(KNOWN_STATUS_MISMATCHES.length, 6);
 for (const id of KNOWN_STATUS_MISMATCHES) {
  const fixture = byId.get(id);
  const diagnosis = MISMATCH_DIAGNOSIS[id];
  assert.ok(diagnosis.classes.length && diagnosis.cause && diagnosis.decision, `${id} diagnosis is complete`);
  assert.ok(!diagnosis.classes.includes('confirmed_defect'), id);
  const {assessment} = evaluateFixture(fixture, 'en');
  for (const result of assessment.results) {
   // Evidence is accepted for supported rules; every other rule fails closed
   // however verified the fixture's evidence is.
   const expected = diagnosis.supported[result.requirementId] ?? 'unknown';
   assert.equal(result.status, expected, `${id} ${result.requirementId}`);
  }
  assert.equal(assessment.summary, 'unknown', id);
  assert.notEqual(assessment.summary, fixture.expected.status, `${id} still differs from its fixture`);
 }
});

test('the adapter consumes the same canonical input for every locale', () => {
 // Persian/Dari and Pashto fixture text is checked for presence only. The
 // evaluator never parses it, so these runs prove nothing about localized input.
 for (const fixture of suite.cases) {
  const english = evaluateFixture(fixture, 'en').assessment;
  for (const locale of ['fa', 'ps']) {
   assert.deepEqual(evaluateFixture(fixture, locale).assessment, english, `${fixture.id} ${locale}`);
  }
 }
});

test('each reassessment pair runs before/after through BursYar plan code', t => {
 const pairs = [];
 const afterCases = suite.cases.filter(fixture => fixture.reassessment?.stage === 'after');
 assert.equal(afterCases.length, 3);

 for (const afterCase of afterCases) {
  const beforeCase = byId.get(afterCase.reassessment.pairedCaseId);
  assert.ok(beforeCase, `${afterCase.id} paired before case exists`);
  assert.equal(beforeCase.reassessment?.pairId, afterCase.reassessment.pairId);
  assert.equal(beforeCase.reassessment?.stage, 'before');

  const before = evaluateFixture(beforeCase, 'en');
  const after = evaluateFixture(afterCase, 'en');
  const delta = reassess(before.assessment, after.plan);
  assert.equal(delta.changed, true, afterCase.reassessment.pairId);
  assert.ok(delta.improved.length > 0, afterCase.reassessment.pairId);

  const now = new Date(before.plan.evaluatedAt);
  let record = createPlanRecord(before.plan, {now});
  for (const task of beforeCase.existingPrepPlan.filter(t => t.relatedToRequirement === false)) {
   const state = task.status === 'completed' ? 'done' : task.status === 'in_progress' ? 'in_progress' : 'open';
   record = addTask(record, {title: task.title, state}, {now, id: task.taskId});
  }
  const seeded = structuredClone(tasksOf(record));
  const updated = withReassessment(record, after.plan, {now: new Date(after.plan.evaluatedAt)});
  assert.deepEqual(
   updated.previous.statuses,
   Object.fromEntries(before.plan.requirements.map(item => [item.id, item.status]))
  );

  const expectedTaskIds = afterCase.expected.preservedPlanTaskIds;
  assert.deepEqual(tasksOf(updated), seeded);
  const visibleTaskIds = new Set(tasksOf(updated).map(task => task.id));
  assert.deepEqual(visibleTaskIds, new Set(expectedTaskIds));
  const preservedTaskIds = expectedTaskIds.filter(id => visibleTaskIds.has(id));
  const values = new Map();
  const storage = {
   getItem: key => values.get(key) ?? null,
   setItem: (key, value) => values.set(key, String(value)),
   removeItem: key => values.delete(key)
  };
  const accountId = `fixture-${afterCase.id}`;
  assert.equal(saveRecord(storage, accountId, record).ok, true);
  assert.equal(savePlan(storage, accountId, after.plan, {now: new Date(after.plan.evaluatedAt)}).ok, true);
  const reopened = loadPlans(storage, accountId).entries[0]?.record;
  assert.ok(reopened, `${afterCase.id} saved plan reopens`);
  assert.deepEqual(tasksOf(reopened), seeded);
  assert.equal(reopened.plan.summary, after.plan.summary, `${afterCase.id} reopened assessment`);
  assert.deepEqual(reopened.previous.statuses, Object.fromEntries(
   before.plan.requirements.map(item => [item.id, item.status])
  ), `${afterCase.id} reopened reassessment history`);
  pairs.push({
   pairId: afterCase.reassessment.pairId,
   beforeId: beforeCase.id,
   afterId: afterCase.id,
   expectedTransition: `${beforeCase.expected.status} -> ${afterCase.expected.status}`,
   actualTransition: `${before.assessment.summary} -> ${after.assessment.summary}`,
   improvedRequirementIds: delta.improved,
   expectedUnrelatedTaskIds: expectedTaskIds,
   representedAfterReassessment: preservedTaskIds,
   savedPlanReopened: !!reopened
  });
 }

 t.diagnostic(`Reassessment pairs:\n${pairs.map(pair =>
  `${pair.pairId} ${pair.beforeId} -> ${pair.afterId} | expected ${pair.expectedTransition} | actual ${pair.actualTransition} | improved ${pair.improvedRequirementIds.join(',')} | unrelated task IDs in actual plan ${pair.representedAfterReassessment.length}/${pair.expectedUnrelatedTaskIds.length}`
 ).join('\n')}`);
});
