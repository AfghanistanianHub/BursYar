// Mission 07 — Evidence-Grounded Eligibility Intelligence V4 verification suite.
// Validates the 30 V4 regression fixtures and Draft 2020-12 schema, enforces
// trilingual/RTL and immutable-unknown invariants, reproducibly documents
// baseline engine behavior (including DEF-V4-01..04 and LIM-V4-01), and
// executably verifies every V4 contract via tests/helpers/v4-reference-evaluator.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import {evaluateReviewedScholarship} from '../engine/deterministic.js';
import {usableProfileFact} from '../engine/eligibility.js';
import {addTask, createPlanRecord, tasksOf, withReassessment} from '../src/plan-record.js';
import {evaluateFixture, KNOWN_STATUS_MISMATCHES} from './helpers/evaluation-adapter.js';
import {correctedFixtureExpectations} from './helpers/v4-fixture-expectations.js';
import {DEFAULT_POLICY_FLAGS, evaluateV4Rule, usableProfileFactV4} from './helpers/v4-reference-evaluator.js';

const v4FixtureUrl = new URL('./fixtures/evaluation/v4-regression-fixtures.json', import.meta.url);
const v4SchemaUrl = new URL('./fixtures/evaluation/v4-regression-fixtures.schema.json', import.meta.url);
const baseFixtureUrl = new URL('./fixtures/evaluation/bursyar-evaluation-cases.json', import.meta.url);

const v4Suite = JSON.parse(readFileSync(v4FixtureUrl, 'utf8'));
const v4Schema = JSON.parse(readFileSync(v4SchemaUrl, 'utf8'));
const baseSuite = JSON.parse(readFileSync(baseFixtureUrl, 'utf8'));

const validateV4 = new Ajv2020({allErrors: true, strict: true}).compile(v4Schema);
const baseById = new Map(baseSuite.cases.map(item => [item.id, item]));
const v4ById = new Map(v4Suite.cases.map(item => [item.id, item]));

const REQUIRED_UNSUPPORTED_CASES = [
 'BY-EVAL-008',
 'BY-EVAL-012',
 'BY-EVAL-013',
 'BY-EVAL-017',
 'BY-EVAL-018',
 'BY-EVAL-019'
];

const CORE_PAIR_DOMAINS = [
 'field_of_study',
 'gre_and_availability',
 'nationality_track_and_experience',
 'passed_unsubmitted_deadline',
 'applicant_specific_rounds',
 'document_authentication',
 'test_validity_window',
 'conditional_admission',
 'exemptions',
 'conflicting_sources',
 'direct_vs_preparatory_pathway'
];

const REQUIRED_DOMAINS = [
 ...CORE_PAIR_DOMAINS,
 'per_section_language_threshold'
];

function syntheticProgram(caseItem) {
 const sourceText = caseItem.ruleContract.sourceExcerpt;
 return {
  id: caseItem.id.toLowerCase(),
  title: caseItem.title,
  sourceUrl: `https://evaluation.invalid/${caseItem.id.toLowerCase()}`,
  sourceText,
  sourceDigest: createHash('sha256').update(sourceText).digest('hex'),
  coverageComplete: true,
  review: {status: 'synthetic_fixture'},
  rules: [caseItem.ruleContract]
 };
}

test('V4 regression fixtures satisfy their Draft 2020-12 schema and reject invalid shapes', () => {
 assert.ok(v4Suite.cases.length >= 60, `expected >= 60 V4 regression cases, got ${v4Suite.cases.length}`);
 assert.equal(validateV4(v4Suite), true, JSON.stringify(validateV4.errors));

 // Preserve all original 30 fixture identities in exact order.
 for (let i = 1; i <= 30; i += 1) {
  const expectedId = `V4-REG-${String(i).padStart(3, '0')}`;
  assert.equal(v4Suite.cases[i - 1].id, expectedId, `original fixture ${expectedId} must remain preserved`);
 }

 const invalidStatus = structuredClone(v4Suite);
 invalidStatus.cases[0].expected.v4DefaultStatus = 'eligible';
 assert.equal(validateV4(invalidStatus), false);

 const weakenedUnknown = structuredClone(v4Suite);
 weakenedUnknown.cases[0].expected.preservesUnknownSemantics = false;
 assert.equal(validateV4(weakenedUnknown), false);

 const nonSynthetic = structuredClone(v4Suite);
 nonSynthetic.cases[0].syntheticOnly = false;
 assert.equal(validateV4(nonSynthetic), false);
});

