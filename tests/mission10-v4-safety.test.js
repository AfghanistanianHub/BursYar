import assert from 'node:assert/strict';
import test from 'node:test';
import {assessScholarship, assessRequirement, usableProfileFact} from '../engine/eligibility.js';
import {evaluateReviewedScholarship} from '../engine/deterministic.js';
import {validProfileValue, manualProfileUpdates} from '../engine/profile-schema.js';

const verified = value => ({value, origin: 'issuer_verified', verificationStatus: 'verified', sourceDocumentId: 'DOC-1'});
const ielts = (testDate) => ({
  test: 'IELTS Academic', overall: 7,
  bands: {listening: 7, reading: 7, writing: 7, speaking: 7},
  ...(testDate === undefined ? {} : {testDate})
});
const rule = (extra = {}) => ({
  id: 'english', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5,
  eachBandMin: 6, ambiguous: false, sourceUrl: 'https://university.example/policy',
  sourceExcerpt: 'IELTS Academic 6.5 overall, no band below 6.', ...extra
});

test('validity window uses explicit calendar dates and inclusive boundary', () => {
  const window = {validityWindow: {monthsValid: 24, anchorKind: 'submission_deadline', anchorDate: '2027-02-01', boundaryInclusive: true}};
  const atBoundary = assessRequirement(rule(window), {languageTest: verified(ielts('2025-02-01'))});
  assert.equal(atBoundary.status, 'met', 'test date on the cutoff stays valid');
  const expired = assessRequirement(rule(window), {languageTest: verified(ielts('2025-01-31'))});
  assert.equal(expired.status, 'not_met');
  assert.equal(expired.reason, 'test_score_expired');
  const missingDate = assessRequirement(rule(window), {languageTest: verified(ielts())});
  assert.equal(missingDate.status, 'unknown');
  assert.equal(missingDate.reason, 'missing_test_date');
  const exclusive = assessRequirement(rule({...window, validityWindow: {...window.validityWindow, boundaryInclusive: false}}), {languageTest: verified(ielts('2025-02-01'))});
  assert.equal(exclusive.status, 'not_met', 'exclusive cutoff rejects the boundary date');
});

test('INT-09-TZ: validity uses the reviewed anchor timezone local calendar date and fails closed on unresolved zones', () => {
  const w = {validityWindow: {monthsValid: 24, anchorKind: 'evaluation_date', boundaryInclusive: true}};
  const vancouver = {validityWindow: {...w.validityWindow, anchorTimezone: 'America/Vancouver'}};
  const profile = {languageTest: verified(ielts('2024-12-17'))};
  assert.equal(assessRequirement(rule(w), profile).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(rule(w), profile, {now: 'not-a-date'}).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(rule(w), profile, {evaluationNow: 12345}).reason, 'evaluation_clock_unavailable');
  // FIN-01: without a reviewed timezone an evaluation-date boundary that differs by local calendar day fails closed.
  const unresolved = assessRequirement(rule(w), profile, {now: '2026-12-18T01:00:00Z'});
  assert.equal(unresolved.status, 'unknown');
  assert.equal(unresolved.reason, 'unresolved_validity_timezone');
  assert.equal(assessRequirement(rule(w), profile, {now: '2026-12-19T12:00:00Z'}).status, 'not_met', 'zone-independent expired result stays definitive');
  // 2026-12-18T01:00:00Z is still 2026-12-17 in America/Vancouver, so the test date is inside 24 months there.
  assert.equal(assessRequirement(rule(vancouver), profile, {now: '2026-12-18T01:00:00Z'}).status, 'met');
  assert.equal(assessRequirement(rule(vancouver), profile, {now: '2026-12-17T12:00:00Z'}).status, 'met');
  assert.equal(assessRequirement(rule(vancouver), profile, {evaluationNow: '2026-12-18T01:00:00Z'}).status, 'met');
  // At 2026-12-18T08:00:00Z the local Vancouver date is 2026-12-18, so 2024-12-17 is outside 24 months.
  assert.equal(assessRequirement(rule(vancouver), profile, {now: '2026-12-18T08:00:00Z'}).status, 'not_met');
  assert.equal(assessRequirement(rule(vancouver), profile, {now: '2026-12-18T06:00:00Z'}).status, 'met');
  assert.equal(assessRequirement(rule(vancouver), profile).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(rule(vancouver), profile, {now: 'bad'}).reason, 'evaluation_clock_unavailable');
  const invalidZone = {validityWindow: {...w.validityWindow, anchorTimezone: 'Mars/Olympus'}};
  assert.equal(assessRequirement(rule(invalidZone), profile, {now: '2026-12-17T12:00:00Z'}).status, 'unknown');
  const future = assessRequirement(rule(w), {languageTest: verified(ielts('2099-01-01'))}, {now: '2026-12-17T12:00:00Z'});
  assert.equal(future.status, 'unknown');
  assert.equal(future.reason, 'future_test_date');
});

