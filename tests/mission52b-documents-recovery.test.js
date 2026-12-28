// Mission 52B DOC-01/DOC-02 recovery tests: server ownership/evidence/delete
// contracts, page provenance metadata and the page-reader UI contracts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';

function withStore(run) {
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-doc-recovery-'));
  const store = new DocumentStore(join(dir, 'documents.db'));
  try { return run(store, dir); }
  finally { store.close(); rmSync(dir, {recursive: true, force: true}); }
}
const decisions = doc => Object.fromEntries(doc.pending.map(claim => [claim.id, {action: 'accept'}]));
const accept = (store, uid, text) => {
  const doc = store.upload(uid, {consent: true, mime: 'text/plain', text});
  store.review(uid, doc.id, decisions(doc));
  return doc;
};
const pdfProvenance = (pageCount, options = {}) => {
  const texts = Array.from({length: pageCount}, (_, index) => `Page ${index + 1}: synthetic academic record ${index + 1}`);
  const pages = [];
  let cursor = 0;
  for (let index = 0; index < pageCount; index += 1) {
    if (index > 0) cursor += 1;
    const text = texts[index];
    pages.push({
      page: index + 1,
      method: index % 2 ? 'ocr' : 'text',
      chars: text.length,
      start: cursor,
      end: cursor + text.length,
      ...(options.page ? options.page(index + 1) : {})
    });
    cursor += text.length;
  }
  return {text: texts.join('\n'), pageProvenance: {pageCount, selectedPages: texts.map((_, index) => index + 1), partial: false, pages}};
};

test('DOC-01 deletion restores other document evidence and keeps independent facts', () => withStore(store => {
  const first = accept(store, 'owner-a', 'Degree: bachelor');
  const second = accept(store, 'owner-a', 'Degree: master');
  store.updateProfile('owner-a', {consent: true, values: {targetDegree: 'doctorate'}});
  assert.equal(store.profile('owner-a').degree.value, 'master');
  const result = store.delete('owner-a', second.id);
  assert.deepEqual(result.restoredFields, ['degree']);
  assert.deepEqual(result.removedFields, []);
  assert.equal(store.profile('owner-a').degree.value, 'bachelor');
  assert.equal(store.profile('owner-a').degree.sourceDocumentId, first.id);
  assert.equal(store.profile('owner-a').targetDegree.value, 'doctorate');
  assert.equal(store.profile('owner-a').targetDegree.origin, 'user_declared');
  store.delete('owner-a', first.id);
  assert.equal(store.profile('owner-a').degree, undefined, 'the last supporting document still removes its fact');
  assert.equal(store.profile('owner-a').targetDegree.value, 'doctorate');
}));

test('DOC-01 deletion restores the previous manual declaration over older document evidence', () => withStore(store => {
  accept(store, 'owner-b', 'Degree: bachelor');
  store.updateProfile('owner-b', {consent: true, values: {degree: 'master'}});
  const newer = accept(store, 'owner-b', 'Degree: doctorate');
  assert.equal(store.profile('owner-b').degree.value, 'doctorate');
  const result = store.delete('owner-b', newer.id);
  assert.deepEqual(result.restoredFields, ['degree']);
  assert.equal(store.profile('owner-b').degree.value, 'master');
  assert.equal(store.profile('owner-b').degree.origin, 'user_declared');
  assert.equal(store.profile('owner-b').degree.verificationStatus, 'not_verified');
}));

test('DOC-01 deleting a mapped declaration restores the fact it replaced', () => withStore(store => {
  store.updateProfile('owner-c', {consent: true, values: {degree: 'master'}});
  const doc = store.upload('owner-c', {consent: true, mime: 'text/plain', text: 'Programme: Doctor of Philosophy'});
  store.map('owner-c', doc.id, {fields: [{field: 'degree', sourceLine: 'Programme: Doctor of Philosophy', value: 'doctorate'}]});
  assert.equal(store.profile('owner-c').degree.value, 'doctorate');
  assert.equal(store.profile('owner-c').degree.sourceDocumentId, doc.id);
  store.delete('owner-c', doc.id);
  assert.equal(store.profile('owner-c').degree.value, 'master');
  assert.equal(store.profile('owner-c').degree.origin, 'user_declared');
}));

