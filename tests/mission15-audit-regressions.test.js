// Mission 15 — focused regression coverage for the final independent audit.
// Maps IND-01..04, FIN-01..05 and priority-3 policy-safety guards to tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assessRequirement} from '../engine/eligibility.js';
import {compileRequirements} from '../engine/compiler.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {createScholarshipCatalog, evaluateReviewedScholarship} from '../engine/deterministic.js';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {PROFILE_FIELDS, manualProfileUpdates, validProfileValue} from '../engine/profile-schema.js';
import {mergeProfile, prepareClaims} from '../engine/profile-staging.js';
import {
 DEFAULT_POLICY_FLAGS,
 V4_REFERENCE_AUTHORITY,
 evaluateV4Rule
} from './helpers/v4-reference-evaluator.js';
import {correctedFixtureExpectations, fixtureCorrection} from './helpers/v4-fixture-expectations.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = 'https://scholarships.example.org/mission15';
const NOW = '2026-12-18T00:00:00Z';
const req = (rule) => ({ambiguous: false, sourceUrl: SRC, sourceExcerpt: 'Synthetic excerpt.', ...rule});
const verified = (value, extra = {}) => ({
 value,
 origin: 'document_extracted',
 verificationStatus: 'verified',
 claimIds: [],
 sourceDocumentId: 'SYN-DOC',
 ...extra
});
const issuer = (value, extra = {}) => ({
 value,
 origin: 'issuer_verified',
 verificationStatus: 'verified',
 claimIds: [],
 ...extra
});
const ieltsValue = (testDate, bands = {listening: 7, reading: 7, writing: 7, speaking: 7}) => ({
 test: 'IELTS Academic',
 overall: (bands.listening + bands.reading + bands.writing + bands.speaking) / 4,
 bands,
 ...(testDate === undefined ? {} : {testDate})
});
const ieltsRule = (extra = {}) => req({
 id: 'ielts',
 type: 'ielts_academic',
 test: 'IELTS Academic',
 overallMin: 6.5,
 eachBandMin: 6,
 ...extra
});
const workRule = (minimumMonths, extra = {}) => req({
 id: 'work',
 type: 'work_experience',
 minimumMonths,
 employmentType: 'full_time',
 fullTimeWeeklyHoursMin: 35,
 ...extra
});
const job = (startDate, endDate, extra = {}) => ({startDate, endDate, fullTime: true, weeklyHours: 40, ...extra});

// ---------------------------------------------------------------------------
// Priority 1 — reachable production defects (IND-01..IND-04)
// ---------------------------------------------------------------------------

test('IND-01: professional Afghan MD/DVM entered as doctorate cannot satisfy a master minimum', () => {
 for (const credentialType of ['medical_doctor', 'doctor_of_veterinary_medicine']) {
  const profile = manualProfileUpdates({degree: 'doctorate', credentialType, completion: 'awarded', educationCountry: 'AF'});
  const result = assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'master'}), profile);
  assert.equal(result.status, 'unknown');
  assert.equal(result.reason, 'conflicting_or_ambiguous');
 }
 const control = manualProfileUpdates({degree: 'master', credentialType: 'master', completion: 'awarded'});
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'master'}), control).status, 'met');
});

test('IND-02: Class 14 vocational diploma and other non-academic credentials cannot satisfy a bachelor minimum', () => {
 for (const credentialType of [
  'class_14_vocational', 'grade_12_vocational', 'bachelor_incomplete',
  'foundation', 'bridging', 'transfer_credit'
 ]) {
  const profile = manualProfileUpdates({degree: 'bachelor', credentialType, completion: 'awarded'});
  const result = assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), profile);
  assert.equal(result.status, 'unknown', `${credentialType} must not become a definitive degree result`);
  assert.equal(result.reason, 'conflicting_or_ambiguous');
 }
 const control = manualProfileUpdates({degree: 'bachelor', credentialType: 'bachelor', completion: 'awarded'});
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), control).status, 'met');
});

test('IND-03: Grade 12 contradicting a declared bachelor fails closed, and same-level partial study stays ambiguous', () => {
 const contradicting = manualProfileUpdates({degree: 'bachelor', credentialType: 'grade_12_general', completion: 'awarded'});
 const result = assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), contradicting);
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'conflicting_or_ambiguous');

 // A Grade 12 certificate legitimately satisfies only a secondary-level requirement.
 const secondary = manualProfileUpdates({degree: 'secondary', credentialType: 'grade_12_general', completion: 'awarded'});
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'secondary'}), secondary).status, 'met');

 // In-progress/interrupted same-level credential, unreadable credential facts and missing pairing also fail closed.
 for (const completion of ['in_progress', 'interrupted']) {
  const partial = manualProfileUpdates({degree: 'bachelor', credentialType: 'bachelor', completion});
  assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), partial).status, 'unknown');
 }
 const unreadableCredential = {
  degree: verified('master'),
  credentialType: {value: 'master', origin: 'document_extracted', verificationStatus: 'unreviewed'}
 };
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'master'}), unreadableCredential).reason, 'conflicting_or_ambiguous');
 // A master's credential with a bachelor award is permitted only while the master's study is unfinished.
 const unfinishedMaster = manualProfileUpdates({degree: 'bachelor', credentialType: 'master', completion: 'in_progress'});
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), unfinishedMaster).status, 'met');
 const awardedMasterOnBachelor = manualProfileUpdates({degree: 'bachelor', credentialType: 'master', completion: 'awarded'});
 assert.equal(assessRequirement(req({id: 'degree', type: 'minimum_degree', minimum: 'bachelor'}), awardedMasterOnBachelor).status, 'unknown');
});

