import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
  EXTRACTION_MODES, RASTER_LIMITS, chooseRasterScale, chooseImageScale,
  reconstructTextLayer, assessTextLayer, buildOcrOutcome, classifyPageText,
  psmCandidates, shouldRetryOcr, rankOcrCandidate, shouldProbeOrientation,
  reviewPageStatus, replacePageText
} from '../src/document-intelligence.js';
import {
  contrastStretch, estimateNoise, medianDenoise, estimateSkewAngle,
  preprocessGray, rotateCanvas, scaleCanvas, canvasPreviewDataUrl, cropVerticalWhitespaceCanvas
} from '../src/image-preprocess.js';
import {parseAcademicLine, extractAcademicClaims} from '../engine/academic-parser.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {DocumentStore} from '../engine/documents.js';

const file = (name, bytes, advertisedSize) => ({name, size: advertisedSize ?? bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer});
const pdfFile = (text = 'hello') => file('transcript.pdf', new TextEncoder().encode('%PDF-' + text));
const pngFile = file('scan.png', [137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);

test('M38 raster choices are adaptive, mode-aware and respect side/pixel caps', () => {
  assert.deepEqual(EXTRACTION_MODES, ['standard', 'high']);
  const standard = chooseRasterScale(612, 792, {mode: 'standard'});
  assert.equal(standard.dpi, 300);
  assert.equal(standard.width, 2550);
  assert.ok(standard.height >= 3300 && standard.height <= 3301);
  assert.equal(standard.limited, false);
  assert.ok(standard.width * standard.height <= RASTER_LIMITS.standard.maxPixels);
  const high = chooseRasterScale(612, 792, {mode: 'high'});
  assert.ok(high.dpi > standard.dpi && high.dpi <= 400);
  assert.ok(high.width <= 4500 && high.height <= 4500);
  assert.ok(high.width * high.height <= RASTER_LIMITS.high.maxPixels, 'ceil allocation must fit 12 MP');
  assert.equal(high.limited, true, 'letter at 400 DPI is capped by the side/pixel budget');
  const tiny = chooseRasterScale(100, 100);
  assert.ok(tiny.scale <= RASTER_LIMITS.standard.maxScale + 1e-9);
  assert.equal(tiny.limited, false, 'small pages are not capped at 300 DPI');
  const huge = chooseRasterScale(3000, 4000);
  assert.ok(huge.width <= 3600 && huge.height <= 3600 && huge.width * huge.height <= 9_000_000);
  assert.equal(huge.limited, true);
  for (const [w, h] of [[5000, 1000], [90000, 1000], [80000, 80000]]) {
    const edge = chooseRasterScale(w, h);
    assert.ok(edge.width >= 1 && edge.height >= 1, `positive raster for ${w}x${h}`);
    assert.ok(edge.width <= 3600 && edge.height <= 3600, `side cap for ${w}x${h}: ${edge.width}x${edge.height}`);
    assert.ok(edge.width * edge.height <= 9_000_000, `area cap for ${w}x${h}: ${edge.width * edge.height}`);
    assert.equal(edge.limited, true);
  }
  assert.throws(() => chooseRasterScale(612, 792, {mode: 'turbo'}), /Unknown extraction mode/);
  assert.throws(() => chooseRasterScale(0, 792), /Invalid page dimensions/);
});

test('M38 image upscaling is bounded and only enlarges low-resolution scans', () => {
  const small = chooseImageScale(600, 800);
  assert.deepEqual({width: small.width, height: small.height, upscaled: small.upscaled}, {width: 1200, height: 1600, upscaled: true});
  const banner = chooseImageScale(900, 172);
  assert.equal(banner.scale, 1, 'wide 900px screenshots keep their native glyph size');
  assert.equal(banner.upscaled, false);
  const large = chooseImageScale(2000, 3000);
  assert.equal(large.scale, 1);
  assert.equal(large.upscaled, false);
  const tiny = chooseImageScale(200, 300, {mode: 'high'});
  assert.ok(tiny.scale <= 2.5 + 1e-9);
  assert.ok(tiny.width <= 4500 && tiny.height <= 4500 && tiny.width * tiny.height <= 12_000_000);
  const tall = chooseImageScale(500, 4000);
  assert.ok(tall.width <= 4500 && tall.height <= 4500 && tall.width * tall.height <= 9_000_000);
  assert.throws(() => chooseImageScale(100, 100, {mode: 'other'}), /Unknown extraction mode/);
});

test('M38 PDF text reconstruction preserves row order, column tabs and RTL direction', () => {
  const items = [
    {str: 'Grade', transform: [1, 0, 0, 1, 300, 700], width: 40, height: 12, dir: 'ltr'},
    {str: 'Course', transform: [1, 0, 0, 1, 50, 700], width: 50, height: 12, dir: 'ltr'},
    {str: 'A', transform: [1, 0, 0, 1, 320, 670], width: 8, height: 12, dir: 'ltr'},
    {str: 'CS-101', transform: [1, 0, 0, 1, 50, 670], width: 50, height: 12, dir: 'ltr'}
  ];
  assert.equal(reconstructTextLayer(items), 'Course\tGrade\nCS-101\tA');
  const rtl = [
    {str: 'مریم', transform: [1, 0, 0, 1, 260, 700], width: 45, height: 14, dir: 'rtl'},
    {str: 'نام:', transform: [1, 0, 0, 1, 300, 700], width: 40, height: 14, dir: 'rtl'}
  ];
  assert.equal(reconstructTextLayer(rtl), 'نام: مریم');
  assert.equal(reconstructTextLayer([{str: 'A', hasEOL: true}, {str: 'B'}]), 'A\nB');
  assert.equal(reconstructTextLayer([]), '');
  assert.equal(reconstructTextLayer([{str: ''}]), '');
});

test('M38 embedded text-layer assessment detects garbage and incomplete image-backed layers conservatively', () => {
  assert.deepEqual(assessTextLayer('   ').quality, 'empty');
  assert.equal(assessTextLayer('Degree: bachelor\nGPA: 3.7/4.0\nStudent ID: STU-2026-03301\nAward Date: 2026-07-15', {width: 612, height: 792, hasImages: true}).quality, 'good');
  assert.equal(assessTextLayer('Page 1').quality, 'good', 'short selectable text without images is not flagged');
  const incomplete = assessTextLayer('Page 1', {width: 612, height: 792, hasImages: true});
  assert.equal(incomplete.quality, 'poor');
  assert.deepEqual(incomplete.reasons, ['incomplete_text_layer']);
  assert.ok(incomplete.score <= 0.35);
  const vocalized = assessTextLayer('اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', {width: 612, height: 792, hasImages: false});
  assert.equal(vocalized.quality, 'good', 'Arabic combining marks are valid text, not garbage');
  assert.equal(vocalized.garbageRatio, 0);
  const garbageText = 'A' + '\uFFFD'.repeat(12) + 'B' + '\uE000'.repeat(4);
  const garbage = assessTextLayer(garbageText, {width: 612, height: 792, hasImages: false});
  assert.equal(garbage.quality, 'poor');
  assert.ok(garbage.reasons.includes('garbled_characters'));
  assert.ok(garbage.garbageRatio > 0.12);
});

const richResult = (lines, confidence) => ({
  confidence,
  text: lines.map(line => line.text).join('\n'),
  blocks: [{
    paragraphs: [{
      lines: lines.map(line => ({
        bbox: {y0: line.y ?? 0, y1: (line.y ?? 0) + 32},
        confidence: line.confidence ?? confidence,
        words: line.words
      }))
    }]
  }]
});
const words = (...pairs) => pairs.map(([text, x0, x1]) => ({text, bbox: {x0, x1, y0: 0, y1: 20}}));

test('M38 OCR outcomes preserve columns, decimal points and low-confidence lines', () => {
  const rich = buildOcrOutcome(richResult([
    {text: 'Course Grade', y: 0, words: words(['Course', 10, 60], ['Grade', 240, 280])},
    {text: 'GPA 3.48/4.0', y: 40, confidence: 55, words: words(['GPA', 10, 40], ['3.48/4.0', 120, 170])},
    {text: 'Unclear line', y: 80, confidence: 52, words: words(['Unclear', 10, 60], ['line', 70, 100])}
  ], 70));
  assert.equal(rich.rich, true);
  assert.match(rich.text, /Course\tGrade/);
  assert.match(rich.text, /GPA\t3\.48\/4\.0/);
  assert.equal(rich.confidence, 70);
  assert.equal(rich.lowConfidenceLines.length, 3);
  assert.ok(rich.lowConfidenceLines.some(line => line.confidence === 55));
  const legacy = buildOcrOutcome({text: 'Degree: bachelor'});
  assert.equal(legacy.rich, false);
  assert.equal(legacy.text, 'Degree: bachelor');
  assert.equal(legacy.confidence, null);
});

test('M38 page classification and PSM candidates fit transcripts, tables and certificates', () => {
  const table = 'Course\tCredits\tGrade\nMathematics\t3\tA\nPhysics\t4\tB+\nEnglish\t3\tA-';
  assert.equal(classifyPageText(table), 'table');
  assert.equal(classifyPageText('SYNTHETIC TRANSCRIPT ONLY - NOT A CERTIFICATE\nAcademic Record\nMathematics 3 A\nPhysics 4 B+'), 'transcript');
  assert.equal(classifyPageText('Certificate of Completion\nThis certifies that the student completed studies\nAward Date: 2026-07-15\nKabul Synthetic University'), 'certificate');
  const pashtoCertificate = 'د موقتې تحصیلي سند نمونه\nد کابل نمونه پوهنتون\nدا سند ښیي چې\nنوم: مریم نمونه\nد زده کوونکي شمېره: 0042-1405\nدرجه تحصیلی: لېسانس';
  assert.equal(classifyPageText(pashtoCertificate), 'certificate');
  assert.deepEqual(psmCandidates('table'), ['6', '4', '11']);
  assert.deepEqual(psmCandidates('transcript'), ['4', '6', '3']);
  assert.deepEqual(psmCandidates('certificate'), ['11', '3', '4']);
  assert.deepEqual(psmCandidates('paragraph', {empty: true}), ['11', '6', '4']);
});

test('M38 retry, orientation and candidate-ranking policies are confidence-aware', () => {
  const base = {rich: true, empty: false, confidence: 92, words: 30, text: 'Course\tGrade\n3.5 A', lines: [{confidence: 92}], lowConfidenceLines: []};
  assert.equal(shouldRetryOcr(base, {mode: 'standard', pageType: 'table'}), false);
  assert.equal(shouldRetryOcr(base, {mode: 'high', pageType: 'table'}), true, 'high mode compares retries');
  assert.equal(shouldRetryOcr({...base, confidence: 60}, {mode: 'standard', pageType: 'paragraph'}), true);
  assert.equal(shouldRetryOcr({...base, empty: true, text: ''}, {mode: 'standard'}), true);
  assert.equal(shouldRetryOcr({...base, confidence: 84}, {mode: 'standard', pageType: 'table'}), true);
  assert.equal(shouldRetryOcr({...base, confidence: 84, words: 6}, {mode: 'standard', pageType: 'certificate'}), true);
  assert.equal(shouldRetryOcr({...base, rich: false, confidence: null, lines: []}, {mode: 'high'}), false);
  assert.equal(shouldProbeOrientation({...base, confidence: 40}, {mode: 'standard'}), true);
  assert.equal(shouldProbeOrientation({...base, confidence: 40}, {mode: 'high'}), true);
  assert.equal(shouldProbeOrientation({...base, confidence: 60}, {mode: 'standard'}), false);
  assert.equal(shouldProbeOrientation({...base, rich: false, confidence: null}), false);
  const full = {rich: true, empty: false, confidence: 78, words: 14, text: 'Degree: bachelor\nGPA: 3.7/4.0\nStudent ID: STU-2026-03301\nAward Date: 2026-07-15\nKabul Synthetic University', lines: [{confidence: 78}], lowConfidenceLines: []};
  const sparse = {rich: true, empty: false, confidence: 82, words: 1, text: 'Degree:', lines: [{confidence: 82}], lowConfidenceLines: []};
  assert.ok(rankOcrCandidate(full, 'certificate') > rankOcrCandidate(sparse, 'certificate'), 'complete text beats sparse higher-confidence text');
  const structured = {...base, confidence: 80, words: 20, text: 'Math\t3\tA\nPhysics\t4\tB', lines: [{confidence: 80}]};
  const flat = {...structured, text: 'Math 3 A Physics 4 B'};
  assert.ok(rankOcrCandidate(structured, 'table') > rankOcrCandidate(flat, 'table'));
  const garbled = {...structured, text: structured.text + '\uFFFD\uFFFD\uFFFD'};
  assert.ok(rankOcrCandidate(garbled, 'table') < rankOcrCandidate(structured, 'table'));
  assert.equal(rankOcrCandidate(null), -Infinity);
  assert.equal(rankOcrCandidate({rich: false, text: 'abc'}), 3);
});

test('M38 review status and page text replacement are safe and non-destructive', () => {
  assert.equal(reviewPageStatus({method: 'text', confidence: null}), 'ok');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 94, lowConfidenceLines: [], warnings: []}), 'ok');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 72, lowConfidenceLines: [], warnings: []}), 'review');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 94, lowConfidenceLines: [{text: 'x'}], warnings: []}), 'review');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: null, warnings: []}), 'review');
  assert.equal(reviewPageStatus({method: 'ocr', confidence: 95, warnings: ['poor_text_layer_ocr_retry']}), 'review');
  const text = 'PAGE ONE\nPAGE TWO\nPAGE THREE';
  const unchanged = replacePageText(text, {oldText: 'PAGE TWO', newText: 'PAGE 2', start: 9, originalUnchanged: true});
  assert.deepEqual(unchanged, {text: 'PAGE ONE\nPAGE 2\nPAGE THREE', applied: true});
  const editedOther = replacePageText('PAGE ONE edited\nPAGE TWO', {oldText: 'PAGE TWO', newText: 'PAGE 2', start: 15, originalUnchanged: false});
  assert.deepEqual(editedOther, {text: 'PAGE ONE edited\nPAGE 2', applied: true});
  const ambiguous = replacePageText('same\nother\nsame', {oldText: 'same', newText: 'new', start: 10, originalUnchanged: false});
  assert.deepEqual(ambiguous, {text: 'same\nother\nnew', applied: true}, 'closest repeated match to original offset is used');
  assert.deepEqual(replacePageText('abc', {oldText: 'missing', newText: 'x', start: 0, originalUnchanged: false}), {text: 'abc', applied: false});
  assert.deepEqual(replacePageText('abc', {oldText: '', newText: 'x', start: 0, originalUnchanged: false}), {text: 'abc', applied: false});
  assert.equal(replacePageText(null, {oldText: 'a', newText: 'b'}).applied, false);
});

