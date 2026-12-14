import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTION_PRIORITY, actionFor, buildAssessmentPlan, evidenceFor, isAssessmentPlan, planProgress, reassess, requirementState} from '../src/assessment-plan.js';
import {actionText} from '../src/gap-actions.js';

const source = 'https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants';
const result = (requirementId, status, reason, extra = {}) => ({
 requirementId, status, reason,
 type: extra.type ?? null,
 source: {url: source, excerpt: extra.excerpt ?? 'Quoted source line for ' + requirementId + '.', digest: 'a'.repeat(64)}
});
const evaluated = () => ({
 scholarshipId: 'oxford-clarendon-exclusions',
 title: 'Clarendon Fund scholarships',
 sourceUrl: source,
 sourceDigest: 'a'.repeat(64),
 summary: 'not_met',
 coverage: 'reviewed_enumerated_requirements_only',
 results: [
  result('degree', 'not_met', 'degree_comparison'),
  result('english', 'unknown', 'missing_language_test', {type: 'ielts_academic'}),
  result('exclusion', 'not_met', 'explicit_exclusion_applies'),
  result('ambiguous', 'unknown', 'conflicting_or_ambiguous'),
  result('threshold', 'not_met', 'test_thresholds_not_met'),
  result('gpa', 'not_met', 'gpa_comparison')
 ]
});

test('a plan keeps every requirement and counts the three statuses', () => {
 const plan = buildAssessmentPlan(evaluated(), {now: new Date('2026-11-30T10:00:00Z')});
 assert.ok(isAssessmentPlan(plan));
 assert.equal(plan.requirements.length, 6);
 assert.deepEqual(plan.counts, {total: 6, met: 0, notMet: 4, unknown: 2});
 assert.equal(plan.evaluatedAt, '2026-11-30T10:00:00.000Z');
 assert.equal(plan.enumeratedSummary, 'not_met');
 assert.equal(plan.awardGuaranteed, undefined);
 assert.equal(plan.requiresHumanReview, true);
 // Every barrier keeps the exact quoted line it rests on.
 assert.ok(plan.barriers.every(barrier => barrier.excerpt.startsWith('Quoted source line')));
 assert.ok(plan.barriers.every(barrier => barrier.sourceUrl === source));
});

test('barriers are ordered by what can change the decision first', () => {
 const plan = buildAssessmentPlan(evaluated());
 assert.deepEqual(plan.barriers.map(barrier => barrier.id), ['exclusion', 'degree', 'english', 'ambiguous', 'gpa', 'threshold']);
 assert.deepEqual(plan.barriers.map(barrier => barrier.priority),
  plan.barriers.map(barrier => ACTION_PRIORITY[barrier.actionCode]));
 assert.equal(plan.nextAction, 'exclusion');
 assert.ok(plan.barriers.every((barrier, index) => index === 0 || barrier.priority >= plan.barriers[index - 1].priority));
});

test('every planned action has copy in each supported language', () => {
 for (const language of ['en', 'fa', 'ps']) {
  for (const action of Object.keys(ACTION_PRIORITY)) {
   assert.ok(actionText[language][action], `${language}: ${action}`);
  }
 }
});

test('requirement states preserve failures and distinguish uncertainty without inventing evidence', () => {
 assert.equal(requirementState({status:'met'}), 'match');
 assert.equal(requirementState({status:'not_met', type:'document_available'}), 'not_met');
 assert.equal(requirementState({status:'unknown', reason:'conflicting_or_ambiguous', type:'document_available'}), 'ask_provider');
 assert.equal(requirementState({status:'unknown', type:'document_available'}), 'need_document');
 assert.equal(requirementState({status:'unknown', reason:'missing_or_unsupported_gpa'}), 'needs_review');
 assert.equal(requirementState({status:'unknown', type:'manual_review'}), 'not_assessed');
 assert.equal(requirementState({status:'unknown', reason:'unreviewed_or_unsupported_requirement'}), 'not_assessed');
});

test('met requirements are not barriers and carry no action', () => {
 const plan = buildAssessmentPlan({
  scholarshipId: 'synthetic-reviewed',
  summary: 'met',
  results: [result('degree', 'met', 'degree_comparison')]
 });
 assert.equal(plan.barriers.length, 0);
 assert.equal(plan.nextAction, null);
 assert.equal(plan.steps.length, 0);
 assert.equal(plan.requirements[0].actionCode, null);
 assert.equal(plan.requirements[0].evidenceKind, null);
});

