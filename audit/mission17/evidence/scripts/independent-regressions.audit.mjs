// Mission 11 — independent synthetic counterexamples (audit package, not a release gate yet).
//
// Every profile, scholarship and document below is synthetic. No real student data.
// The file is deliberately NOT named *.test.mjs so that `npm test` / `node --test`
// does not pick it up on this audit branch: several cases FAIL today on purpose,
// because they document confirmed false-met / false-not-met paths.
//
// Run against any checkout (defaults to this repository):
//   node --test audit/mission11/independent-regressions.audit.mjs
//   BURSYAR_ROOT=/path/to/rc-checkout node --test audit/mission11/independent-regressions.audit.mjs
//
// Expectations encode the conservative, owner-neutral outcome (fail closed to
// `unknown`) — never an unapproved policy transition. When the owner approves a
// policy, update the expectation in the same change that implements it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.BURSYAR_ROOT ? path.resolve(process.env.BURSYAR_ROOT) : path.resolve(here, '..', '..');
const load = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

const {assessRequirement} = await load('engine/eligibility.js');
const {evaluateReviewedScholarship, createScholarshipCatalog} = await load('engine/deterministic.js');
const {compileRequirements} = await load('engine/compiler.js');
const {manualProfileUpdates} = await load('engine/profile-schema.js');

const V4_PATH = 'tests/helpers/v4-reference-evaluator.js';
const v4 = existsSync(path.join(ROOT, V4_PATH)) ? await load(V4_PATH) : null;
const v4test = (name, fn) => test(name, {skip: v4 ? false : `V4 reference evaluator absent at ${V4_PATH} (present on PR #177/#179 stack)`}, fn);

const SRC = 'https://scholarships.example.org/synthetic-call-2027';
const digest = text => createHash('sha256').update(text).digest('hex');
// Profile facts are built through the real student write path where one exists.
const declared = values => manualProfileUpdates(values);
const verified = (value, extra = {}) => ({value, origin: 'document_extracted', verificationStatus: 'verified', sourceDocumentId: 'SYN-DOC', ...extra});
const req = (r) => ({ambiguous: false, sourceUrl: SRC, sourceExcerpt: 'Synthetic excerpt.', ...r});
const NOW = '2026-12-12T12:00:00Z';

// ---------------------------------------------------------------------------
// A. Production engine (engine/eligibility.js, engine/deterministic.js, engine/compiler.js)
// ---------------------------------------------------------------------------

test('IND-01 recognition: Afghan Doctor of Medicine entered as "doctorate" must not satisfy a master\'s minimum', () => {
 // Afghan MD/DVM are first professional degrees, not research doctorates. The
 // profile form keeps `degree` and `credentialType` as separate inputs.
 const profile = declared({degree: 'doctorate', credentialType: 'medical_doctor', completion: 'awarded', educationCountry: 'AF'});
 const r = assessRequirement(req({id: 'deg', type: 'minimum_degree', minimum: 'master'}), profile);
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: professional first degree recorded as doctorate produced a definitive result`);
});

test('IND-02 recognition: Class 14 technical diploma entered as "bachelor" must not satisfy a bachelor minimum', () => {
 const profile = declared({degree: 'bachelor', credentialType: 'class_14_vocational', completion: 'awarded', educationCountry: 'AF'});
 const r = assessRequirement(req({id: 'deg', type: 'minimum_degree', minimum: 'bachelor'}), profile);
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: post-secondary diploma accepted as a bachelor's degree`);
});

