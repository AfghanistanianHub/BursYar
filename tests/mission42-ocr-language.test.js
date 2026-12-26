// Mission 42 OCR language selection regressions. All documents and values are
// invented synthetic fixtures; no network and no external AI service is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {extractDocumentText} from '../src/document-extraction.js';

const pdfFile = {name: 'synthetic.pdf', size: 12, arrayBuffer: async () => Uint8Array.from(new TextEncoder().encode('%PDF-1.4 synthetic')).buffer};
const imageFile = (name, bytes) => ({name, size: bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer});
const PNG = Uint8Array.from(Buffer.from('89504e470d0a1a0a0000000d4948445200000064000000640806000000', 'hex'));
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);

// Return a worker for each language key. Responses are a static object, a
// callback(index), or a sequence array. 'eng+fas+pus' keys a combined worker.
function ocrMock(spec) {
  const requested = [];
  const terminated = [];
  const loader = async () => ({createWorker: async language => {
    const key = Array.isArray(language) ? language.join('+') : language;
    requested.push(key);
    let index = 0;
    const worker = {
      recognize: async input => {
        const source = spec[key];
        const value = typeof source === 'function' ? await source(index++, input) : Array.isArray(source) ? source[Math.min(index++, source.length - 1)] : source;
        return {data: value ?? {text: ''}};
      },
      terminate: async () => { terminated.push(key); }
    };
    return worker;
  }});
  return {requested, terminated, loader};
}
async function withCanvas(run) {
  const prior = globalThis.document;
  globalThis.document = {createElement: () => {
    const canvas = {width: 0, height: 0};
    const context = {canvas, fillRect() {}};
    canvas.getContext = () => context;
    return canvas;
  }};
  try { return await run(); } finally { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; }
}
async function withBitmap(run) {
  const prior = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => ({width: 100, height: 100, close: () => {}});
  try { return await run(); } finally { if (prior === undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap = prior; }
}
function scannedPdf(pages, {oversized = []} = {}) {
  const seen = {rendered: [], cleaned: [], destroyed: 0};
  const loader = async () => ({
    GlobalWorkerOptions: {},
    getDocument: () => ({promise: Promise.resolve({
      numPages: pages.length,
      getPage: async number => {
        const page = pages[number - 1];
        if (page?.kind === 'text') return {getTextContent: async () => ({items: [{str: page.text}]}), cleanup: () => {seen.cleaned.push(number);}};
        return {
          getViewport: ({scale = 1} = {}) => oversized.includes(number) ? {width: 5000, height: 5000, scale} : {width: 612 * scale, height: 792 * scale, scale},
          getTextContent: async () => ({items: []}),
          render: ({canvasContext} = {}) => { if (canvasContext?.canvas) canvasContext.canvas.pageNumber = number; seen.rendered.push(number); return {promise: Promise.resolve()}; },
          cleanup: () => { seen.cleaned.push(number); }
        };
      },
      destroy: async () => { seen.destroyed++; }
    })})
  });
  return {seen, loader};
}
async function withStore(run) {
  const dir = mkdtempSync(join(tmpdir(), 'm42-ocr-'));
  let store = new DocumentStore(join(dir, 'documents.db'));
  try {
    return await run({get store() { return store; }, reopen() { store.db.close(); store = new DocumentStore(join(dir, 'documents.db')); }});
  } finally {
    try { store.db.close(); } catch {}
    rmSync(dir, {recursive: true, force: true});
  }
}
const acceptAll = (store, doc, uid) => store.review(uid, doc.id, Object.fromEntries(doc.pending.map(claim => [claim.id, {action: 'accept'}])));

const ENGLISH_CERTIFICATE = 'SYNTHETIC ENGLISH CERTIFICATE\nUniversity of Example\nDegree: bachelor\nGPA: 3.41/4\nStudent ID: 1405-0042';
const PERSIAN_CERTIFICATE = 'سند نمونهٔ تحصیلی\nمدرک تحصیلی: لیسانس\nمعدل: 3.8/4\nشماره دانشجویی: 1405-0042';
const PASHTO_CERTIFICATE = 'د نمونې تحصیلي سند\nتحصیلي کچه: لېسانس\nاوسط نمرات: 3.5/4\nد زده کوونکي شمېره: 1405-0077';
const MIXED_PAGE = 'SYNTHETIC MIXED RECORD\nDegree: bachelor\nGPA: 3.41/4\nدانشگاه نمونه: دانشگاه کابل';

test('M42-OCR an English certificate is read as English under automatic language, independent of interface copy', () => withCanvas(() => withBitmap(async () => {
  const ocr = ocrMock({
    eng: {text: ENGLISH_CERTIFICATE, confidence: 94},
    'eng+fas+pus': {text: ENGLISH_CERTIFICATE, confidence: 92},
    fas: {text: ''}, pus: {text: ''}
  });
  const result = await extractDocumentText(imageFile('english-certificate.png', PNG), {ocrLanguage: 'auto', ocrLoader: ocr.loader});
  assert.equal(result.text, ENGLISH_CERTIFICATE);
  // Numeric grades, GPA and identifier digits are kept exactly.
  assert.match(result.text, /GPA: 3\.41\/4/);
  assert.match(result.text, /Student ID: 1405-0042/);
  assert.equal(result.review.pages[0].ocrLanguage, 'eng');
  // Bounded work: English fallback + one combined probe, never the single
  // Dari/Pashto models and never a language taken from the interface.
  assert.deepEqual(ocr.requested, ['eng', 'eng+fas+pus']);
  assert.equal(result.review.pages[0].status, 'ok');

  // The UI offers 'auto' first and defaults to it in every interface language.
  const source = readFileSync(new URL('../src/documents.js', import.meta.url), 'utf8');
  for (const language of ['en', 'fa', 'ps']) assert.match(source, new RegExp(`Object\\.assign\\(documentsCopy\\.${language},\\{ocrLanguageAuto:'[^']+'\\}\\)`), language);
  assert.match(source, /\[\['auto',t\.ocrLanguageAuto\],\['eng','English'\],\['fas','دری'\],\['pus','پښتو'\]\]/u);
  assert.match(source, /ocrSelect\.value='auto';/u);
  assert.doesNotMatch(source, /ocrSelect\.value=language==='fa'\?'fas'/u);
})));

test('M42-OCR a Persian academic document selects the Dari model and keeps exact values', () => withStore(async ctx => {
  const ocr = ocrMock({eng: {text: ''}, fas: {text: PERSIAN_CERTIFICATE, confidence: 90}, pus: {text: ''}});
  const result = await withCanvas(() => withBitmap(() => extractDocumentText(imageFile('persian.jpg', JPEG), {ocrLanguage: 'auto', ocrLoader: ocr.loader})));
  assert.equal(result.text, PERSIAN_CERTIFICATE);
  assert.equal(result.review.pages[0].ocrLanguage, 'fas');
  assert.deepEqual(ocr.requested, ['eng', 'fas', 'pus']);
  const doc = ctx.store.upload('fa-student', {text: result.text, mime: 'text/plain', consent: true, extractionMethod: result.method, readFromImage: true});
  const fields = doc.pending.map(claim => claim.field).sort();
  assert.deepEqual(fields, ['degree', 'gpa']);
  assert.ok(!fields.some(field => /student|id/u.test(field)), 'identifiers stay in source text, never guessed');
  assert.match(doc.text, /1405-0042/);
  const profile = acceptAll(ctx.store, doc, 'fa-student');
  assert.equal(profile.degree.value, 'bachelor');
  assert.equal(profile.degree.uncertain, true);
  assert.equal(profile.gpa.value.gpa, 3.8);
  assert.equal(profile.gpa.value.scale, 4);
  assert.equal(profile.gpa.uncertain, true);
  assert.equal(doc.pending.every(claim => claim.readFromImage === true), true);
}));

test('M42-OCR a Pashto academic document selects the Pashto model and keeps exact values', () => withStore(async ctx => {
  const ocr = ocrMock({eng: {text: ''}, fas: {text: ''}, pus: {text: PASHTO_CERTIFICATE, confidence: 89}});
  const result = await withCanvas(() => withBitmap(() => extractDocumentText(imageFile('pashto.jpg', JPEG), {ocrLanguage: 'auto', ocrLoader: ocr.loader})));
  assert.equal(result.text, PASHTO_CERTIFICATE);
  assert.equal(result.review.pages[0].ocrLanguage, 'pus');
  assert.deepEqual(ocr.requested, ['eng', 'fas', 'pus']);
  const doc = ctx.store.upload('ps-student', {text: result.text, mime: 'text/plain', consent: true, extractionMethod: result.method, readFromImage: true});
  assert.deepEqual(doc.pending.map(claim => claim.field).sort(), ['degree', 'gpa']);
  assert.match(doc.text, /1405-0077/);
  const profile = acceptAll(ctx.store, doc, 'ps-student');
  assert.equal(profile.degree.value, 'bachelor');
  assert.equal(profile.degree.uncertain, true);
  assert.equal(profile.gpa.value.gpa, 3.5);
  assert.equal(profile.gpa.value.scale, 4);
  assert.equal(profile.gpa.uncertain, true);
}));

test('M42-OCR a manual document-language choice still bypasses automatic detection', () => withCanvas(() => withBitmap(async () => {
  const ocr = ocrMock({eng: {text: 'WRONG LANGUAGE'}, fas: {text: PERSIAN_CERTIFICATE, confidence: 90}, pus: {text: ''}, 'eng+fas+pus': {text: 'WRONG COMBINED'}});
  const result = await extractDocumentText(imageFile('manual-persian.jpg', JPEG), {ocrLanguage: 'fas', ocrLoader: ocr.loader});
  assert.equal(result.text, PERSIAN_CERTIFICATE);
  assert.equal(result.review.pages[0].ocrLanguage, undefined, 'manual mode keeps the historical review shape');
  assert.deepEqual(ocr.requested, ['fas']);
})));

test('M42-OCR a mixed English and Persian page keeps both scripts with one combined local pass', () => withCanvas(() => withBitmap(async () => {
  const ocr = ocrMock({
    eng: {text: 'SYNTHETIC MIXED RECORD\nDegree: bachelor', confidence: 93},
    'eng+fas+pus': {text: MIXED_PAGE, confidence: 90},
    fas: {text: ''}, pus: {text: ''}
  });
  const result = await extractDocumentText(imageFile('mixed.png', PNG), {ocrLanguage: 'auto', ocrLoader: ocr.loader});
  assert.equal(result.text, MIXED_PAGE);
  assert.equal(result.review.pages[0].ocrLanguage, 'eng+fas+pus');
  assert.ok(/[A-Za-z]/u.test(result.text) && /[\u0600-\u06FF]/u.test(result.text));
  assert.deepEqual(ocr.requested, ['eng', 'eng+fas+pus']);
  // The real combined reading is kept for review, with exact values and no
  // invented claim for the Persian university line.
  await withStore(ctx => {
    const doc = ctx.store.upload('mixed-student', {text: result.text, mime: 'text/plain', consent: true, extractionMethod: result.method, readFromImage: true});
    assert.deepEqual(doc.pending.map(claim => claim.field).sort(), ['degree', 'gpa']);
  });
})));

test('M42-OCR a scanned PDF with English, Persian and Pashto pages picks a model for each page', () => withCanvas(async () => {
  const english = 'SYNTHETIC RECORD PAGE ONE WITH ENOUGH WORDS TO KEEP A STABLE READING\nDegree: bachelor';
  const persian = 'سند نمونه صفحه دوم با واژه های کافی برای خواندن پایدار\nمدرک تحصیلی: لیسانس';
  const pashto = 'د نمونې سند دویمه پاڼه د پایدارې لوستنې لپاره په کافي کلمو سره\nتحصیلي کچه: لېسانس';
  const byPage = (page, value) => (index, input) => input?.pageNumber === page ? value : {text: ''};
  const ocr = ocrMock({
    eng: byPage(1, {text: english, confidence: 95}),
    fas: byPage(2, {text: persian, confidence: 91}),
    pus: byPage(3, {text: pashto, confidence: 90}),
    'eng+fas+pus': byPage(1, {text: english, confidence: 93})
  });
  const pdf = scannedPdf([{kind: 'scanned'}, {kind: 'scanned'}, {kind: 'scanned'}]);
  const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader: ocr.loader, ocrLanguage: 'auto'});
  assert.equal(result.text, [english, persian, pashto].join('\n'));
  assert.deepEqual(result.review.pages.map(page => page.ocrLanguage), ['eng', 'fas', 'pus']);
  assert.deepEqual(result.pageProvenance.selectedPages, [1, 2, 3]);
  assert.equal(result.pageProvenance.partial, false);
  assert.deepEqual(pdf.seen.cleaned, [1, 2, 3]);
}));

