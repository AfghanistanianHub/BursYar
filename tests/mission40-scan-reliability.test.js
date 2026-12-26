// Mission 40: bounded memory, recovery, and audit findings D-05 to D-12.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {extractAcademicClaims} from '../engine/academic-parser.js';
import {DocumentStore} from '../engine/documents.js';
import {prepareClaims, reviewClaims} from '../engine/profile-staging.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {chooseImageScale, chooseRasterScale, countMissedLines, disputedNumberLines, garbledNumberLines} from '../src/document-intelligence.js';
import {OCR_MODEL_CACHE, OCR_MODEL_SET, removeOldModels} from '../src/ocr-model.js';
import {scanRecoveryCopy} from '../src/scan-recovery-copy.js';
import {readingStarted, smallMemoryDevice, takeInterruptedReading} from '../src/scan-session.js';

const pdfFile = {name: 'scan.pdf', size: 8, arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer};
async function withCanvas(run) {
  const prior = globalThis.document;
  globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => ({})})};
  try { return await run(); } finally { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; }
}
function scan(numPages, seen = {}) {
  Object.assign(seen, {scales: [], cleaned: [], options: null, pages: []});
  return async () => ({GlobalWorkerOptions: {}, getDocument: options => { seen.options = options; return {promise: Promise.resolve({
    numPages,
    getPage: async number => ({
      getViewport: ({scale}) => ({width: 612 * scale, height: 792 * scale, scale}),
      getTextContent: async () => ({items: []}),
      render: ({viewport}) => { seen.scales.push(viewport.scale); seen.pages.push(number); return {promise: Promise.resolve()}; },
      cleanup() { seen.cleaned.push(number); }
    }),
    destroy: async () => {}
  })}; }});
}
const line = (text, y, confidence = 90) => ({text, confidence, bbox: {x0: 0, x1: 600, y0: y, y1: y + 20}});
const fields = text => extractAcademicClaims(text).map(claim => claim.field + (claim.uncertain ? '?' : ''));

test('M40 pages are not decoded through the browser image cache, and each is dropped before the next', () => withCanvas(async () => {
  const seen = {};
  const ocrLoader = async () => ({createWorker: async () => ({recognize: async () => ({data: {text: 'Degree: master'}}), terminate: async () => {}})});
  const result = await extractDocumentText(pdfFile, {pdfLoader: scan(5, seen), ocrLoader});
  assert.equal(seen.options.isImageDecoderSupported, false, 'decoded scans must not pile up in the tab');
  assert.deepEqual(seen.pages, [1, 2, 3, 4, 5], 'one page at a time, in order');
  assert.deepEqual(seen.cleaned, [1, 2, 3, 4, 5]);
  assert.equal(result.pageProvenance.pages.length, 5);
}));

test('M40 a lost reader is replaced once, the page is read smaller, and later pages stay small', () => withCanvas(async () => {
  const seen = {};
  let started = 0, ended = 0, reads = 0;
  const ocrLoader = async () => ({createWorker: async () => { started++; return {
    recognize: async () => { if (++reads === 2) throw Error('memory access out of bounds'); return {data: {text: `Page ${reads}`}}; },
    terminate: async () => { ended++; }
  }; }});
  const result = await extractDocumentText(pdfFile, {pdfLoader: scan(3, seen), ocrLoader});
  assert.deepEqual(seen.pages, [1, 2, 2, 3]);
  const [first, second, retry, later] = seen.scales;
  assert.equal(first, second);
  assert.ok(retry < second * 0.6, 'the retry needs far less memory');
  assert.equal(later, retry);
  assert.deepEqual([started, ended], [2, 2], 'the broken reader is closed, not leaked');
  assert.equal(result.pageProvenance.pages.length, 3);
  assert.equal(result.unfinishedPages, undefined);
}));

test('M40 low memory mode never starts large, and a reader that stays broken is not restarted for ever', () => withCanvas(async () => {
  const seen = {};
  let started = 0;
  const broken = async () => ({createWorker: async () => { started++; return {recognize: async () => { throw Error('lost'); }, terminate: async () => {}}; }});
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: scan(9, seen), ocrLoader: broken}), error => error.code === 'extractionUnavailable');
  assert.equal(started, 2);
  started = 0;
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: scan(9, seen), ocrLoader: broken, lowMemory: true}), error => error.code === 'extractionUnavailable');
  assert.equal(started, 1);
  assert.ok(seen.scales.every(scale => scale <= 150 / 72 + 1e-9));
}));