test('IND-03 recognition: Grade 12 certificate contradicting a declared bachelor stays unknown', () => {
 const profile = declared({degree: 'bachelor', credentialType: 'grade_12_general', completion: 'awarded', educationCountry: 'AF'});
 const r = assessRequirement(req({id: 'deg', type: 'minimum_degree', minimum: 'bachelor'}), profile);
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: contradictory credential and award level were not flagged`);
});

test('IND-04 expired requirement: a stored, already-past testExpiry must stop an IELTS rule from reading "met"', () => {
 const profile = declared({
  languageTest: {test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 6.5, speaking: 7.5}},
  testExpiry: '2025-06-30'
 });
 const r = assessRequirement(req({id: 'ielts', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6}), profile);
 assert.notEqual(r.status, 'met', 'expired score read as met although the profile records its expiry');
});

test('IND-05 document barrier: a missing passport is never proof of ineligibility', () => {
 const program = syntheticProgram([{id: 'passport', type: 'document_available', document: 'passport', sourceExcerpt: 'A valid passport is required.'}], 'A valid passport is required.');
 const profile = declared({documents: ['transcripts'], recordsUnavailable: true});
 const out = evaluateReviewedScholarship(program, profile);
 assert.equal(out.results[0].status, 'unknown');
 assert.notEqual(out.summary, 'not_met');
});

test('IND-06 (production path of DEF-V4-02, not counted as independent): self-declared language exemption saved through the student profile route must not satisfy documented_exemption', () => {
 const program = syntheticProgram([{id: 'waiver', type: 'documented_exemption', field: 'languageExemption', expected: true, sourceExcerpt: 'Applicants with documented refugee status are exempt from the English test.'}], 'Applicants with documented refugee status are exempt from the English test.');
 const out = evaluateReviewedScholarship(program, declared({languageExemption: true}));
 assert.equal(out.results[0].status, 'unknown', `got ${out.results[0].status}: unverified self-report satisfied a documented exemption`);
});

test('IND-07 incomplete evidence: IELTS General Training is not IELTS Academic', () => {
 const profile = {languageTest: {value: {test: 'IELTS General Training', overall: 8, bands: {listening: 8, reading: 8, writing: 8, speaking: 8}}, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}};
 const r = assessRequirement(req({id: 'ielts', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6}), profile);
 assert.equal(r.status, 'unknown');
});

test('IND-08 source contradiction: a stricter unselected requirement on the same page must not leave the selected one reading "met"', () => {
 const a = 'Applicants must have IELTS Academic 6.5 overall, with no band below 6.0.';
 const b = 'Applicants must have IELTS Academic 7.0 overall, with no band below 6.5.';
 const text = `Eligibility\n${a}\nFor the Medicine track:\n${b}\n`;
 const evidence = {sourceUrl: SRC, sourceDigest: digest(text), criteria: [{id: 'c1', excerpt: a, required: true}]};
 const compiled = compileRequirements(evidence, {text, sourceUrl: SRC});
 const profile = declared({languageTest: {test: 'IELTS Academic', overall: 6.5, bands: {listening: 6.5, reading: 6.5, writing: 6, speaking: 6.5}}});
 const selected = compiled.rules.find(r => r.id === 'c1');
 const r = assessRequirement(selected, profile);
 assert.notEqual(r.status, 'met', 'same-dimension contradiction with a retained (unselected) line was not detected');
});

test('IND-09 (production analogue of V4-INT-02, not counted): a deadline rule without a programme binding must not accept any submission receipt', () => {
 const text = 'Applications close 15 January 2027 at 23:59 UTC.';
 const program = syntheticProgram([{id: 'deadline', type: 'deadline', deadline: '2027-01-15T23:59:00Z', sourceExcerpt: text}], text);
 const out = evaluateReviewedScholarship(program, declared({applicationSubmitted: '2026-12-01T10:00:00Z'}));
 assert.equal(out.results[0].status, 'unknown', 'unbound receipt (any programme, any cycle) satisfied the deadline');
});

test('IND-14 expired requirement: an expired source review makes the scholarship unavailable instead of evaluable', () => {
 const text = 'Applicants must hold a bachelor\'s degree.';
 const catalog = createScholarshipCatalog([{
  id: 'syn-expired-review', sourceUrl: SRC, sourceText: text, sourceDigest: digest(text),
  review: {status: 'approved', sourceVerification: 'official_source_reviewed', reviewedAt: '2025-11-01T00:00:00Z', expiresAt: '2026-06-01T00:00:00Z'},
  rules: [{id: 'deg', type: 'minimum_degree', minimum: 'bachelor', sourceExcerpt: text}]
 }], {now: () => Date.parse(NOW)});
 assert.throws(() => catalog.get('syn-expired-review'), /unavailable/);
 assert.equal(catalog.list().length, 0);
});

test('IND-19 source contradiction: a model slicing the permissive half out of a two-sentence line stays requires_review', () => {
 const line = 'Applicants must hold a bachelor\'s degree. Applicants educated in Afghanistan must hold a master\'s degree.';
 const text = `Eligibility\n${line}\n`;
 const evidence = {sourceUrl: SRC, sourceDigest: digest(text), criteria: [{id: 'c1', excerpt: 'Applicants must hold a bachelor\'s degree.', required: true}]};
 const compiled = compileRequirements(evidence, {text, sourceUrl: SRC});
 const rule = compiled.rules.find(r => r.id === 'c1');
 assert.equal(rule.ambiguous, true);
 const r = assessRequirement(rule, declared({degree: 'bachelor', educationCountry: 'AF'}));
 assert.equal(r.status, 'unknown');
});

// ---------------------------------------------------------------------------
// B. V4 reference evaluator (tests/helpers/v4-reference-evaluator.js) — PR #177/#179
// ---------------------------------------------------------------------------

v4test('IND-10 conditional pathway: in-progress degree whose award cutoff has already passed is not "conditionally met"', () => {
 const rule = {id: 'cond', type: 'conditional_admission_gate', minimum: 'bachelor', allowInProgress: true, mustAwardBefore: '2026-09-01',
  followUpConditions: [{code: 'submit_final_diploma', description: 'Submit the conferred diploma before matriculation.'}], sourceExcerpt: 'Synthetic.'};
 const profile = {credentialType: verified('bachelor'), completion: verified('in_progress'), expectedCompletionDate: verified('2026-08-15')};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.notEqual(r.status, 'met', `got ${r.status}/${r.reason}: stale expected-completion date in the past, still in progress, after the cutoff`);
});

v4test('IND-11 conditional pathway: preparatory route with recognition requirement unstated and a self-declared Grade 12 must not be funded-met', () => {
 const rule = {id: 'route', type: 'pathway_routing', sourceExcerpt: 'Synthetic.', direct: [{type: 'minimum_degree', minimum: 'bachelor'}],
  preparatory: {fundingCoversPreparatory: true, followUpConditions: [{code: 'pass_foundation', description: 'Pass the foundation year.'}],
   rules: [{type: 'afghan_secondary_credential', acceptedCredentials: ['grade_12_general']}]}};
 const profile = declared({degree: 'secondary', credentialType: 'grade_12_general', completion: 'awarded', educationCountry: 'AF'});
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.notEqual(r.status, 'met', `got ${r.status}/${r.reason}: recognition silently assumed; Afghan Grade 12 accepted on self-report`);
});

v4test('IND-12 conditional pathway: a funded preparatory "met" with no follow-up obligations is inconsistent and fails closed', () => {
 const rule = {id: 'route', type: 'pathway_routing', sourceExcerpt: 'Synthetic.', direct: [{type: 'minimum_degree', minimum: 'bachelor'}],
  preparatory: {fundingCoversPreparatory: true, receivingInstitutionRecognitionRequired: true, followUpConditions: [],
   rules: [{type: 'afghan_secondary_credential', acceptedCredentials: ['grade_12_general']}]}};
 const profile = {degree: verified('secondary'), credentialType: verified('grade_12_general'), completion: verified('awarded'),
  institutionRecognition: verified({pathway: 'preparatory', confirmed: true})};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.ok(r.status !== 'met' || (Array.isArray(r.followUpConditions) && r.followUpConditions.length > 0),
  'conditional met emitted with an empty obligation list (ADV-11 standard not applied to pathway_routing)');
});

v4test('IND-13 incomplete evidence: Solar Hijri dates written in ISO form must not count as Gregorian employment', () => {
 // 1401-01-01 SH ≈ 2022-03-21. Read as Gregorian year 1401, the interval is still "in the past" and 18 months long.
 const rule = {id: 'exp', type: 'work_experience', minimumMonths: 12, sourceExcerpt: 'Synthetic.'};
 const profile = {workExperience: {value: [{startDate: '1401-01-01', endDate: '1402-06-30', fullTime: true, weeklyHours: 40}], origin: 'document_extracted', verificationStatus: 'verified', historyComplete: true}};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: implausible (calendar-confused) employment dates accepted`);
});

