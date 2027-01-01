import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {languageProfile, languageConflicts, LANGUAGE_TESTS} from '../engine/language-profile.js';
import {isLanguageCertificate} from '../engine/language-qualification.js';
import {languageProfileModel} from '../src/language-profile.js';

const ielts = (overall, takenOn = '2026-06-01', sections = Object.fromEntries(['reading', 'listening', 'writing', 'speaking'].map(name => [name, overall]))) => ({
 kind: 'ielts_academic', overall, sections, takenOn
});

const fact = (value, extra = {}) => ({value, origin: 'document_extracted', claimIds: ['claim-1'], reviewStatus: 'confirmed_by_user', ...extra});
// The reviewed UBC policy window ends 2026-12-13. Tests that exercise the
// policy verdict use a date inside that window; the route test below checks
// the fail-closed behaviour after the window.

test('a certificate above every reviewed threshold is met and needs no guidance', () => {
 const body = languageProfile({languageCertificate: fact(ielts(7))}, {asOf: '2026-12-01'});
 assert.equal(body.contractVersion, 1);
 assert.equal(body.certificate.overall, 7);
 assert.equal(body.evaluation.status, 'met');
 assert.equal(body.evaluation.reason, 'language_test_thresholds_met');
 assert.equal(body.guidance, null);
 assert.equal(body.certificateFact.origin, 'document_extracted');
 assert.deepEqual(body.certificateFact.claimIds, ['claim-1']);
 assert.equal(body.policy.source, 'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/');
});

test('a short sitting is not met, names the route, and never decides the application', () => {
 const body = languageProfile({languageCertificate: fact(ielts(6))}, {asOf: '2026-12-01'});
 assert.equal(body.evaluation.status, 'not_met');
 assert.equal(body.evaluation.reason, 'language_test_thresholds_not_met');
 assert.ok(body.guidance);
 assert.equal(body.guidance.uncertainty, 'unknown');
 assert.equal(body.guidance.source.url, body.policy.source);
 assert.ok(body.guidance.alternatives.some(route => route.kind === 'waiver_request'));
 assert.ok(body.guidance.alternatives.every(route => route.dependency));
});

test('a sitting before the published cycle is outside it, not simply weak', () => {
 const body = languageProfile({languageCertificate: fact({...ielts(7), takenOn: '2024-12-01'})}, {asOf: '2026-12-01'});
 assert.equal(body.evaluation.status, 'not_met');
 assert.equal(body.evaluation.reason, 'language_certificate_outside_cycle');
});

test('an out-of-window policy is reported as needing a source review', () => {
 const body = languageProfile({languageCertificate: fact(ielts(8))}, {asOf: '2026-12-20'});
 assert.equal(body.evaluation.status, 'unknown');
 assert.equal(body.evaluation.reason, 'language_policy_review_required');
});

test('every supported test keeps its own scale and its own validity rule', () => {
 for (const [kind, rule] of Object.entries(LANGUAGE_TESTS)) {
  const value = {kind, overall: rule.max, sections: rule.sections ? Object.fromEntries(['reading', 'listening', 'writing', 'speaking'].map(name => [name, rule.sectionMax ?? rule.max])) : null, takenOn: '2026-06-01'};
  // IELTS overall is the mean of the four bands, so its maximum is only valid
  // when all four sections are also at the maximum.
  assert.equal(isLanguageCertificate(value), true, kind);
  const body = languageProfile({languageCertificate: fact(value)}, {asOf: '2026-12-01'});
  assert.equal(body.certificate.kind, kind);
  assert.equal(body.tests[kind].label, rule.label);
 }
 assert.equal(isLanguageCertificate({kind: 'ielts_academic', overall: 7, sections: {reading: 9, listening: 9, writing: 9, speaking: 7}, takenOn: '2026-06-01'}), false, 'a mismatched mean is refused');
 assert.equal(isLanguageCertificate({kind: 'duolingo', overall: 125, sections: {reading: 115, listening: 115, writing: 120, speaking: 120}, takenOn: '2026-06-01'}), true);
 assert.equal(isLanguageCertificate({kind: 'cambridge_c1_advanced', overall: 180, sections: null, takenOn: '2026-06-01'}), true);
});

