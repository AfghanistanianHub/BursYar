import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {evaluateReviewedScholarship} from '../engine/deterministic.js';
import {buildAssessmentPlan, reassess} from '../src/assessment-plan.js';
import {
 addNote, addTask, createPlanRecord, tasksOf, updateTask, withDeadline, withReassessment, withStatus, withStep
} from '../src/plan-record.js';
import {loadPlans, savePlan, updatePlan} from '../src/plan-store.js';

// Journey scenarios BY-JOURNEY-001..004 run through the real document store,
// deterministic evaluator, plan builder and plan store. The text is synthetic
// and no network, OCR, model or account is involved. Where the real product has
// no mechanism for a journey step, the test records that gap by ID.
const NOW = new Date('2026-12-13T09:00:00.000Z');
const SOURCE = 'Horizon Fellowship synthetic source text for journey checks.';

function program(rules) {
 return {
  id: 'horizon',
  title: 'Horizon Fellowship',
  sourceUrl: 'https://journeys.invalid/horizon',
  sourceText: SOURCE,
  sourceDigest: createHash('sha256').update(SOURCE).digest('hex'),
  coverageComplete: true,
  review: {status: 'synthetic_fixture'},
  rules: rules.map(rule => ({sourceExcerpt: SOURCE, ...rule}))
 };
}

const toefl = program([{id: 'english', type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 90, eachSectionMin: 22}]);
const ielts = program([{id: 'english', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 7, eachBandMin: 6}]);
const degreeAndGpa = program([
 {id: 'degree', type: 'minimum_degree', minimum: 'bachelor'},
 {id: 'gpa', type: 'minimum_gpa', gpaMin: 3, scale: 4}
]);

function assess(source, profile, at = NOW) {
 const assessment = evaluateReviewedScholarship(source, profile);
 const plan = buildAssessmentPlan({
  scholarshipId: source.id,
  title: source.title,
  sourceUrl: source.sourceUrl,
  sourceDigest: source.sourceDigest,
  results: assessment.results,
  summary: assessment.summary,
  coverage: assessment.coverage,
  evaluatedAt: at.toISOString()
 });
 return {assessment, plan};
}

function withStore(run) {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-journey-'));
 const store = new DocumentStore(join(dir, 'documents.db'));
 try { return run(store); } finally { store.close(); rmSync(dir, {recursive: true, force: true}); }
}

const upload = (store, text) => store.upload('student', {text: `SYNTHETIC TEST ONLY\n${text}`, mime: 'text/plain', consent: true});
const statusOf = (assessment, id) => assessment.results.find(item => item.requirementId === id);

test('BY-JOURNEY-001: completing a preparation task never changes the requirement; only a new score does', () => withStore(store => {
 const first = upload(store, 'TOEFL iBT: overall=87; listening=22; reading=22; writing=21; speaking=22');
 store.review('student', first.id, {[first.pending[0].id]: {action: 'accept'}});
 const before = assess(toefl, store.profile('student'));
 assert.equal(statusOf(before.assessment, 'english').status, 'not_met');
 assert.equal(statusOf(before.assessment, 'english').reason, 'test_thresholds_not_met');

 const step = before.plan.steps.find(item => item.requirementId === 'english');
 let record = withStep(createPlanRecord(before.plan, {now: NOW}), step.id, true, {now: NOW});
 assert.deepEqual(record.done, [step.id]);

 // Reassessing the same evidence changes nothing, whatever the task state.
 const same = assess(toefl, store.profile('student'));
 assert.equal(withReassessment(record, same.plan, {now: NOW}), record);
 assert.equal(record.plan.requirements.find(item => item.id === 'english').status, 'not_met');

 const retake = upload(store, 'TOEFL iBT: overall=91; listening=23; reading=23; writing=22; speaking=23');
 store.review('student', retake.id, {[retake.pending[0].id]: {action: 'accept'}});
 const after = assess(toefl, store.profile('student'), new Date('2026-12-14T09:00:00.000Z'));
 assert.equal(statusOf(after.assessment, 'english').status, 'met');
 record = withReassessment(record, after.plan, {now: NOW});
 assert.deepEqual(reassess({statuses: record.previous.statuses}, record.plan).improved, ['english']);
 assert.deepEqual(record.done, [step.id], 'the completed step stays recorded');
}));