v4test('IND-15 source contradiction: a precedence "confirmation" reported by the applicant is not a secretariat confirmation', () => {
 const rule = {id: 'gpa', type: 'minimum_gpa', gpaMin: 3.6, scale: 4, conflicting: true,
  precedenceConfirmation: {confirmedBy: 'applicant_reported', confirmedOn: '2026-12-10', winningSourceIndex: 1},
  sourceExcerpt: 'Recent graduates may apply under the Academic Merit pathway with GPA 3.60/4.00 or higher.',
  conflictingSources: [{label: 'Overview page', publishedDate: '2026-09-01', excerpt: 'All applicants need two years of work experience.'},
   {label: 'Call PDF', publishedDate: '2026-10-18', excerpt: 'Recent graduates may apply under the Academic Merit pathway with GPA 3.60/4.00 or higher.'}]};
 const r = v4.evaluateV4Rule(rule, {gpa: verified({gpa: 3.8, scale: 4})}, {evaluationNow: NOW});
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}`);
});

v4test('IND-16 scholarship rounds: an unbound deadline rule must not accept a receipt naming a different scholarship', () => {
 const rule = {id: 'deadline', type: 'deadline', deadline: '2027-01-15T23:59:00Z', lateSubmissionsAllowed: false, sourceExcerpt: 'Synthetic.'};
 const profile = {applicationSubmission: {value: {state: 'submitted', submittedAt: '2026-12-01T10:00:00Z', scholarshipId: 'OTHER-SCHOLARSHIP', cycleId: '2025-2026'},
  origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'}};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: binding enforced only when the rule happens to declare bindings`);
});