test('IND-04: stored testExpiry is enforced without turning unverified or clockless evidence into rejection', () => {
 const profile = manualProfileUpdates({
  languageTest: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 6.5, speaking: 7.5}},
  testExpiry: '2025-06-30'
 });
 // No implicit clock: fail closed, never reject on the default system date.
 const noClock = assessRequirement(ieltsRule(), profile);
 assert.equal(noClock.status, 'unknown');
 assert.equal(noClock.reason, 'evaluation_clock_unavailable');
 // Expired, but self-declared/unverified: unknown, never automatic not_met.
 const unverifiedExpired = assessRequirement(ieltsRule(), profile, {evaluationNow: NOW});
 assert.equal(unverifiedExpired.status, 'unknown');
 assert.equal(unverifiedExpired.reason, 'unverified_test_expiry');
 // Even a spoofed verificationStatus on a user_declared expiry cannot reject.
 const spoofed = {
  languageTest: verified(ieltsValue(undefined)),
  testExpiry: {value: '2025-06-30', origin: 'user_declared', verificationStatus: 'verified'}
 };
 assert.equal(assessRequirement(ieltsRule(), spoofed, {evaluationNow: NOW}).reason, 'unverified_test_expiry');
 // Verified past expiry rejects; verified future expiry passes.
 const verifiedExpired = {
  languageTest: verified(ieltsValue(undefined)),
  testExpiry: {value: '2025-06-30', origin: 'document_extracted', verificationStatus: 'verified', claimIds: []}
 };
 const expired = assessRequirement(ieltsRule(), verifiedExpired, {evaluationNow: NOW});
 assert.equal(expired.status, 'not_met');
 assert.equal(expired.reason, 'test_score_expired');
 const verifiedCurrent = {
  languageTest: verified(ieltsValue(undefined)),
  testExpiry: {value: '2027-06-30', origin: 'document_extracted', verificationStatus: 'verified', claimIds: []}
 };
 assert.equal(assessRequirement(ieltsRule(), verifiedCurrent, {evaluationNow: NOW}).status, 'met');
 // Unverified future expiry does not block a passing score.
 const declaredCurrent = manualProfileUpdates({
  languageTest: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 7, speaking: 7}},
  testExpiry: '2027-06-30'
 });
 assert.equal(assessRequirement(ieltsRule(), declaredCurrent, {evaluationNow: NOW}).status, 'met');
 // A failed score threshold keeps its own reason before expiry is considered.
 const failing = manualProfileUpdates({
  languageTest: {test: 'IELTS Academic', overall: 6, bands: {listening: 6, reading: 6, writing: 6, speaking: 6}},
  testExpiry: '2025-06-30'
 });
 const failedThreshold = assessRequirement(ieltsRule(), failing, {evaluationNow: NOW});
 assert.equal(failedThreshold.status, 'not_met');
 assert.equal(failedThreshold.reason, 'test_thresholds_not_met');
 // Malformed stored expiry values fail closed.
 const invalid = {languageTest: verified(ieltsValue(undefined)), testExpiry: {value: '2025-02-30', origin: 'document_extracted', verificationStatus: 'verified'}};
 const invalidResult = assessRequirement(ieltsRule(), invalid, {evaluationNow: NOW});
 assert.equal(invalidResult.status, 'unknown');
 assert.equal(invalidResult.reason, 'invalid_test_expiry');
 // TOEFL uses the same expiry gate.
 const toeflRule = req({id: 'toefl', type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 90, eachSectionMin: 20});
 const toeflExpired = {
  languageTest: verified({test: 'TOEFL iBT', overall: 100, sections: {reading: 25, listening: 25, speaking: 25, writing: 25}}),
  testExpiry: {value: '2025-06-30', origin: 'issuer_verified', verificationStatus: 'verified'}
 };
 assert.equal(assessRequirement(toeflRule, toeflExpired, {evaluationNow: NOW}).reason, 'test_score_expired');
});

// ---------------------------------------------------------------------------
// Priority 2 — latent defects (FIN-01..FIN-05)
// ---------------------------------------------------------------------------

test('FIN-01: an unspecified timezone at an evaluation-date validity boundary fails closed', () => {
 const window = {monthsValid: 24, anchorKind: 'evaluation_date', boundaryInclusive: true};
 const profile = {languageTest: verified(ieltsValue('2024-12-17'))};
 const boundary = assessRequirement(ieltsRule({validityWindow: window}), profile, {evaluationNow: '2026-12-18T01:00:00Z'});
 assert.equal(boundary.status, 'unknown');
 assert.equal(boundary.reason, 'unresolved_validity_timezone');
 // A reviewed timezone resolves the same instant to the local day and decides normally.
 const vancouver = assessRequirement(ieltsRule({validityWindow: {...window, anchorTimezone: 'America/Vancouver'}}), profile, {evaluationNow: '2026-12-18T01:00:00Z'});
 assert.equal(vancouver.status, 'met');
 const vancouverExpired = assessRequirement(ieltsRule({validityWindow: {...window, anchorTimezone: 'America/Vancouver'}}), profile, {evaluationNow: '2026-12-18T08:00:00Z'});
 assert.equal(vancouverExpired.status, 'not_met');
 assert.equal(vancouverExpired.reason, 'test_score_expired');
 // A result that is expired in every possible timezone remains definitive without a timezone.
 const clearlyExpired = assessRequirement(ieltsRule({validityWindow: window}), profile, {evaluationNow: '2026-12-19T12:00:00Z'});
 assert.equal(clearlyExpired.status, 'not_met');
 // Invalid timezone / anchor metadata fails closed.
 assert.equal(assessRequirement(ieltsRule({validityWindow: {...window, anchorTimezone: 'Mars/Olympus'}}), profile, {evaluationNow: '2026-12-18T01:00:00Z'}).reason, 'unsupported_validity_window');
 assert.equal(assessRequirement(ieltsRule({validityWindow: {...window, anchorKind: 'course_start_tbd', anchorDate: '2027-09-01'}}), profile, {evaluationNow: '2026-12-18T01:00:00Z'}).reason, 'unsupported_validity_window');
});

