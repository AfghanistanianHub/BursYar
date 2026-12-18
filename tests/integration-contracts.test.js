// Guards the seam between the intelligence workstream (PR #131) and the
// student workspace (PR #130). Both branches grew independently from PR #129,
// so a merged vocabulary that the interface cannot label or a plan id that the
// account store cannot reconcile is a real integration defect, not a style
// preference.
import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {academicProfileCopy, CLASSIFICATIONS, CREDENTIAL_TYPES} from '../src/academic-profile.js';
import {languageProfileCopy} from '../src/language-profile.js';
import {languageProfile, LANGUAGE_POLICY_IDS} from '../engine/language-profile.js';
import {evaluateLanguagePolicy, languageGuidanceFor} from '../engine/language-qualification.js';
import {interpretAfghanQualification, qualificationActions} from '../engine/afghan-qualification.js';
import {guidanceSteps} from '../src/assessment-plan.js';
import {buildPathfinderPlan} from '../src/pathfinder.js';
import {validProfileValue} from '../engine/profile-schema.js';
import {documentRequest} from '../src/document-request.js';

const LANGUAGES = ['en', 'fa', 'ps'];
const fact = (value, extra = {}) => ({value, origin: 'document_extracted', reviewStatus: 'confirmed_by_user', ...extra});
const verified = value => ({value, origin: 'issuer_verified'});

const academicBase = (overrides = {}) => ({
 educationCountry: fact('AF'),
 credentialType: fact('grade_12_general'),
 completion: fact('awarded'),
 started: fact({calendar: 'solar_hijri', year: 1400}),
 ended: fact({calendar: 'solar_hijri', year: 1402}),
 transcriptAvailable: fact(true),
 graduationCertificateAvailable: fact(true),
 qualificationInstitution: fact('Kabul University'),
 qualificationProgramme: fact('Economics'),
 academicScore: fact({score: 85, scale: 100}),
 ...overrides
});

const VARIANTS = [
 academicBase(),
 academicBase({credentialType: fact('grade_12_vocational')}),
 academicBase({credentialType: fact('class_14_vocational')}),
 academicBase({credentialType: fact('bachelor')}),
 academicBase({credentialType: fact('bachelor_incomplete'), completion: fact('interrupted')}),
 academicBase({credentialType: fact('master')}),
 academicBase({credentialType: fact('medical_doctor')}),
 academicBase({credentialType: fact('doctor_of_veterinary_medicine')}),
 academicBase({credentialType: fact('foundation')}),
 academicBase({credentialType: fact('bridging')}),
 academicBase({credentialType: fact('transfer_credit'), transferCreditRequested: fact(true)}),
 academicBase({
  completion: fact('in_progress'),
  transcriptAvailable: fact(false),
  graduationCertificateAvailable: fact(false),
  certifiedTranslationAvailable: fact(false),
  recordsUnavailable: fact(true),
  transferCreditRequested: fact(true)
 }),
 academicBase({started: fact({calendar: 'solar_hijri', year: 1402}, {reviewStatus: 'disputed'})})
];

const qualified = VARIANTS.map(profile => {
 const qualification = interpretAfghanQualification(profile);
 return {qualification, actions: qualificationActions(qualification)};
});

test('every credential type the engine accepts is selectable and labeled in all languages', () => {
 for (const type of CREDENTIAL_TYPES) {
  assert.equal(validProfileValue('credentialType', type), true, type);
  for (const language of LANGUAGES) {
   assert.ok(academicProfileCopy[language].credentialTypes?.[type], `${language}:${type}`);
  }
 }
 for (const classification of ['technical_vocational', 'university_first_degree', 'university_postgraduate_degree', 'first_professional_degree', 'interrupted', 'university_partial', 'foundation_pathway', 'bridging_pathway', 'transfer_credit_request', 'unknown']) {
  for (const language of LANGUAGES) {
   assert.ok(CLASSIFICATIONS[language]?.[classification], `${language}:${classification}`);
  }
 }
});

test('every reviewed language policy is readable through the server record', () => {
 const offer = {institution: 'University of Oxford', programme: 'MSc Economics', intake: '2027/28', level: 'postgraduate', status: 'conditional', issuedOn: '2026-05-01', englishCondition: true, englishLevel: 'standard'};
 // Only an issuer-verified offer can carry an institutional condition.
 const oxford = languageProfile({graduateOffer: verified(offer)}, {policyId: 'oxford-graduate'});
 assert.equal(oxford.evaluation.policyId, 'oxford-graduate');
 assert.equal(oxford.policy.institution, 'University of Oxford');
 assert.equal(oxford.evaluation.status, 'unknown');
 assert.equal(oxford.evaluation.reason, 'assessment_context_unresolved');
 assert.equal(oxford.policies.length, LANGUAGE_POLICY_IDS.length);

 const instruction = {institution: 'ETH Zurich', country: 'Switzerland', language: 'English', level: 'bachelor', entireProgramme: true, officiallyConfirmed: true};
 const eth = languageProfile({
  languageOfInstruction: verified(instruction),
  credentialType: verified('bachelor'),
  completion: verified('awarded'),
  qualificationInstitution: verified('ETH Zurich')
 }, {policyId: 'eth-zurich-master'});
 assert.equal(eth.evaluation.policyId, 'eth-zurich-master');
 assert.equal(eth.evaluation.status, 'met');
 assert.equal(eth.evaluation.reason, 'eth_english_instruction_exemption_confirmed');

 assert.throws(() => languageProfile({}, {policyId: 'not-a-policy'}), /Unknown language policy/);
});