test('M40 a failed download is reported as one and is not retried as a memory problem', () => withCanvas(async () => {
  let tries = 0;
  const ocrLoader = async () => { tries++; throw Error('offline'); };
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: scan(2), ocrLoader}), error => error.code === 'extractionUnavailable' && error.download === true);
  assert.equal(tries, 1);
}));

test('M40 cancelling keeps finished pages only when the caller asks for them', () => withCanvas(async () => {
  const run = keepOnCancel => {
    const controller = new AbortController();
    let reads = 0;
    const ocrLoader = async () => ({createWorker: async () => ({recognize: () => { if (++reads === 3) { controller.abort(); return new Promise(() => {}); } return Promise.resolve({data: {text: `Page ${reads}`}}); }, terminate: async () => {}})});
    return extractDocumentText(pdfFile, {pdfLoader: scan(5), ocrLoader, signal: controller.signal, keepOnCancel});
  };
  await assert.rejects(run(false), error => error.code === 'extractionCancelled');
  const kept = await run(true);
  assert.equal(kept.cancelled, true);
  assert.deepEqual(kept.unfinishedPages, [3, 4, 5]);
  assert.deepEqual(kept.pageProvenance.selectedPages, [1, 2]);
  assert.equal(kept.pageProvenance.partial, true);
}));

test('M40 drawing density follows the scan and the memory setting', () => {
  const dpi = options => chooseRasterScale(612, 792, options).dpi;
  assert.deepEqual([dpi({lowMemory: true}), dpi({mode: 'high', lowMemory: true}), dpi({mode: 'high', scanDpi: 150}), dpi({mode: 'high', scanDpi: 300})], [150, 200, 200, 300]);
  const image = chooseImageScale(3000, 4000, {lowMemory: true});
  assert.ok(image.width * image.height <= 4_000_000);
  for (const [width, height] of [[4032, 3024], [4284, 5712]]) {
    const drawn = chooseImageScale(width, height);
    assert.ok(drawn.width * drawn.height <= 9_000_000 && Math.max(drawn.width, drawn.height) <= 3600, 'a full-size phone photo is drawn within the page limits');
    assert.ok(Math.abs(drawn.width / drawn.height - width / height) < 0.01);
  }
});

test('M40 D-05 values that are not the student\'s own result are left out', () => {
  for (const text of [
    'Degree: Bachelor of Science\nStatus: NOT COMPLETED', 'Degree: Bachelor of Science\n(incomplete)', 'Degree: Master of Arts\nExpected completion: 2028',
    'Degree: bachelor\nStatus: withdrawn', 'Degree: bachelor\n\nDegree status: in progress', 'مدرک تحصیلی: لیسانس\nوضعیت: ناتمام', 'درجه تحصیلی: لېسانس\nحالت: نیمګړی',
    'GPA: 3.80/4.0 (minimum required)', 'GPA: 3.80/4.0 (projected)', 'GPA: 3.80/4.0 (not final)', 'Cumulative GPA: 3.90 / 4.0 (class average)', 'GPA: 3.80/4.0 (out of 100: 62)', 'Cumulative GPA: 05 / 5',
    'ADMISSION REQUIREMENTS\nGPA: 3.50 / 4.00\nIELTS Academic: overall 7.0, listening 7.0, reading 7.0, writing 7.0, speaking 7.0',
    'شرایط پذیرش\nمعدل: 3.5/4', 'Father\'s record\nDegree: Master of Science', 'Supervisor: Dr. Example\nDegree: PhD'
  ]) assert.deepEqual(fields(text), [], text);
});

test('M40 D-05 ordinary records are still read', () => {
  assert.deepEqual(fields('Father\'s name: Example\nDegree: bachelor\nGPA: 3.4/4'), ['degree', 'gpa'], 'a father\'s name is on most records');
  assert.deepEqual(fields('Father: Example\nDegree: bachelor'), ['degree']);
  assert.deepEqual(fields('Degree: bachelor\nStudent ID: 12\nStatus: completed'), ['degree']);
  assert.deepEqual(fields('Degree: bachelor\nFailed courses: 0'), ['degree']);
  assert.deepEqual(fields('All degree requirements were met\nGPA: 3.4/4'), ['gpa']);
  assert.deepEqual(fields('Admission requirements\nIELTS 6.5\nStudent record\nGPA: 3.4/4'), ['gpa'], 'a new heading ends the reach of the one above');
  assert.deepEqual(fields('GPA: 3.2/4.0 (WES)'), ['gpa?']);
  assert.deepEqual(fields('Degree: bachelor\nDegree: master\nStatus: withdrawn'), ['degree'], 'a status belongs to the degree above it');
  // D-21: localized GPA with Persian digits/decimal separator is flagged, not dropped.
  assert.deepEqual(fields('مدرک تحصیلی: لیسانس\nمعدل: ۳٫۸/۴'), ['degree', 'gpa?']);
});

