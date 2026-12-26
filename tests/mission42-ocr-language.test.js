// Mission 42: OCR document language is independent of the interface language.
// Detection is conservative; ambiguous or low-confidence readings stay in
// review and can never become verified evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OCR_LANGUAGES, DEFAULT_OCR_LANGUAGE, parseOcrLanguage, detectOcrLanguage, suggestedOcrLanguage
} from '../src/ocr-language.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {buildOcrOutcome, reviewPageStatus} from '../src/document-intelligence.js';
import {faCertificateLines, psCertificateLines} from '../verification/mission38-benchmark-lib.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const ENGLISH_TRANSCRIPT = [
  'Kabul Synthetic University',
  'Official Academic Transcript',
  'Degree: Bachelor of Science',
  'Cumulative GPA: 3.48 / 4.00',
  'Award Date: 2026-07-15'
];
const ARABIC_UNMARKED = ['مرحبا بالعالم هذا نص عربي طويل للاختبار'];

test('M42 OCR language values accept auto, single, mixed and combined models', () => {
  assert.equal(DEFAULT_OCR_LANGUAGE, 'auto');
  assert.deepEqual([...OCR_LANGUAGES], ['eng', 'fas', 'pus']);
  for (const value of [undefined, null, '', 'auto', 'AUTO']) {
    const parsed = parseOcrLanguage(value);
    assert.equal(parsed.mode, 'auto', String(value));
    assert.equal(parsed.tesseract, 'eng+fas+pus');
    assert.deepEqual([...parsed.languages], ['eng', 'fas', 'pus']);
  }
  for (const value of ['eng', 'fas', 'pus']) {
    const parsed = parseOcrLanguage(value);
    assert.equal(parsed.mode, 'manual');
    assert.equal(parsed.requested, value);
    assert.equal(parsed.tesseract, value);
    assert.deepEqual([...parsed.languages], [value]);
  }
  for (const value of ['mixed', 'eng+fas+pus', 'pus+eng+fas']) {
    const parsed = parseOcrLanguage(value);
    assert.equal(parsed.mode, 'manual');
    assert.equal(parsed.tesseract, 'eng+fas+pus');
    assert.deepEqual([...parsed.languages], ['eng', 'fas', 'pus']);
  }
  assert.equal(parseOcrLanguage('eng+fas').tesseract, 'eng+fas');
  assert.equal(parseOcrLanguage('pus+eng').tesseract, 'eng+pus');
  assert.equal(parseOcrLanguage('eng+fas+pus+eng'), null, 'duplicate models are rejected');
  for (const value of ['fra', 'deu', 'eng+', '+fas', 'eng+deu', 'en', 42, {}]) {
    assert.equal(parseOcrLanguage(value), null, JSON.stringify(value));
  }
});

test('M42 detection recognizes English, Dari, Pashto and mixed documents without an interface language', () => {
  const english = detectOcrLanguage(ENGLISH_TRANSCRIPT.join('\n'), {selection: 'auto', confidence: 92});
  assert.equal(english.detected, 'eng');
  assert.deepEqual(english.languages, ['eng']);
  assert.equal(english.uncertain, false);
  assert.equal(english.reason, 'clear');

  const dari = detectOcrLanguage(faCertificateLines().join('\n'), {selection: 'auto', confidence: 90});
  assert.equal(dari.detected, 'fas');
  assert.deepEqual(dari.languages, ['fas']);
  assert.equal(dari.reason, 'clear');
  assert.equal(dari.uncertain, false);

  const pashto = detectOcrLanguage(psCertificateLines().join('\n'), {selection: 'auto', confidence: 88});
  assert.equal(pashto.detected, 'pus');
  assert.deepEqual(pashto.languages, ['pus']);
  assert.equal(pashto.reason, 'clear');
  assert.equal(pashto.uncertain, false);

  const englishDari = detectOcrLanguage(['Kabul Synthetic University', ...faCertificateLines()].join('\n'), {selection: 'auto', confidence: 91});
  assert.equal(englishDari.detected, 'eng+fas');
  assert.deepEqual(englishDari.languages, ['eng', 'fas']);
  assert.equal(englishDari.uncertain, false);

  const englishPashto = detectOcrLanguage(['Kabul Synthetic University', ...psCertificateLines()].join('\n'), {selection: 'auto', confidence: 89});
  assert.equal(englishPashto.detected, 'eng+pus');
  assert.deepEqual(englishPashto.languages, ['eng', 'pus']);
  assert.equal(englishPashto.uncertain, false);

  const all = detectOcrLanguage(['Kabul Synthetic University', ...faCertificateLines(), ...psCertificateLines()].join('\n'), {selection: 'mixed', confidence: 90});
  assert.equal(all.mode, 'manual');
  assert.equal(all.requested, 'mixed');
  assert.equal(all.detected, 'eng+fas+pus');
  assert.deepEqual(all.languages, ['eng', 'fas', 'pus']);
  assert.equal(all.uncertain, false);
});