test('M38 image preprocessing stretches faded scans without harming clean contrast', () => {
  const width = 40, height = 20, count = width * height;
  const faded = new Uint8Array(count);
  for (let i = 0; i < count; i++) faded[i] = i < 80 ? 100 : 220;
  const contrast = contrastStretch(faded, width, height);
  assert.equal(contrast.applied, true);
  assert.equal(contrast.low, 100);
  assert.equal(contrast.high, 220);
  assert.equal(contrast.gray[0], 0);
  assert.equal(contrast.gray[count - 1], 255);
  const clean = new Uint8Array(1000).fill(250);
  for (let i = 0; i < 10; i++) clean[i] = 80;
  for (let i = 10; i < 20; i++) clean[i] = 15;
  const untouched = contrastStretch(clean, 100, 10);
  assert.equal(untouched.applied, false, 'clean 15..250 document (99% range) is not over-processed');
  assert.equal(untouched.gray[500], 250);

  const noisy = new Uint8Array(60 * 40);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 60; x++) {
    noisy[y * 60 + x] = (x < 12 && y < 12) ? 80 : (170 + (((x + y) % 2) ? 28 : -28));
  }
  assert.ok(estimateNoise(noisy, 60, 40) > 12);
  assert.equal(estimateNoise(new Uint8Array(100).fill(128), 10, 10), 0);
  const processed = preprocessGray(noisy, 60, 40);
  assert.ok(processed.applied.includes('contrast'));
  assert.ok(processed.applied.includes('denoise'));
  assert.ok(processed.metrics.noise > 12);
  const flat = new Uint8Array(100).fill(255);
  assert.deepEqual(preprocessGray(flat, 10, 10).applied, []);

  const denoiseInput = new Uint8Array(25).fill(10);
  denoiseInput[12] = 255;
  const denoised = medianDenoise(denoiseInput, 5, 5);
  assert.equal(denoised.applied, true);
  assert.equal(denoised.gray[12], 10);

  const priorDocument = globalThis.document;
  let drawArgs = null;
  globalThis.document = {createElement: () => ({
    width: 0, height: 0,
    getContext: () => ({fillRect() {}, drawImage(...args) { drawArgs = args; }})
  })};
  try {
    const pixels = new Uint8ClampedArray(20 * 10 * 4).fill(255);
    for (let y = 4; y <= 5; y++) for (let x = 5; x <= 9; x++) {
      const p = (y * 20 + x) * 4;
      pixels[p] = pixels[p + 1] = pixels[p + 2] = 20; pixels[p + 3] = 255;
    }
    const source = {width: 20, height: 10, getContext: () => ({getImageData: () => ({data: pixels})})};
    const cropped = cropVerticalWhitespaceCanvas(source, {padding: 1});
    assert.notEqual(cropped, source);
    assert.equal(cropped.width, 20);
    assert.equal(cropped.height, 4);
    assert.equal(drawArgs[1], 0);
    assert.equal(drawArgs[2], 3);
    assert.equal(drawArgs[3], 20);
    assert.equal(drawArgs[4], 4);
    const white = {width: 20, height: 10, getContext: () => ({getImageData: () => ({data: new Uint8ClampedArray(20 * 10 * 4).fill(255)})})};
    assert.equal(cropVerticalWhitespaceCanvas(white), white);
    assert.equal(cropVerticalWhitespaceCanvas(null), null);
  } finally {
    if (priorDocument === undefined) delete globalThis.document;
    else globalThis.document = priorDocument;
  }
});