test('INT-09-CLOCK: work experience needs an explicit authoritative clock and rejects future evidence', () => {
  const experience = (extra = {}) => ({
    id: 'experience', type: 'work_experience', minimumMonths: 12, employmentType: 'full_time',
    ambiguous: false, sourceUrl: 'https://university.example/policy',
    sourceExcerpt: 'At least 12 months of full-time work experience.', ...extra
  });
  const futurePeriod = [{startDate: '2098-01-01', endDate: '2099-01-01', fullTime: true, weeklyHours: 40}];
  const verifiedExperience = (periods, extra = {}) => ({...verified(periods), ...extra});
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(futurePeriod)}).status, 'unknown');
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(futurePeriod)}).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(futurePeriod)}, {evaluationNow: 'not-a-date'}).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(futurePeriod)}, {evaluationNow: '2026-12-12'}).reason, 'evaluation_clock_unavailable');
  const future = assessRequirement(experience(), {workExperience: verifiedExperience(futurePeriod)}, {evaluationNow: '2026-12-12T12:00:00Z'});
  assert.equal(future.status, 'unknown');
  assert.equal(future.reason, 'future_employment_evidence');

  const historical = [{startDate: '2025-05-01', endDate: '2026-10-31', fullTime: true, weeklyHours: 40}];
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(historical)}, {evaluationNow: '2026-12-12T12:00:00Z'}).status, 'met');
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience([{...historical[0], endDate: '2026-12-12'}])}, {now: '2026-12-12T23:59:59Z'}).status, 'met');
  assert.equal(assessRequirement(experience(), {workExperience: verifiedExperience(historical)}, {now: '2026-10-30T23:59:59Z'}).reason, 'future_employment_evidence');
});

test('INT-09-CLOCK: overlapping intervals deduplicate and unreviewed or incomplete evidence fails closed', () => {
  const experience = (extra = {}) => ({
    id: 'experience', type: 'work_experience', minimumMonths: 12, employmentType: 'full_time',
    ambiguous: false, sourceUrl: 'https://university.example/policy',
    sourceExcerpt: 'At least 12 months of full-time work experience.', ...extra
  });
  const clock = {evaluationNow: '2026-12-12T12:00:00Z'};
  const overlapping = [{startDate: '2024-01-01', endDate: '2024-12-31', fullTime: true, weeklyHours: 40},
    {startDate: '2024-06-01', endDate: '2025-05-31', fullTime: true, weeklyHours: 40}];
  const fact = extra => ({...verified(overlapping), ...extra});
  assert.equal(assessRequirement(experience({minimumMonths: 17}), {workExperience: fact()}, clock).status, 'met');
  assert.equal(assessRequirement(experience({minimumMonths: 18}), {workExperience: fact({historyComplete: true})}, clock).status, 'not_met', 'overlap is not double counted');
  assert.equal(assessRequirement(experience({minimumMonths: 18}), {workExperience: fact()}, clock).reason, 'incomplete_work_experience_history');
  assert.equal(assessRequirement(experience(), {}, clock).reason, 'missing_employment_evidence');
  assert.equal(assessRequirement(experience(), {workExperience: {value: overlapping, origin: 'document_extracted', verificationStatus: 'unreviewed'}}, clock).reason, 'unreviewed_employment_evidence');
  assert.equal(assessRequirement(experience(), {workExperience: {value: [], origin: 'issuer_verified', verificationStatus: 'verified'}}, clock).reason, 'incomplete_work_experience_history');
  const letterRequired = experience({requireVerifiedEmployerLetter: true});
  assert.equal(assessRequirement(letterRequired, {workExperience: fact()}, clock).reason, 'unreviewed_employment_evidence');
  assert.equal(assessRequirement(letterRequired, {workExperience: {value: overlapping, origin: 'user_declared', reviewStatus: 'confirmed_by_user'}}, clock).reason, 'unreviewed_employment_evidence');
  const withLetter = overlapping.map(period => ({...period, employerLetterVerified: true}));
  assert.equal(assessRequirement(letterRequired, {workExperience: verified(withLetter)}, clock).status, 'met');
  const badDates = [{startDate: '2025-02-30', endDate: '2025-03-01', fullTime: true}];
  assert.equal(assessRequirement(experience(), {workExperience: verified(badDates)}, clock).reason, 'invalid_employment_dates');
  const ambiguousHours = [{startDate: '2025-01-01', endDate: '2026-06-01', fullTime: true}];
  assert.equal(assessRequirement(experience({fullTimeWeeklyHoursMin: 35}), {workExperience: verified(ambiguousHours)}, clock).reason, 'ambiguous_employment_hours');
});