test('M42 uncertain detection stays in review and manual override works', () => {
  const ambiguousAuto = detectOcrLanguage(ARABIC_UNMARKED.join('\n'), {selection: 'auto', confidence: 92});
  assert.equal(ambiguousAuto.uncertain, true);
  assert.equal(ambiguousAuto.reason, 'ambiguous_language');
  assert.deepEqual(ambiguousAuto.languages, []);
  assert.equal(ambiguousAuto.detected, 'unknown');

  const ambiguousManual = detectOcrLanguage(ARABIC_UNMARKED.join('\n'), {selection: 'fas', confidence: 92});
  assert.equal(ambiguousManual.mode, 'manual');
  assert.equal(ambiguousManual.uncertain, false);
  assert.equal(ambiguousManual.reason, 'clear');
  assert.equal(ambiguousManual.detected, 'fas');

  const ambiguousMixed = detectOcrLanguage(ARABIC_UNMARKED.join('\n'), {selection: 'mixed', confidence: 92});
  assert.equal(ambiguousMixed.mode, 'manual');
  assert.equal(ambiguousMixed.uncertain, true, 'mixed choice cannot resolve unmarked Arabic by itself');
  assert.equal(ambiguousMixed.reason, 'ambiguous_language');
  assert.equal(ambiguousMixed.detected, 'fas+pus');

  const englishUnderDariModel = detectOcrLanguage(ENGLISH_TRANSCRIPT.join('\n'), {selection: 'fas', confidence: 92});
  assert.equal(englishUnderDariModel.uncertain, true);
  assert.equal(englishUnderDariModel.reason, 'script_mismatch');
  assert.equal(englishUnderDariModel.detected, 'eng');

  const dariUnderEnglishModel = detectOcrLanguage(faCertificateLines().join('\n'), {selection: 'eng', confidence: 92});
  assert.equal(dariUnderEnglishModel.uncertain, true);
  assert.equal(dariUnderEnglishModel.reason, 'script_mismatch');
  assert.equal(dariUnderEnglishModel.detected, 'fas');

  const lowConfidence = detectOcrLanguage(ENGLISH_TRANSCRIPT.join('\n'), {selection: 'auto', confidence: 54});
  assert.equal(lowConfidence.uncertain, true);
  assert.equal(lowConfidence.reason, 'low_confidence');
  assert.equal(lowConfidence.confidence, 54);

  const shortText = detectOcrLanguage('GPA 3.4', {selection: 'auto', confidence: 92});
  assert.equal(shortText.uncertain, true);
  assert.equal(shortText.reason, 'short_text');

  const empty = detectOcrLanguage('', {selection: 'auto', confidence: 92});
  assert.equal(empty.uncertain, true);
  assert.equal(empty.reason, 'no_text');
  assert.equal(empty.detected, 'unknown');
});