test('M40 D-05 doubtful values are flagged', () => {
  assert.deepEqual(fields('IELTS Academic: overall=9.0; listening=4.0; reading=4.0; writing=4.0; speaking=4.0'), ['languageTest?']);
  assert.deepEqual(fields('IELTS Academic: overall=6.5; listening=6.5; reading=6.5; writing=6.0; speaking=6.0'), ['languageTest'], 'a mean of 6.25 rounds up');
  assert.deepEqual(fields('TOEFL iBT: overall=110; listening=10; reading=10; writing=10; speaking=10'), ['languageTest?']);
  assert.deepEqual(fields('TOEFL iBT: overall=100; listening=25; reading=25; writing=25; speaking=25'), ['languageTest']);
  assert.deepEqual(fields('GPA: 3.8/4.0\nCumulative GPA: 2.1O / 4.0'), ['gpa?'], 'a second value that could not be read may disagree');
  assert.deepEqual(fields('مدرك تحصيلي: ليسانس'), ['degree?'], 'swapped letters');
});

test('M40 D-06 numbers that two readings disagree on, or that are garbled, are listed', () => {
  const best = {text: 'GPA: 3.83/4.0\nCredits 136', lines: [line('GPA: 3.83/4.0', 0), line('Credits 136', 40)], confidence: 89};
  const other = {text: 'GPA: 3.93/4.0\nCredits 136', lines: [line('GPA: 3.93/4.0', 0), line('Credits 136', 40)], confidence: 80, readable: true, empty: false};
  assert.deepEqual(disputedNumberLines(best, [other]).map(item => item.text), ['GPA: 3.83/4.0']);
  assert.deepEqual(disputedNumberLines(best, [best]), []);
  assert.equal(garbledNumberLines([line('GPA: 2.8%/4.0', 0), line('Degree: bachelor', 40)]).length, 1);
});

test('M40 D-07 print that no line covers is counted', () => {
  const columns = 32, width = 640, height = 300, cells = new Uint16Array(columns * height);
  const print = (y, from = 0, to = 30) => { for (let row = y; row < y + 20; row++) for (let c = from; c < to; c++) cells[row * columns + c] = 3; };
  const map = {cells, columns, width, height};
  for (const y of [20, 80, 140]) print(y);
  const covered = [20, 80, 140].map(y => line('text', y));
  assert.equal(countMissedLines(map, covered), 0);
  assert.equal(countMissedLines(map, covered.slice(0, 2)), 1, 'a whole line');
  assert.ok(countMissedLines(map, [covered[0], covered[1], {...covered[2], bbox: {...covered[2].bbox, x1: 300}}]) >= 1, 'a line cut short');
  print(200, 0, 1);
  assert.equal(countMissedLines(map, covered), 0, 'a speck is not a line');
});

test('M40 D-11 a doubtful value stays marked after it is accepted, not after it is corrected', () => {
  const claims = prepareClaims('doc', [{field: 'degree', value: 'bachelor', sourceExcerpt: 'Degree: BSc', uncertain: true}, {field: 'gpa', value: {gpa: 3.4, scale: 4}, sourceExcerpt: 'GPA: 3.4/4'}]);
  const accepted = reviewClaims(claims, Object.fromEntries(claims.map(claim => [claim.id, {action: 'accept'}])));
  assert.equal(accepted.degree.uncertain, true);
  assert.equal('uncertain' in accepted.gpa, false);
  const corrected = reviewClaims(claims, {[claims[0].id]: {action: 'correct', value: 'master'}, [claims[1].id]: {action: 'reject'}});
  assert.equal('uncertain' in corrected.degree, false);
});