test('BY-JOURNEY-002: an unreviewed extraction stays Unknown and a confirmed correction decides', () => withStore(store => {
 // The OCR-style line misreads Writing as 5; the student corrects it to 6.
 const doc = upload(store, 'IELTS Academic: overall=6.5; listening=7; reading=7; writing=5; speaking=7\nTest date: 2024-04-18');
 assert.deepEqual(doc.pending.map(claim => claim.field), ['languageTest']);
 assert.deepEqual(store.profile('student'), {});
 const unreviewed = assess(ielts, store.profile('student'));
 assert.equal(statusOf(unreviewed.assessment, 'english').status, 'unknown');
 assert.equal(statusOf(unreviewed.assessment, 'english').reason, 'missing_language_test');

 store.review('student', doc.id, {[doc.pending[0].id]: {
  action: 'correct',
  value: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 6, speaking: 7}}
 }});
 const profile = store.profile('student');
 assert.equal(profile.languageTest.origin, 'user_declared');
 assert.equal(profile.languageTest.reviewStatus, 'corrected_by_user');
 const reassessed = assess(ielts, profile);
 assert.equal(statusOf(reassessed.assessment, 'english').status, 'met');
 const record = withReassessment(createPlanRecord(unreviewed.plan, {now: NOW}), reassessed.plan, {now: NOW});
 assert.deepEqual(record.previous.statuses, {english: 'unknown'});

 // Mission 15 IND-04: a mapped testExpiry is no longer ignored. Without an
 // explicit evaluation clock it fails closed, and an unverified expiry cannot
 // reject the score. Before the mapped expiry, the passing score stays met.
 assert.equal(doc.pending.some(claim => JSON.stringify(claim).includes('2024-04-18')), false);
 store.map('student', doc.id, {fields: [{field: 'testExpiry', value: '2026-04-18', sourceLine: 'Test date: 2024-04-18'}]});
 const withDate = assess(ielts, store.profile('student'));
 assert.equal(statusOf(withDate.assessment, 'english').status, 'unknown');
 assert.equal(statusOf(withDate.assessment, 'english').reason, 'evaluation_clock_unavailable');
 const withClock = evaluateReviewedScholarship(ielts, store.profile('student'), {evaluationNow: '2026-12-13T09:00:00Z'});
 assert.equal(withClock.results[0].status, 'unknown');
 assert.equal(withClock.results[0].reason, 'unverified_test_expiry');
 const beforeExpiry = evaluateReviewedScholarship(ielts, store.profile('student'), {evaluationNow: '2026-04-01T00:00:00Z'});
 assert.equal(beforeExpiry.results[0].status, 'met');
}));

test('BY-JOURNEY-003: a reviewed letter without a GPA leaves GPA Unknown and asks for an academic record', () => withStore(store => {
 const letter = upload(store, 'Enrollment letter\nDegree: bachelor\nThe student is enrolled full time.');
 assert.deepEqual(letter.pending.map(claim => claim.field), ['degree']);
 store.review('student', letter.id, {[letter.pending[0].id]: {action: 'accept'}});
 assert.ok(store.get('student', letter.id).reviewedAt, 'the readable letter is accepted as a document');

 const {assessment, plan} = assess(degreeAndGpa, store.profile('student'));
 assert.equal(statusOf(assessment, 'degree').status, 'met');
 assert.equal(statusOf(assessment, 'gpa').status, 'unknown');
 assert.equal(statusOf(assessment, 'gpa').reason, 'missing_or_unsupported_gpa');
 assert.equal(assessment.summary, 'unknown');
 const barrier = plan.barriers.find(item => item.id === 'gpa');
 assert.equal(barrier.actionCode, 'gather_evidence');
 assert.equal(barrier.evidenceKind, 'academic_record');
}));