test('DOC-01 deletion is owner-scoped, clears duplicate pointers and cannot be repeated', () => withStore(store => {
  const original = accept(store, 'owner-d', 'Degree: bachelor');
  const duplicate = store.upload('owner-d', {consent: true, mime: 'text/plain', text: 'Degree: bachelor'});
  assert.equal(duplicate.duplicateOf, original.id);
  assert.throws(() => store.delete('owner-e', original.id), error => error.status === 404);
  assert.equal(store.get('owner-d', original.id).id, original.id, 'another owner cannot delete the document');
  assert.throws(() => store.get('owner-e', original.id), error => error.status === 404);
  store.delete('owner-d', original.id);
  assert.equal(store.get('owner-d', duplicate.id).duplicateOf, undefined, 'remaining duplicate lost its deleted pointer');
  assert.throws(() => store.delete('owner-d', original.id), error => error.status === 404);
}));

test('DOC-01 stale upload retries cannot resurrect a deleted document, including after snapshot restore and erasure', () => withStore((store, dir) => {
  const requestId = '11111111-1111-4111-8111-111111111111';
  const doc = store.upload('owner-f', {consent: true, mime: 'text/plain', text: 'GPA: 3.5/4', requestId});
  store.delete('owner-f', doc.id);
  assert.throws(() => store.upload('owner-f', {consent: true, mime: 'text/plain', text: 'GPA: 3.5/4', requestId}), error => error.status === 409);
  const fresh = store.upload('owner-f', {consent: true, mime: 'text/plain', text: 'GPA: 3.5/4', requestId: '22222222-2222-4222-8222-222222222222'});
  assert.ok(fresh.id);
  const snapshot = store.snapshot('owner-f');
  assert.equal(snapshot.documentTombstones.length, 1);
  assert.equal(snapshot.documentTombstones[0].requestId, requestId);
  const copy = new DocumentStore(join(dir, 'copy.db'));
  try {
    copy.restore('owner-f', snapshot);
    assert.throws(() => copy.upload('owner-f', {consent: true, mime: 'text/plain', text: 'GPA: 3.5/4', requestId}), error => error.status === 409);
    copy.eraseOwner('owner-f');
    assert.throws(() => copy.upload('owner-f', {consent: true, mime: 'text/plain', text: 'GPA: 3.5/4', requestId}), error => error.status === 409);
    assert.deepEqual(copy.snapshot('owner-f').documents, []);
  } finally { copy.close(); }
}));

test('DOC-02 list and get preserve document title, page count, OCR language, page provenance and unreadable flags', () => withStore(store => {
  for (const pageCount of [1, 19, 50]) {
    const built = pdfProvenance(pageCount, {
      page(page) {
        if (page === 1) return {confidence: 94.25, status: 'ok', warnings: [], language: 'eng'};
        if (page === 2) return {confidence: 42, status: 'review', warnings: ['language_uncertain', 'manual_transcription'], language: 'fas'};
        if (page === pageCount) return {chars: 0, status: 'review', warnings: ['ocr_unreadable'], language: 'pus', unreadable: true};
        return {confidence: 88, status: 'review', warnings: ['low_confidence_line'], language: page % 2 ? 'eng' : 'pus'};
      }
    });
    if (pageCount > 1) {
      // Make the last page genuinely empty in text and offsets too.
      const last = built.pageProvenance.pages.at(-1);
      const reduced = built.pageProvenance.pages.slice(0, -1);
      last.start = reduced.at(-1).end + 1;
      last.end = last.start;
      last.chars = 0;
      built.text = built.text.slice(0, last.start);
    } else {
      built.pageProvenance.pages[0].unreadable = true;
      built.pageProvenance.pages[0].warnings = ['ocr_unreadable'];
      built.pageProvenance.pages[0].chars = built.text.length;
      built.pageProvenance.pages[0].start = 0;
      built.pageProvenance.pages[0].end = built.text.length;
    }
    const doc = store.upload('owner-g', {
      consent: true,
      mime: 'text/plain',
      text: built.text,
      extractionMethod: 'local_pdf_text_or_ocr',
      ocrLanguage: 'mixed',
      pageProvenance: built.pageProvenance
    });
    const listed = store.list('owner-g').find(item => item.id === doc.id);
    assert.equal(listed.pageCount, pageCount);
    assert.equal(listed.selectedPages, pageCount);
    assert.equal(listed.ocrLanguage, 'mixed');
    assert.equal(listed.title, built.text.split('\n')[0].slice(0, 90));
    assert.deepEqual(listed.unreadablePages, pageCount === 1 ? [1] : [pageCount]);
    const detail = store.get('owner-g', doc.id);
    assert.equal(detail.ocrLanguage, 'mixed');
    assert.equal(detail.pageProvenance.pages.length, pageCount);
    assert.equal(detail.pageProvenance.pages[0].method, 'text');
    if (pageCount > 1) {
      assert.equal(detail.pageProvenance.pages[1].method, 'ocr');
      assert.equal(detail.pageProvenance.pages[1].warnings.includes('language_uncertain'), true);
    }
    assert.equal(detail.pageProvenance.pages.at(-1).unreadable, true);
    store.delete('owner-g', doc.id);
  }
  assert.throws(() => store.upload('owner-g', {consent: true, mime: 'text/plain', text: 'Degree: bachelor', ocrLanguage: 'fra'}), error => error.status === 400);
}));

