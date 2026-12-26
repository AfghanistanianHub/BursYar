import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {buildAssessmentPlan, guidanceSteps} from '../src/assessment-plan.js';
import {createPlanRecord, isPlanRecord, withReassessment, withStep} from '../src/plan-record.js';
import {isPlanRecord as isServerPlanRecord} from '../engine/plan-record.js';
import {DocumentStore} from '../engine/documents.js';

const results = [
 {requirementId: 'degree', status: 'unknown', reason: 'missing_or_unsupported_degree', source: {url: 'https://example.edu/award', excerpt: 'A bachelor degree is required.'}}
];

const actions = [
 {code: 'ask_for_accepted_graduation_evidence', requiredEvidence: 'graduation_certificate_or_written_admissions_response', reassessWhen: 'evidence_received', sourceUrl: 'https://www.nuffic.nl/en/education-systems/afghanistan/', status: 'unknown'},
 {code: 'ask_about_partial_study', requiredEvidence: 'completed_coursework_and_attendance_records', reassessWhen: 'institution_reviews_partial_study', sourceUrl: 'https://www.nuffic.nl/en/education-systems/afghanistan/', status: 'unknown'},
 // A duplicate code must not become a second step.
 {code: 'ask_for_accepted_graduation_evidence', requiredEvidence: 'graduation_certificate_or_written_admissions_response', reassessWhen: 'evidence_received', sourceUrl: 'https://www.nuffic.nl/en/education-systems/afghanistan/', status: 'unknown'}
];

const planWith = (extra = {}) => buildAssessmentPlan({
 scholarshipId: 'clarendon',
 sourceUrl: 'https://example.edu/award',
 sourceDigest: 'a'.repeat(64),
 evaluatedAt: '2026-11-30T10:00:00.000Z',
 summary: 'unknown',
 results,
 qualificationActions: actions,
 ...extra
});

test('reviewed guidance becomes durable plan steps with stable ids and no duplicates', () => {
 const plan = planWith();
 const ids = plan.steps.map(step => step.id);
 assert.deepEqual(ids.filter(id => id.startsWith('qualification:')), [
  'qualification:ask_for_accepted_graduation_evidence',
  'qualification:ask_about_partial_study'
 ]);
 assert.equal(new Set(ids).size, ids.length);
 const graduation = plan.steps.find(step => step.id === 'qualification:ask_for_accepted_graduation_evidence');
 assert.equal(graduation.kind, 'qualification');
 assert.equal(graduation.requirementId, null);
 assert.equal(graduation.requiredEvidence, 'graduation_certificate_or_written_admissions_response');
 assert.equal(graduation.reassessWhen, 'evidence_received');
 assert.equal(graduation.sourceUrl, 'https://www.nuffic.nl/en/education-systems/afghanistan/');
 assert.equal(graduation.condition, 'ask_for_accepted_graduation_evidence|graduation_certificate_or_written_admissions_response|evidence_received');
 assert.equal(plan.guidance.qualification, 2);
 assert.equal(plan.guidance.language, 0);
});