test('FIN-02: calendar identity is validated and Solar Hijri dates are never read as Gregorian employment', () => {
 const shDates = [job('1401-01-01', '1403-06-01')];
 const ambiguous = assessRequirement(workRule(24), {workExperience: issuer(shDates)}, {evaluationNow: NOW});
 assert.equal(ambiguous.status, 'unknown');
 assert.equal(ambiguous.reason, 'ambiguous_employment_calendar');
 const explicitGregorian = assessRequirement(workRule(24), {workExperience: issuer([job('1401-01-01', '1403-06-01', {calendar: 'gregorian'})])}, {evaluationNow: NOW});
 assert.equal(explicitGregorian.status, 'unknown');
 assert.equal(explicitGregorian.reason, 'invalid_employment_calendar');
 // Explicit Solar Hijri is converted to Gregorian before duration calculation.
 const solarHijri = assessRequirement(workRule(24), {workExperience: issuer([job('1401-01-01', '1403-06-01', {calendar: 'solar_hijri'})])}, {evaluationNow: NOW});
 assert.equal(solarHijri.status, 'met');
 const exactly18 = assessRequirement(workRule(18), {workExperience: issuer([job('1401-01-01', '1402-06-30', {calendar: 'solar_hijri'})])}, {evaluationNow: NOW});
 assert.equal(exactly18.status, 'met', '1401-01-01..1402-06-30 SH converts to 2022-03-21..2023-09-21 (18 months)');
 // Invalid dates and mismatched calendar identities fail closed.
 assert.equal(assessRequirement(workRule(12), {workExperience: issuer([job('1402-12-30', '1403-01-01', {calendar: 'solar_hijri'})])}, {evaluationNow: NOW}).reason, 'invalid_employment_dates');
 assert.equal(assessRequirement(workRule(12), {workExperience: issuer([{startDate: '1401-01-01', endDate: '1402-06-30', startCalendar: 'solar_hijri', endCalendar: 'gregorian'}])}, {evaluationNow: NOW}).reason, 'invalid_employment_calendar');
 assert.equal(assessRequirement(workRule(12), {workExperience: issuer([job('2024-01-01', '2024-12-31', {calendar: 'solar_hijri', startCalendar: 'gregorian'})])}, {evaluationNow: NOW}).reason, 'invalid_employment_calendar');
 assert.equal(assessRequirement(workRule(12), {workExperience: issuer([job('2024-12-31', '2024-01-01')])}, {evaluationNow: NOW}).reason, 'invalid_employment_dates');
});