test('DOC-02 a 50-page PDF with full page warnings, language and confidence stays within the provenance limit', () => withStore(store => {
  const built = pdfProvenance(50, {
    page(page) {
      return {
        confidence: 87.5,
        status: page % 3 ? 'review' : 'ok',
        warnings: Array.from({length: 5}, (_, index) => `low_confidence_segment_${String(index).padStart(2, '0')}`),
        language: page % 2 ? 'eng' : 'pus'
      };
    }
  });
  assert.ok(JSON.stringify(built.pageProvenance).length > 8192, 'the fixture is larger than the old 8192-byte cap');
  const doc = store.upload('owner-p', {
    consent: true,
    mime: 'text/plain',
    text: built.text,
    extractionMethod: 'local_pdf_text_or_ocr',
    ocrLanguage: 'mixed',
    pageProvenance: built.pageProvenance
  });
  const detail = store.get('owner-p', doc.id);
  assert.equal(detail.pageProvenance.pages.length, 50);
  assert.equal(detail.pageProvenance.pages[49].warnings.length, 5);
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-doc-copy-'));
  const copy = new DocumentStore(join(dir, 'copy.db'));
  try {
    copy.restore('owner-p', store.snapshot('owner-p'));
    assert.equal(copy.get('owner-p', doc.id).pageProvenance.pages.length, 50);
  } finally { copy.close(); rmSync(dir, {recursive: true, force: true}); }
}));

