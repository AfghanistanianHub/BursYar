import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';

function openStore() {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-reader-history-'));
 const store = new DocumentStore(join(dir, 'private.sqlite'));
 return {store, close: () => { store.close(); rmSync(dir, {recursive: true, force: true}); }};
}

const upload = (store, text) => store.upload('alice', {consent: true, mime: 'text/plain', text, extractionMethod: 'utf8_text', requestId: randomUUID()});

test('a review decision keeps the field, the original claim and the fact it replaced', () => {
 const {store, close} = openStore();
 try {
  assert.equal(store.updateProfile('alice', {consent: true, values: {degree: 'bachelor'}}).degree.value, 'bachelor');
  const doc = upload(store, 'Synthetic record\nDegree: master\nGPA: 3.4/4');
  assert.equal(doc.pending.length, 2);
  const degreeClaim = doc.pending.find(claim => claim.field === 'degree');
  const gpaClaim = doc.pending.find(claim => claim.field === 'gpa');

  const profile = store.review('alice', doc.id, {
   [degreeClaim.id]: {action: 'correct', value: 'master'},
   [gpaClaim.id]: {action: 'reject'}
  });
  assert.equal(profile.degree.value, 'master', 'the correction is applied');
  assert.equal(profile.gpa, undefined, 'a rejected claim is not applied');

  const stored = store.get('alice', doc.id);
  assert.equal(stored.reviewHistory.length, 2);
  const degree = stored.reviewHistory.find(entry => entry.field === 'degree');
  assert.equal(degree.decision, 'correct');
  assert.equal(degree.decisionValue, 'master', 'the corrected value is part of the record');
  assert.equal(degree.previousFact.value, 'bachelor', 'the replaced fact is preserved');
  assert.equal(degree.claimId, degreeClaim.id);
  const gpa = stored.reviewHistory.find(entry => entry.field === 'gpa');
  assert.equal(gpa.decision, 'reject');
  assert.equal(gpa.previousFact, null);

  // The original text is untouched by the correction.
  assert.match(stored.text, /^Degree: master$/m);
  assert.match(stored.text, /^GPA: 3\.4\/4$/m);

  // Deleting the document restores the manual declaration it replaced; it
  // does not leave the document-derived correction in the profile.
  store.delete('alice', doc.id);
  assert.equal(store.profile('alice').degree.value, 'bachelor');
  assert.equal(store.profile('alice').degree.origin, 'user_declared');
  assert.equal(store.profile('alice').gpa, undefined);
 } finally { close(); }
});

test('manual transcription can never become document-extracted evidence', () => {
 const {store, close} = openStore();
 try {
  const doc = upload(store, 'Degree: bachelor');
  assert.equal(doc.extractionMethod, 'utf8_text');
  const manual = store.upload('alice', {
   consent: true, mime: 'text/plain', text: 'Degree: master',
   extractionMethod: 'manual_transcription_from_image', requestId: randomUUID()
  });
  const claim = manual.pending.find(item => item.field === 'degree');
  store.review('alice', manual.id, {[claim.id]: {action: 'accept'}});
  const fact = store.profile('alice').degree;
  assert.equal(fact.origin, 'user_declared');
  assert.deepEqual(fact.claimIds, []);
  assert.equal(fact.reviewStatus, 'corrected_by_user');
 } finally { close(); }
});