test('V4 suite covers all 6 unsupported-status cases, all 5 additional domains, all V4-INT-01..08 defects, and adversarial scenarios', () => {
 assert.deepEqual(KNOWN_STATUS_MISMATCHES, REQUIRED_UNSUPPORTED_CASES);

 const coveredSourceRefs = new Set(v4Suite.cases.map(item => item.sourceCaseRef).filter(Boolean));
 for (const caseId of REQUIRED_UNSUPPORTED_CASES) {
  assert.ok(coveredSourceRefs.has(caseId), `missing V4 fixture for ${caseId}`);
  const related = v4Suite.cases.filter(item => item.sourceCaseRef === caseId);
  assert.ok(
   related.some(item => item.kind === 'positive_example') &&
   related.some(item => item.kind === 'counterexample' || item.kind === 'defect_reproduction'),
   `${caseId} requires both positive example and counterexample/defect reproduction`
  );
 }

 const coveredDomains = new Set(v4Suite.cases.map(item => item.domain));
 for (const domain of REQUIRED_DOMAINS) {
  assert.ok(coveredDomains.has(domain), `missing required V4 domain: ${domain}`);
 }

 // Every core domain (all 6 unsupported-case domains + all 5 additional domains) must ship both
 // a positive example and at least one counterexample or defect reproduction.
 for (const domain of CORE_PAIR_DOMAINS) {
  const inDomain = v4Suite.cases.filter(item => item.domain === domain);
  assert.ok(
   inDomain.some(item => item.kind === 'positive_example') &&
   inDomain.some(item => item.kind === 'counterexample' || item.kind === 'defect_reproduction'),
   `${domain} requires both positive_example and counterexample/defect_reproduction`
  );
 }

 // Mission 09 defect and adversarial coverage check (V4-INT-01..08 and ADV-01..14).
 const coveredDefectRefs = new Set(v4Suite.cases.map(item => item.defectRef).filter(Boolean));
 for (let i = 1; i <= 8; i += 1) {
  const defectId = `V4-INT-${String(i).padStart(2, '0')}`;
  assert.ok(coveredDefectRefs.has(defectId), `missing Mission 09 fixture for ${defectId}`);
 }
 for (let i = 1; i <= 14; i += 1) {
  const advId = `ADV-${String(i).padStart(2, '0')}`;
  assert.ok(coveredDefectRefs.has(advId), `missing Mission 09 fixture for ${advId}`);
 }

 // Unique IDs and strict synthetic-only invariant.
 assert.equal(v4ById.size, v4Suite.cases.length);
 for (const item of v4Suite.cases) {
  assert.equal(item.syntheticOnly, true, item.id);
  assert.equal(item.expected.preservesUnknownSemantics, true, item.id);
 }
});

test('every V4 fixture enforces EN (ltr) and Dari/Pashto (rtl) parity with native script', () => {
 const rtlScript = /[\u0600-\u06FF]/u;
 for (const item of v4Suite.cases) {
  assert.equal(item.localized.en.direction, 'ltr', `${item.id} en direction`);
  for (const locale of ['fa', 'ps']) {
   const loc = item.localized[locale];
   assert.equal(loc.direction, 'rtl', `${item.id} ${locale} direction`);
   assert.ok(rtlScript.test(loc.requirementSummary), `${item.id} ${locale} requirementSummary script`);
   assert.ok(rtlScript.test(loc.expectedGuidance), `${item.id} ${locale} expectedGuidance script`);
   assert.ok(rtlScript.test(loc.forbiddenClaim), `${item.id} ${locale} forbiddenClaim script`);
  }
 }
});

test('every V4 fixture matches its corrected baseline engine expectation without altering unknown', () => {
 for (const item of v4Suite.cases) {
  const result = evaluateReviewedScholarship(syntheticProgram(item), item.profileFacts);
  const expected = correctedFixtureExpectations(item);
  assert.equal(
   result.summary,
   expected.baselineEngineStatus,
   `${item.id}: baseline engine status drift (historical ${item.expected.baselineEngineStatus}, corrected ${expected.baselineEngineStatus}, got ${result.summary})`
  );
 }

 // Confirm all 6 known unsupported-status cases still fail closed to unknown on the baseline engine.
 for (const caseId of REQUIRED_UNSUPPORTED_CASES) {
  const baseline = evaluateFixture(baseById.get(caseId), 'en');
  assert.equal(baseline.assessment.summary, 'unknown', `${caseId} must remain unknown on baseline`);
 }
});