test('M42 suggested override language and review status never hide uncertainty', () => {
  assert.equal(suggestedOcrLanguage(detectOcrLanguage(ENGLISH_TRANSCRIPT.join('\n'), {selection: 'auto', confidence: 92})), 'eng');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage(faCertificateLines().join('\n'), {selection: 'auto', confidence: 90})), 'fas');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage(psCertificateLines().join('\n'), {selection: 'auto', confidence: 90})), 'pus');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage(['Kabul Synthetic University', ...faCertificateLines()].join('\n'), {selection: 'auto', confidence: 90})), 'mixed');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage(ARABIC_UNMARKED.join('\n'), {selection: 'auto', confidence: 92})), '');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage('GPA 3.4', {selection: 'auto', confidence: 92})), 'eng');
  assert.equal(suggestedOcrLanguage(detectOcrLanguage('', {selection: 'auto', confidence: 92})), '');

  assert.equal(reviewPageStatus({method: 'ocr', confidence: 95, lowConfidenceLines: [], warnings: []}), 'ok');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 95, lowConfidenceLines: [], warnings: [], languageDetection: {uncertain: true}}), 'review');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 95, lowConfidenceLines: [], warnings: ['language_uncertain']}), 'review');
});

const wordsFor = text => text.split(' ').map((word, index) => ({text: word, bbox: {x0: index * 70, x1: index * 70 + 60, y0: 0, y1: 20}}));
const richResult = (lines, confidence) => ({
  confidence,
  text: lines.map(line => line.text).join('\n'),
  blocks: [{
    paragraphs: [{
      lines: lines.map(line => ({bbox: {y0: line.y ?? 0, y1: (line.y ?? 0) + 32}, confidence: line.confidence ?? confidence, words: line.words}))
    }]
  }]
});
const richText = (texts, confidence = 92) => richResult(texts.map((text, index) => ({text, y: index * 40, confidence, words: wordsFor(text)})), confidence);
const png = {name: 'scan.png', size: 10, arrayBuffer: async () => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]).buffer};