test('M42-OCR an English selectable-text PDF never starts OCR under automatic language', async () => {
  const text = 'Degree: bachelor\nGPA: 3.41/4\nStudent ID: 1405-0042';
  let started = 0;
  const ocrLoader = async () => { started++; throw Error('OCR must not start for embedded text'); };
  const pdf = scannedPdf([{kind: 'text', text}]);
  const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader, ocrLanguage: 'auto'});
  assert.match(result.text, /Degree: bachelor/);
  assert.match(result.text, /GPA: 3\.41\/4/);
  assert.match(result.text, /Student ID: 1405-0042/);
  assert.equal(result.pageProvenance.pages[0].method, 'text');
  assert.equal(started, 0);
});

test('M42-OCR a low-confidence English scan stays visible for review without invented or replaced values', () => withCanvas(() => withBitmap(async () => {
  const lowText = 'Degree: bachelor\nGPA: 3.41/4';
  const lowLines = [
    {text: 'Degree: bachelor', confidence: 55},
    {text: 'GPA: 3.41/4', confidence: 54}
  ];
  const ocr = ocrMock({
    eng: {text: lowText, confidence: 54, blocks: [{paragraphs: [{lines: lowLines}]}]},
    fas: {text: ''}, pus: {text: ''}
  });
  const result = await extractDocumentText(imageFile('low-confidence.jpg', JPEG), {ocrLanguage: 'auto', ocrLoader: ocr.loader});
  assert.equal(result.text, lowText);
  assert.equal(result.review.pages[0].confidence, 54);
  assert.equal(result.review.pages[0].status, 'review');
  assert.ok(result.review.pages[0].lowConfidenceLines.length >= 1);
  assert.equal(result.review.pages[0].ocrLanguage, 'eng');
  // Fallback passed over empty Dari/Pashto candidates but kept the real reading.
  assert.deepEqual(ocr.requested, ['eng', 'fas', 'pus']);
})));