test('two recordings that disagree are a conflict, not a better result', () => {
 const profile = {
  languageCertificate: fact(ielts(7)),
  languageTest: {value: {test: 'IELTS Academic', overall: 7.5, bands: {reading: 7.5, listening: 8, writing: 7, speaking: 7.5}}, origin: 'document_extracted', claimIds: ['claim-2']}
 };
 assert.deepEqual(languageConflicts(profile), ['languageCertificate']);
 const body = languageProfile(profile, {asOf: '2026-12-01'});
 assert.deepEqual(body.conflicts, ['languageCertificate']);
 assert.equal(body.certificate.overall, 7, 'the recorded value is not replaced by the extracted one');
 assert.equal(body.evidence.languageTest.value.overall, 7.5);
});

test('a disputed certificate stays disputed and its verdict is not presented as settled', () => {
 const body = languageProfile({languageCertificate: fact(ielts(8), {reviewStatus: 'disputed'})}, {asOf: '2026-12-01'});
 assert.deepEqual(body.conflicts, ['languageCertificate']);
 assert.equal(body.evaluation.status, 'unknown');
 assert.equal(body.evaluation.reason, 'language_evidence_unresolved');
});

test('the panel model exposes the original scale and never invents a conversion', () => {
 const payload = languageProfile({languageCertificate: fact(ielts(7))}, {asOf: '2026-12-01'});
 const model = languageProfileModel({profile: {languageCertificate: fact(ielts(7))}, payload});
 assert.equal(model.recorded, true);
 assert.equal(model.status, 'met');
 assert.equal(model.kind, 'ielts_academic');
 assert.equal(model.test.unit, 'band');
 assert.equal(Object.hasOwn(model, 'cefr'), false);
 assert.equal(Object.hasOwn(model, 'equivalent'), false);
});

test('the language route reads stored facts and refuses an unauthenticated request', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-language-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 const server = createInferenceServer({
  documents: store,
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}}),
  projectId: 'demo-bursyar', origin: 'http://localhost', quota: {reserve() { throw Error('unused'); }}, infer: async () => { throw Error('no model'); }
 });
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const base = `http://127.0.0.1:${server.address().port}`;
 const request = (path, token = 'alice') => fetch(base + path, {headers: {origin: 'http://localhost', ...(token ? {authorization: `Bearer ${token}`} : {})}});
 try {
  assert.equal((await request('/api/language', null)).status, 401);
  const empty = await (await request('/api/language')).json();
  assert.equal(empty.contractVersion, 1);
  assert.equal(empty.certificate, null);
  assert.equal(empty.evaluation.status, 'unknown');
  assert.equal(empty.evaluation.reason, 'language_policy_review_required');

  await store.updateProfile('alice', {consent: true, values: {languageCertificate: ielts(7)}});
  const body = await (await request('/api/language')).json();
  assert.equal(body.certificate.overall, 7);
  assert.equal(body.certificateFact.origin, 'user_declared');
  assert.equal(body.evaluation.status, 'unknown');
  assert.equal(body.evaluation.reason, 'language_policy_review_required');
  assert.equal(body.policy.cycle, '2027/2028 Winter Session');

  // The merged intelligence workstream reviews three policies. The route must
  // select one by an allowlisted id and refuse anything else.
  const oxford = await (await request('/api/language?policy=oxford-graduate')).json();
  assert.equal(oxford.policy.policyId, 'oxford-graduate');
  assert.equal(oxford.policy.institution, 'University of Oxford');
  assert.equal(oxford.evaluation.policyId, 'oxford-graduate');
  assert.equal((await request('/api/language?policy=not-a-policy')).status, 400);

  assert.equal((await request('/api/family/child/language')).status, 403);
  assert.equal((await request('/api/language/extra')).status, 404);
 } finally {
  await new Promise(resolve => server.close(resolve));
  store.close();
  rmSync(dir, {recursive: true, force: true});
 }
});