async function extractWith(lines, {ocrLanguage, confidence = 92, legacy = false} = {}) {
  const priorBitmap = globalThis.createImageBitmap;
  const workers = [];
  globalThis.createImageBitmap = async () => ({width: 900, height: 320, close() {}});
  try {
    const ocrLoader = async () => ({createWorker: async language => {
      workers.push(language);
      return {
        recognize: async () => ({data: legacy ? {text: lines[0]} : richText(lines, confidence)}),
        terminate: async () => {}
      };
    }});
    const result = await extractDocumentText(png, {...(ocrLanguage === undefined ? {} : {ocrLanguage}), ocrLoader});
    return {result, workers};
  } finally {
    if (priorBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = priorBitmap;
  }
}

test('M42 automatic mode refuses wordless noise instead of showing it as OCR text', async () => {
  const noise = '٠ 1 ١ . 1 . د اوت . . ۴ اا ١ 1 أ! ٍ ١ 1: ۱ َ ان ِ :';
  await assert.rejects(extractWith([noise], {confidence: 62}), error => error.code === 'emptyFile');
});

test('M42 extraction loads the combined models in auto mode and reports detection with the page', async () => {
  const english = await extractWith(ENGLISH_TRANSCRIPT);
  assert.deepEqual(english.workers, ['eng+fas+pus']);
  assert.equal(english.result.method, 'local_image_ocr');
  const page = english.result.review.pages[0];
  assert.equal(page.languageDetection.mode, 'auto');
  assert.equal(page.languageDetection.detected, 'eng');
  assert.equal(page.languageDetection.uncertain, false);
  assert.ok(!page.warnings.includes('language_uncertain'));
  assert.equal(page.status, 'ok');
  assert.equal(english.result.text.includes('Cumulative GPA: 3.48 / 4.00'), true);

  const dari = await extractWith(faCertificateLines(), {ocrLanguage: 'auto', confidence: 85});
  assert.deepEqual(dari.workers, ['eng+fas+pus']);
  assert.equal(dari.result.review.pages[0].languageDetection.detected, 'fas');

  const pashto = await extractWith(psCertificateLines(), {ocrLanguage: 'auto', confidence: 85});
  assert.deepEqual(pashto.workers, ['eng+fas+pus']);
  assert.equal(pashto.result.review.pages[0].languageDetection.detected, 'pus');

  const mixed = await extractWith(['Kabul Synthetic University', ...faCertificateLines()], {ocrLanguage: 'mixed', confidence: 90});
  assert.deepEqual(mixed.workers, ['eng+fas+pus']);
  assert.equal(mixed.result.review.pages[0].languageDetection.requested, 'mixed');
  assert.equal(mixed.result.review.pages[0].languageDetection.detected, 'eng+fas');

  const manual = await extractWith(faCertificateLines(), {ocrLanguage: 'fas', confidence: 90});
  assert.deepEqual(manual.workers, ['fas']);
  assert.equal(manual.result.review.pages[0].languageDetection.mode, 'manual');
  assert.equal(manual.result.review.pages[0].languageDetection.uncertain, false);
});

test('M42 uncertain detection adds a review warning, keeps legacy results unchanged and supports manual override', async () => {
  const ambiguous = await extractWith(ARABIC_UNMARKED, {confidence: 92});
  const page = ambiguous.result.review.pages[0];
  assert.equal(page.languageDetection.uncertain, true);
  assert.equal(page.languageDetection.reason, 'ambiguous_language');
  assert.ok(page.warnings.includes('language_uncertain'));
  assert.equal(page.status, 'review');
  assert.ok(ambiguous.result.review.warnings.includes('language_uncertain'));
  assert.equal(reviewPageStatus(page), 'review');

  const mismatch = await extractWith(ENGLISH_TRANSCRIPT, {ocrLanguage: 'fas', confidence: 92});
  const mismatchPage = mismatch.result.review.pages[0];
  assert.equal(mismatchPage.languageDetection.reason, 'script_mismatch');
  assert.equal(mismatchPage.languageDetection.uncertain, true);
  assert.ok(mismatchPage.warnings.includes('language_uncertain'));
  assert.equal(mismatchPage.status, 'review');

  const override = await extractWith(ARABIC_UNMARKED, {ocrLanguage: 'pashto', confidence: 92}).catch(error => error);
  assert.equal(override.code, 'unsupportedOcrLanguage');
  const manual = await extractWith(ARABIC_UNMARKED, {ocrLanguage: 'pus', confidence: 92});
  const manualPage = manual.result.review.pages[0];
  assert.equal(manualPage.languageDetection.uncertain, false);
  assert.equal(manualPage.languageDetection.detected, 'pus');
  assert.ok(!manualPage.warnings.includes('language_uncertain'));

  const legacy = await extractWith(['Degree: master'], {legacy: true});
  assert.deepEqual(legacy.result, {text: 'Degree: master', method: 'local_image_ocr'});
  assert.deepEqual(legacy.workers, ['eng+fas+pus']);
});

test('M42 manual language choice keeps medium-confidence numeric OCR for student review', async () => {
  const manual = await extractWith(['3.4/4'], {ocrLanguage: 'eng', confidence: 70});
  assert.equal(manual.result.text, '3.4/4');
  assert.deepEqual(manual.workers, ['eng']);
  assert.equal(manual.result.review.pages[0].status, 'review');
  const auto = await extractWith(['3.4/4'], {ocrLanguage: 'auto', confidence: 70}).catch(error => error);
  assert.equal(auto.code, 'emptyFile', 'automatic mode still rejects doubtful number-only noise');
});

test('M42 medium-confidence stray marks stay unreadable so manual fallback is offered', () => {
  const stray = buildOcrOutcome({
    confidence: 64,
    lines: [
      {confidence: 48, bbox: {y0: 0, y1: 20}, words: [{text: '1', confidence: 48, bbox: {x0: 0, x1: 20}}, {text: 'دوت', confidence: 47, bbox: {x0: 30, x1: 90}}, {text: 'په', confidence: 78, bbox: {x0: 100, x1: 140}}, {text: 'NIE', confidence: 53, bbox: {x0: 150, x1: 200}}, {text: 'اس', confidence: 72, bbox: {x0: 210, x1: 250}}]},
      {confidence: 44, bbox: {y0: 20, y1: 40}, words: [{text: '۸', confidence: 44, bbox: {x0: 0, x1: 20}}, {text: 'اه', confidence: 62, bbox: {x0: 30, x1: 70}}, {text: 'ال', confidence: 64, bbox: {x0: 80, x1: 120}}]}
    ]
  });
  assert.equal(stray.readable, false, 'no weakly believed word means the scan is illegible');
  const credible = buildOcrOutcome({
    confidence: 64,
    lines: [{confidence: 64, bbox: {y0: 0, y1: 20}, words: [{text: 'Degree:', confidence: 82, bbox: {x0: 0, x1: 100}}, {text: 'master', confidence: 70, bbox: {x0: 110, x1: 200}}]}]
  });
  assert.equal(credible.readable, true, 'a clearly believed word stays readable at medium confidence');
  const confidentNumber = buildOcrOutcome({
    confidence: 90,
    lines: [{confidence: 90, bbox: {y0: 0, y1: 20}, words: [{text: '3.4/4', confidence: 90, bbox: {x0: 0, x1: 80}}]}]
  });
  assert.equal(confidentNumber.readable, true, 'a confident page keeps numbers');
});

test('M42 19-page and 50-page scans auto-read every page with one bounded combined worker', async () => {
  const prior = globalThis.document;
  globalThis.document = {createElement: () => {
    const canvas = {width: 0, height: 0};
    const context = {canvas, fillRect() {}};
    canvas.getContext = () => context;
    return canvas;
  }};
  const pdfFile = {name: 'long-scan.pdf', size: 8, arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer};
  const scannedPdf = count => {
    const cleaned = [];
    return {
      cleaned,
      loader: async () => ({GlobalWorkerOptions: {}, getDocument: () => ({promise: Promise.resolve({
        numPages: count,
        getPage: async number => ({
          getViewport: ({scale = 1} = {}) => ({width: 612 * scale, height: 792 * scale, scale}),
          getTextContent: async () => ({items: []}),
          render: ({canvasContext} = {}) => { if (canvasContext?.canvas) canvasContext.canvas.pageNumber = number; return {promise: Promise.resolve()}; },
          cleanup: () => { cleaned.push(number); }
        }),
        destroy: async () => {}
      })})})
    };
  };
  try {
    for (const count of [19, 50]) {
      const workers = [];
      const pdf = scannedPdf(count);
      let calls = 0;
      const ocrLoader = async () => ({createWorker: async language => {
        workers.push(language);
        return {
          recognize: async input => {
            const page = input?.pageNumber ?? ++calls;
            return {data: richText([`SYNTHETIC SCAN PAGE ${page} WITH ENOUGH INVENTED WORDS FOR A STABLE READING`], 95)};
          },
          terminate: async () => {}
        };
      }});
      const result = await extractDocumentText(pdfFile, {pdfLoader: pdf.loader, ocrLoader, ocrLanguage: 'auto'});
      const lines = result.text.split('\n');
      assert.equal(lines.length, count, `${count} pages kept`);
      assert.ok(lines[0].includes('PAGE 1 '));
      assert.ok(lines.at(-1).includes(`PAGE ${count} `));
      assert.equal(result.pageProvenance.pageCount, count);
      assert.deepEqual(result.pageProvenance.selectedPages, Array.from({length: count}, (_, index) => index + 1));
      assert.equal(result.pageProvenance.pages.every(page => page.method === 'ocr'), true);
      assert.equal(result.review.pages.length, count);
      assert.equal(result.review.pages.every(page => page.languageDetection.requested === 'auto' && page.languageDetection.detected === 'eng'), true);
      assert.deepEqual(workers, ['eng+fas+pus']);
      assert.deepEqual(pdf.cleaned, Array.from({length: count}, (_, index) => index + 1));
    }
    const over = scannedPdf(51);
    await assert.rejects(extractDocumentText(pdfFile, {pdfLoader: over.loader, ocrLoader: async () => { throw Error('must not start OCR'); }, ocrLanguage: 'auto'}), error => error.code === 'pdfPageLimit');
  } finally {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  }
});

test('M42 the interface language no longer selects the OCR model', () => {
  const source = read('src/documents.js');
  assert.doesNotMatch(source, /ocrSelect\.value=language==='fa'\?'fas'/);
  assert.match(source, /ocrSelect\.value=DEFAULT_OCR_LANGUAGE/);
  assert.match(source, /data-action='reprocess-language'|dataset\.action='reprocess-language'/);
  assert.match(source, /document-language-override/);
  for (const key of ['ocrLanguageAuto', 'ocrLanguageMixed', 'languageDetected', 'languageOverrideAction']) {
    assert.ok(source.includes(key), key);
  }
});