test('M38 skew estimation and bounded rotation/deskew keep high-accuracy pages inside limits', () => {
  const width = 420, height = 320;
  const gray = new Uint8Array(width * height).fill(255);
  const cx = width / 2, cy = height / 2, radians = 3 * Math.PI / 180;
  for (let lineY = 60; lineY <= 260; lineY += 50) {
    for (let x = 50; x <= 370; x++) {
      for (let t = -1; t <= 1; t++) {
        const dx = x - cx, dy = lineY + t - cy;
        const rx = Math.round(cx + dx * Math.cos(radians) - dy * Math.sin(radians));
        const ry = Math.round(cy + dx * Math.sin(radians) + dy * Math.cos(radians));
        if (rx >= 0 && rx < width && ry >= 0 && ry < height) gray[ry * width + rx] = 0;
      }
    }
  }
  const detected = estimateSkewAngle(gray, width, height, {maxAngle: 6});
  assert.ok(Math.abs(Math.abs(detected.angle) - 3) <= 0.6, `detected ${detected.angle}`);
  assert.ok(detected.confidence > 0.9);
  assert.deepEqual(estimateSkewAngle(new Uint8Array(100).fill(255), 10, 10), {angle: 0, confidence: 1, dark: 0});

  const priorDocument = globalThis.document;
  const created = [];
  globalThis.document = {
    createElement: () => {
      const context = {
        fillRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
        setTransform() {}, clearRect() {}
      };
      const canvas = {width: 0, height: 0, getContext: () => context, toDataURL: () => 'data:image/jpeg;base64,AA'};
      created.push(canvas);
      return canvas;
    }
  };
  try {
    const source = {width: 3042, height: 3937, getContext: () => ({})};
    const deskewed = rotateCanvas(source, -3.4);
    assert.notEqual(deskewed, source);
    assert.equal(deskewed.width, 3042);
    assert.equal(deskewed.height, 3937, 'small deskew keeps original size so 12 MP cap is not exceeded');
    const quarter = rotateCanvas(source, 90);
    assert.equal(quarter.width, 3937);
    assert.equal(quarter.height, 3042);
    assert.equal(rotateCanvas(source, 0), source);
    assert.equal(rotateCanvas(null, 90), null);
    assert.equal(scaleCanvas(null, 100), null);
    assert.equal(canvasPreviewDataUrl(null), null);
    assert.equal(rotateCanvas({getContext: () => null, width: 10, height: 10}, 90).width, 10);
  } finally {
    if (priorDocument === undefined) delete globalThis.document;
    else globalThis.document = priorDocument;
  }
});