test('language guidance is a namespace of its own and keeps its reviewed source', () => {
 const plan = planWith({
  languageGuidance: {
   barrier: 'language_certificate_missing',
   sourceUrl: undefined,
   source: {url: 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/'},
   requiredEvidence: 'One official result from a single sitting.',
   reassessWhen: 'A usable result is available.'
  }
 });
 const step = plan.steps.find(candidate => candidate.id === 'language:language_certificate_missing');
 assert.ok(step);
 assert.equal(step.kind, 'language');
 assert.equal(step.sourceUrl, 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/');
 assert.equal(plan.guidance.language, 1);
});

test('a step id never accepts free text or an unsafe source', () => {
 const steps = guidanceSteps({
  qualificationActions: [
   {code: 'Bad Code!', requiredEvidence: 'x'},
   {code: 'javascript_url', sourceUrl: 'javascript:alert(1)', requiredEvidence: 'original records'},
   null,
   {requiredEvidence: 'x'}
  ]
 });
 assert.equal(steps.length, 1);
 assert.equal(steps[0].id, 'qualification:javascript_url');
 assert.equal(steps[0].sourceUrl, null);
});

test('identical guidance does not duplicate or reopen a completed step', () => {
 const first = planWith();
 const record = createPlanRecord(first, {now: new Date('2026-11-30T10:00:00.000Z')});
 const done = withStep(record, 'qualification:ask_for_accepted_graduation_evidence', true, {now: new Date('2026-11-30T11:00:00.000Z')});
 assert.ok(done.done.includes('qualification:ask_for_accepted_graduation_evidence'));
 const second = planWith({evaluatedAt: '2026-12-01T09:00:00.000Z'});
 const reassessed = withReassessment(done, second, {now: new Date('2026-12-01T09:00:00.000Z')});
 assert.equal(reassessed.plan.steps.filter(step => step.id === 'qualification:ask_for_accepted_graduation_evidence').length, 1);
 assert.ok(reassessed.done.includes('qualification:ask_for_accepted_graduation_evidence'), 'an unchanged action stays completed');
});

test('a reassessment that changes the required evidence reopens the step and records it', () => {
 const first = planWith();
 const record = createPlanRecord(first, {now: new Date('2026-11-30T10:00:00.000Z')});
 const done = withStep(record, 'qualification:ask_about_partial_study', true, {now: new Date('2026-11-30T11:00:00.000Z')});
 const changed = planWith({
  evaluatedAt: '2026-12-01T09:00:00.000Z',
  qualificationActions: [{
   code: 'ask_about_partial_study',
   requiredEvidence: 'an_institution_letter',
   reassessWhen: 'institution_reviews_partial_study',
   status: 'unknown'
  }]
 });
 const next = withReassessment(done, changed, {now: new Date('2026-12-01T09:00:00.000Z')});
 assert.equal(next.done.includes('qualification:ask_about_partial_study'), false, 'the old tick is not carried over');
 assert.ok(next.plan.steps.some(step => step.condition === 'ask_about_partial_study|an_institution_letter|institution_reviews_partial_study'));
 assert.ok(next.history.some(entry => entry.detail && entry.detail.startsWith('reopened:')));
});

test('resolved guidance disappears and its stale completion is pruned', () => {
 const first = planWith();
 const record = createPlanRecord(first, {now: new Date('2026-11-30T10:00:00.000Z')});
 const done = withStep(record, 'qualification:ask_about_partial_study', true, {now: new Date('2026-11-30T11:00:00.000Z')});
 const resolved = planWith({evaluatedAt: '2026-12-01T09:00:00.000Z', qualificationActions: []});
 const next = withReassessment(done, resolved, {now: new Date('2026-12-01T09:00:00.000Z')});
 assert.equal(next.plan.steps.some(step => step.id === 'qualification:ask_about_partial_study'), false);
 assert.equal(next.done.includes('qualification:ask_about_partial_study'), false);
});

test('a plan carrying guidance steps survives server validation and a storage round-trip', () => {
 const plan = planWith({
  languageGuidance: {barrier: 'language_certificate_missing', sourceUrl: 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/', requiredEvidence: 'One official result.', reassessWhen: 'A usable result is available.'}
 });
 const record = createPlanRecord(plan, {now: new Date('2026-11-30T10:00:00.000Z')});
 assert.equal(isPlanRecord(record), true);
 assert.equal(isServerPlanRecord(record), true, 'the server accepts the namespaced step ids');
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-plan-guidance-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 try {
  const saved = store.putPlan('alice', 'clarendon', {version: 0, requestId: randomUUID(), record});
  assert.equal(saved.ok, true);
  const restored = store.listPlans('alice')[0].record;
  assert.deepEqual(restored.plan.steps, record.plan.steps);
  assert.deepEqual(restored.plan.guidance, {qualification: 2, language: 1});
 } finally { store.close(); rmSync(dir, {recursive: true, force: true}); }
});