v4test('IND-17 document barrier: a self-report cannot carry verificationStatus "verified" to unlock a policy-gated not_met', () => {
 const rule = {id: 'apostille', type: 'document_authentication_constraint', document: 'transcripts', requiredMethod: 'wet_ink_mfa_apostille', originalPaperRequired: true,
  acceptedSubstitutes: [], excludedSubstitutes: ['electronic_copy'], waiverPolicy: 'explicitly_prohibited', cutoff: '2027-01-20T23:59:00Z', sourceExcerpt: 'Synthetic.'};
 const profile = {documentAuthentication: {value: {document: 'transcripts', method: 'wet_ink_mfa_apostille', availability: 'unavailable_before_cutoff', heldSubstitutes: []},
  origin: 'user_declared', verificationStatus: 'verified'}};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW, policyFlags: {allowDeclaredUnavailabilityNotMet: true}});
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: inconsistent provenance (user_declared + verified) accepted; same pattern as fixture V4-REG-014`);
});

v4test('IND-18 conditional pathway: a conditional offer gate cannot be met entirely from self-declared facts', () => {
 const rule = {id: 'cond', type: 'conditional_admission_gate', minimum: 'bachelor', allowInProgress: true, mustAwardBefore: '2027-09-01',
  requiredInterimEvidence: ['official_interim_transcript'], followUpConditions: [{code: 'submit_final_diploma', description: 'Submit the conferred diploma.'}], sourceExcerpt: 'Synthetic.'};
 const sd = v => ({value: v, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user'});
 const profile = {credentialType: sd('bachelor'), completion: sd('in_progress'), expectedCompletionDate: sd('2027-06-30'), documents: sd(['official_interim_transcript'])};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.notEqual(r.status, 'met', `got ${r.status}/${r.reason}: interim transcript "held" only by declaration`);
});

v4test('IND-20 expired requirement: unrecognised validity anchor kind fails closed instead of being treated as a fixed date', () => {
 const rule = {id: 'ielts', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6, sourceExcerpt: 'Synthetic.',
  validityWindow: {monthsValid: 24, anchorKind: 'course_start_to_be_confirmed', anchorDate: '2027-09-01', boundaryInclusive: true}};
 const profile = {languageTest: verified({test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 6.5, speaking: 7.5}, testDate: '2025-10-01'})};
 const r = v4.evaluateV4Rule(rule, profile, {evaluationNow: NOW});
 assert.equal(r.status, 'unknown', `got ${r.status}/${r.reason}: an anchor the source calls "to be confirmed" was used as if final`);
});

v4test('POLICY-GUARD RULE-10: the reference default must not enable the unsubmitted-expired-deadline transition before owner approval', () => {
 assert.equal(v4.DEFAULT_POLICY_FLAGS.allowUnsubmittedExpiredDeadlineNotMet, false,
  'RULE-10 is "Unresolved — Owner Decision Required" but its unknown→not_met transition is on by default');
});

function syntheticProgram(rules, text) {
 return {id: 'syn-program', sourceUrl: SRC, sourceText: text, sourceDigest: digest(text), coverageComplete: false,
  review: {status: 'approved', sourceVerification: 'official_source_reviewed', reviewedAt: '2026-12-01T00:00:00Z', expiresAt: '2027-06-01T00:00:00Z'}, rules};
}
