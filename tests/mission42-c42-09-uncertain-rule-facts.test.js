// C42-09: an uncertain profile fact (for example an OCR value the student
// accepted without confirming) must not decide a reviewed rule that reads that
// fact directly. Synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluateReviewedScholarship, createScholarshipCatalog} from '../engine/deterministic.js';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {defaultCatalog} from '../engine/default-catalog.js';

const REASON = 'uncertain_evidence_requires_confirmation';
const sourceText = 'Invented reviewed rule text for C42-09.';
const program = rules => ({id: 'c42-09-fixture', sourceUrl: 'https://example.org/c42-09', sourceText,
  sourceDigest: createHash('sha256').update(sourceText).digest('hex'), coverageComplete: false,
  review: {status: 'approved'}, rules: rules.map((r, i) => ({id: `r${i}`, sourceExcerpt: sourceText, ...r}))});
const fact = (value, extra = {}) => ({value, origin: 'document_extracted', reviewStatus: 'accepted_by_user',
  verificationStatus: 'verified', claimIds: ['c1'], ...extra});

const CASES = [
  ['prior_master_exclusion', {type: 'prior_master_exclusion'}, 'degree', 'master', 'not_met'],
  ['academic_minimum', {type: 'academic_minimum', minimum: 3, scale: 4}, 'academicScore', {score: 3.5, scale: 4}, 'met'],
  ['document_available', {type: 'document_available', document: 'transcripts'}, 'documents', ['transcripts'], 'met'],
  ['funding_condition', {type: 'funding_condition', field: 'fullTimeEnrollment', expected: true}, 'fullTimeEnrollment', false, 'not_met'],
  ['documented_exemption', {type: 'documented_exemption', field: 'languageExemption', expected: true}, 'languageExemption', true, 'met'],
  ['deadline', {type: 'deadline', deadline: '2027-01-15T12:00:00Z', submissionProgrammeId: 'c42-09-fixture'}, 'applicationSubmitted', '2027-01-16T12:00:00Z', 'not_met', {programmeId: 'c42-09-fixture'}]
];

for (const [name, rule, field, value, certainStatus, extra] of CASES) {
  test(`C42-09 ${name}: a confirmed fact still decides, an uncertain one stays unknown`, () => {
    const certain = evaluateReviewedScholarship(program([rule]), {[field]: fact(value, extra)});
    assert.equal(certain.results[0].status, certainStatus);
    assert.equal(certain.results[0].reason, 'reviewed_rule_comparison');
    const uncertain = evaluateReviewedScholarship(program([rule]), {[field]: fact(value, {...extra, uncertain: true})});
    assert.equal(uncertain.results[0].status, 'unknown');
    assert.equal(uncertain.results[0].reason, REASON);
    assert.notEqual(uncertain.summary, 'not_met');
  });
}

test('C42-09 any_of: an uncertain alternative cannot decide, a confirmed one still can', () => {
  const rule = {type: 'any_of', alternatives: [{type: 'prior_master_exclusion'}, {type: 'document_available', document: 'transcripts'}]};
  const onlyUncertain = evaluateReviewedScholarship(program([rule]), {degree: fact('master', {uncertain: true})});
  assert.equal(onlyUncertain.results[0].status, 'unknown');
  assert.equal(onlyUncertain.results[0].reason, REASON);
  const confirmedOther = evaluateReviewedScholarship(program([rule]), {degree: fact('master', {uncertain: true}), documents: fact(['transcripts'])});
  assert.equal(confirmedOther.results[0].status, 'met');
});

test('C42-09 server: an accepted OCR degree does not give ETH ESOP a firm not met', async () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const origin = 'http://127.0.0.1:1';
  const api = createInferenceServer({projectId: 'demo-bursyar', origin, documents: DocumentStore.memory(),
    catalog: createScholarshipCatalog(defaultCatalog, {now: () => now}), evaluationClock: () => now,
    quota: {reserve() {}}, infer: async () => { throw Error('no inference in this test'); },
    verify: async t => ({uid: t, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})});
  await new Promise(r => api.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${api.address().port}`;
    const call = async (method, path, body) => {
      const r = await fetch(base + path, {method, headers: {authorization: 'Bearer c42-09-student', origin, 'content-type': 'application/json'}, ...(body ? {body: JSON.stringify(body)} : {})});
      return [r.status, await r.json().catch(() => null)];
    };
    const [created, doc] = await call('POST', '/api/documents', {consent: true, mime: 'text/plain', text: 'HERAT INVENTED UNIVERSITY\nDegree: Master of Science\n', extractionMethod: 'local_image_ocr'});
    assert.equal(created, 201);
    const [reviewed, profile] = await call('POST', `/api/documents/${doc.id}/review`, {decisions: Object.fromEntries(doc.pending.map(x => [x.id, {action: 'accept'}]))});
    assert.equal(reviewed, 200);
    assert.equal(profile.degree.uncertain, true, 'the OCR degree is kept as uncertain after acceptance');
    const [evaluated, result] = await call('POST', '/api/evaluate', {scholarshipId: 'eth-zurich-esop-2027'});
    assert.equal(evaluated, 200);
    const row = result.results.find(r => r.requirementId === 'esop-existing-master');
    assert.equal(row.status, 'unknown');
    assert.equal(row.reason, REASON);
    assert.notEqual(result.summary, 'not_met');
  } finally { api.close(); api.closeAllConnections(); }
});