test('BY-JOURNEY-004: personal tasks and progress survive reassessment, leaving and reopening the saved plan', () => {
 const unknown = assess(degreeAndGpa, {});
 const values = new Map();
 const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: key => values.delete(key)
 };
 assert.equal(savePlan(storage, 'student', unknown.plan, {now: NOW}).ok, true);
 const step = unknown.plan.steps[0];
 const saved = updatePlan(storage, 'student', 'horizon', (record, at) => {
  let next = withStep(record, step.id, true, {now: at});
  next = addTask(next, {title: 'Portfolio PDF', state: 'in_progress', note: '8 of 12 pages drafted'}, {now: at, id: 'task-portfolio-pdf'});
  next = addTask(next, {title: 'Housing research', state: 'done'}, {now: at, id: 'task-housing-research'});
  next = addNote(next, 'Ask the department about deferral', {now: at});
  next = withStatus(next, 'submitted', {now: at});
  return withDeadline(next, {date: '2027-01-20', source: 'student'}, {now: at});
 }, {now: NOW});
 assert.equal(saved.ok, true);
 const before = loadPlans(storage, 'student').entries[0].record;

 // Reassess a separate requirement (degree becomes met); GPA stays unknown.
 const evidence = {degree: {value: 'bachelor', origin: 'user_declared', verificationStatus: 'not_verified'}};
 const later = new Date('2026-12-14T09:00:00.000Z');
 const reassessed = assess(degreeAndGpa, evidence, later);
 assert.notDeepEqual(reassessed.plan.steps.map(item => item.id), unknown.plan.steps.map(item => item.id), 'the generated actions changed');
 assert.equal(savePlan(storage, 'student', reassessed.plan, {now: later}).ok, true);

 // Leave the plan: the next load reads only what the device persisted.
 const reopenedStorage = {...storage, getItem: key => JSON.parse(JSON.stringify(values.get(key) ?? null))};
 const reopened = loadPlans(reopenedStorage, 'student').entries[0].record;
 assert.deepEqual(tasksOf(reopened).map(task => [task.id, task.title, task.state, task.note]), [
  ['task-portfolio-pdf', 'Portfolio PDF', 'in_progress', '8 of 12 pages drafted'],
  ['task-housing-research', 'Housing research', 'done', '']
 ]);
 assert.deepEqual(reopened.previous.statuses, {degree: 'unknown', gpa: 'unknown'});
 assert.deepEqual(reopened.done, before.done);
 assert.equal(reopened.notes[0].text, 'Ask the department about deferral');
 assert.equal(reopened.status, 'submitted');
 assert.equal(reopened.deadline.date, '2027-01-20');
 assert.equal(reopened.plan.requirements.find(item => item.id === 'degree').status, 'met');

 // Editing progress alone changes no assessment status and supplies no evidence.
 const statuses = record => record.plan.requirements.map(item => [item.id, item.status]);
 const edited = updatePlan(storage, 'student', 'horizon', (record, at) => {
  const next = updateTask(record, 'task-portfolio-pdf', {note: '12 of 12 pages drafted', state: 'done'}, {now: at});
  return updateTask(next, 'task-housing-research', {state: 'open'}, {now: at});
 }, {now: later});
 assert.equal(edited.ok, true);
 const after = loadPlans(storage, 'student').entries[0].record;
 assert.deepEqual(statuses(after), statuses(reopened));
 assert.deepEqual(after.plan, reopened.plan);
 assert.equal(after.plan.summary, 'unknown');
 assert.deepEqual(tasksOf(after).map(task => [task.id, task.state, task.note]), [
  ['task-portfolio-pdf', 'done', '12 of 12 pages drafted'], ['task-housing-research', 'open', '']
 ]);
 // The student's tasks never become a requirement-derived action or step.
 assert.equal(withStep(after, 'task-portfolio-pdf', true, {now: later}), after);
 assert.equal(after.plan.steps.some(item => item.id.startsWith('task-')), false);
});