test('M42-OCR an unreadable scan is refused with emptyFile after bounded local fallbacks', () => withCanvas(() => withBitmap(async () => {
  const ocr = ocrMock({eng: {text: ''}, fas: {text: ''}, pus: {text: ''}});
  await assert.rejects(extractDocumentText(imageFile('blank.png', PNG), {ocrLanguage: 'auto', ocrLoader: ocr.loader}), error => error.code === 'emptyFile');
  assert.deepEqual(ocr.requested, ['eng', 'fas', 'pus']);
  assert.equal(ocr.requested.includes('eng+fas+pus'), false);
})));

test('M42-OCR fallback noise with misleading confidence stays empty instead of invented text', () => withCanvas(() => withBitmap(async () => {
  const noise = '٠\t1\t١\t.\t1\t.\t‏د اوت\t.\t.\t۴ اا‎\t١\n1\t‏أ!‎\t‌\tٍ\t١\t1:\t۱\tَ\t‏ان‎\tِ\t:';
  const ocr = ocrMock({
    eng: {text: '', confidence: 0},
    fas: {text: noise, confidence: 62},
    pus: {text: noise, confidence: 61}
  });
  await assert.rejects(extractDocumentText(imageFile('illegible.png', PNG), {ocrLanguage: 'auto', ocrLoader: ocr.loader}), error => error.code === 'emptyFile');
  assert.deepEqual(ocr.requested, ['eng', 'fas', 'pus']);
  assert.equal(ocr.requested.includes('eng+fas+pus'), false);
})));