test('FIN-03: duplicate employment periods across calendars merge once and are not double-counted', () => {
 const duplicatePeriods = [
  job('2022-03-21', '2023-09-22'),
  job('1401-01-01', '1402-06-30', {calendar: 'solar_hijri'})
 ];
 const eighteen = assessRequirement(workRule(18), {
  workExperience: {...issuer(duplicatePeriods), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(eighteen.status, 'met', 'the overlapping 18-month post counts once, not as 36 months');
 const twentyFour = assessRequirement(workRule(24), {
  workExperience: {...issuer(duplicatePeriods), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(twentyFour.status, 'not_met', 'duplicate calendar copies cannot reach a 24-month minimum');
 assert.equal(twentyFour.reason, 'work_experience_not_met');
 const incomplete = assessRequirement(workRule(24), {workExperience: issuer(duplicatePeriods)}, {evaluationNow: NOW});
 assert.equal(incomplete.status, 'unknown');
 assert.equal(incomplete.reason, 'incomplete_work_experience_history');
 // Solar Hijri without explicit calendar identity stays unresolved instead of duplicating.
 const ambiguous = assessRequirement(workRule(18), {
  workExperience: {...issuer([job('2022-03-21', '2023-09-22'), job('1401-01-01', '1402-06-30')]), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(ambiguous.status, 'unknown');
 assert.equal(ambiguous.reason, 'ambiguous_employment_calendar');
});

test('FIN-04: self-declared completeness flags alone never justify a short-history rejection', () => {
 const shortPeriods = [job('2025-01-01', '2025-06-01')];
 for (const extra of [{historyComplete: true}, {complete: true}, {completeness: 'complete'}]) {
  const declared = assessRequirement(workRule(24), {
   workExperience: {value: shortPeriods, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user', ...extra}
  }, {evaluationNow: NOW});
  assert.equal(declared.status, 'unknown', `${JSON.stringify(extra)} on self-report must not reject`);
  assert.equal(declared.reason, 'incomplete_work_experience_history');
 }
 // A self-declared history that spoofs "verified" still cannot reject.
 const spoofed = assessRequirement(workRule(24), {
  workExperience: {value: shortPeriods, origin: 'user_declared', verificationStatus: 'verified', historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(spoofed.status, 'unknown');
 assert.equal(spoofed.reason, 'incomplete_work_experience_history');
 // Extracted but unverified history is also insufficient.
 const unverified = assessRequirement(workRule(24), {
  workExperience: {value: shortPeriods, origin: 'document_extracted', verificationStatus: 'not_verified', historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(unverified.status, 'unknown');
 assert.equal(unverified.reason, 'incomplete_work_experience_history');
 // Verified, complete short history is allowed to be not_met.
 const verifiedShort = assessRequirement(workRule(24), {
  workExperience: {...issuer(shortPeriods), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(verifiedShort.status, 'not_met');
 assert.equal(verifiedShort.reason, 'work_experience_not_met');
 // Verified history without a completeness flag remains unknown.
 const noFlag = assessRequirement(workRule(24), {workExperience: issuer(shortPeriods)}, {evaluationNow: NOW});
 assert.equal(noFlag.status, 'unknown');
 assert.equal(noFlag.reason, 'incomplete_work_experience_history');
});

test('FIN-05: duration adds contiguous monthly contracts without an unapproved month-counting policy', () => {
 const monthlyContracts = Array.from({length: 12}, (_, index) => {
  const month = String(index + 1).padStart(2, '0');
  const lastDay = new Date(Date.UTC(2024, index + 1, 0)).getUTCDate();
  return job(`2024-${month}-02`, `2024-${month}-${lastDay}`);
 });
 const audited = assessRequirement(workRule(10), {
  workExperience: {...issuer(monthlyContracts), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(audited.status, 'unknown', '12 separate monthly contracts total 354 days but are not one continuous period');
 assert.equal(audited.reason, 'employment_duration_policy_unresolved');
 // 298 total days (9 whole months + 24 leftover days) against 10 months lies inside [280, 310): unknown.
 const unresolved = assessRequirement(workRule(10), {
  workExperience: {...issuer([job('2024-01-02', '2024-10-25')]), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(unresolved.status, 'unknown');
 assert.equal(unresolved.reason, 'employment_duration_policy_unresolved');
 // Same history against 12 months (336-day lower bound) is safely too short.
 const safelyShort = assessRequirement(workRule(12), {
  workExperience: {...issuer([job('2024-01-02', '2024-10-25')]), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(safelyShort.status, 'not_met');
 assert.equal(safelyShort.reason, 'work_experience_not_met');
 // Aligned whole-month intervals keep the existing exact comparison.
 const threeMonths = [job('2024-01-01', '2024-04-01')];
 assert.equal(assessRequirement(workRule(3), {workExperience: {...issuer(threeMonths), historyComplete: true}}, {evaluationNow: NOW}).status, 'met');
 assert.equal(assessRequirement(workRule(4), {workExperience: {...issuer(threeMonths), historyComplete: true}}, {evaluationNow: NOW}).status, 'not_met');
});

test('Review 4.2: day aggregation does not create met across separate periods under RULE-09', () => {
 const twoShortJobs = [job('2024-01-01', '2024-01-16'), job('2024-02-01', '2024-02-16')];
 const separate = assessRequirement(workRule(1), {
  workExperience: {...issuer(twoShortJobs), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(separate.status, 'unknown', '32 days across two separate 16-day jobs must not become met');
 assert.equal(separate.reason, 'employment_duration_policy_unresolved');
 // A single continuous 31-day period still satisfies the one-month upper bound.
 const continuous = assessRequirement(workRule(1), {
  workExperience: {...issuer([job('2024-01-01', '2024-01-31')]), historyComplete: true}
 }, {evaluationNow: NOW});
 assert.equal(continuous.status, 'met');
 assert.equal(continuous.reason, 'work_experience_met');
});

test('Review 4.1: /api/evaluate uses an explicit server clock for a stored future testExpiry', async () => {
 const text = 'Applicants must have IELTS Academic 6.5 overall, with no band below 6.0.';
 const program = {
  id: 'synthetic-review-4-1', coverageComplete: true,
  sourceUrl: 'https://example.edu/award', sourceText: text,
  sourceDigest: createHash('sha256').update(text).digest('hex'),
  review: {status: 'approved', sourceVerification: 'official_source_reviewed', reviewedAt: '2026-10-29T00:00:00Z', expiresAt: '2030-01-01T00:00:00Z'},
  rules: [{id: 'english', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6, sourceExcerpt: text}]
 };
 const dir = mkdtempSync(path.join(tmpdir(), 'bursyar-review-4-1-'));
 const documents = new DocumentStore(path.join(dir, 'docs.db'));
 const startServer = async clock => {
  const server = createInferenceServer({
   projectId: 'demo-bursyar', origin: 'http://localhost', documents,
   catalog: createScholarshipCatalog([program], {now: clock}), evaluationClock: clock,
   quota: {reserve() { throw Error('no inference'); }}, infer: async () => { throw Error('no model'); },
   verify: async uid => ({uid, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true}),
   diagnose() {}
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
 };
 const evaluate = async server => {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/evaluate`, {
   method: 'POST', headers: {authorization: 'Bearer student', 'content-type': 'application/json'},
   // A client-supplied evaluationNow must never select the server clock.
   body: JSON.stringify({scholarshipId: program.id, evaluationNow: '2030-01-01T00:00:00Z'})
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  return body.results.find(result => result.requirementId === 'english');
 };
 try {
  documents.updateProfile('student', {consent: true, values: {
   languageTest: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 7, speaking: 7}},
   testExpiry: '2027-06-30'
  }});
  let server = await startServer(() => Date.parse('2026-12-13T09:00:00Z'));
  try {
   const beforeExpiry = await evaluate(server);
   assert.equal(beforeExpiry.status, 'met');
   assert.equal(beforeExpiry.reason, 'test_thresholds_met');
  } finally { await new Promise(resolve => server.close(resolve)); }
  server = await startServer(() => Date.parse('2027-07-02T00:00:00Z'));
  try {
   const afterExpiry = await evaluate(server);
   assert.equal(afterExpiry.status, 'unknown');
   assert.equal(afterExpiry.reason, 'unverified_test_expiry');
  } finally { await new Promise(resolve => server.close(resolve)); }
 } finally {
  documents.close();
  rmSync(dir, {recursive: true, force: true});
 }
});

// ---------------------------------------------------------------------------
// Follow-up audit fixes — IND-08 and IND-09 (production paths)
// ---------------------------------------------------------------------------

test('IND-08: a stricter unselected line on the same page forces review of the selected threshold', () => {
 const weaker = 'Applicants must have IELTS Academic 6.5 overall, with no band below 6.0.';
 const stronger = 'Applicants must have IELTS Academic 7.0 overall, with no band below 6.5.';
 const text = `Eligibility\n${weaker}\nFor the Medicine track:\n${stronger}\n`;
 const evidence = {
  sourceUrl: SRC,
  sourceDigest: createHash('sha256').update(text).digest('hex'),
  criteria: [{id: 'c1', excerpt: weaker, required: true}]
 };
 const compiled = compileRequirements(evidence, {text, sourceUrl: SRC});
 const selected = compiled.rules.find(rule => rule.id === 'c1');
 assert.equal(selected.ambiguous, true);
 assert.equal(selected.compilerStatus, 'requires_review');
 assert.ok(compiled.contradictions.some(entry => entry.requirementIds.includes('c1')));
 const profile = manualProfileUpdates({
  languageTest: {test: 'IELTS Academic', overall: 6.5, bands: {listening: 6.5, reading: 6.5, writing: 6, speaking: 6.5}}
 });
 const result = assessRequirement(selected, profile);
 assert.equal(result.status, 'unknown');
 assert.notEqual(result.status, 'met');

 // A weaker unselected line does not block a selected stricter threshold.
 const strongerEvidence = {
  sourceUrl: SRC,
  sourceDigest: createHash('sha256').update(text).digest('hex'),
  criteria: [{id: 'c2', excerpt: stronger, required: true}]
 };
 const strongerCompiled = compileRequirements(strongerEvidence, {text, sourceUrl: SRC});
 const selectedStronger = strongerCompiled.rules.find(rule => rule.id === 'c2');
 assert.equal(selectedStronger.ambiguous, false);
 assert.equal(selectedStronger.compilerStatus, 'supported');
 const strongProfile = manualProfileUpdates({
  languageTest: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 7, speaking: 7}}
 });
 assert.equal(assessRequirement(selectedStronger, strongProfile).status, 'met');

 // Same-dimension stricter lines for degree, GPA and TOEFL also fail closed.
 for (const [selectedLine, stricterLine] of [
  ['Applicants must hold a bachelor degree.', 'Applicants must hold a master degree.'],
  ['Applicants must hold a minimum GPA of 3.0 on a 4.0 scale.', 'Applicants must hold a minimum GPA of 3.5 on a 4.0 scale.'],
  ['Applicants must have TOEFL iBT 90 overall, with no section below 20.', 'Applicants must have TOEFL iBT 100 overall, with no section below 22.']
 ]) {
  const lines = `Eligibility\n${selectedLine}\nTrack requirement:\n${stricterLine}\n`;
  const output = compileRequirements({
   sourceUrl: SRC,
   sourceDigest: createHash('sha256').update(lines).digest('hex'),
   criteria: [{id: 'selected', excerpt: selectedLine, required: true}]
  }, {text: lines, sourceUrl: SRC});
  const rule = output.rules.find(item => item.id === 'selected');
  assert.equal(rule.ambiguous, true, selectedLine);
  assert.equal(rule.compilerStatus, 'requires_review', selectedLine);
 }
});

test('IND-09: a deadline rule without a programme binding accepts no submission receipt', () => {
 const text = 'Applications close 15 January 2027 at 23:59 UTC.';
 const program = rule => ({
  id: 'synthetic-deadline', sourceUrl: SRC, sourceText: text,
  sourceDigest: createHash('sha256').update(text).digest('hex'), coverageComplete: true,
  review: {status: 'synthetic_fixture'}, rules: [rule]
 });
 const unbound = {id: 'deadline', type: 'deadline', deadline: '2027-01-15T23:59:00Z', sourceExcerpt: text};
 const receipt = (value, programmeId) => ({
  applicationSubmitted: {
   value, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user',
   ...(programmeId === undefined ? {} : {programmeId})
  }
 });
 // Exact IND-09 case: a profile-schema receipt carries no programme binding.
 const declared = manualProfileUpdates({applicationSubmitted: '2026-12-01T10:00:00Z'});
 assert.equal(evaluateReviewedScholarship(program(unbound), declared).results[0].status, 'unknown');
 // An unbound rule also ignores a receipt that happens to name a programme.
 assert.equal(evaluateReviewedScholarship(program(unbound), receipt('2026-12-01T10:00:00Z', 'PROGRAMME-A')).results[0].status, 'unknown');
 // A bound rule accepts only a matching receipt and still decides late submissions.
 const bound = {...unbound, submissionProgrammeId: 'PROGRAMME-A'};
 assert.equal(evaluateReviewedScholarship(program(bound), receipt('2026-12-01T10:00:00Z', 'PROGRAMME-A')).results[0].status, 'met');
 assert.equal(evaluateReviewedScholarship(program(bound), receipt('2027-02-01T10:00:00Z', 'PROGRAMME-A')).results[0].status, 'not_met');
 assert.equal(evaluateReviewedScholarship(program(bound), receipt('2026-12-01T10:00:00Z', 'PROGRAMME-B')).results[0].status, 'unknown');
 assert.equal(evaluateReviewedScholarship(program(bound), receipt('2026-12-01T10:00:00Z')).results[0].status, 'unknown');
 // Missing, blank or non-string rule bindings fail closed.
 for (const submissionProgrammeId of ['', '   ', null, 42]) {
  assert.equal(evaluateReviewedScholarship(program({...unbound, submissionProgrammeId}), receipt('2026-12-01T10:00:00Z', 'PROGRAMME-A')).results[0].status, 'unknown');
 }
});

// ---------------------------------------------------------------------------
// Reference evaluator audit follow-ups — IND-10, IND-11, IND-12, IND-16,
// IND-17 and IND-18. The evaluator remains non-authoritative; production
// Phase C gates stay disabled in the separate guard below.
// ---------------------------------------------------------------------------

test('IND-10: stale in-progress award cutoff fails closed in the reference evaluator', () => {
 const rule = {
  id: 'cond', type: 'conditional_admission_gate', minimum: 'bachelor', allowInProgress: true,
  mustAwardBefore: '2026-09-01',
  followUpConditions: [{code: 'submit_final_diploma', description: 'Submit the conferred diploma before matriculation.'}],
  sourceExcerpt: 'Synthetic.'
 };
 const profile = {
  credentialType: verified('bachelor'),
  completion: verified('in_progress'),
  expectedCompletionDate: verified('2026-08-15')
 };
 const result = evaluateV4Rule(rule, profile, {evaluationNow: '2026-12-12T12:00:00Z'});
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'conditional_completion_date_passed');
});

test('IND-11: unstated recognition and self-declared Grade 12 cannot fund a preparatory pathway', () => {
 const rule = {
  id: 'route', type: 'pathway_routing', sourceExcerpt: 'Synthetic.',
  direct: [{type: 'minimum_degree', minimum: 'bachelor'}],
  preparatory: {
   fundingCoversPreparatory: true,
   followUpConditions: [{code: 'pass_foundation', description: 'Pass the foundation year.'}],
   rules: [{type: 'afghan_secondary_credential', acceptedCredentials: ['grade_12_general']}]
  }
 };
 const profile = manualProfileUpdates({
  degree: 'secondary', credentialType: 'grade_12_general', completion: 'awarded', educationCountry: 'AF'
 });
 const result = evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'preparatory_pathway_requires_recognition_and_funding_check');
 // Even verified recognition cannot promote an unverified self-declared credential.
 const withRecognition = {...profile, institutionRecognition: issuer({pathway: 'preparatory', confirmed: true})};
 assert.equal(evaluateV4Rule(rule, withRecognition, {evaluationNow: NOW}).status, 'unknown');
});

test('IND-12: funded preparatory met without follow-up obligations fails closed', () => {
 const rule = {
  id: 'route', type: 'pathway_routing', sourceExcerpt: 'Synthetic.',
  direct: [{type: 'minimum_degree', minimum: 'bachelor'}],
  preparatory: {
   fundingCoversPreparatory: true, receivingInstitutionRecognitionRequired: true, followUpConditions: [],
   rules: [{type: 'afghan_secondary_credential', acceptedCredentials: ['grade_12_general']}]
  }
 };
 const profile = {
  degree: verified('secondary'),
  credentialType: verified('grade_12_general'),
  completion: verified('awarded'),
  institutionRecognition: issuer({pathway: 'preparatory', confirmed: true})
 };
 const result = evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'incomplete_conditional_followup_obligations');
});

test('IND-16: an unbound deadline rule rejects a submitted receipt that names another scholarship', () => {
 const rule = {
  id: 'deadline', type: 'deadline', deadline: '2027-01-15T23:59:00Z',
  lateSubmissionsAllowed: false, sourceExcerpt: 'Synthetic.'
 };
 const profile = {
  applicationSubmission: {
   value: {
    state: 'submitted', submittedAt: '2026-12-01T10:00:00Z',
    scholarshipId: 'OTHER-SCHOLARSHIP', cycleId: '2025-2026'
   },
   origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'
  }
 };
 const result = evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'submission_binding_mismatch');
});

test('IND-17: a self-report cannot spoof verified provenance to unlock a policy-gated not_met', () => {
 const rule = {
  id: 'apostille', type: 'document_authentication_constraint', document: 'transcripts',
  requiredMethod: 'wet_ink_mfa_apostille', originalPaperRequired: true,
  acceptedSubstitutes: [], excludedSubstitutes: ['electronic_copy'],
  waiverPolicy: 'explicitly_prohibited', cutoff: '2027-01-20T23:59:00Z', sourceExcerpt: 'Synthetic.'
 };
 const value = {
  document: 'transcripts', method: 'wet_ink_mfa_apostille',
  availability: 'unavailable_before_cutoff', heldSubstitutes: []
 };
 const policyFlags = {...DEFAULT_POLICY_FLAGS, allowDeclaredUnavailabilityNotMet: true};
 const declared = evaluateV4Rule(rule, {
  documentAuthentication: {value, origin: 'user_declared', verificationStatus: 'verified'}
 }, {evaluationNow: NOW, policyFlags});
 assert.equal(declared.status, 'unknown');
 assert.equal(declared.reason, 'unverified_authentication_evidence');
 // The policy gate stays intact only for documented/issuer verification.
 const documented = evaluateV4Rule(rule, {
  documentAuthentication: issuer(value)
 }, {evaluationNow: NOW, policyFlags});
 assert.equal(documented.status, 'not_met');
 assert.equal(documented.reason, 'non_waivable_authentication_unavailable');
 assert.equal(evaluateV4Rule(rule, {documentAuthentication: issuer(value)}, {evaluationNow: NOW}).status, 'unknown');
});

test('IND-18: a conditional offer gate cannot be met entirely from self-declared facts', () => {
 const rule = {
  id: 'cond', type: 'conditional_admission_gate', minimum: 'bachelor', allowInProgress: true,
  mustAwardBefore: '2027-09-01', requiredInterimEvidence: ['official_interim_transcript'],
  followUpConditions: [{code: 'submit_final_diploma', description: 'Submit the conferred diploma.'}],
  sourceExcerpt: 'Synthetic.'
 };
 const sd = value => ({value, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'});
 const declared = evaluateV4Rule(rule, {
  credentialType: sd('bachelor'), completion: sd('in_progress'),
  expectedCompletionDate: sd('2027-06-30'), documents: sd(['official_interim_transcript'])
 }, {evaluationNow: NOW});
 assert.equal(declared.status, 'unknown');
 assert.equal(declared.reason, 'unverified_conditional_evidence');
 // Documented and verified evidence still reaches conditional met with obligations.
 const documented = evaluateV4Rule(rule, {
  credentialType: verified('bachelor'), completion: verified('in_progress'),
  expectedCompletionDate: verified('2027-06-30'), documents: verified(['official_interim_transcript'])
 }, {evaluationNow: NOW});
 assert.equal(documented.status, 'met');
 assert.deepEqual(documented.followUpConditions, ['submit_final_diploma']);
});

// ---------------------------------------------------------------------------
// Priority 3 — policy safety, reference authority, threshold combination
// ---------------------------------------------------------------------------

test('RULE-10 default is off and the reference evaluator is marked non-authoritative', () => {
 assert.equal(DEFAULT_POLICY_FLAGS.allowUnsubmittedExpiredDeadlineNotMet, false);
 assert.equal(V4_REFERENCE_AUTHORITY, 'non-authoritative');
 const header = readFileSync(path.join(ROOT, 'tests/helpers/v4-reference-evaluator.js'), 'utf8').slice(0, 800);
 assert.match(header, /NON-AUTHORITATIVE TEST REFERENCE/);
});

test('production catalog, compiler and writable profile paths cannot emit work_experience or validityWindow', () => {
 const forbidden = new Set(['work_experience', 'workExperience', 'validityWindow']);
 const contains = value => {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(contains);
  return Object.entries(value).some(([key, nested]) => forbidden.has(key) || contains(nested));
 };
 assert.equal(contains(defaultCatalog), false, 'default production catalog');
 assert.equal(PROFILE_FIELDS.includes('workExperience'), false);
 assert.equal(PROFILE_FIELDS.includes('work_experience'), false);
 assert.equal(PROFILE_FIELDS.includes('validityWindow'), false);
 assert.equal(validProfileValue('workExperience', []), false);
 assert.equal(validProfileValue('validityWindow', {monthsValid: 24}), false);
 assert.throws(() => manualProfileUpdates({workExperience: []}));
 assert.throws(() => manualProfileUpdates({validityWindow: {monthsValid: 24}}));
 assert.throws(() => prepareClaims('DOC-1', [{field: 'workExperience', value: [], sourceExcerpt: 'x'}]));
 assert.throws(() => prepareClaims('DOC-1', [{field: 'validityWindow', value: {}, sourceExcerpt: 'x'}]));
 assert.throws(() => mergeProfile({}, {workExperience: {value: [], origin: 'user_declared', verificationStatus: 'not_verified'}}));
 assert.throws(() => mergeProfile({}, {validityWindow: {value: {}, origin: 'user_declared', verificationStatus: 'not_verified'}}));
 const text = [
  'Eligibility',
  "Applicants must hold a bachelor's degree.",
  'Applicants must have at least 2 years of full-time work experience.',
  'IELTS scores must be valid for 2 years.'
 ].join('\n');
 const evidence = {
  sourceUrl: SRC,
  sourceDigest: createHash('sha256').update(text).digest('hex'),
  criteria: [
   {id: 'c1', excerpt: "Applicants must hold a bachelor's degree.", required: true},
   {id: 'c2', excerpt: 'Applicants must have at least 2 years of full-time work experience.', required: true},
   {id: 'c3', excerpt: 'IELTS scores must be valid for 2 years.', required: true}
  ]
 };
 const compiled = compileRequirements(evidence, {text, sourceUrl: SRC});
 assert.equal(contains(compiled), false, 'compiler output');
 assert.equal(compiled.rules.some(rule => rule.type === 'work_experience'), false);
});

test('unapproved Phase C rule types remain disabled in production', () => {
 const phaseCTypes = [
  'field_of_study', 'gre_score', 'track_scoped_rule', 'nationality_group_track',
  'application_rounds', 'document_authentication_constraint', 'conditional_admission_gate', 'pathway_routing'
 ];
 for (const type of phaseCTypes) {
  const program = {
   id: 'synthetic-program', sourceUrl: SRC, sourceText: 'Synthetic excerpt.', sourceDigest: createHash('sha256').update('Synthetic excerpt.').digest('hex'),
   coverageComplete: true, review: {status: 'approved'}, rules: [{id: 'r1', type, sourceExcerpt: 'Synthetic excerpt.'}]
  };
  const result = evaluateReviewedScholarship(program, {});
  assert.equal(result.results[0].status, 'unknown', `${type} must remain unknown until owner approval`);
  assert.equal(result.summary, 'unknown');
 }
});

test('Math.max applies the stricter of uniform and per-section thresholds (LIM-V4-01 / audit A-1)', () => {
 const allSeven = verified(ieltsValue(undefined));
 // Map stricter than uniform: 7.5 overrides 6.0 for writing.
 let result = assessRequirement(ieltsRule({overallMin: 6, eachBandMin: 6, bandMins: {writing: 7.5}}), {languageTest: allSeven});
 assert.equal(result.status, 'not_met');
 assert.equal(result.reason, 'test_thresholds_not_met');
 // Uniform stricter than map: 7.0 overrides 6.5 for reading and still applies to other bands.
 const allSixHalf = verified(ieltsValue('2026-12-01', {listening: 6.5, reading: 6.5, writing: 6.5, speaking: 6.5}));
 result = assessRequirement(ieltsRule({overallMin: 6, eachBandMin: 7, bandMins: {reading: 6.5}}), {languageTest: allSixHalf});
 assert.equal(result.status, 'not_met');
 // A lower map value never relaxes the uniform threshold.
 result = assessRequirement(ieltsRule({overallMin: 6, eachBandMin: 7, bandMins: {reading: 6}}), {languageTest: allSixHalf});
 assert.equal(result.status, 'not_met');
 result = assessRequirement(ieltsRule({overallMin: 6, eachBandMin: 6, bandMins: {writing: 6.5}}), {languageTest: allSeven});
 assert.equal(result.status, 'met');
 // Invalid threshold shapes still fail closed.
 result = assessRequirement(ieltsRule({eachBandMin: 6, bandMins: {writing: 11}}), {languageTest: allSeven});
 assert.equal(result.status, 'unknown');
 assert.equal(result.reason, 'unsupported_test_rule');
 result = assessRequirement(ieltsRule({eachBandMin: 6, bandMins: {essay: 6}}), {languageTest: allSeven});
 assert.equal(result.status, 'unknown');
 // TOEFL: stricter map versus stricter uniform, with overall equal to the section sum.
 const toeflRule = (extra = {}) => req({id: 'toefl', type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 85, ...extra});
 const toeflValue = sections => ({test: 'TOEFL iBT', overall: Object.values(sections).reduce((a, b) => a + b, 0), sections});
 const t1 = assessRequirement(toeflRule({eachSectionMin: 20, sectionMins: {writing: 24}}), {
  languageTest: verified(toeflValue({reading: 22, listening: 22, speaking: 22, writing: 23}))
 });
 assert.equal(t1.status, 'not_met');
 const t2 = assessRequirement(toeflRule({eachSectionMin: 24, sectionMins: {writing: 20}}), {
  languageTest: verified(toeflValue({reading: 24, listening: 24, speaking: 24, writing: 20}))
 });
 assert.equal(t2.status, 'not_met');
 const t3 = assessRequirement(toeflRule({eachSectionMin: 20, sectionMins: {writing: 22}}), {
  languageTest: verified(toeflValue({reading: 23, listening: 23, speaking: 23, writing: 22}))
 });
 assert.equal(t3.status, 'met');
 assert.equal(assessRequirement(toeflRule({eachSectionMin: 20, sectionMins: {writing: 31}}), {
  languageTest: verified(toeflValue({reading: 24, listening: 24, speaking: 24, writing: 24}))
 }).reason, 'unsupported_test_rule');
 assert.equal(assessRequirement(toeflRule({eachSectionMin: 20, bandMins: {writing: 22}}), {
  languageTest: verified(toeflValue({reading: 24, listening: 24, speaking: 24, writing: 24}))
 }).reason, 'unsupported_test_rule');
 // The non-authoritative reference evaluator uses the same Math.max combination.
 assert.equal(evaluateV4Rule({id: 'ielts', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6, eachBandMin: 6, bandMins: {writing: 7.5}, sourceExcerpt: 'Synthetic.'}, {languageTest: allSeven}, {evaluationNow: NOW}).status, 'not_met');
 assert.equal(evaluateV4Rule({id: 'toefl', type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 85, eachSectionMin: 24, sectionMins: {writing: 20}, sourceExcerpt: 'Synthetic.'}, {languageTest: verified(toeflValue({reading: 24, listening: 24, speaking: 24, writing: 20}))}, {evaluationNow: NOW}).status, 'not_met');
});

test('historical V4 fixture expectations stay intact; corrected expectations are layered separately', () => {
 const fixtures = JSON.parse(readFileSync(path.join(ROOT, 'tests/fixtures/evaluation/v4-regression-fixtures.json'), 'utf8'));
 const byId = new Map(fixtures.cases.map(item => [item.id, item]));
 for (const id of ['V4-REG-010', 'V4-REG-013']) {
  const item = byId.get(id);
  assert.equal(item.expected.v4DefaultStatus, 'not_met', `${id} historical default is preserved`);
  assert.equal(item.expected.v4PolicyEnabledStatus, 'not_met', `${id} policy-enabled status is preserved`);
  assert.deepEqual(fixtureCorrection(id).historical, {v4DefaultStatus: 'not_met'});
  assert.deepEqual(fixtureCorrection(id).corrected, {v4DefaultStatus: 'unknown'});
  const expected = correctedFixtureExpectations(item);
  assert.equal(expected.v4DefaultStatus, 'unknown', `${id} corrected default must fail closed`);
  assert.equal(item.policyFlagsRequiredForTarget.allowUnsubmittedExpiredDeadlineNotMet, true);
  const defaultResult = evaluateV4Rule(item.ruleContract, item.profileFacts, {
   evaluationNow: item.evaluationNow,
   policyFlags: DEFAULT_POLICY_FLAGS
  });
  assert.equal(defaultResult.status, 'unknown');
  const policyResult = evaluateV4Rule(item.ruleContract, item.profileFacts, {
   evaluationNow: item.evaluationNow,
   policyFlags: {...DEFAULT_POLICY_FLAGS, ...item.policyFlagsRequiredForTarget}
  });
  assert.equal(policyResult.status, 'not_met');
  assert.equal(policyResult.reason, item.expected.v4ReasonCode);
 }
 const flagged = fixtures.cases.filter(item => item.policyFlagsRequiredForTarget?.allowUnsubmittedExpiredDeadlineNotMet === true);
 assert.ok(flagged.every(item => correctedFixtureExpectations(item).v4DefaultStatus === 'unknown'), 'every RULE-10-gated fixture fails closed by default');

 // V4-REG-050 keeps its historical baseline status separately from the corrected engine expectation.
 const reg050 = byId.get('V4-REG-050');
 assert.equal(reg050.expected.baselineEngineStatus, 'met', 'V4-REG-050 historical baseline is preserved');
 assert.deepEqual(fixtureCorrection('V4-REG-050').historical, {baselineEngineStatus: 'met'});
 assert.deepEqual(fixtureCorrection('V4-REG-050').corrected, {baselineEngineStatus: 'unknown'});
 assert.equal(correctedFixtureExpectations(reg050).baselineEngineStatus, 'unknown');

 // V4-REG-014 keeps its historical expectation; corrected provenance fails closed.
 const reg014 = byId.get('V4-REG-014');
 assert.equal(reg014.expected.v4PolicyEnabledStatus, 'not_met');
 assert.equal(reg014.profileFacts.documentAuthentication.origin, 'user_declared');
 assert.deepEqual(fixtureCorrection('V4-REG-014').corrected, {
  v4PolicyEnabledStatus: 'unknown',
  v4ReasonCode: 'unverified_authentication_evidence'
 });
 const corrected014 = correctedFixtureExpectations(reg014);
 assert.equal(corrected014.v4PolicyEnabledStatus, 'unknown');
 const reg014Policy = evaluateV4Rule(reg014.ruleContract, reg014.profileFacts, {
  evaluationNow: reg014.evaluationNow,
  policyFlags: {...DEFAULT_POLICY_FLAGS, ...reg014.policyFlagsRequiredForTarget}
 });
 assert.equal(reg014Policy.status, 'unknown');
 assert.equal(reg014Policy.reason, 'unverified_authentication_evidence');
});

test('production modules never import the non-authoritative V4 reference evaluator', () => {
 const scan = dir => {
  const full = path.join(ROOT, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full).flatMap(name => {
   const entry = path.join(full, name);
   if (statSync(entry).isDirectory()) return scan(path.join(dir, name));
   if (!/\.(?:js|mjs|cjs)$/.test(name)) return [];
   return [[path.join(dir, name), readFileSync(entry, 'utf8')]];
  });
 };
 for (const dir of ['engine', 'src', 'scripts']) {
  for (const [file, source] of scan(dir)) {
   assert.equal(/v4-reference-evaluator/.test(source), false, `${file} must not import the test reference evaluator`);
  }
 }
});
