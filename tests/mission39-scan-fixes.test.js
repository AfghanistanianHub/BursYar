// Mission 39 defects D-01 to D-04: unreadable scans, photo reprocessing,
// interrupted long scans and slow downloads of the text reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractDocumentText, progressSummary} from '../src/document-extraction.js';
import {buildOcrOutcome, chooseRasterScale, isRewrittenText, replacePageText, scanDpiFromOperators} from '../src/document-intelligence.js';
import {contrastStretch} from '../src/image-preprocess.js';

const pngFile = {name: 'scan.png', size: 8, arrayBuffer: async () => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]).buffer};
const pdfFile = {name: 'scan.pdf', size: 8, arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const never = () => new Promise(() => {});
const ocrData = (words, confidence) => ({
  text: words.map(([text]) => text).join(' '), confidence,
  lines: [{confidence, bbox: {y0: 0, y1: 20}, words: words.map(([text, wordConfidence], index) => ({text, confidence: wordConfidence, bbox: {x0: index * 60, x1: index * 60 + 50}}))}]
});
const reader = recognize => async () => ({createWorker: async () => ({recognize, terminate: async () => {}})});

async function withBitmap(run) {
  const prior = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => ({width: 900, height: 600, close() {}});
  try { return await run(); } finally { if (prior === undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap = prior; }
}
async function withCanvas(run) {
  const prior = globalThis.document;
  globalThis.document = {createElement: () => ({width: 0, height: 0, getContext: () => ({})})};
  try { return await run(); } finally { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; }
}
const scannedPdf = numPages => async () => ({GlobalWorkerOptions: {}, getDocument: () => ({promise: Promise.resolve({
  numPages,
  getPage: async () => ({
    getViewport: ({scale}) => ({width: 612 * scale, height: 792 * scale}),
    getTextContent: async () => ({items: []}), render: () => ({promise: Promise.resolve()}), cleanup() {}
  }),
  destroy: async () => {}
})})});

test('M39 D-01 marks and scraps are not text, but a weak real word is', () => {
  const readable = (words, confidence) => buildOcrOutcome(ocrData(words, confidence)).readable;
  assert.equal(readable([['|', 80], ['-', 70]], 95), false, 'marks never count');
  assert.equal(readable([['oo', 30], ['1]', 40], ['15', 60], ['LY', 40]], 29), false);
  assert.equal(readable([['Che', 12], ['raibea', 20]], 20), false, 'a word the reader does not believe');
  assert.equal(readable([['Degree:', 81], ['~', 5]], 37), true);
  assert.equal(readable([['درجه', 72], ['»', 5]], 41), true);
  assert.equal(readable([['1', 75], ['}', 70], ['N', 66]], 69), false, 'single letters and digits among marks');
  assert.equal(readable([['3.4/4', 90]], 90), true, 'confident numbers are kept');
});

test('M39 D-01 an unreadable scan reports no text, so manual typing is offered', () => withBitmap(async () => {
  const ocrLoader = reader(async () => ({data: ocrData([['|', 40], ['-', 38], ['Tn', 30]], 33)}));
  await assert.rejects(extractDocumentText(pngFile, {ocrLoader}), error => error.code === 'emptyFile');
}));

test('M39 D-01 a few lines of dark print with paper specks are not treated as a faded scan', () => {
  const page = new Uint8Array(100000).fill(255);
  page.fill(205, 0, 1500);
  page.fill(85, 1500, 1800);
  assert.equal(contrastStretch(page, 1000, 100).applied, false);
  const faded = new Uint8Array(100000).fill(225);
  faded.fill(150, 0, 1800);
  assert.equal(contrastStretch(faded, 1000, 100).applied, true);
});

test('M39 D-01 text typed in place of the extraction is recognised as the student\'s own', () => {
  assert.equal(isRewrittenText('5 J | . i - Tn LY', 'Degree: master\nGPA: 3.4/4'), true);
  assert.equal(isRewrittenText('Degree: rnaster\nGPA: 3.4/4', 'Degree: master\nGPA: 3.4/4'), false);
  assert.equal(isRewrittenText('معدل: 3.4/4', 'معدل: 3.5/4'), false);
  assert.equal(isRewrittenText('anything', ' '), false);
});

test('M39 D-02 page text without a known position is never inserted', () => {
  assert.deepEqual(replacePageText('GPA: 3.4/4', {oldText: '', newText: 'GPA: 3.4/4', originalUnchanged: true}), {text: 'GPA: 3.4/4', applied: false});
  assert.deepEqual(replacePageText('one\n\nthree', {oldText: '', newText: 'two', start: 4, originalUnchanged: true}), {text: 'one\ntwo\nthree', applied: true}, 'an empty PDF page has a known position');
});

test('M39 D-03 finished pages survive the time limit and a lost reader', () => withCanvas(async () => {
  for (const [name, stop, options] of [['time limit', never, {timeoutMs: 150}], ['lost reader', async () => { throw Error('worker gone'); }, {}]]) {
    let page = 0;
    const ocrLoader = reader(() => ++page > 2 ? stop() : Promise.resolve({data: {text: `Page ${page} text`}}));
    const result = await extractDocumentText(pdfFile, {pdfLoader: scannedPdf(5), ocrLoader, ...options});
    assert.equal(result.text, 'Page 1 text\nPage 2 text', name);
    assert.deepEqual(result.unfinishedPages, [3, 4, 5], name);
    assert.deepEqual(result.pageProvenance.selectedPages, [1, 2], name);
    assert.equal(result.pageProvenance.partial, true, name);
  }
}));

test('M39 D-03 a selected range reports only its own unread pages', () => withCanvas(async () => {
  let page = 0;
  const ocrLoader = reader(async () => { if (++page > 1) throw Error('worker gone'); return {data: {text: 'Page text'}}; });
  const result = await extractDocumentText(pdfFile, {pdfLoader: scannedPdf(9), ocrLoader, pages: '4-6'});
  assert.deepEqual([result.pageProvenance.selectedPages, result.unfinishedPages], [[4], [5, 6]]);
}));

test('M39 D-03 cancelling still discards everything, and no finished page is still an error', () => withCanvas(async () => {
  const controller = new AbortController();
  let page = 0;
  const cancelled = reader(() => { if (++page > 1) { controller.abort(); return never(); } return Promise.resolve({data: {text: 'Page text'}}); });
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: scannedPdf(3), ocrLoader: cancelled, signal: controller.signal}), error => error.code === 'extractionCancelled');
  await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: scannedPdf(3), ocrLoader: reader(never), timeoutMs: 60}), error => error.code === 'extractionUnavailable');
}));