test('M42-OCR 19-page and 50-page scans auto-read every page with one bounded English pass each', () => withCanvas(async () => {
  for (const count of [19, 50]) {
    const ocr = ocrMock({eng: (index, input) => ({text: `SYNTHETIC SCAN PAGE ${input?.pageNumber ?? index + 1} WITH ENOUGH INVENTED WORDS FOR A STABLE READING`, confidence: 95})});
    const pages = Array.from({length: count}, () => ({kind: 'scanned'}));
    const pdf = scannedPdf(pages);
    const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader: ocr.loader, ocrLanguage: 'auto'});
    const lines = result.text.split('\n');
    assert.equal(lines.length, count, `${count} pages kept`);
    assert.ok(lines[0].includes('PAGE 1 '));
    assert.ok(lines.at(-1).includes(`PAGE ${count} `));
    assert.equal(result.pageProvenance.pageCount, count);
    assert.deepEqual(result.pageProvenance.selectedPages, Array.from({length: count}, (_, index) => index + 1));
    assert.equal(result.pageProvenance.pages.every(page => page.method === 'ocr'), true);
    assert.equal(result.review.pages.length, count);
    assert.equal(result.review.pages.every(page => page.ocrLanguage === 'eng'), true);
    // Long scans skip the mixed-language probe: one worker language only.
    assert.deepEqual(ocr.requested, ['eng']);
    assert.deepEqual(pdf.seen.cleaned, Array.from({length: count}, (_, index) => index + 1));
  }
  // The 50-page cap still holds.
  const pdf = scannedPdf(Array.from({length: 51}, () => ({kind: 'scanned'})));
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader: async () => { throw Error('must not start'); }, ocrLanguage: 'auto'}), error => error.code === 'pdfPageLimit');
}));

