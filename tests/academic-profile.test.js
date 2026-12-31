import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {academicProfileModel, academicProfileCopy, CREDENTIAL_TYPES, COMPLETION_STATES} from '../src/academic-profile.js';

const fact = (value, extra = {}) => ({value, origin: 'user_declared', verificationStatus: 'not_verified', reviewStatus: 'confirmed_by_user', claimIds: [], ...extra});

const v2 = {
 contractVersion: 2,
 institution: 'Kabul Technical Institute',
 programme: 'Electrical technology',
 attendance: {started: {calendar: 'solar_hijri', year: 1398}, ended: {calendar: 'solar_hijri', year: 1401}},
 completion: 'awarded',
 graduationCertificate: 'missing',
 conflicts: [],
 classification: 'technical_vocational',
 chronology: 'ordered',
 reportedGrade: {score: 78, scale: 100},
 transcript: 'missing',
 equivalency: 'unknown',
 evidence: {
  credentialType: {origin: 'document_extracted', claimIds: ['claim-1'], reviewStatus: 'confirmed_by_user', verificationStatus: 'not_verified', used: true},
  academicScore: {origin: 'document_extracted', claimIds: ['claim-2'], reviewStatus: 'corrected_by_user', verificationStatus: 'not_verified', used: true}
 }
};

test('the model passes the server interpretation through without converting it', () => {
 const model = academicProfileModel({
  profile: {
   educationCountry: fact('AF'),
   credentialType: fact('class_14_vocational', {origin: 'document_extracted', claimIds: ['claim-1']}),
   completion: fact('awarded'),
   started: fact({calendar: 'solar_hijri', year: 1398}),
   ended: fact({calendar: 'solar_hijri', year: 1401}),
   transcriptAvailable: fact(false),
   graduationCertificateAvailable: fact(false),
   academicScore: fact({score: 78, scale: 100})
  },
  qualification: v2,
  actions: [{code: 'request_institution_specific_recognition', requiredEvidence: 'written_decision_for_selected_programme', reassessWhen: 'receiving_institution_responds'}]
 });
 assert.equal(model.contractVersion, 2);
 assert.equal(model.classification, 'technical_vocational');
 assert.equal(model.grade.score, 78);
 assert.equal(model.grade.scale, 100, 'a mark keeps its original scale');
 assert.equal(model.equivalency, 'unknown');
 assert.equal(model.transcript, 'missing');
 assert.equal(model.graduationCertificate, 'missing');
 assert.deepEqual(model.missing.sort(), ['graduationCertificate', 'transcript']);
 assert.equal(model.attendance.started.calendar, 'solar_hijri');
 assert.equal(model.evidence.credentialType.claimIds[0], 'claim-1');
 assert.equal(model.actions[0].code, 'request_institution_specific_recognition');
});

test('contradictions and interrupted study are surfaced, never resolved', () => {
 const model = academicProfileModel({
  profile: {
   credentialType: fact('bachelor', {reviewStatus: 'disputed', claimIds: ['c1', 'c2']}),
   completion: fact('interrupted'),
   started: fact({calendar: 'gregorian', year: 2022}),
   ended: fact({calendar: 'gregorian', year: 2019}),
   transcriptAvailable: fact(true)
  },
  qualification: {
   ...v2, completion: 'conflicting', chronology: 'conflicting', classification: 'university_first_degree', conflicts: ['completion', 'ended'],
   evidence: {...v2.evidence, credentialType: {...v2.evidence.credentialType, reviewStatus: 'disputed', claimIds: ['c1', 'c2']}}
  }
 });
 assert.equal(model.completion, 'conflicting');
 assert.equal(model.attendance.chronology, 'conflicting');
 assert.deepEqual(model.conflicts, ['completion', 'ended']);
 assert.ok(model.missing.includes('conflicts'));
 assert.equal(model.evidence.credentialType.reviewStatus, 'disputed');
});

test('without a server interpretation nothing is classified or converted', () => {
 const model = academicProfileModel({profile: {credentialType: fact('grade_12_general'), academicScore: fact({score: 3.2, scale: 4})}});
 assert.equal(model.contractVersion, null);
 assert.equal(model.classification, null, 'classification is never derived in the browser');
 assert.equal(model.grade.scale, 4);
 assert.equal(model.equivalency, 'unknown');
 assert.equal(model.recorded, true);
 assert.equal(model.transcript, 'unknown');
});

test('all three languages expose the same academic-record keys', () => {
 const en = Object.keys(academicProfileCopy.en).sort();
 for (const language of ['fa', 'ps']) assert.deepEqual(Object.keys(academicProfileCopy[language]).sort(), en);
 for (const language of ['en', 'fa', 'ps']) {
  for (const key of ['title', 'intro', 'equivalency', 'evidence', 'guidance', 'edit', 'save']) {
   assert.equal(typeof academicProfileCopy[language][key], 'string');
   assert.ok(academicProfileCopy[language][key].length > 0);
  }
 }
 assert.ok(CREDENTIAL_TYPES.includes('class_14_vocational'));
 assert.ok(CREDENTIAL_TYPES.includes('doctor_of_veterinary_medicine'));
 assert.deepEqual(COMPLETION_STATES, ['awarded', 'in_progress', 'interrupted']);
});

test('the workspace page and the dashboard both mount the academic record', () => {
 const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
 const shell = readFileSync(new URL('../src/home-shell.js', import.meta.url), 'utf8');
 assert.match(shell, /id="academic-profile-mount"/);
 assert.match(main, /mountAcademicProfile\(document\.querySelector\('#academic-profile-mount'\)/);
 assert.match(main, /'academic-profile-mount':'workspace'/);
 const dashboard = readFileSync(new URL('../src/student-dashboard.js', import.meta.url), 'utf8');
 assert.match(dashboard, /#academic-profile-mount/);
});
