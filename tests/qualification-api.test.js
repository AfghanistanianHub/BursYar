import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

function openStore() {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-qualification-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 return {store, close: () => { store.close(); rmSync(dir, {recursive: true, force: true}); }};
}

test('the qualification endpoint interprets stored facts and returns its guidance', async () => {
 const {store, close} = openStore();
 const server = createInferenceServer({
  documents: store,
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}}),
  projectId: 'demo-bursyar', origin: 'http://localhost', quota: {reserve() { throw Error('unused'); }}, infer: async () => { throw Error('no model'); }
 });
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const base = `http://127.0.0.1:${server.address().port}`;
 const request = (path, token = 'alice') => fetch(base + path, {headers: {origin: 'http://localhost', ...(token ? {authorization: `Bearer ${token}`} : {})}});
 try {
  assert.equal((await request('/api/qualification', null)).status, 401);
  // Before any facts exist the endpoint answers with "nothing interpreted".
  const empty = await (await request('/api/qualification')).json();
  assert.equal(empty.contractVersion, 2);
  assert.equal(empty.qualification, null);
  assert.deepEqual(empty.actions, []);

  await store.updateProfile('alice', {consent: true, values: {
   educationCountry: 'AF', credentialType: 'class_14_vocational', completion: 'awarded',
   started: {calendar: 'solar_hijri', year: 1398}, ended: {calendar: 'solar_hijri', year: 1401},
   transcriptAvailable: false, graduationCertificateAvailable: false,
   qualificationInstitution: 'Kabul Technical Institute', qualificationProgramme: 'Electrical technology',
   academicScore: {score: 78, scale: 100}
  }});
  const body = await (await request('/api/qualification')).json();
  assert.equal(body.contractVersion, 2);
  assert.equal(body.qualification.classification, 'technical_vocational');
  assert.equal(body.qualification.equivalency, 'unknown');
  assert.equal(body.qualification.transcript, 'missing');
  assert.equal(body.qualification.graduationCertificate, 'missing');
  assert.equal(body.qualification.reportedGrade.scale, 100);
  assert.equal(body.qualification.institution, 'Kabul Technical Institute');
  const codes = body.actions.map(action => action.code);
  assert.ok(codes.includes('ask_for_accepted_transcript_evidence'));
  assert.ok(codes.includes('ask_for_accepted_graduation_evidence'));
  assert.ok(codes.includes('request_institution_specific_recognition'));
  assert.ok(!codes.includes('resolve_academic_conflict'));
  assert.equal(body.qualification.evidence.credentialType.origin, 'user_declared');

  // A guardian scope never reaches the student's own record.
  assert.equal((await request('/api/family/child/qualification')).status, 403);
 } finally {
  await new Promise(resolve => server.close(resolve));
  close();
 }
});