test('DOC-01 stale upload retries stay blocked after the 50 metadata tombstones are pruned', () => withStore(store => {
  const key = index => `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
  for (let index = 0; index < 60; index += 1) {
    const doc = store.upload('owner-t', {consent: true, mime: 'text/plain', text: `GPA: 3.${index % 10}/4`, requestId: key(index)});
    store.delete('owner-t', doc.id);
  }
  const snapshot = store.snapshot('owner-t');
  assert.equal(snapshot.documentTombstones.length, 50);
  assert.equal(snapshot.documentRequestTombstones.length, 60);
  assert.throws(() => store.upload('owner-t', {consent: true, mime: 'text/plain', text: 'GPA: 3.0/4', requestId: key(0)}), error => error.status === 409);
  assert.throws(() => store.upload('owner-t', {consent: true, mime: 'text/plain', text: 'GPA: 3.59/4', requestId: key(59)}), error => error.status === 409);
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-doc-copy-'));
  const copy = new DocumentStore(join(dir, 'copy.db'));
  try {
    copy.restore('owner-t', snapshot);
    assert.throws(() => copy.upload('owner-t', {consent: true, mime: 'text/plain', text: 'GPA: 3.0/4', requestId: key(0)}), error => error.status === 409);
    copy.eraseOwner('owner-t');
    assert.throws(() => copy.upload('owner-t', {consent: true, mime: 'text/plain', text: 'GPA: 3.0/4', requestId: key(0)}), error => error.status === 409);
    assert.equal(copy.upload('owner-t', {consent: true, mime: 'text/plain', text: 'GPA: 3.0/4', requestId: key(60)}).id.length, 36);
  } finally { copy.close(); rmSync(dir, {recursive: true, force: true}); }
}));

test('DOC-02 saved-page manual transcription replaces one page and keeps other page provenance', () => withStore(store => {
  const text = 'Degree: bachelor\nGPA: 3.2/4';
  const pageProvenance = {
    pageCount: 2,
    selectedPages: [1, 2],
    partial: false,
    pages: [
      {page: 1, method: 'text', chars: 16, start: 0, end: 16},
      {page: 2, method: 'ocr', chars: 10, start: 17, end: 27}
    ]
  };
  const doc = store.upload('owner-r', {consent: true, mime: 'text/plain', text, extractionMethod: 'local_pdf_text_or_ocr', pageProvenance});
  assert.throws(() => store.updatePage('owner-other', doc.id, {page: 2, text: 'GPA: 3.9/4'}), error => error.status === 404);
  assert.throws(() => store.updatePage('owner-r', doc.id, {page: 2, text: '   '}), error => error.status === 400);
  assert.throws(() => store.updatePage('owner-r', doc.id, {page: 3, text: 'GPA: 3.9/4'}), error => error.status === 404);
  const updated = store.updatePage('owner-r', doc.id, {page: 2, text: 'GPA: 3.9/4'});
  assert.equal(updated.text, 'Degree: bachelor\nGPA: 3.9/4');
  assert.notEqual(updated.sha256, doc.sha256);
  assert.deepEqual(updated.pageProvenance.pages[0], pageProvenance.pages[0]);
  assert.equal(updated.pageProvenance.pages[1].start, 17);
  assert.equal(updated.pageProvenance.pages[1].end, updated.text.length);
  assert.equal(updated.pageProvenance.pages[1].status, 'review');
  assert.equal(updated.pageProvenance.pages[1].confidence, undefined);
  assert.ok(updated.pageProvenance.pages[1].warnings.includes('manual_transcription'));
  const degree = updated.pending.find(claim => claim.field === 'degree');
  const gpa = updated.pending.find(claim => claim.field === 'gpa');
  assert.equal(degree.studentEdited, undefined);
  assert.equal(degree.readFromImage, undefined);
  assert.equal(gpa.studentEdited, true);
  assert.equal(gpa.readFromImage, true);
  assert.match(gpa.sourceExcerpt, /3\.9/);
  store.review('owner-r', doc.id, decisions(updated));
  const profile = store.profile('owner-r');
  assert.equal(profile.degree.origin, 'document_extracted');
  assert.equal(profile.gpa.origin, 'user_declared');
  assert.throws(() => store.updatePage('owner-r', doc.id, {page: 1, text: 'Degree: master'}), error => error.status === 409);
}));

test('DOC-01/DOC-02 source contracts keep library actions, accessible dialog, page reader and provenance enrichment', () => {
  const docs = readFileSync(new URL('../src/documents.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/mission52b-documents.css', import.meta.url), 'utf8');
  for (const action of ['open-document-item', 'review-document-item', 'delete-document-item']) {
    assert.match(docs, new RegExp(`dataset\\.action='${action}'`));
  }
  assert.match(docs, /deleteDialog\.setAttribute\('role','alertdialog'\)/);
  assert.match(docs, /deleteDialog\.setAttribute\('aria-modal','true'\)/);
  assert.match(docs, /deleteDialog\.setAttribute\('aria-labelledby','document-delete-title'\)/);
  assert.match(docs, /deleteTarget\.replaceChildren\(\)/);
  assert.match(docs, /if\(event\.key==='Escape'\)\{event\.preventDefault\(\);closeDeleteDialog\(\)/);
  assert.match(docs, /if\(event\.key!=='Tab'\)return/);
  assert.match(docs, /data-action='reader-previous-page'|dataset\.action='reader-previous-page'/);
  assert.match(docs, /reader-next-page/);
  assert.match(docs, /reader-page-select/);
  assert.match(docs, /document-page-columns/);
  assert.match(docs, /document-page-original/);
  assert.match(docs, /data-action='fullscreen-page'|dataset\.action='fullscreen-page'/);
  assert.match(docs, /requestFullscreen/);
  assert.match(docs, /document-fullscreen-button/);
  assert.match(docs, /document-manual-dialog/);
  assert.match(docs, /manual-page-text/);
  assert.match(docs, /edit-reader-page/);
  assert.match(docs, /\/page','POST'/);
  assert.match(docs, /focusAfterDelete/);
  assert.match(docs, /manual_transcription/);
  assert.match(docs, /body\.ocrLanguage=ocrLanguage/);
  assert.match(docs, /buildUploadProvenance/);
  assert.match(css, /document-library-list/);
  assert.match(css, /document-library-actions/);
  assert.match(css, /document-delete-dialog/);
  assert.match(css, /document-page-columns/);
  assert.match(css, /document-original-dialog:fullscreen/);
  assert.match(css, /document-original-dialog\.is-fullscreen-fallback/);
  for (const language of ['en', 'fa', 'ps']) {
    assert.match(docs, new RegExp(`Object\\.assign\\(documentsCopy\\.${language},`));
  }
});