const parseOne = line => {
  const claims = parseAcademicLine(line);
  return claims.length === 1 ? claims[0] : null;
};

test('M38 academic parser accepts conservative and tolerant forms without fabricating fields', () => {
  const exact = parseOne('Degree: bachelor');
  assert.deepEqual({field: exact.field, value: exact.value, uncertain: exact.uncertain}, {field: 'degree', value: 'bachelor', uncertain: undefined});
  const tolerant = parseOne('Degree: Bachelor of Science');
  assert.equal(tolerant.field, 'degree');
  assert.equal(tolerant.value, 'bachelor');
  assert.equal(tolerant.uncertain, true);
  assert.equal(parseOne('Degree: Doctor of Philosophy').value, 'doctorate');
  assert.equal(parseOne('Degree: Bachelor of Science (Hons)').value, 'bachelor');
  assert.equal(parseOne('Degree: M.Sc.').value, 'master');
  assert.equal(parseOne('Degree:'), null);
  assert.equal(parseOne('Degree: maybe'), null);
  assert.equal(parseOne('Degree: Bachelor of Science (incomplete)'), null);
  assert.equal(parseOne('Degree: Master of Science expected 2027'), null);
  assert.equal(parseOne('Degree: doctor of'), null);
  assert.equal(parseOne('Degree: PhD candidate'), null);
  assert.equal(parseOne('Degree: Bachelor of Science not awarded'), null);
  const gpaTolerant = parseOne('Cumulative GPA: 3.48 / 4.00');
  assert.deepEqual(gpaTolerant.value, {gpa: 3.48, scale: 4});
  assert.equal(gpaTolerant.uncertain, true);
  const gpaExact = parseOne('GPA: 3.62/4.0');
  assert.deepEqual(gpaExact.value, {gpa: 3.62, scale: 4});
  assert.equal(gpaExact.uncertain, undefined);
  assert.deepEqual(parseOne('CGPA: 4.25/5.0').value, {gpa: 4.25, scale: 5});
  assert.equal(parseOne('GPA: 4.5/4'), null);
  assert.equal(parseOne('GPA: 3.5/6'), null);
  assert.equal(parseOne('GPA: 3.123/4'), null);
  assert.equal(parseOne('GPA: 3.5/4.0 extra'), null);

  assert.equal(parseOne('مدرک تحصیلی: لیسانس').value, 'bachelor');
  assert.equal(parseOne('تحصیلي کچه: لېسانس').value, 'bachelor');
  assert.equal(parseOne('تحصیلي کچه: ماسټري').value, 'master');
  assert.equal(parseOne('مدرک تحصیلی :؛ لیسانس').value, 'bachelor');
  assert.equal(parseOne('مقطع تحصیلی: ماستری').value, 'master');
  assert.deepEqual(parseOne('معدل: 3.60/4.0').value, {gpa: 3.6, scale: 4});
  assert.deepEqual(parseOne('د نمرو اوسط: 3.40/4.0').value, {gpa: 3.4, scale: 4});
  assert.deepEqual(parseOne('معدل: ۳٫۶۰/۴٫۰').value, {gpa: 3.6, scale: 4});
  assert.equal(parseOne('درجه تحصیلی: لېسانس').value, 'bachelor');
  assert.equal(parseOne('مدرک تحصیلی: ناشناس'), null);
});

