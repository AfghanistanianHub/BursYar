// Mission 11 (final): synthetic counterexamples for defects found in PR #181
// (work/mission10-integration-prep @ 4eaa277).
//
// All data is synthetic. This file is deliberately NOT named *.test.mjs, so
// `npm test` does not run it. Several cases FAIL today on purpose: each one
// asserts the conservative, owner-neutral outcome that the register in
// docs/mission07/POLICY-DECISIONS.md calls the fail-closed default.
//
//   BURSYAR_ROOT=/path/to/pr181-checkout node --test audit/mission11/final-regressions.audit.mjs
//
// Every target is production code in engine/eligibility.js. None is reachable
// from a live catalog or compiler rule today (no catalog/compiler emits
// work_experience or validityWindow, and workExperience is not a writable
// profile field). The cases are release gates for the day a rule does emit them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.BURSYAR_ROOT ? path.resolve(process.env.BURSYAR_ROOT) : path.resolve(here, '..', '..');
const {assessRequirement} = await import(pathToFileURL(path.join(ROOT, 'engine/eligibility.js')).href);

const base = {ambiguous: false, sourceUrl: 'https://scholarships.example.org/synthetic', sourceExcerpt: 'Synthetic excerpt.'};
const issuer = value => ({value, origin: 'issuer_verified', verificationStatus: 'verified', claimIds: []});
const job = (startDate, endDate, extra = {}) => ({startDate, endDate, ...extra});
const NOW = {evaluationNow: '2026-12-18T00:00:00Z'};
const work = (minimumMonths, extra = {}) => ({...base, id: 'syn-work', type: 'work_experience', minimumMonths, ...extra});
const ielts = (testDate, origin = 'issuer_verified') => ({
  value: {test: 'IELTS Academic', overall: 6.5, bands: {listening: 6.5, reading: 6.5, writing: 6.5, speaking: 6.5}, testDate},
  origin, verificationStatus: origin === 'issuer_verified' ? 'verified' : 'not_verified', claimIds: []
});
const ieltsRule = validityWindow => ({...base, id: 'syn-ielts', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6, eachBandMin: 5, validityWindow});

test('FIN-01 RULE-05 / INT-09-TZ residual: an evaluation-date anchor with no reviewed timezone must not decide a boundary day from the UTC calendar', () => {
  // 2026-12-18T01:00:00Z is 2026-12-18 in UTC but 2026-12-17 across the Americas.
  // The register's fail-closed default: an unspecified anchorTimezone on the
  // boundary day is unknown. #181 slices the UTC date and returns not_met.
  const r = assessRequirement(ieltsRule({monthsValid: 24, anchorKind: 'evaluation_date', boundaryInclusive: true}),
    {languageTest: ielts('2024-12-17')}, {evaluationNow: '2026-12-18T01:00:00Z'});
  assert.notEqual(r.status, 'not_met', `got ${r.status}/${r.reason}: one-day UTC/local disagreement decided as expired`);
});

test('FIN-02 RULE-09 incomplete evidence: Solar Hijri employment dates written in ISO form are not Gregorian evidence', () => {
  // Afghan employment letters are commonly dated 1401–1403 SH. Years before
  // 1900 are not plausible Gregorian employment and must not be counted.
  const r = assessRequirement(work(24), {workExperience: issuer([job('1401-01-01', '1403-06-01')])}, NOW);
  assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}`);
});

test('FIN-03 RULE-09 interval merging: the same post in two calendars must not be double-counted into met', () => {
  // 1401-01-01..1402-06-30 SH is about 2022-03-21..2023-09-21: the same 18 months.
  const r = assessRequirement(work(24), {workExperience: issuer([job('2022-03-21', '2023-09-22'), job('1401-01-01', '1402-06-30')])}, NOW);
  assert.notEqual(r.status, 'met', `got ${r.status}/${r.reason}: 18 months counted as 36`);
});

test('FIN-04 RULE-09 verification (unresolved): a self-declared "complete history" flag cannot turn a short self-report into not_met', () => {
  const r = assessRequirement(work(24), {workExperience: {value: [job('2025-01-01', '2025-06-01')], origin: 'user_declared', verificationStatus: 'not_verified', claimIds: [], historyComplete: true}}, NOW);
  assert.notEqual(r.status, 'not_met', `got ${r.status}/${r.reason}: ineligibility asserted from the applicant's own completeness flag`);
});

test('FIN-05 RULE-09 month arithmetic: contiguous monthly contracts with one-day gaps are not zero months', () => {
  // Twelve contracts, 2nd to last day of each month of 2024 (about 11.6 months of work).
  // #181 floors each interval separately (each counts as 0), so a verified, complete
  // history reads not_met against a 10-month minimum.
  const periods = Array.from({length: 12}, (_, i) => {
    const m = String(i + 1).padStart(2, '0');
    const last = new Date(Date.UTC(2024, i + 1, 0)).getUTCDate();
    return job(`2024-${m}-02`, `2024-${m}-${last}`, {fullTime: true});
  });
  const r = assessRequirement(work(10), {workExperience: {...issuer(periods), historyComplete: true}}, NOW);
  assert.notEqual(r.status, 'not_met', `got ${r.status}/${r.reason}: about 11.6 months of verified work counted as 0`);
});

test('FIN-06 control: the reviewed-timezone path (INT-09-TZ) stays correct', () => {
  const r = assessRequirement(ieltsRule({monthsValid: 24, anchorKind: 'evaluation_date', boundaryInclusive: true, anchorTimezone: 'America/Vancouver'}),
    {languageTest: ielts('2024-12-17')}, {evaluationNow: '2026-12-18T01:00:00Z'});
  assert.equal(r.status, 'met');
});

test('FIN-07 control: INT-09-CLOCK — no clock or future employment stays unknown', () => {
  assert.equal(assessRequirement(work(12), {workExperience: issuer([job('2020-01-01', '2023-01-01')])}).reason, 'evaluation_clock_unavailable');
  assert.equal(assessRequirement(work(12), {workExperience: issuer([job('2098-01-01', '2099-01-01')])}, NOW).status, 'unknown');
});
