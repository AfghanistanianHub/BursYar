// Realistic Afghan applicant situations against the reviewed deterministic
// engine and the application plan. No model call and no network: every rule
// below is a synthetic reviewed programme, clearly marked, and every scenario
// asserts that missing or uncertain evidence stays UNKNOWN instead of becoming
// a failure or an eligibility claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createScholarshipCatalog, evaluateReviewedScholarship} from '../engine/deterministic.js';
import {buildAssessmentPlan, planProgress} from '../src/assessment-plan.js';

const sourceText = [
 'Applicants must hold a bachelor degree.',
 'Applicants must have a minimum GPA of 3.0 on a 4.0 scale.',
 'Applicants must provide transcripts.',
 'Applicants must have IELTS Academic 6.5 overall, with no band below 6.0.'
].join('\n');
const excerpts = sourceText.split('\n');
const program = {
 id: 'synthetic-afghan-scenarios', title: 'Synthetic reviewed programme',
 coverageComplete: true,
 sourceUrl: 'https://example.edu/synthetic-scholarship', sourceText,
 sourceDigest: createHash('sha256').update(sourceText).digest('hex'),
 review: {status: 'approved', sourceVerification: 'official_source_reviewed', reviewedAt: '2026-10-29', expiresAt: '2030-01-01T00:00:00Z'},
 rules: [
  {id: 'degree', type: 'minimum_degree', minimum: 'bachelor', sourceExcerpt: excerpts[0]},
  {id: 'academic', type: 'academic_minimum', minimum: 3.0, scale: 4, sourceExcerpt: excerpts[1]},
  {id: 'transcripts', type: 'document_available', document: 'transcripts', sourceExcerpt: excerpts[2]},
  {id: 'english', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6, sourceExcerpt: excerpts[3]}
 ]
};
// `now` is pinned to the review window so the fixture cannot drift with the clock.
const catalog = createScholarshipCatalog([program], {now: () => Date.parse('2026-11-30')});
const reviewed = catalog.get(program.id);
const fact = (value, extra = {}) => ({value, origin: 'user_declared', reviewStatus: 'confirmed_by_user', ...extra});
const assess = profile => evaluateReviewedScholarship(reviewed, profile);
const statusOf = (result, id) => result.results.find(item => item.requirementId === id).status;
const planFor = profile => buildAssessmentPlan({
 scholarshipId: reviewed.id, title: reviewed.title, sourceUrl: reviewed.sourceUrl,
 sourceDigest: reviewed.sourceDigest, results: assess(profile).results,
 summary: assess(profile).summary, coverage: assess(profile).coverage,
 evaluatedAt: '2026-11-30T00:00:00.000Z'
});

// A student who has everything, used as the control for every variation below.
const complete = {
 degree: fact('bachelor'),
 academicScore: fact({score: 3.4, scale: 4}),
 documents: fact(['transcripts']),
 languageTest: fact({test: 'IELTS Academic', overall: 6.5, bands: {listening: 6.5, reading: 6.5, writing: 6.5, speaking: 6.5}})
};

test('control: a fully evidenced applicant meets every enumerated requirement', () => {
 const result = assess(complete);
 assert.equal(result.summary, 'met');
 assert.equal(result.awardGuaranteed, false);
});

test('incomplete documentation: an unlisted transcript is unknown, never not_met', () => {
 const result = assess({...complete, documents: fact(['recommendation'])});
 assert.equal(statusOf(result, 'transcripts'), 'unknown');
 assert.equal(result.summary, 'unknown');
 const plan = planFor({...complete, documents: fact(['recommendation'])});
 const barrier = plan.barriers.find(item => item.id === 'transcripts');
 assert.equal(barrier.actionCode, 'gather_evidence');
 assert.equal(barrier.evidenceKind, 'academic_record');
 assert.ok(barrier.excerpt.includes('transcripts'));
});

test('transcripts were lost in displacement: no inventory at all stays unknown', () => {
 const {documents, ...rest} = complete;
 const result = assess(rest);
 assert.equal(statusOf(result, 'transcripts'), 'unknown');
 assert.equal(planFor(rest).summary, 'unknown');
});

test('uncertain grading system: a 5-point average against a 4.0 rule is unknown, not a failure', () => {
 const onFive = assess({...complete, academicScore: fact({score: 4.2, scale: 5})});
 assert.equal(statusOf(onFive, 'academic'), 'unknown');
 assert.equal(onFive.summary, 'unknown');
 const plan = planFor({...complete, academicScore: fact({score: 4.2, scale: 5})});
 assert.equal(plan.barriers.find(item => item.id === 'academic').actionCode, 'gather_evidence');
 assert.equal(plan.barriers.find(item => item.id === 'academic').evidenceKind, 'academic_record');
 // A genuine shortfall on the stated scale is a real not-met, with a different action.
 const below = planFor({...complete, academicScore: fact({score: 2.4, scale: 4})});
 assert.equal(below.barriers.find(item => item.id === 'academic').status, 'not_met');
 assert.equal(below.barriers.find(item => item.id === 'academic').actionCode, 'check_stated_minimum');
});

test('interrupted education: a pending or disputed degree cannot establish either outcome', () => {
 for (const extra of [{reviewStatus: 'pending'}, {verificationStatus: 'rejected'}, {contradicted: true}, {conflicts: ['second claim']}]) {
  const result = assess({...complete, degree: fact('bachelor', extra)});
  assert.equal(statusOf(result, 'degree'), 'unknown', JSON.stringify(extra));
  assert.equal(result.summary, 'unknown', JSON.stringify(extra));
 }
});

test('inaccessible language examination: no test and no exemption stays unknown', () => {
 // The local British Council/IDP centre closed and the student has no result yet.
 const {languageTest, ...rest} = complete;
 const result = assess(rest);
 assert.equal(statusOf(result, 'english'), 'unknown');
 assert.equal(result.summary, 'unknown');
 const plan = planFor(rest);
 const barrier = plan.barriers.find(item => item.id === 'english');
 assert.equal(barrier.actionCode, 'gather_evidence');
 assert.equal(barrier.evidenceKind, 'language_test');
 // Missing a certificate never asserts weak English.
 assert.ok(!/weak|poor|fail/i.test(barrier.reason));
});

test('every scenario plan keeps one honest next action and no eligibility claim', () => {
 for (const profile of [
  {...complete, documents: fact([])},
  {...complete, academicScore: fact({score: 4.2, scale: 5})},
  {...complete, degree: fact('bachelor', {reviewStatus: 'pending'})},
  (() => { const {languageTest, ...rest} = complete; return rest; })()
 ]) {
  const plan = planFor(profile);
  assert.equal(plan.requiresHumanReview, true);
  assert.equal(plan.coverage, 'reviewed_enumerated_requirements_only');
  assert.ok(plan.nextAction, 'a barrier must yield a next action');
  assert.equal(plan.barriers[0].id, plan.nextAction);
  assert.ok(plan.barriers.every(barrier => barrier.actionCode && barrier.evidenceKind));
  assert.deepEqual(planProgress(plan, []), {completed: 0, total: plan.barriers.length, complete: false});
 }
});
