// Mission 09 — Adversarial Eligibility Intelligence V4 Hardening regression suite.
// Directly reproduces V4-INT-01..V4-INT-08 and all 14 additional adversarial
// scenarios against tests/helpers/v4-reference-evaluator.js without touching
// production engine/ or src/ modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_POLICY_FLAGS, evaluateV4Rule, usableProfileFactV4} from './helpers/v4-reference-evaluator.js';

const NOW = '2026-12-12T12:00:00Z';

// ---------------------------------------------------------------------------
// Mandatory Defects: V4-INT-01 through V4-INT-08
// ---------------------------------------------------------------------------

test('V4-INT-01: incomplete applicant cohort must return unknown, never not_met', () => {
 const roundsRule = {
  id: 'intake_window',
  type: 'application_rounds',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Round 2 (Non-EU & Full-Scholarship): 2027-02-15. Round 3 (EU/Domestic self-funded): 2027-05-01.',
  rounds: [
   {roundId: 'round_2', cutoff: '2027-02-15T23:59:00Z', cohort: {residencyGroups: ['non_eu', 'eu'], fundingTypes: ['full_scholarship', 'self_funded']}},
   {roundId: 'round_3', cutoff: '2027-05-01T23:59:00Z', cohort: {residencyGroups: ['eu_domestic'], fundingTypes: ['self_funded']}}
  ]
 };

 // Empty cohort object
 const emptyCohortRes = evaluateV4Rule(roundsRule, {
  applicantCohort: {value: {}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'},
  applicationSubmission: {value: {state: 'not_submitted', submittedAt: null}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}
 }, {evaluationNow: NOW});
 assert.equal(emptyCohortRes.status, 'unknown', `expected unknown for empty cohort, got ${emptyCohortRes.status} (${emptyCohortRes.reason})`);
 assert.equal(emptyCohortRes.reason, 'incomplete_applicant_cohort');

 // Partial cohort (residencyGroup present, fundingSought omitted)
 const partialCohortRes = evaluateV4Rule(roundsRule, {
  applicantCohort: {value: {residencyGroup: 'non_eu'}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}
 }, {evaluationNow: NOW});
 assert.equal(partialCohortRes.status, 'unknown', `expected unknown for partial cohort, got ${partialCohortRes.status} (${partialCohortRes.reason})`);
 assert.equal(partialCohortRes.reason, 'incomplete_applicant_cohort');
});

test('V4-INT-02: submission receipts must bind to scholarship, programme, and application cycle', () => {
 const programmeRule = {
  id: 'deadline',
  type: 'deadline',
  submissionProgrammeId: 'PROG-A',
  scholarshipId: 'SCH-A',
  applicationCycle: '2027-2028',
  deadline: '2026-12-20T23:59:00Z',
  deadlinePrecision: 'minute',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Programme A (SCH-A, 2027-2028 cycle) deadline: 2026-12-20 23:59 UTC.'
 };

 // Legacy receipt explicitly bound to Programme B must not yield met for Programme A
 const wrongLegacyProg = evaluateV4Rule(programmeRule, {
  applicationSubmitted: {
   value: '2026-12-10T10:00:00Z',
   programmeId: 'PROG-B',
   scholarshipId: 'SCH-A',
   applicationCycle: '2027-2028',
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(wrongLegacyProg.status, 'unknown');
 assert.equal(wrongLegacyProg.reason, 'submission_binding_mismatch');

 // New receipt bound to wrong scholarship must not yield met
 const wrongScholarship = evaluateV4Rule(programmeRule, {
  applicationSubmission: {
   value: {
    state: 'submitted',
    submittedAt: '2026-12-10T10:00:00Z',
    programmeId: 'PROG-A',
    scholarshipId: 'SCH-OTHER',
    applicationCycle: '2027-2028'
   },
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(wrongScholarship.status, 'unknown');
 assert.equal(wrongScholarship.reason, 'submission_binding_mismatch');

 // New receipt bound to prior application cycle must not yield met
 const wrongCycle = evaluateV4Rule(programmeRule, {
  applicationSubmission: {
   value: {
    state: 'submitted',
    submittedAt: '2026-12-10T10:00:00Z',
    programmeId: 'PROG-A',
    scholarshipId: 'SCH-A',
    applicationCycle: '2026-2027'
   },
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(wrongCycle.status, 'unknown');
 assert.equal(wrongCycle.reason, 'submission_binding_mismatch');

 // Correctly bound receipt returns met
 const matchingReceipt = evaluateV4Rule(programmeRule, {
  applicationSubmission: {
   value: {
    state: 'submitted',
    submittedAt: '2026-12-10T10:00:00Z',
    programmeId: 'PROG-A',
    scholarshipId: 'SCH-A',
    applicationCycle: '2027-2028'
   },
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(matchingReceipt.status, 'met');
 assert.equal(matchingReceipt.reason, 'submitted_before_deadline');
});

test('V4-INT-03: invalid TOEFL/IELTS threshold maps and unsupported score scales fail closed', () => {
 const validToeflProfile = {
  languageTest: {
   value: {test: 'TOEFL iBT', overall: 100, sections: {reading: 26, listening: 25, speaking: 24, writing: 25}},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 };

 // Out-of-range section minimum (writing: 99 on 0-30 scale)
 const outOfRangeSection = evaluateV4Rule({
  id: 'english',
  type: 'toefl_ibt',
  test: 'TOEFL iBT',
  overallMin: 90,
  eachSectionMin: 20,
  sectionMins: {writing: 99},
  sourceExcerpt: 'TOEFL iBT >= 90.'
 }, validToeflProfile);
 assert.equal(outOfRangeSection.status, 'unknown');
 assert.equal(outOfRangeSection.reason, 'invalid_test_threshold_rule');

 // Malformed threshold map (array / unknown key / string value)
 const unknownKeyMap = evaluateV4Rule({
  id: 'english',
  type: 'toefl_ibt',
  test: 'TOEFL iBT',
  overallMin: 90,
  eachSectionMin: 20,
  sectionMins: {essay: 22},
  sourceExcerpt: 'TOEFL iBT >= 90.'
 }, validToeflProfile);
 assert.equal(unknownKeyMap.status, 'unknown');
 assert.equal(unknownKeyMap.reason, 'invalid_test_threshold_rule');

 const nonObjectMap = evaluateV4Rule({
  id: 'english',
  type: 'toefl_ibt',
  test: 'TOEFL iBT',
  overallMin: 90,
  eachSectionMin: 20,
  sectionMins: [22],
  sourceExcerpt: 'TOEFL iBT >= 90.'
 }, validToeflProfile);
 assert.equal(nonObjectMap.status, 'unknown');
 assert.equal(nonObjectMap.reason, 'invalid_test_threshold_rule');

 // Unsupported score scale (e.g. TOEFL 1-6 scale)
 const unsupportedScale = evaluateV4Rule({
  id: 'english',
  type: 'toefl_ibt',
  test: 'TOEFL iBT',
  scoreScale: '1-6',
  overallMin: 5,
  eachSectionMin: 4,
  sourceExcerpt: 'TOEFL iBT 1-6 scale.'
 }, validToeflProfile);
 assert.equal(unsupportedScale.status, 'unknown');
 assert.equal(unsupportedScale.reason, 'unsupported_score_scale');

 // IELTS malformed bandMins must also fail closed
 const badIeltsBand = evaluateV4Rule({
  id: 'english',
  type: 'ielts_academic',
  test: 'IELTS Academic',
  overallMin: 6.5,
  eachBandMin: 6.0,
  bandMins: {writing: 11},
  sourceExcerpt: 'IELTS Academic >= 6.5.'
 }, {
  languageTest: {
   value: {test: 'IELTS Academic', overall: 7.5, bands: {listening: 7.5, reading: 7.5, writing: 7.5, speaking: 7.5}},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(badIeltsBand.status, 'unknown');
 assert.equal(badIeltsBand.reason, 'invalid_test_threshold_rule');
});

test('V4-INT-04: malformed GRE thresholds, types, missing minimums, and unsupported ranges fail closed', () => {
 const validGreProfile = {
  greTest: {
   value: {quantitative: 150, verbal: 155, analyticalWriting: 4.5, testDate: '2026-08-01'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 };

 // Nonnumeric string threshold must not return met
 const stringMin = evaluateV4Rule({
  id: 'gre',
  type: 'gre_score',
  quantitativeMin: '160',
  sourceExcerpt: 'GRE Quantitative >= 160.'
 }, validGreProfile);
 assert.equal(stringMin.status, 'unknown');
 assert.equal(stringMin.reason, 'invalid_gre_rule');

 // Out-of-range quantitativeMin (e.g. 200 or 120)
 const outOfRange = evaluateV4Rule({
  id: 'gre',
  type: 'gre_score',
  quantitativeMin: 200,
  sourceExcerpt: 'GRE Quantitative >= 200.'
 }, validGreProfile);
 assert.equal(outOfRange.status, 'unknown');
 assert.equal(outOfRange.reason, 'invalid_gre_rule');

 // Missing all thresholds must not vacuously return met
 const noThresholds = evaluateV4Rule({
  id: 'gre',
  type: 'gre_score',
  sourceExcerpt: 'GRE required.'
 }, validGreProfile);
 assert.equal(noThresholds.status, 'unknown');
 assert.equal(noThresholds.reason, 'invalid_gre_rule');

 // Invalid analyticalWritingMin (non-half-step 4.3)
 const badAwMin = evaluateV4Rule({
  id: 'gre',
  type: 'gre_score',
  analyticalWritingMin: 4.3,
  sourceExcerpt: 'GRE AW >= 4.3.'
 }, validGreProfile);
 assert.equal(badAwMin.status, 'unknown');
 assert.equal(badAwMin.reason, 'invalid_gre_rule');
});

test('V4-INT-05: user-declared substitute document must not count as verified documentary evidence', () => {
 const authRule = {
  id: 'apostille',
  type: 'document_authentication_constraint',
  document: 'transcripts',
  requiredMethod: 'wet_ink_mfa_apostille',
  acceptedSubstitutes: ['sealed_university_envelope'],
  excludedSubstitutes: ['notary_affidavit'],
  waiverPolicy: 'explicitly_prohibited',
  sourceExcerpt: 'Apostille required; sealed university envelope accepted as verified substitute.'
 };

 // User-declared, unverified held substitute -> must be unknown, NEVER met
 const userDeclaredSub = evaluateV4Rule(authRule, {
  documentAuthentication: {
   value: {
    document: 'transcripts',
    method: 'wet_ink_mfa_apostille',
    availability: 'unavailable_before_cutoff',
    heldSubstitutes: ['sealed_university_envelope']
   },
   origin: 'user_declared',
   verificationStatus: 'not_verified',
   reviewStatus: 'confirmed_by_user'
  }
 });
 assert.equal(userDeclaredSub.status, 'unknown');
 assert.equal(userDeclaredSub.reason, 'unverified_substitute_document');

 // Document-extracted and verified held substitute -> met
 const verifiedSub = evaluateV4Rule(authRule, {
  documentAuthentication: {
   value: {
    document: 'transcripts',
    method: 'wet_ink_mfa_apostille',
    availability: 'unavailable_before_cutoff',
    heldSubstitutes: ['sealed_university_envelope']
   },
   origin: 'document_extracted',
   verificationStatus: 'verified',
   sourceDocumentId: 'DOC-SUB-01'
  }
 });
 assert.equal(verifiedSub.status, 'met');
 assert.equal(verifiedSub.reason, 'accepted_substitute_documented');
});

test('V4-INT-06: field_of_study uses trusted versioned taxonomy and ignores/rejects spoofed parentCodes', () => {
 const fieldRule = {
  id: 'field',
  type: 'field_of_study',
  taxonomy: 'isced_f_2013',
  acceptedCodes: ['071'],
  allowSubsumption: true,
  closedList: false,
  sourceExcerpt: 'Engineering (ISCED-F 071) degree required.'
 };

 // Invented code 9999 with applicant-supplied parentCodes: ['071']
 const inventedCode = evaluateV4Rule(fieldRule, {
  fieldOfStudy: {
   value: {
    rawTitle: 'Invented Discipline',
    taxonomy: 'isced_f_2013',
    code: '9999',
    parentCodes: ['071'],
    mappingReviewStatus: 'human_reviewed_alias'
   },
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(inventedCode.status, 'unknown');
 assert.equal(inventedCode.reason, 'unknown_taxonomy_code');

 // Real non-engineering code 0613 (CS) with forged parentCodes: ['071']
 const forgedParent = evaluateV4Rule(fieldRule, {
  fieldOfStudy: {
   value: {
    rawTitle: 'B.Sc. Computer Science',
    taxonomy: 'isced_f_2013',
    code: '0613',
    parentCodes: ['071', '07'],
    mappingReviewStatus: 'human_reviewed_alias'
   },
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(forgedParent.status, 'unknown');
 assert.equal(forgedParent.reason, 'conflicting_taxonomy_ancestry');

 // Rule referencing unknown taxonomy code also fails closed
 const unknownRuleCode = evaluateV4Rule({
  ...fieldRule,
  acceptedCodes: ['9999']
 }, {
  fieldOfStudy: {
   value: {rawTitle: 'B.Sc. Electrical Engineering', taxonomy: 'isced_f_2013', code: '0713', mappingReviewStatus: 'human_reviewed_alias'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 });
 assert.equal(unknownRuleCode.status, 'unknown');
 assert.equal(unknownRuleCode.reason, 'unknown_taxonomy_code');
});

test('V4-INT-07: incomplete work-experience histories remain unknown unless completeness is established', () => {
 const expRule = {
  id: 'experience',
  type: 'work_experience',
  minimumMonths: 12,
  employmentType: 'full_time',
  fullTimeWeeklyHoursMin: 35,
  requireVerifiedEmployerLetter: true,
  sourceExcerpt: 'At least 12 months verified full-time work experience.'
 };

 // Empty work history without completeness proof -> unknown, NOT not_met
 const emptyHistory = evaluateV4Rule(expRule, {
  workExperience: {
   value: [],
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(emptyHistory.status, 'unknown');
 assert.equal(emptyHistory.reason, 'incomplete_work_experience_history');

 // Partial work history (6 months) without completeness established -> unknown, NOT not_met
 const partialHistory = evaluateV4Rule(expRule, {
  workExperience: {
   value: [{startDate: '2026-01-01', endDate: '2026-06-30', fullTime: true, weeklyHours: 40, employerLetterVerified: true}],
   historyComplete: false,
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(partialHistory.status, 'unknown');
 assert.equal(partialHistory.reason, 'incomplete_work_experience_history');

 // Complete verified insufficient history (6 months, historyComplete: true) -> not_met
 const completeInsufficient = evaluateV4Rule(expRule, {
  workExperience: {
   value: [{startDate: '2026-01-01', endDate: '2026-06-30', fullTime: true, weeklyHours: 40, employerLetterVerified: true}],
   historyComplete: true,
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(completeInsufficient.status, 'not_met');
 assert.equal(completeInsufficient.reason, 'work_experience_not_met');
});

test('V4-INT-08: application round must not be shown open before opensAt; validate opening/closing/timezone metadata', () => {
 const upcomingRoundRule = {
  id: 'intake_window',
  type: 'application_rounds',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Round 1 opens 2027-01-15T00:00:00Z and closes 2027-03-01T23:59:00Z.',
  rounds: [
   {
    roundId: 'round_1',
    opensAt: '2027-01-15T00:00:00Z',
    cutoff: '2027-03-01T23:59:00Z',
    timezone: 'UTC',
    cohort: {residencyGroups: ['non_eu'], fundingTypes: ['full_scholarship']}
   }
  ]
 };
 const cohortProfile = {
  applicantCohort: {value: {residencyGroup: 'non_eu', fundingSought: 'full_scholarship'}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'},
  applicationSubmission: {value: {state: 'not_submitted', submittedAt: null}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}
 };

 // Before opensAt -> must be unknown with windowStatus: 'upcoming', NEVER met
 const beforeOpen = evaluateV4Rule(upcomingRoundRule, cohortProfile, {evaluationNow: '2026-12-12T12:00:00Z'});
 assert.equal(beforeOpen.status, 'unknown');
 assert.equal(beforeOpen.reason, 'application_round_not_yet_open');
 assert.equal(beforeOpen.windowStatus, 'upcoming');

 // Malformed opensAt (non-UTC string) -> fail closed
 const badOpensAt = evaluateV4Rule({
  ...upcomingRoundRule,
  rounds: [{...upcomingRoundRule.rounds[0], opensAt: '2027-01-15'}]
 }, cohortProfile, {evaluationNow: '2027-02-01T12:00:00Z'});
 assert.equal(badOpensAt.status, 'unknown');
 assert.equal(badOpensAt.reason, 'invalid_round_opening_metadata');

 // Invalid timezone metadata -> fail closed
 const badTz = evaluateV4Rule({
  ...upcomingRoundRule,
  rounds: [{...upcomingRoundRule.rounds[0], timezone: 'Mars/Olympus_Mons'}]
 }, cohortProfile, {evaluationNow: '2027-02-01T12:00:00Z'});
 assert.equal(badTz.status, 'unknown');
 assert.equal(badTz.reason, 'invalid_round_timezone');

 // Inverted date range (opensAt >= cutoff) -> fail closed
 const invertedRange = evaluateV4Rule({
  ...upcomingRoundRule,
  rounds: [{...upcomingRoundRule.rounds[0], opensAt: '2027-03-10T00:00:00Z', cutoff: '2027-03-01T23:59:00Z'}]
 }, cohortProfile, {evaluationNow: '2027-02-01T12:00:00Z'});
 assert.equal(invertedRange.status, 'unknown');
 assert.equal(invertedRange.reason, 'invalid_date_range');
});

// ---------------------------------------------------------------------------
// Additional 14 Adversarial Coverage Areas
// ---------------------------------------------------------------------------

test('Adversarial 1: conflicting legacy and new submission records return unknown', () => {
 const rule = {
  id: 'deadline',
  type: 'deadline',
  deadline: '2026-12-20T23:59:00Z',
  deadlinePrecision: 'minute',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Deadline: 2026-12-20 23:59 UTC.'
 };
 const res = evaluateV4Rule(rule, {
  applicationSubmitted: {value: '2026-12-10T10:00:00Z', origin: 'issuer_verified', verificationStatus: 'verified'},
  applicationSubmission: {
   value: {state: 'not_submitted', submittedAt: null},
   origin: 'user_declared',
   verificationStatus: 'not_verified',
   reviewStatus: 'confirmed_by_user'
  }
 }, {evaluationNow: NOW});
 assert.equal(res.status, 'unknown');
 assert.equal(res.reason, 'conflicting_submission_records');
});

test('Adversarial 2: future-dated or impossible submission timestamps return unknown', () => {
 const rule = {
  id: 'deadline',
  type: 'deadline',
  deadline: '2026-12-20T23:59:00Z',
  deadlinePrecision: 'minute',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Deadline: 2026-12-20 23:59 UTC.'
 };

 // Future timestamp (submittedAt > evaluationNow)
 const futureRes = evaluateV4Rule(rule, {
  applicationSubmission: {
   value: {state: 'submitted', submittedAt: '2026-12-15T10:00:00Z'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: '2026-12-12T12:00:00Z'});
 assert.equal(futureRes.status, 'unknown');
 assert.equal(futureRes.reason, 'future_submission_timestamp');

 // Impossible calendar date (2026 is not a leap year)
 const impossibleRes = evaluateV4Rule(rule, {
  applicationSubmission: {
   value: {state: 'submitted', submittedAt: '2026-02-29T10:00:00Z'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(impossibleRes.status, 'unknown');
 assert.equal(impossibleRes.reason, 'invalid_submission_timestamp');
});

test('Adversarial 3: minute-precision deadline boundary applies to new applicationSubmission receipts too', () => {
 const rule = {
  id: 'deadline',
  type: 'deadline',
  deadline: '2026-12-10T23:59:00Z',
  deadlinePrecision: 'minute',
  lateSubmissionsAllowed: false,
  sourceExcerpt: 'Deadline: 2026-12-10 23:59 UTC.'
 };
 // Within the uncertain 60s minute window [23:59:00Z, 23:59:59Z]
 const boundaryRes = evaluateV4Rule(rule, {
  applicationSubmission: {
   value: {state: 'submitted', submittedAt: '2026-12-10T23:59:30Z'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(boundaryRes.status, 'unknown');
 assert.equal(boundaryRes.reason, 'deadline_minute_boundary_uncertain');

 // Exact minute start 23:59:00Z with minute precision is also inside uncertain window
 const exactMinRes = evaluateV4Rule(rule, {
  applicationSubmission: {
   value: {state: 'submitted', submittedAt: '2026-12-10T23:59:00Z'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(exactMinRes.status, 'unknown');
 assert.equal(exactMinRes.reason, 'deadline_minute_boundary_uncertain');
});

test('Adversarial 4: leap-year and calendar-month validity boundaries handle clamping and invalid dates', () => {
 const leapRule = {
  id: 'english',
  type: 'ielts_academic',
  test: 'IELTS Academic',
  overallMin: 6.5,
  eachBandMin: 6.0,
  validityWindow: {monthsValid: 24, anchorKind: 'submission_deadline', anchorDate: '2028-02-29', boundaryInclusive: true},
  sourceExcerpt: 'IELTS valid within 24 months of 2028-02-29.'
 };
 // 2028-02-29 minus 24 months clamps to 2026-02-28 (inclusive)
 const exactClamp = evaluateV4Rule(leapRule, {
  languageTest: {
   value: {test: 'IELTS Academic', overall: 7.0, bands: {listening: 7.0, reading: 7.0, writing: 7.0, speaking: 7.0}, testDate: '2026-02-28'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(exactClamp.status, 'met');

 // Invalid non-leap-year testDate 2026-02-29 fails closed
 const invalidLeapTest = evaluateV4Rule(leapRule, {
  languageTest: {
   value: {test: 'IELTS Academic', overall: 7.0, bands: {listening: 7.0, reading: 7.0, writing: 7.0, speaking: 7.0}, testDate: '2026-02-29'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(invalidLeapTest.status, 'unknown');

 // Future testDate relative to evaluationNow fails closed
 const futureTest = evaluateV4Rule(leapRule, {
  languageTest: {
   value: {test: 'IELTS Academic', overall: 7.0, bands: {listening: 7.0, reading: 7.0, writing: 7.0, speaking: 7.0}, testDate: '2027-06-01'},
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(futureTest.status, 'unknown');
 assert.equal(futureTest.reason, 'inconsistent_test_date');
});

test('Adversarial 5: malformed nested rules fail closed to unknown', () => {
 // any_of with null alternative alongside a passing alternative must fail closed
 const corruptAnyOf = evaluateV4Rule({
  id: 'lang',
  type: 'any_of',
  sourceExcerpt: 'IELTS or exemption.',
  alternatives: [
   null,
   {type: 'minimum_degree', minimum: 'bachelor'}
  ]
 }, {
  degree: {value: 'bachelor', origin: 'issuer_verified', verificationStatus: 'verified'}
 });
 assert.equal(corruptAnyOf.status, 'unknown');
 assert.equal(corruptAnyOf.reason, 'malformed_nested_rule');

 // track_scoped_rule with malformed sibling track
 const corruptTrack = evaluateV4Rule({
  id: 'track',
  type: 'track_scoped_rule',
  sourceExcerpt: 'Track rule.',
  tracks: [
   {trackId: 't1', rule: {type: 'minimum_degree', minimum: 'bachelor'}},
   {trackId: 't2', rule: null}
  ]
 }, {
  targetTrack: {value: 't1', origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'},
  degree: {value: 'bachelor', origin: 'issuer_verified', verificationStatus: 'verified'}
 });
 assert.equal(corruptTrack.status, 'unknown');
 assert.equal(corruptTrack.reason, 'malformed_nested_rule');
});

test('Adversarial 6: overlapping or ambiguous scholarship tracks fail closed to unknown', () => {
 // Overlapping nationality_group_track (AF in two tracks)
 const overlappingNat = evaluateV4Rule({
  id: 'nat_track',
  type: 'nationality_group_track',
  requireDocumentedNationality: true,
  sourceExcerpt: 'Priority tracks.',
  tracks: [
   {trackId: 'track_a', nationalityCodes: ['AF'], rules: [{id: 'deg', type: 'minimum_degree', minimum: 'bachelor'}]},
   {trackId: 'track_b', nationalityCodes: ['AF', 'TJ'], rules: [{id: 'deg', type: 'minimum_degree', minimum: 'master'}]}
  ]
 }, {
  nationality: {value: 'AF', origin: 'issuer_verified', verificationStatus: 'verified'},
  degree: {value: 'bachelor', origin: 'issuer_verified', verificationStatus: 'verified'}
 });
 assert.equal(overlappingNat.status, 'unknown');
 assert.equal(overlappingNat.reason, 'ambiguous_overlapping_tracks');

 // Duplicate matching track_scoped_rule labels
 const overlappingTrack = evaluateV4Rule({
  id: 'scoped',
  type: 'track_scoped_rule',
  sourceExcerpt: 'Track scoped rule.',
  tracks: [
   {trackId: 'track_1', labels: ['Data'], rule: {type: 'minimum_degree', minimum: 'bachelor'}},
   {trackId: 'track_2', labels: ['Data'], rule: {type: 'minimum_degree', minimum: 'master'}}
  ]
 }, {
  targetTrack: {value: 'Data', origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'},
  degree: {value: 'bachelor', origin: 'issuer_verified', verificationStatus: 'verified'}
 });
 assert.equal(overlappingTrack.status, 'unknown');
 assert.equal(overlappingTrack.reason, 'ambiguous_overlapping_tracks');
});

test('Adversarial 7: future employment evidence fails closed to unknown', () => {
 const expRule = {
  id: 'experience',
  type: 'work_experience',
  minimumMonths: 12,
  employmentType: 'full_time',
  requireVerifiedEmployerLetter: true,
  sourceExcerpt: 'At least 12 months verified full-time experience.'
 };
 const res = evaluateV4Rule(expRule, {
  workExperience: {
   value: [{startDate: '2026-01-01', endDate: '2027-06-30', fullTime: true, weeklyHours: 40, employerLetterVerified: true}],
   historyComplete: true,
   origin: 'issuer_verified',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: '2026-12-12T12:00:00Z'});
 assert.equal(res.status, 'unknown');
 assert.equal(res.reason, 'future_employment_evidence');
});

test('Adversarial 8: conditional admission without complete follow-up obligations or matching degree level fails closed', () => {
 const baseProfile = {
  credentialType: {value: 'bachelor', origin: 'document_extracted', verificationStatus: 'verified'},
  completion: {value: 'in_progress', origin: 'document_extracted', verificationStatus: 'verified'},
  expectedCompletionDate: {value: '2027-06-30', origin: 'document_extracted', verificationStatus: 'verified'},
  documents: {value: ['official_interim_transcript'], origin: 'document_extracted', verificationStatus: 'verified'}
 };

 // Missing followUpConditions on conditional_admission_gate must not return met
 const noFollowUp = evaluateV4Rule({
  id: 'conditional_degree',
  type: 'conditional_admission_gate',
  minimum: 'bachelor',
  allowInProgress: true,
  mustAwardBefore: '2027-09-01',
  requiredInterimEvidence: ['official_interim_transcript'],
  sourceExcerpt: 'Final-year students may apply conditionally.'
 }, baseProfile);
 assert.equal(noFollowUp.status, 'unknown');
 assert.equal(noFollowUp.reason, 'incomplete_conditional_followup_obligations');

 // In-progress secondary credential must not satisfy minimum: bachelor
 const wrongLevel = evaluateV4Rule({
  id: 'conditional_degree',
  type: 'conditional_admission_gate',
  minimum: 'bachelor',
  allowInProgress: true,
  mustAwardBefore: '2027-09-01',
  requiredInterimEvidence: ['official_interim_transcript'],
  followUpConditions: [{code: 'submit_final_diploma', description: 'Submit conferred diploma.'}],
  sourceExcerpt: 'Final-year bachelor students may apply conditionally.'
 }, {
  ...baseProfile,
  credentialType: {value: 'secondary', origin: 'document_extracted', verificationStatus: 'verified'}
 });
 assert.equal(wrongLevel.status, 'not_met');
 assert.equal(wrongLevel.reason, 'in_progress_degree_below_minimum');
});

test('Adversarial 9: source precedence not bound to the winning official rule fails closed to unknown', () => {
 const unboundPrecedenceRule = {
  id: 'work_or_merit',
  type: 'minimum_gpa',
  gpaMin: 3.6,
  scale: 4,
  conflicting: true,
  precedenceConfirmation: {
   confirmedBy: 'secretariat_written_confirmation',
   confirmedOn: '2026-12-10',
   winningSourceIndex: 0 // Points to Webpage requiring 2yr work experience, NOT the GPA rule!
  },
  sourceExcerpt: 'Recent graduates with 0 years experience may apply with GPA >= 3.60/4.00.',
  conflictingSources: [
   {label: 'Overview Webpage', publishedDate: '2026-09-01', excerpt: 'All applicants must have 2 years of post-graduation work experience.'},
   {label: '2027 Call PDF', publishedDate: '2026-10-18', excerpt: 'Recent graduates with 0 years experience may apply with GPA >= 3.60/4.00.'}
  ]
 };
 const res = evaluateV4Rule(unboundPrecedenceRule, {
  gpa: {value: {gpa: 3.8, scale: 4}, origin: 'issuer_verified', verificationStatus: 'verified'}
 }, {evaluationNow: NOW});
 assert.equal(res.status, 'unknown');
 assert.equal(res.reason, 'unverified_source_precedence_binding');
});

test('Adversarial 10: false issuer verification claims fail closed to unknown', () => {
 // user_declared fact falsely asserting issuerAuthenticated: true
 const spoofedFact = usableProfileFactV4({
  gpa: {
   value: {gpa: 3.9, scale: 4},
   origin: 'user_declared',
   verificationStatus: 'not_verified',
   issuerAuthenticated: true
  }
 }, 'gpa');
 assert.equal(spoofedFact, null);

 // origin: issuer_verified with verificationStatus: not_verified is contradictory
 const contradictoryOrigin = evaluateV4Rule({
  id: 'gpa',
  type: 'minimum_gpa',
  gpaMin: 3.5,
  scale: 4,
  sourceExcerpt: 'Minimum GPA 3.50/4.00.'
 }, {
  gpa: {
   value: {gpa: 3.9, scale: 4},
   origin: 'issuer_verified',
   verificationStatus: 'not_verified'
  }
 });
 assert.equal(contradictoryOrigin.status, 'unknown');
 assert.equal(contradictoryOrigin.reason, 'false_issuer_verification_claim');

 // user_declared workExperience claiming employerLetterVerified: true
 const spoofedEmployer = evaluateV4Rule({
  id: 'experience',
  type: 'work_experience',
  minimumMonths: 12,
  employmentType: 'full_time',
  requireVerifiedEmployerLetter: true,
  sourceExcerpt: 'Verified employer letters required.'
 }, {
  workExperience: {
   value: [{startDate: '2025-01-01', endDate: '2026-06-30', fullTime: true, weeklyHours: 40, employerLetterVerified: true}],
   origin: 'user_declared',
   verificationStatus: 'verified'
  }
 }, {evaluationNow: NOW});
 assert.equal(spoofedEmployer.status, 'unknown');
 assert.equal(spoofedEmployer.reason, 'false_issuer_verification_claim');
});

test('Adversarial 11: hypothetical facts entering real eligibility assessment fail closed to unknown', () => {
 // hypothetical: true on a valid-looking issuer_verified fact
 assert.equal(
  usableProfileFactV4({
   gpa: {value: {gpa: 3.9, scale: 4}, origin: 'issuer_verified', verificationStatus: 'verified', hypothetical: true}
  }, 'gpa'),
  null
 );

 const hypGpa = evaluateV4Rule({
  id: 'gpa',
  type: 'minimum_gpa',
  gpaMin: 3.5,
  scale: 4,
  sourceExcerpt: 'Minimum GPA 3.50/4.00.'
 }, {
  gpa: {value: {gpa: 3.9, scale: 4}, origin: 'issuer_verified', verificationStatus: 'verified', hypothetical: true}
 });
 assert.equal(hypGpa.status, 'unknown');
 assert.equal(hypGpa.reason, 'hypothetical_fact_disallowed');

 const hypScenario = evaluateV4Rule({
  id: 'english',
  type: 'ielts_academic',
  test: 'IELTS Academic',
  overallMin: 6.5,
  eachBandMin: 6.0,
  sourceExcerpt: 'IELTS >= 6.5.'
 }, {
  languageTest: {
   value: {test: 'IELTS Academic', overall: 8.0, bands: {listening: 8.0, reading: 8.0, writing: 8.0, speaking: 8.0}},
   origin: 'user_declared',
   verificationStatus: 'not_verified',
   scenario: 'what_if'
  }
 });
 assert.equal(hypScenario.status, 'unknown');
 assert.equal(hypScenario.reason, 'hypothetical_fact_disallowed');
});

test('Adversarial 12: minimum_degree preserves production contradiction guard', () => {
 const res = evaluateV4Rule({
  id: 'deg',
  type: 'minimum_degree',
  minimum: 'bachelor',
  sourceExcerpt: 'Bachelor degree required.'
 }, {
  degree: {value: 'bachelor', origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'},
  credentialType: {value: 'bachelor', origin: 'document_extracted', verificationStatus: 'verified'},
  completion: {value: 'in_progress', origin: 'document_extracted', verificationStatus: 'verified'}
 });
 assert.equal(res.status, 'unknown');
 assert.equal(res.reason, 'conflicting_or_ambiguous');
});

test('Policy defaults keep owner-dependent transitions disabled', () => {
 assert.equal(DEFAULT_POLICY_FLAGS.allowDeclaredUnavailabilityNotMet, false);
 assert.equal(DEFAULT_POLICY_FLAGS.allowUnsubmittedExpiredDeadlineNotMet, false);
 assert.equal(DEFAULT_POLICY_FLAGS.allowUserDeclaredNationalityForTrack, false);
});