test('M38 language-test parser accepts reordered OCR separators but rejects incomplete or out-of-range rows', () => {
  const ielts = parseOne('IELTS Academic: overall=7; listening=7; reading=7; writing=6; speaking=7');
  assert.equal(ielts.field, 'languageTest');
  assert.equal(ielts.value.test, 'IELTS Academic');
  assert.equal(ielts.value.overall, 7);
  assert.deepEqual(ielts.value.bands, {listening: 7, reading: 7, writing: 6, speaking: 7});
  assert.equal(ielts.uncertain, undefined);
  const reordered = parseOne('TOEFL iBT: reading=24; overall=90; speaking=22; listening=21; writing=23');
  assert.equal(reordered.value.test, 'TOEFL iBT');
  assert.equal(reordered.value.overall, 90);
  assert.deepEqual(reordered.value.sections, {listening: 21, reading: 24, writing: 23, speaking: 22});
  assert.equal(reordered.uncertain, true);
  const colonSeparated = parseOne('IELTS Academic: overall=6.5: listening=6.5: reading=7: writing=6: speaking=6;');
  assert.equal(colonSeparated.value.overall, 6.5);
  assert.equal(colonSeparated.value.bands.reading, 7);
  assert.equal(parseOne('IELTS Academic: overall=10; listening=7; reading=7; writing=6; speaking=7'), null);
  assert.equal(parseOne('IELTS Academic: overall=7; listening=7; reading=7; writing=6'), null);
  assert.equal(parseOne('TOEFL iBT: overall=121; listening=20; reading=20; writing=20; speaking=20'), null);
  assert.equal(parseOne('TOEFL iBT: overall=90; overall=95; listening=20; reading=20; writing=20; speaking=20'), null);
  assert.equal(parseOne('IELTS Academic: overall=7 with an extra note'), null);
  assert.equal(parseOne('IELTS Academic: overall=7; listening=7; reading=7; writing=6; speaking=7; extra'), null);
});