test('M39 D-03 scans are drawn at their own density, and long ones at 200 DPI', () => {
  const dpi = options => chooseRasterScale(612, 792, options).dpi;
  assert.deepEqual([dpi({}), dpi({scanDpi: 100}), dpi({scanDpi: 240}), dpi({scanDpi: 600})], [300, 200, 240, 300]);
  assert.equal(dpi({longScan: true}), 200);
  assert.ok(dpi({mode: 'high', scanDpi: 400, longScan: true}) > 300, 'high accuracy is the student\'s explicit choice');
  // Mission 40: a 100 DPI scan drawn at 400 DPI holds no more detail and gave
  // more wrong digits (docs/mission40/BENCHMARKS.md), so it stops at 200.
  assert.equal(dpi({mode: 'high', scanDpi: 100, longScan: true}), 200);
  const page = {width: 612, height: 792};
  assert.equal(scanDpiFromOperators({fnArray: [1, 85], argsArray: [null, ['img', 1700, 2200]]}, 85, page), 200);
  assert.equal(scanDpiFromOperators({fnArray: [85], argsArray: [['img', 2200, 1700]]}, 85, page), 200, 'sideways scan');
  assert.equal(scanDpiFromOperators({fnArray: [85], argsArray: [['logo', 300, 100]]}, 85, page), null);
  assert.equal(scanDpiFromOperators({fnArray: [85], argsArray: [{}]}, 85, page), null);
});

test('M39 D-04 a slow download does not use up the reading time, but has its own limit', () => withBitmap(async () => {
  const slow = async () => { await pause(120); return {createWorker: async () => { await pause(120); return {recognize: async () => ({data: {text: 'Degree: master'}}), terminate: async () => {}}; }}; };
  const stages = [];
  const result = await extractDocumentText(pngFile, {ocrLoader: slow, timeoutMs: 100, loadTimeoutMs: 2000, onProgress: detail => stages.push(detail.stage)});
  assert.equal(result.text, 'Degree: master');
  assert.ok(stages.indexOf('load') < stages.indexOf('ocr'));
  assert.deepEqual(progressSummary({stage: 'load'}), {stage: 'load', page: null, total: null, value: null});
  await assert.rejects(extractDocumentText(pngFile, {ocrLoader: slow, timeoutMs: 5000, loadTimeoutMs: 40}), error => error.code === 'extractionUnavailable');
}));

test('M39 D-04 the compact OCR models are shipped', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/ocr/manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.modelSet, '4.0.0_best_int');
  const english = manifest.files.find(file => file.path === 'lang/eng.traineddata.gz');
  assert.ok(english.bytes < 4 * 1024 * 1024, `English model is ${english.bytes} bytes`);
});