test('the action names the evidence a student needs, without promising a waiver', () => {
 assert.equal(actionFor('missing_language_test', 'unknown'), 'gather_evidence');
 assert.equal(actionFor('missing_or_unsupported_degree', 'unknown'), 'gather_evidence');
 assert.equal(actionFor('unsupported_gpa_scale', 'unknown'), 'clarify_evidence');
 assert.equal(actionFor('unsupported_gpa_scale', 'unknown', 'academic_minimum'), 'clarify_evidence');
 assert.equal(actionFor('explicit_exclusion_applies', 'not_met'), 'review_exclusion');
 assert.equal(actionFor('degree_comparison', 'not_met'), 'check_degree_route');
 assert.equal(actionFor('gpa_comparison', 'not_met'), 'check_stated_minimum');
 assert.equal(actionFor('test_thresholds_not_met', 'not_met'), 'confirm_accepted_tests');
 assert.equal(actionFor('reviewed_rule_comparison', 'unknown', 'any_of'), 'clarify_evidence');
 assert.equal(actionFor('reviewed_rule_comparison', 'unknown', 'document_available'), 'gather_evidence');
 assert.equal(actionFor('anything_else', 'unknown'), 'clarify_evidence');
 assert.equal(actionFor('anything_else', 'met'), null);
 assert.equal(evidenceFor('missing_language_test', null), 'language_test');
 assert.equal(evidenceFor('degree_comparison', null), 'degree_document');
 assert.equal(evidenceFor('unsupported_gpa_scale', null), 'academic_record');
 assert.equal(evidenceFor('explicit_exclusion_applies', null), 'status_document');
 assert.equal(evidenceFor('unreviewed_or_unsupported_requirement', null), 'requirement_confirmation');
});

test('a malformed evaluation fails closed instead of dropping a requirement', () => {
 assert.equal(buildAssessmentPlan(null), null);
 assert.equal(buildAssessmentPlan({scholarshipId: 'bad id!', results: [result('a', 'met', 'x')]}), null);
 assert.equal(buildAssessmentPlan({scholarshipId: 'ok', results: []}), null);
 assert.equal(buildAssessmentPlan({scholarshipId: 'ok', results: [result('a', 'eligible', 'x')]}), null);
 assert.equal(buildAssessmentPlan({scholarshipId: 'ok', results: [result('a', 'met', 'x'), {requirementId: 'b'}]}), null);
 assert.equal(buildAssessmentPlan({scholarshipId: 'ok', results: [{requirementId: 'a', status: 'unknown', source: {url: 'javascript:alert(1)'}}]}).barriers[0].sourceUrl, null);
});

test('a non-https evidence link is dropped rather than rendered', () => {
 const plan = buildAssessmentPlan({
  scholarshipId: 'ok',
  results: [{requirementId: 'a', status: 'unknown', reason: 'missing_language_test', source: {url: 'https://user:pass@example.edu/x', excerpt: 'Line'}}]
 });
 assert.equal(plan.sourceUrl, null);
 assert.equal(plan.barriers[0].sourceUrl, null);
});

test('reassessment reports what changed and never hides a lost requirement', () => {
 const before = {results: [
  {requirementId: 'degree', status: 'unknown'},
  {requirementId: 'english', status: 'met'},
  {requirementId: 'removed', status: 'unknown'}
 ]};
 const after = buildAssessmentPlan({scholarshipId: 'ok', sourceDigest: 'b'.repeat(64), results: [
  result('degree', 'met', 'degree_comparison'),
  result('english', 'not_met', 'test_thresholds_not_met'),
  result('gpa', 'unknown', 'missing_or_unsupported_gpa')
 ]});
 const diff = reassess(before, after);
 assert.deepEqual(diff.improved, ['degree']);
 assert.deepEqual(diff.worsened, ['english']);
 assert.deepEqual(diff.added, ['gpa']);
 assert.deepEqual(diff.removed, ['removed']);
 assert.equal(diff.changed, true);
 assert.equal(diff.sourceChanged, false);
 assert.equal(reassess({results: [{requirementId: 'a', status: 'met'}]}, {results: [{requirementId: 'a', status: 'met'}]}).changed, false);
 const rewritten = reassess({statuses: {a: 'met'}, sourceDigest: 'a'.repeat(64)}, {statuses: {a: 'met'}, sourceDigest: 'b'.repeat(64)});
 assert.equal(rewritten.sourceChanged, true);
 assert.equal(rewritten.changed, false);
});

test('preparation progress counts only the steps the plan lists', () => {
 const plan = buildAssessmentPlan(evaluated());
 assert.equal(plan.steps.length, plan.barriers.length);
 assert.deepEqual(planProgress(plan), {completed: 0, total: 6, complete: false});
 assert.deepEqual(planProgress(plan, [plan.steps[0].id, 'not-a-step']), {completed: 1, total: 6, complete: false});
 assert.deepEqual(planProgress(plan, plan.steps.map(step => step.id)), {completed: 6, total: 6, complete: true});
 assert.deepEqual(planProgress(null, ['x']), {completed: 0, total: 0, complete: false});
});

test('step ids stay stable across a reassessment that keeps the same action', () => {
 const first = buildAssessmentPlan({scholarshipId: 'ok', results: [result('english', 'unknown', 'missing_language_test')]});
 const second = buildAssessmentPlan({scholarshipId: 'ok', results: [result('english', 'unknown', 'missing_language_test')]});
 assert.deepEqual(first.steps, second.steps);
});

test('a requirement moving between unknown and not_met is reported as a change', () => {
 const failed = reassess({results: [{requirementId: 'exclusion', status: 'unknown'}]}, {results: [{requirementId: 'exclusion', status: 'not_met'}]});
 assert.equal(failed.changed, true);
 assert.deepEqual(failed.worsened, ['exclusion']);
 const unsettled = reassess({results: [{requirementId: 'exclusion', status: 'not_met'}]}, {results: [{requirementId: 'exclusion', status: 'unknown'}]});
 assert.equal(unsettled.changed, true);
 assert.deepEqual(unsettled.worsened, ['exclusion']);
});
