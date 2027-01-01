// Mission 57: erasing a profile also erases the copies kept for restoring
// facts, and editing one page never hides an earlier edit on another page.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';

function withStore(run) {
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m57-provenance-'));
  const store = new DocumentStore(join(dir, 'documents.db'));
  try { return run(store); }
  finally { store.close(); rmSync(dir, {recursive: true, force: true}); }
}
const uid = 'owner-m57';
const acceptAll = (store, doc) => store.review(uid, doc.id, Object.fromEntries(doc.pending.map(claim => [claim.id, {action: 'accept'}])));
const pages = (...texts) => {
  let cursor = 0;
  const entries = texts.map((text, index) => {
    if (index) cursor += 1;
    const entry = {page: index + 1, method: 'text', chars: text.length, start: cursor, end: cursor + text.length};
    cursor = entry.end;
    return entry;
  });
  return {
    consent: true, mime: 'text/plain', text: texts.join('\n'), extractionMethod: 'local_pdf_text_or_ocr',
    pageProvenance: {pageCount: texts.length, selectedPages: texts.map((_, index) => index + 1), partial: false, pages: entries}
  };
};
const edited = doc => Object.fromEntries(doc.pending.map(claim => [claim.field, claim.studentEdited === true]));

test('M57 deleting a document after the profile was erased never brings an erased value back', () => withStore(store => {
  store.updateProfile(uid, {consent: true, values: {degree: 'bachelor'}});
  const doc = store.upload(uid, {consent: true, mime: 'text/plain', text: 'Synthetic award line'});
  const map = value => store.map(uid, doc.id, {fields: [{field: 'degree', value, sourceLine: 'Synthetic award line'}]});
  map('master');
  assert.equal(store.get(uid, doc.id).mapping[0].previousFact.value, 'bachelor');
  store.deleteProfile(uid);
  assert.ok(store.get(uid, doc.id).mapping.every(entry => entry.previousFact === null));
  map('doctorate');
  const result = store.delete(uid, doc.id);
  assert.deepEqual(store.profile(uid), {});
  assert.deepEqual(result.restoredFields, []);
}));

test('M57 deleting a document mapped twice never restores a value the student cleared in between', () => withStore(store => {
  store.updateProfile(uid, {consent: true, values: {degree: 'bachelor'}});
  const doc = store.upload(uid, {consent: true, mime: 'text/plain', text: 'Synthetic award line'});
  const map = value => store.map(uid, doc.id, {fields: [{field: 'degree', value, sourceLine: 'Synthetic award line'}]});
  map('master');
  store.updateProfile(uid, {consent: true, values: {degree: null}});
  map('doctorate');
  const result = store.delete(uid, doc.id);
  assert.deepEqual(store.profile(uid), {});
  assert.deepEqual(result.removedFields, ['degree']);
}));

test('M57 deleting a document mapped twice in a row still restores the earlier declaration', () => withStore(store => {
  store.updateProfile(uid, {consent: true, values: {degree: 'bachelor'}});
  const doc = store.upload(uid, {consent: true, mime: 'text/plain', text: 'Synthetic award line'});
  for (const value of ['master', 'doctorate']) store.map(uid, doc.id, {fields: [{field: 'degree', value, sourceLine: 'Synthetic award line'}]});
  store.delete(uid, doc.id);
  assert.equal(store.profile(uid).degree.value, 'bachelor');
}));

test('M57 editing a second page keeps the first edit marked as the student\'s own statement', () => withStore(store => {
  const doc = store.upload(uid, pages('Degree: bachelor', 'GPA: 3.2/4'));
  store.updatePage(uid, doc.id, {page: 1, text: 'Typed heading\nDegree: master'});
  const second = store.updatePage(uid, doc.id, {page: 2, text: 'GPA: 3.9/4'});
  assert.deepEqual(edited(second), {degree: true, gpa: true});
  const profile = acceptAll(store, second);
  assert.equal(profile.degree.origin, 'user_declared');
  assert.deepEqual(profile.degree.claimIds, []);
}));

test('M57 edited lines follow the text when an earlier page grows or shrinks, and untouched pages stay unmarked', () => withStore(store => {
  const doc = store.upload(uid, {...pages('Degree: bachelor', 'First\nSecond', 'GPA: 3.2/4\nPlain'), editedLines: [3]});
  assert.deepEqual(edited(doc), {degree: false, gpa: true});
  const longer = store.updatePage(uid, doc.id, {page: 2, text: 'One\nTwo\nThree\nFour'});
  assert.deepEqual(edited(longer), {degree: false, gpa: true});
  const shorter = store.updatePage(uid, doc.id, {page: 2, text: 'One'});
  assert.deepEqual(edited(shorter), {degree: false, gpa: true});
}));

test('M57 blank lines around an edited page never move the marks on other pages', () => withStore(store => {
  const shapes = ['Intro', 'Intro\n', 'Intro\n\n', '\nIntro', '\n\nIntro\n', 'Intro\r\n'];
  for (const before of ['', ...shapes]) for (const after of shapes) for (const mine of ['degree', 'gpa']) {
    // Page 1 holds a value, page 2 changes, page 3 holds a value. One value is the student's.
    const texts = ['Degree: bachelor\n', before, '\nGPA: 3.2/4'];
    const line = texts.join('\n').split('\n').findIndex(text => text.startsWith(mine === 'degree' ? 'Degree' : 'GPA'));
    const doc = store.upload(uid, {...pages(...texts), editedLines: [line]});
    const expected = {degree: mine === 'degree', gpa: mine === 'gpa'};
    assert.deepEqual(edited(doc), expected);
    for (const text of [after, 'Intro', after]) {
      assert.deepEqual(edited(store.updatePage(uid, doc.id, {page: 2, text})), expected, JSON.stringify({before, after, text, mine}));
    }
    store.delete(uid, doc.id);
  }
}));

test('M57 an edit made while two values conflicted is still marked once the conflict is fixed', () => withStore(store => {
  const doc = store.upload(uid, pages('Degree: bachelor', 'Synthetic page'));
  store.updatePage(uid, doc.id, {page: 1, text: 'Degree: master'});
  const conflict = store.updatePage(uid, doc.id, {page: 2, text: 'Degree: bachelor'});
  assert.deepEqual(conflict.pending, []);
  const fixed = store.updatePage(uid, doc.id, {page: 2, text: 'GPA: 3.9/4'});
  assert.deepEqual(edited(fixed), {degree: true, gpa: true});
}));

test('M57 a document edited before edited lines were stored keeps its marked page', () => withStore(store => {
  const doc = store.upload(uid, pages('Degree: bachelor', 'GPA: 3.2/4'));
  const older = store.updatePage(uid, doc.id, {page: 1, text: 'Degree: master'});
  delete older.editedLines;
  store.db.prepare('UPDATE documents SET data=? WHERE id=?').run(JSON.stringify(older), doc.id);
  assert.deepEqual(edited(store.updatePage(uid, doc.id, {page: 2, text: 'GPA: 3.9/4'})), {degree: true, gpa: true});
}));