test('M38 academic claims carry exact offsets and never invent missing fields', () => {
  const text = 'Header line\nDegree: Bachelor of Science\nCumulative GPA: 3.48 / 4.00\nAward Date: 2026-07-15';
  const claims = extractAcademicClaims(text);
  assert.equal(claims.length, 2);
  assert.deepEqual(claims.map(claim => claim.field), ['degree', 'gpa']);
  assert.equal(claims[0].start, text.indexOf('Degree:'));
  assert.equal(claims[0].sourceExcerpt, 'Degree: Bachelor of Science');
  assert.equal(claims[0].uncertain, true);
  assert.equal(claims[1].start, text.indexOf('Cumulative GPA:'));
  assert.deepEqual(claims[1].value, {gpa: 3.48, scale: 4});
  assert.deepEqual(extractAcademicClaims('Name: Test Student\nAward Date: 2026-07-15\nNo fields here'), []);
  assert.deepEqual(extractAcademicClaims(''), []);
});

test('M38 document store preserves uncertainty and flags conflicting tolerant claims for review', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m38-'));
  let store;
  try {
    store = new DocumentStore(join(dir, 'documents.db'));
    const pendingDoc = store.upload('alice', {text: 'Degree: Bachelor of Science\nCumulative GPA: 3.48 / 4.00', mime: 'text/plain', consent: true});
    assert.equal(pendingDoc.authenticity, 'not_verified');
    assert.equal(pendingDoc.consistency, 'not_assessed');
    assert.equal(pendingDoc.pending.length, 2);
    assert.equal(pendingDoc.pending.find(claim => claim.field === 'degree').uncertain, true);
    assert.equal(pendingDoc.pending.find(claim => claim.field === 'gpa').uncertain, true);
    assert.deepEqual(store.profile('alice'), {});
    const conflictDoc = store.upload('alice', {text: 'Degree: Bachelor of Science\nDegree: Master of Science', mime: 'text/plain', consent: true});
    assert.equal(conflictDoc.consistency, 'discrepancy_requires_review');
    assert.deepEqual(conflictDoc.pending, []);
    assert.deepEqual(store.profile('alice'), {}, 'conflicting claims are never applied');
  } finally {
    store?.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('M38 scan extraction uses rich OCR retries, returns review metadata and still releases workers', async () => {
  const priorDocument = globalThis.document;
  const contexts = [];
  globalThis.document = {createElement: () => {
    const context = {fillRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}};
    contexts.push(context);
    return {width: 0, height: 0, getContext: () => context};
  }};
  let terminated = 0, destroyed = 0, cleanup = 0;
  const calls = [];
  const low = richResult([{text: 'Old text', confidence: 60, words: words(['Old', 10, 40], ['text', 50, 80])}], 60);
  const high = richResult([
    {text: 'Degree: bachelor', confidence: 95, words: words(['Degree:', 10, 60], ['bachelor', 70, 130])},
    {text: 'GPA: 3.7/4.0', confidence: 96, words: words(['GPA:', 10, 45], ['3.7/4.0', 55, 105])}
  ], 95);
  const pdfLoader = async () => ({
    GlobalWorkerOptions: {},
    getDocument: () => ({promise: Promise.resolve({
      numPages: 1,
      getPage: async () => ({
        getTextContent: async () => ({items: []}),
        getViewport: ({scale = 1} = {}) => ({width: 612 * scale, height: 792 * scale}),
        render: () => ({promise: Promise.resolve()}),
        cleanup: () => { cleanup++; }
      }),
      destroy: async () => { destroyed++; }
    })})
  });
  const ocrLoader = async () => ({createWorker: async () => ({
    recognize: async (input, options) => {
      calls.push(options?.tessedit_pageseg_mode ?? 'default');
      return {data: options?.tessedit_pageseg_mode === '11' ? high : low};
    },
    terminate: async () => { terminated++; }
  })});
  try {
    const result = await extractDocumentText(pdfFile('synthetic scan'), {pdfLoader, ocrLoader});
    assert.equal(result.method, 'local_pdf_text_or_ocr');
    assert.match(result.text, /Degree: bachelor/);
    assert.equal(result.review.mode, 'standard');
    assert.equal(result.review.pages.length, 1);
    const page = result.review.pages[0];
    assert.equal(page.method, 'ocr');
    assert.equal(page.chosenPsm, '11');
    assert.equal(page.confidence, 95);
    assert.equal(page.attempts.length, 2);
    assert.deepEqual(calls, ['default', '11']);
    assert.equal(page.preview, undefined);
    assert.equal(reviewPageStatus(page), 'ok');
    assert.equal(terminated, 1);
    assert.equal(destroyed, 1);
    assert.equal(cleanup, 1);
    await assert.rejects(() => extractDocumentText(pdfFile('scan'), {mode: 'turbo'}), error => error.code === 'invalidExtractionMode');
  } finally {
    if (priorDocument === undefined) delete globalThis.document;
    else globalThis.document = priorDocument;
  }
});

test('M38 poor embedded text layers retry OCR locally and record a review warning', async () => {
  const priorDocument = globalThis.document;
  globalThis.document = {createElement: () => {
    const context = {fillRect() {}, drawImage() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}};
    return {width: 0, height: 0, getContext: () => context};
  }};
  let terminated = 0, destroyed = 0;
  const ocrText = [
    'Kabul Synthetic University - Office of the Registrar',
    'Degree: bachelor',
    'Student ID: STU-2026-00184',
    'GPA: 3.7/4.0',
    'Award Date: 2026-07-15'
  ];
  const recognized = richResult(ocrText.map((text, index) => ({
    text, confidence: 95, y: index * 36,
    words: text.split(' ').map((word, wordIndex) => ({text: word, bbox: {x0: 10 + wordIndex * 70, x1: 60 + wordIndex * 70, y0: index * 36, y1: index * 36 + 20}}))
  })), 95);
  const pdfLoader = async () => ({
    GlobalWorkerOptions: {},
    OPS: {paintImageXObject: 85},
    getDocument: () => ({promise: Promise.resolve({
      numPages: 1,
      getPage: async () => ({
        getTextContent: async () => ({items: [{str: 'Pge 1 - 5ynthetic trancript', hasEOL: true}]}),
        getOperatorList: async () => ({fnArray: [85], argsArray: [{}]}),
        getViewport: ({scale = 1} = {}) => ({width: 612 * scale, height: 792 * scale}),
        render: () => ({promise: Promise.resolve()}),
        cleanup: () => {}
      }),
      destroy: async () => { destroyed++; }
    })})
  });
  const ocrLoader = async () => ({createWorker: async () => ({
    recognize: async () => ({data: recognized}),
    terminate: async () => { terminated++; }
  })});
  try {
    const result = await extractDocumentText(pdfFile('poor text layer'), {pdfLoader, ocrLoader});
    assert.equal(result.method, 'local_pdf_text_or_ocr');
    assert.match(result.text, /Degree: bachelor/);
    assert.doesNotMatch(result.text, /Pge 1/);
    assert.deepEqual(result.pageProvenance.pages.map(page => page.method), ['ocr']);
    assert.ok(result.review.pages[0].warnings.includes('poor_text_layer_ocr_retry'));
    assert.equal(reviewPageStatus(result.review.pages[0]), 'review');
    assert.equal(terminated, 1);
    assert.equal(destroyed, 1);
  } finally {
    if (priorDocument === undefined) delete globalThis.document;
    else globalThis.document = priorDocument;
  }
});

test('M38 scanned image accepts high mode without changing legacy result shape', async () => {
  const priorBitmap = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => ({width: 600, height: 800, close() {}});
  let terminated = 0;
  try {
    const legacyLoader = async () => ({createWorker: async () => ({
      recognize: async () => ({data: {text: 'Degree: master'}}),
      terminate: async () => { terminated++; }
    })});
    const result = await extractDocumentText(pngFile, {ocrLoader: legacyLoader, mode: 'high'});
    assert.deepEqual(result, {text: 'Degree: master', method: 'local_image_ocr'});
    assert.equal(terminated, 1);
  } finally {
    if (priorBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = priorBitmap;
  }
});

test('M38 ships full-accuracy OCR models under the existing asset budget', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/ocr/manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.modelSet, '4.0.0');
  assert.deepEqual(manifest.packages['@tesseract.js-data/eng'], '1.0.0');
  const total = manifest.files.reduce((sum, entry) => sum + entry.bytes, 0);
  assert.ok(total < 40 * 1024 * 1024);
  const script = readFileSync(new URL('../scripts/prepare-ocr-assets.mjs', import.meta.url), 'utf8');
  assert.match(script, /4\.0\.0/);
  assert.doesNotMatch(script, /_best_int/);
});