test('M42-OCR partial processing keeps finished pages, records the reason, and survives reopen and retry', () => withCanvas(() => withStore(async ctx => {
  const pageTexts = {
    1: 'SYNTHETIC PAGE MARK 1 WITH ENOUGH INVENTED WORDS FOR A STABLE READING\nDegree: bachelor',
    3: 'SYNTHETIC PAGE MARK 2 WITH ENOUGH INVENTED WORDS FOR A STABLE READING\nGPA: 3.41/4'
  };
  const ocr = ocrMock({eng: (index, input) => ({text: pageTexts[input?.pageNumber] ?? '', confidence: 95}), 'eng+fas+pus': {text: ''}});
  const pdf = scannedPdf([{kind: 'scanned'}, {kind: 'scanned'}, {kind: 'scanned'}], {oversized: [2]});
  const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader: ocr.loader, ocrLanguage: 'auto'});
  assert.deepEqual(result.unfinishedPages, [2]);
  assert.equal(result.unfinishedReason, 'imageDimensions');
  assert.deepEqual(result.pageProvenance.selectedPages, [1, 3]);
  assert.equal(result.pageProvenance.partial, true);
  assert.equal(result.pageProvenance.pageCount, 3);
  assert.match(result.text, /MARK 1 WITH/);
  assert.match(result.text, /MARK 2 WITH/);
  assert.equal(result.text.includes('MARK 3'), false);

  const input = {text: result.text, mime: 'text/plain', consent: true, extractionMethod: result.method, pageProvenance: result.pageProvenance, requestId: '11111111-1111-4111-8111-111111111111'};
  const saved = ctx.store.upload('partial-student', input);
  assert.equal(saved.pageProvenance.partial, true);
  assert.equal(saved.pageProvenance.selectedPages.includes(2), false);
  assert.deepEqual(saved.pending.map(claim => claim.field).sort(), ['degree', 'gpa']);
  assert.deepEqual(saved.pending.map(claim => claim.sourcePage).sort((a, b) => a - b), [1, 3]);
  ctx.reopen();
  const reopened = ctx.store.get('partial-student', saved.id);
  assert.deepEqual(reopened.pageProvenance.selectedPages, [1, 3]);
  assert.equal(reopened.pageProvenance.partial, true);
  assert.equal(reopened.pending.length, 2);
  assert.ok(reopened.pending.every(claim => claim.readFromImage === true));
  assert.ok(reopened.pending.every(claim => claim.sourcePage === 1 || claim.sourcePage === 3));
  // A lost-response retry with the same requestId resolves to the same record.
  const retried = ctx.store.upload('partial-student', input);
  assert.equal(retried.id, saved.id);
})));