test('M40 D-06 and D-11 the server marks values read from a picture and still waits for the student', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm40-')), store = new DocumentStore(join(dir, 'd.db'));
  try {
    const photo = store.upload('a', {consent: true, mime: 'text/plain', text: 'GPA: 3.4/4', extractionMethod: 'local_image_ocr'});
    assert.equal(photo.pending[0].readFromImage, true);
    assert.deepEqual(store.profile('a'), {}, 'nothing is used before the student decides');
    store.review('a', photo.id, {[photo.pending[0].id]: {action: 'accept'}});
    assert.equal(store.profile('a').gpa.uncertain, true);
    const text = 'GPA: 3.4/4\nDegree: bachelor';
    const pages = [{page: 1, method: 'text', chars: 10, start: 0, end: 10}, {page: 2, method: 'ocr', chars: 16, start: 11, end: 27}];
    const mixed = store.upload('b', {consent: true, mime: 'text/plain', text, extractionMethod: 'local_pdf_text_or_ocr', pageProvenance: {pageCount: 2, selectedPages: [1, 2], partial: false, pages}});
    assert.deepEqual(mixed.pending.map(claim => claim.readFromImage), [undefined, true]);
    const typed = store.upload('c', {consent: true, mime: 'text/plain', text, extractionMethod: 'manual_transcription_from_image'});
    assert.ok(typed.pending.every(claim => !claim.readFromImage));
  } finally { store.close(); rmSync(dir, {recursive: true, force: true}); }
});

test('M40 D-12 the stored model is named after its version', async () => {
  assert.ok(OCR_MODEL_CACHE.includes(OCR_MODEL_SET));
  assert.equal(await removeOldModels(undefined), 0, 'a browser without storage still reads documents');
  assert.equal(await removeOldModels({open() { throw Error('blocked'); }}), 0);
});

test('M40 the interrupted-reading mark holds no document detail and is used once', () => {
  const kept = new Map(), prior = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {configurable: true, value: {getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key)}});
  try {
    const first = readingStarted(), second = readingStarted();
    assert.deepEqual([...kept.values()], ['1']);
    assert.equal(takeInterruptedReading(), false, 'a running reading is not a crash');
    first(); first();
    assert.equal(kept.size, 1, 'the other reading still runs');
    second();
    assert.equal(kept.size, 0);
    kept.set('bursyar-reading-active', '1');
    assert.equal(takeInterruptedReading(), true);
    assert.equal(takeInterruptedReading(), false);
  } finally { if (prior) Object.defineProperty(globalThis, 'sessionStorage', prior); else delete globalThis.sessionStorage; }
  assert.deepEqual([smallMemoryDevice(1), smallMemoryDevice(2), smallMemoryDevice(4), smallMemoryDevice(undefined)], [true, true, false, false]);
});

test('M40 recovery wording is complete in English, Dari and Pashto', () => {
  const flat = (value, path = '') => typeof value === 'string' ? [[path, value]] : Object.entries(value).flatMap(([key, item]) => flat(item, `${path}/${key}`));
  const tokens = value => (value.match(/\{\w+\}/g) ?? []).sort();
  const english = flat(scanRecoveryCopy.en);
  for (const language of ['fa', 'ps']) {
    const other = new Map(flat(scanRecoveryCopy[language]));
    assert.deepEqual([...other.keys()], english.map(([key]) => key));
    for (const [key, value] of english) {
      assert.deepEqual(tokens(other.get(key)), tokens(value), key);
      assert.match(other.get(key), /\p{Script=Arabic}/u, `${language}${key} is translated`);
    }
  }
});

test('M40 every new Dari and Pashto message is on the list for human review', () => {
  const review = readFileSync(new URL('../docs/mission40/TRANSLATION-REVIEW.md', import.meta.url), 'utf8');
  const strings = value => typeof value === 'string' ? [value] : Object.values(value).flatMap(strings);
  for (const language of ['en', 'fa', 'ps']) {
    for (const text of strings(scanRecoveryCopy[language])) assert.ok(review.includes(text), `${language}: ${text}`);
  }
});

test('M40 a spent time budget never starts a second try, even when its timer fires early', async () => {
  // A timer may fire about a millisecond before the clock reaches the deadline.
  const priorNow = Date.now, priorBitmap = globalThis.createImageBitmap;
  const frozen = priorNow();
  let workers = 0;
  Date.now = () => frozen;
  globalThis.createImageBitmap = async () => ({width: 100, height: 100, close() {}});
  try {
    const png = {name: 'scan.png', size: 8, arrayBuffer: async () => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer};
    const ocrLoader = async () => ({createWorker: async () => { workers++; return {recognize: () => new Promise(() => {}), terminate: async () => {}}; }});
    await assert.rejects(extractDocumentText(png, {ocrLoader, timeoutMs: 10}), error => error.code === 'extractionUnavailable');
    assert.equal(workers, 1);
  } finally {
    Date.now = priorNow;
    if (priorBitmap === undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap = priorBitmap;
  }
});