test('malformed validity windows and mixed threshold shapes fail closed', () => {
  for (const bad of [
    {monthsValid: 0, anchorKind: 'submission_deadline', anchorDate: '2027-02-01', boundaryInclusive: true},
    {monthsValid: 24, anchorKind: 'submission_deadline', boundaryInclusive: true},
    {monthsValid: 24, anchorKind: 'local_timezone', anchorDate: '2027-02-01', boundaryInclusive: true},
    {monthsValid: 24, anchorKind: 'submission_deadline', anchorDate: '2027-02-01'}
  ]) {
    assert.equal(assessRequirement(rule({validityWindow: bad}), {languageTest: verified(ielts('2026-01-01'))}).status, 'unknown');
  }
  // Reviewed uniform + per-section maps combine via Math.max (LIM-V4-01); invalid maps fail closed.
  const writingSix = verified({...ielts('2026-01-01'), bands: {listening: 7, reading: 7, writing: 6, speaking: 7}});
  assert.equal(assessRequirement(rule({eachBandMin: 6, bandMins: {writing: 7}}), {languageTest: writingSix}).status, 'not_met');
  assert.equal(assessRequirement(rule({eachBandMin: 6, bandMins: {writing: 11}}), {languageTest: verified(ielts('2026-01-01'))}).reason, 'unsupported_test_rule');
  const mapOnly = rule({bandMins: {writing: 6}});
  delete mapOnly.eachBandMin;
  assert.equal(assessRequirement(mapOnly, {languageTest: verified(ielts('2026-01-01'))}).status, 'met');
});

test('ported threshold maps accept reviewed per-section minima', () => {
  const toefl = {
    id: 'english', type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 90,
    sectionMins: {writing: 22}, ambiguous: false, sourceUrl: 'https://university.example/policy',
    sourceExcerpt: 'TOEFL iBT 90 overall with Writing 22.'
  };
  const profile = {languageTest: verified({test: 'TOEFL iBT', overall: 91, sections: {reading: 24, listening: 23, speaking: 21, writing: 23}})};
  assert.equal(assessRequirement(toefl, profile).status, 'met');
});

test('profile schema accepts a strict ISO testDate on language tests only', () => {
  assert.equal(validProfileValue('languageTest', ielts('2026-01-15')), true);
  assert.equal(validProfileValue('languageTest', ielts('2026-02-30')), false);
  assert.equal(validProfileValue('languageTest', {...ielts('2026-01-15'), extra: true}), false);
  assert.throws(() => manualProfileUpdates({languageTest: ielts('bad')}));
});

test('documented exemption needs verified evidence and keeps follow-up metadata', () => {
  const sourceText = 'Verified exemption requires a placement interview.';
  const program = {
    id: 'm10-exemption', sourceUrl: 'https://university.example/policy', sourceText, coverageComplete: true,
    review: {status: 'synthetic_fixture'},
    rules: [{
      id: 'exemption', type: 'documented_exemption', field: 'languageExemption', expected: true,
      postExemptionObligation: {code: 'complete_english_placement_interview'},
      sourceExcerpt: sourceText
    }]
  };
  const selfReported = evaluateReviewedScholarship(program, {languageExemption: {value: true, origin: 'user_declared', reviewStatus: 'confirmed_by_user'}});
  assert.equal(selfReported.summary, 'unknown');
  const unproofed = evaluateReviewedScholarship(program, {languageExemption: {value: true, origin: 'document_extracted'}});
  assert.equal(unproofed.summary, 'unknown');
  const verifiedResult = evaluateReviewedScholarship(program, {languageExemption: verified(true)});
  assert.equal(verifiedResult.summary, 'met');
  assert.equal(verifiedResult.results[0].conditionality, 'conditional_followup_required');
  assert.deepEqual(verifiedResult.results[0].followUpConditions, ['complete_english_placement_interview']);
});

test('conflict evidence is preserved as safe structured metadata and never decided', () => {
  const program = {
    id: 'm10-conflict', sourceUrl: 'https://university.example/policy',
    sourceText: 'Two official sources disagree.', coverageComplete: true, review: {status: 'synthetic_fixture'},
    rules: [{
      id: 'gpa', type: 'minimum_gpa', gpaMin: 3, scale: 4, conflicting: true,
      conflictingSources: [
        {label: 'PDF', publishedDate: '2026-09-01', excerpt: 'GPA 3.0', secret: 'drop'},
        {label: 'Web', publishedDate: '2026-10-01', excerpt: 'GPA 3.6'}
      ],
      sourceExcerpt: 'Two official sources disagree.'
    }]
  };
  const outcome = evaluateReviewedScholarship(program, {gpa: verified({gpa: 3.7, scale: 4})});
  assert.equal(outcome.summary, 'unknown');
  assert.equal(outcome.results[0].conflicts.length, 2);
  assert.equal(outcome.results[0].conflicts[0].excerpt, 'GPA 3.0');
  assert.equal('secret' in outcome.results[0].conflicts[0], false);
  assert.equal(assessScholarship([{id: 'x', type: 'minimum_degree', minimum: 'bachelor', ambiguous: false, conflictingSources: [{excerpt: 'x'}], sourceUrl: 'https://university.example/policy', sourceExcerpt: 'x'}], {}).summary, 'unknown');
});

test('illegible, partial, rejected and unverified extracted facts stay unusable', () => {
  for (const flags of [{readability: 'illegible'}, {readability: 'partial'}, {verificationStatus: 'unverified'}, {verificationStatus: 'missing'}, {reviewStatus: 'rejected'}]) {
    assert.equal(usableProfileFact({degree: {value: 'bachelor', origin: 'document_extracted', ...flags}}, 'degree'), null);
  }
});