test('M42-OCR cancellation keeps finished pages when asked and retry completes the scan', () => withCanvas(async () => {
  const run = async (working, keepOnCancel = true) => {
    const controller = new AbortController();
    let calls = 0;
    const loader = async () => ({createWorker: async () => ({recognize: async input => {
      calls++;
      if (!working && calls === 3) { controller.abort(); return new Promise(() => {}); }
      return {data: {text: `SYNTHETIC PAGE ${input?.pageNumber ?? calls} WITH ENOUGH INVENTED WORDS FOR A STABLE READING`, confidence: 95}};
    }, terminate: async () => {}})});
    return extractDocumentText(pdfFile, {
      pdfLoader: scannedPdf(Array.from({length: 5}, () => ({kind: 'scanned'}))).loader,
      ocrLoader: loader, ocrLanguage: 'eng', signal: controller.signal, keepOnCancel
    });
  };
  await assert.rejects(run(false, false), error => error.code === 'extractionCancelled');
  const kept = await run(false, true);
  assert.equal(kept.cancelled, true);
  assert.deepEqual(kept.unfinishedPages, [3, 4, 5]);
  assert.deepEqual(kept.pageProvenance.selectedPages, [1, 2]);
  assert.equal(kept.pageProvenance.partial, true);
  const retried = await run(true, true);
  assert.equal(retried.cancelled, undefined);
  assert.equal(retried.unfinishedPages, undefined);
  assert.deepEqual(retried.pageProvenance.selectedPages, [1, 2, 3, 4, 5]);
  assert.equal(retried.pageProvenance.partial, false);
  assert.equal(retried.review.pages.length, 5);
}));

test('M42-OCR original-page provenance stays after editing an automatically read scanned PDF', () => withCanvas(() => withStore(async ctx => {
  const pageOne = 'SYNTHETIC CERTIFICATE PAGE ONE WITH ENOUGH INVENTED WORDS TO KEEP A STABLE READING\nDegree: bachelor';
  const pageTwo = 'SYNTHETIC ACADEMIC RECORD PAGE TWO WITH ENOUGH INVENTED WORDS TO KEEP A STABLE READING\nGPA: 3.41/4';
  const ocr = ocrMock({
    eng: (index, input) => ({text: input?.pageNumber === 1 ? pageOne : pageTwo, confidence: 95}),
    'eng+fas+pus': {text: 'SYNTHETIC', confidence: 80}
  });
  const pdf = scannedPdf([{kind: 'scanned'}, {kind: 'scanned'}]);
  const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader: ocr.loader, ocrLanguage: 'auto'});
  assert.deepEqual(result.review.pages.map(page => page.ocrLanguage), ['eng', 'eng']);
  const lines = result.text.split('\n');
  assert.equal(lines[0], 'SYNTHETIC CERTIFICATE PAGE ONE WITH ENOUGH INVENTED WORDS TO KEEP A STABLE READING');
  assert.equal(lines.indexOf('GPA: 3.41/4'), 3);
  const doc = ctx.store.upload('provenance-student', {
    text: result.text, mime: 'text/plain', consent: true, extractionMethod: result.method,
    pageProvenance: result.pageProvenance, editedLines: [lines.indexOf('GPA: 3.41/4')]
  });
  const degree = doc.pending.find(claim => claim.field === 'degree');
  const gpa = doc.pending.find(claim => claim.field === 'gpa');
  assert.equal(degree.sourcePage, 1);
  assert.equal(gpa.sourcePage, 2, 'the original page is still recorded after editing');
  assert.equal(gpa.studentEdited, true);
  assert.equal(degree.studentEdited, undefined);
  const profile = acceptAll(ctx.store, doc, 'provenance-student');
  assert.equal(profile.degree.origin, 'document_extracted');
  assert.equal(profile.degree.uncertain, true);
  assert.equal(profile.gpa.origin, 'user_declared');
  assert.equal(profile.gpa.reviewStatus, 'corrected_by_user');
  assert.deepEqual(profile.gpa.claimIds, []);
  assert.equal(profile.gpa.uncertain, true);
})));