test('Phase A safety regressions (DEF-V4-01..03, LIM-V4-01) stay closed after production fixes', () => {
 // DEF-V4-01: explicit unreviewed, missing, illegible or disputed facts fail closed.
 for (const bad of [
  {verificationStatus: 'unreviewed'}, {verificationStatus: 'missing'}, {verificationStatus: 'rejected'},
  {reviewStatus: 'pending'}, {reviewStatus: 'disputed'}, {readability: 'illegible'}, {readability: 'partial'},
  {contradicted: true}, {conflicts: ['second claim']}
 ]) {
  assert.equal(usableProfileFact({degree: {value: 'bachelor', origin: 'document_extracted', ...bad}}, 'degree'), null,
   `DEF-V4-01: ${JSON.stringify(bad)} must be rejected`);
 }
 assert.ok(usableProfileFact({degree: {value: 'bachelor', origin: 'document_extracted', verificationStatus: 'verified', readability: 'clear'}}, 'degree'));

 // DEF-V4-02: an unverified user_declared exemption never satisfies documented_exemption.
 const reg019 = v4ById.get('V4-REG-019');
 const exemptionResult = evaluateReviewedScholarship(syntheticProgram(reg019), reg019.profileFacts);
 assert.equal(exemptionResult.summary, 'unknown', 'DEF-V4-02: self-reported exemption stays unknown');
 const reg020 = v4ById.get('V4-REG-020');
 assert.equal(evaluateReviewedScholarship(syntheticProgram(reg020), reg020.profileFacts).summary, 'met', 'verified exemption remains met');

 // DEF-V4-03: an expired test date fails closed to not_met; a missing date is unknown
 // (V4-REG-016 expired 2024-11-01; V4-REG-023 undated).
 const reg016 = v4ById.get('V4-REG-016');
 const expiredIelts = evaluateReviewedScholarship(syntheticProgram(reg016), reg016.profileFacts);
 assert.equal(expiredIelts.summary, 'not_met', 'DEF-V4-03: expired IELTS is not met');
 assert.equal(expiredIelts.results[0].reason, 'test_score_expired');
 const undated = structuredClone(reg016.profileFacts);
 delete undated.languageTest.value.testDate;
 assert.equal(evaluateReviewedScholarship(syntheticProgram(reg016), undated).summary, 'unknown', 'missing test date is unknown');

 const reg023 = v4ById.get('V4-REG-023');
 assert.equal(evaluateReviewedScholarship(syntheticProgram(reg023), reg023.profileFacts).summary, 'unknown', 'DEF-V4-03: undated IELTS 7.5 stays unknown');

 // LIM-V4-01: reviewed per-section threshold accepts Writing >= 22 with Speaking 21.
 const toeflProgram = {
  id: 'lim-v4-01',
  sourceUrl: 'https://evaluation.invalid/lim-v4-01',
  sourceText: 'TOEFL iBT >= 90 overall with Writing >= 22.',
  sourceDigest: createHash('sha256').update('TOEFL iBT >= 90 overall with Writing >= 22.').digest('hex'),
  coverageComplete: true,
  review: {status: 'synthetic_fixture'},
  rules: [{
   id: 'english',
   type: 'toefl_ibt',
   test: 'TOEFL iBT',
   overallMin: 90,
   sectionMins: {writing: 22},
   sourceExcerpt: 'TOEFL iBT >= 90 overall with Writing >= 22.'
  }]
 };
 const toeflResult = evaluateReviewedScholarship(toeflProgram, {
  languageTest: {
   value: {test: 'TOEFL iBT', overall: 91, sections: {reading: 24, listening: 23, speaking: 21, writing: 23}},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(toeflResult.summary, 'met', 'LIM-V4-01: per-section threshold accepts the applicant');
 const invalidSection = structuredClone(toeflProgram);
 invalidSection.rules[0].sectionMins = {writing: 31};
 assert.equal(evaluateReviewedScholarship(invalidSection, {languageTest: {value: {test: 'TOEFL iBT', overall: 91, sections: {reading: 24, listening: 23, speaking: 21, writing: 23}}, origin: 'issuer_verified', verificationStatus: 'verified'}}).summary, 'unknown', 'invalid threshold fails closed');
});

test('DEF-V4-04 proof: src/plan-record.js already preserves 2/2 unrelated tasks across all 3 reassessment pairs', () => {
 const afterCases = baseSuite.cases.filter(item => item.reassessment?.stage === 'after');
 assert.equal(afterCases.length, 3);

 for (const afterCase of afterCases) {
  const beforeCase = baseById.get(afterCase.reassessment.pairedCaseId);
  const before = evaluateFixture(beforeCase, 'en');
  const after = evaluateFixture(afterCase, 'en');
  const now = new Date(before.plan.evaluatedAt);

  let record = createPlanRecord(before.plan, {now});
  assert.ok(record, `${afterCase.id} record created`);

  // Seed student-owned unrelated prep tasks into record.tasks using addTask.
  const unrelatedTasks = beforeCase.existingPrepPlan.filter(task => task.relatedToRequirement === false);
  assert.ok(unrelatedTasks.length >= 2, `${beforeCase.id} has unrelated tasks`);
  for (const task of unrelatedTasks) {
   const state = task.status === 'completed' ? 'done' : task.status === 'in_progress' ? 'in_progress' : 'open';
   record = addTask(record, {title: task.title, state}, {now, id: task.taskId});
  }

  const updated = withReassessment(record, after.plan, {now: new Date(after.plan.evaluatedAt)});
  const preservedIds = new Set(tasksOf(updated).map(task => task.id));
  for (const expectedId of afterCase.expected.preservedPlanTaskIds) {
   assert.ok(
    preservedIds.has(expectedId),
    `${afterCase.reassessment.pairId}: plan-record.js preserves ${expectedId}`
   );
  }
 }
});

test('V4 reference evaluator satisfies all V4 fixtures in default fail-closed and policy-enabled modes', () => {
 for (const item of v4Suite.cases) {
  const exp = correctedFixtureExpectations(item);

  // 1. Default fail-closed evaluation (no optional policy overrides).
  const defaultRes = evaluateV4Rule(item.ruleContract, item.profileFacts, {
   evaluationNow: item.evaluationNow,
   policyFlags: DEFAULT_POLICY_FLAGS
  });
  assert.equal(
   defaultRes.status,
   exp.v4DefaultStatus,
   `${item.id} default status: expected ${exp.v4DefaultStatus}, got ${defaultRes.status} (${defaultRes.reason})`
  );

  // 2. Policy-enabled evaluation (with fixture's explicit policyFlagsRequiredForTarget).
  const policyRes = evaluateV4Rule(item.ruleContract, item.profileFacts, {
   evaluationNow: item.evaluationNow,
   policyFlags: {...DEFAULT_POLICY_FLAGS, ...(item.policyFlagsRequiredForTarget ?? {})}
  });
  assert.equal(
   policyRes.status,
   exp.v4PolicyEnabledStatus,
   `${item.id} policy-enabled status: expected ${exp.v4PolicyEnabledStatus}, got ${policyRes.status} (${policyRes.reason})`
  );
  assert.equal(
   policyRes.reason,
   exp.v4ReasonCode,
   `${item.id} reason code: expected ${exp.v4ReasonCode}, got ${policyRes.reason}`
  );

  if (exp.conditionality !== undefined) {
   assert.equal(policyRes.conditionality, exp.conditionality, `${item.id} conditionality`);
  }
  if (exp.followUpConditions !== undefined) {
   assert.deepEqual(policyRes.followUpConditions, exp.followUpConditions, `${item.id} followUpConditions`);
  }
  if (exp.windowStatus !== undefined) {
   assert.equal(policyRes.windowStatus, exp.windowStatus, `${item.id} windowStatus`);
  }
  if (exp.submissionComplete !== undefined) {
   assert.equal(policyRes.submissionComplete, exp.submissionComplete, `${item.id} submissionComplete`);
  }
  if (exp.selectedTrackId !== undefined) {
   assert.equal(policyRes.selectedTrackId, exp.selectedTrackId, `${item.id} selectedTrackId`);
  }
  if (exp.selectedRoundId !== undefined) {
   assert.equal(policyRes.selectedRoundId, exp.selectedRoundId, `${item.id} selectedRoundId`);
  }
  if (exp.derivedBenefits !== undefined) {
   assert.deepEqual(policyRes.derivedBenefits, exp.derivedBenefits, `${item.id} derivedBenefits`);
  }
  if (exp.pathwayKind !== undefined) {
   assert.equal(policyRes.pathwayKind, exp.pathwayKind, `${item.id} pathwayKind`);
  }
  if (exp.directStatus !== undefined) {
   assert.equal(policyRes.directStatus, exp.directStatus, `${item.id} directStatus`);
  }
  if (exp.preparatoryStatus !== undefined) {
   assert.equal(policyRes.preparatoryStatus, exp.preparatoryStatus, `${item.id} preparatoryStatus`);
  }
  if (exp.mustSurfaceConflictCount !== undefined) {
   const count = policyRes.conflictingSources?.length ?? policyRes.conflictingEvidenceCount ?? 0;
   assert.equal(count, exp.mustSurfaceConflictCount, `${item.id} mustSurfaceConflictCount`);
  }
 }
});

test('V4 reference evaluator edge cases: provenance gate, per-section TOEFL, interval merging, and offline clock', () => {
 // 1. Hardened provenance gate (fixes DEF-V4-01).
 for (const blockedStatus of ['unreviewed', 'missing', 'pending', 'rejected', 'conflicting', 'disputed']) {
  assert.equal(
   usableProfileFactV4({degree: {value: 'bachelor', origin: 'document_extracted', verificationStatus: blockedStatus}}, 'degree'),
   null,
   `usableProfileFactV4 must reject verificationStatus=${blockedStatus}`
  );
 }
 for (const blockedRead of ['illegible', 'partial']) {
  assert.equal(
   usableProfileFactV4({degree: {value: 'bachelor', origin: 'document_extracted', verificationStatus: 'verified', readability: blockedRead}}, 'degree'),
   null,
   `usableProfileFactV4 must reject readability=${blockedRead}`
  );
 }
 assert.notEqual(
  usableProfileFactV4({targetTrack: {value: 'msc-data-engineering', origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}}, 'targetTrack'),
  null,
  'usableProfileFactV4 allows user-confirmed not_verified self-declared facts when requireVerified is false'
 );

 // 2. LIM-V4-01 counterexample: sectionMins { writing: 22 } rejects W=21 even when Total >= 90.
 const reg024 = v4ById.get('V4-REG-024');
 const toeflFail = evaluateV4Rule(reg024.ruleContract, {
  languageTest: {
   value: {test: 'TOEFL iBT', overall: 91, sections: {reading: 24, listening: 23, speaking: 23, writing: 21}, testDate: '2026-06-04'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(toeflFail.status, 'not_met');
 assert.equal(toeflFail.reason, 'test_thresholds_not_met');

 // 3. work_experience overlapping-interval deduplication + V4-INT-07 completeness guard.
 const overlapRule = {
  id: 'experience',
  type: 'work_experience',
  minimumMonths: 18,
  employmentType: 'full_time',
  fullTimeWeeklyHoursMin: 35,
  postGraduationOnly: false,
  requireVerifiedEmployerLetter: true,
  sourceExcerpt: 'At least 18 months full-time professional experience.'
 };
 const overlapJobs = [
  {role: 'Job A', startDate: '2025-01-01', endDate: '2025-12-31', fullTime: true, weeklyHours: 40, postGraduation: true, employerLetterVerified: true},
  {role: 'Job B', startDate: '2025-03-01', endDate: '2026-02-28', fullTime: true, weeklyHours: 40, postGraduation: true, employerLetterVerified: true}
 ];
 const incompleteOverlapRes = evaluateV4Rule(overlapRule, {
  workExperience: {
   value: overlapJobs,
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(incompleteOverlapRes.status, 'unknown', 'V4-INT-07: incomplete insufficient history stays unknown');
 assert.equal(incompleteOverlapRes.reason, 'incomplete_work_experience_history');

 const completeOverlapRes = evaluateV4Rule(overlapRule, {
  workExperience: {
   value: overlapJobs,
   historyComplete: true,
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(completeOverlapRes.status, 'not_met', 'concurrent 12-month jobs merge to 14 months, not 24');
 assert.equal(completeOverlapRes.reason, 'work_experience_not_met');

 // 4. Pure offline clock guard: missing evaluationNow fails closed to unknown (zero implicit Date.now()).
 const reg012 = v4ById.get('V4-REG-012');
 const noClockRes = evaluateV4Rule(reg012.ruleContract, reg012.profileFacts, {});
 assert.equal(noClockRes.status, 'unknown');
 assert.equal(noClockRes.reason, 'missing_evaluation_clock');
});