test('a self-declared waiver or offer never satisfies a reviewed policy', () => {
 const offer = {institution: 'University of Oxford', programme: 'MSc Economics', intake: '2027/28', level: 'postgraduate', status: 'conditional', issuedOn: '2026-05-01', englishCondition: false, englishLevel: 'not_applicable'};
 const declared = languageProfile({graduateOffer: {value: offer, origin: 'user_declared'}}, {policyId: 'oxford-graduate'});
 assert.notEqual(declared.evaluation.status, 'met');

 const waiver = {institution: 'University of British Columbia', programme: 'BA', intake: '2027/28', scope: 'english', approvedOn: '2026-05-01'};
 const declaredWaiver = languageProfile({languageWaiver: {value: waiver, origin: 'user_declared'}}, {policyId: 'ubc-undergraduate'});
 assert.notEqual(declaredWaiver.evaluation.status, 'met');
});

test('every merged guidance action has dashboard and academic copy in all languages', () => {
 for (const {actions} of qualified) {
  for (const action of actions) {
   for (const language of LANGUAGES) {
    assert.ok(dashboardCopy[language].planGuidanceLabels[action.code], `${language}:label:${action.code}`);
    assert.ok(academicProfileCopy[language].guidanceCodes?.[action.code], `${language}:academic:${action.code}`);
    if (action.requiredEvidence) {
     assert.ok(dashboardCopy[language].planGuidanceEvidence[action.requiredEvidence], `${language}:need:${action.requiredEvidence}`);
     assert.ok(academicProfileCopy[language].requiredEvidence[action.requiredEvidence], `${language}:academic-need:${action.requiredEvidence}`);
    }
    if (action.reassessWhen) {
     assert.ok(dashboardCopy[language].planGuidanceReassess[action.reassessWhen], `${language}:when:${action.reassessWhen}`);
     assert.ok(academicProfileCopy[language].reassessWhen[action.reassessWhen], `${language}:academic-when:${action.reassessWhen}`);
    }
   }
  }
 }
});

test('every evidence field the qualification reader exposes has a localized label', () => {
 const fields = new Set(qualified.flatMap(({qualification}) => Object.keys(qualification.evidence ?? {})));
 assert.ok(fields.has('certifiedTranslationAvailable'), 'the merged translation evidence is exposed');
 assert.ok(fields.has('recordsUnavailable'), 'the merged unavailable-records evidence is exposed');
 assert.ok(fields.has('transferCreditRequested'), 'the merged transfer-credit evidence is exposed');
 for (const field of fields) {
  for (const language of LANGUAGES) {
   assert.ok(academicProfileCopy[language].evidenceFields?.[field], `${language}:${field}`);
  }
 }
});

test('every reviewed language barrier has localized plan and panel fallbacks', () => {
 for (const policyId of LANGUAGE_POLICY_IDS) {
  const evaluation = evaluateLanguagePolicy(policyId, {});
  const guidance = languageGuidanceFor(evaluation);
  assert.ok(guidance, policyId);
  assert.equal(evaluation.policyId, policyId);
  for (const language of LANGUAGES) {
   assert.ok(dashboardCopy[language].planGuidanceLabels[guidance.barrier], `${language}:plan:${guidance.barrier}`);
   assert.ok(languageProfileCopy[language].guidanceAction?.[guidance.barrier] ?? languageProfileCopy[language].guidanceFallback, `${language}:panel:${guidance.barrier}`);
  }
 }
});

test('document requests accept reviewed query options and reject arbitrary paths', async () => {
 const calls = [];
 const fetchImpl = async (path, options) => { calls.push({path, options}); return Response.json({ok: true}); };
 assert.deepEqual(await documentRequest('/api/language?policy=ubc-undergraduate', {token: 'synthetic-token', fetchImpl}), {ok: true});
 assert.equal(calls[0].path, '/api/language?policy=ubc-undergraduate');
 for (const path of ['/api/language?policy=../secret', '/api/language?policy=a%2Fb', 'https://example.edu/api/language', '/api/language?policy=a b']) {
  await assert.rejects(() => documentRequest(path, {token: 'synthetic-token', fetchImpl}), error => error.code === 'error', path);
 }
 assert.equal(calls.length, 1, 'rejected paths never reach fetch');
});

test('pathfinder record ids are the ids the durable plan store reconciles', () => {
 const language = evaluateLanguagePolicy('ubc-undergraduate', {});
 const languageGuidance = languageGuidanceFor(language);
 const actions = qualified.find(({qualification}) => qualification.classification === 'technical_vocational')?.actions
  ?? qualified[0].actions;
 const plan = buildPathfinderPlan({language, languageGuidance, qualificationActions: actions});
 const stepIds = new Set(guidanceSteps({qualificationActions: actions, languageGuidance}).map(step => step.id));
 const durable = plan.actions.filter(action => action.domain === 'language' || action.domain === 'qualification');
 assert.ok(durable.some(action => action.domain === 'language'));
 assert.ok(durable.some(action => action.domain === 'qualification'));
 for (const action of durable) assert.ok(stepIds.has(action.recordStepId), `${action.domain}:${action.recordStepId}`);
});
