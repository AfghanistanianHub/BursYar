// Mission 42 final remediation regressions: transcript tables, bidi parser
// normalization, missing-page warnings, stray-Latin uncertainty, uncertain
// eligibility evidence and JPEG pre-decode dimensions. Synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {extractAcademicClaims, parseAcademicLine} from '../engine/academic-parser.js';
import {imageDimensionsFromHeader} from '../src/image-preprocess.js';
import {extractDocumentText} from '../src/document-extraction.js';
import {detectOcrLanguage, suggestedOcrLanguage} from '../src/ocr-language.js';
import {DocumentStore} from '../engine/documents.js';
import {assessScholarship, assessRequirement} from '../engine/eligibility.js';
import {interpretAfghanQualification} from '../engine/afghan-qualification.js';
import {languageCertificateState, evaluateUbcLanguage, evaluateEthLanguage, evaluateOxfordLanguage} from '../engine/language-qualification.js';
import {scanRecoveryCopy} from '../src/scan-recovery-copy.js';

const COURSES = [
  ['MTH 101', '3', 'A', '12.0'], ['PHY 110', '4', 'B+', '13.2'],
  ['CHM 120', '4', 'B', '12.0'], ['ENG 105', '2', 'A-', '7.4'],
  ['CSC 210', '3', 'A', '12.0'], ['STA 230', '3', 'B', '9.0']
];
const TITLES = ['Calculus I', 'General Physics', 'Organic Chemistry', 'Academic Writing', 'Data Structures', 'Applied Statistics'];
const HEADER = ['HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person'];
const GPA_LINE = 'Cumulative GPA: 3.52 / 4.00';
const LAYOUTS = {
  'A code credits grade points': [...HEADER, ...COURSES.map(row => row.join(' ')), GPA_LINE],
  'B code title credits grade points': [...HEADER, ...COURSES.map((row, i) => `${row[0]} ${TITLES[i]} ${row[1]} ${row[2]} ${row[3]}`), GPA_LINE],
  'C title credits grade': [...HEADER, ...COURSES.map((row, i) => `${TITLES[i]} ${row[1]} ${row[2]}`), GPA_LINE],
  'D number title marks max credits': [...HEADER, ...COURSES.map((row, i) => `${i + 1} ${TITLES[i]} ${70 + i} 100 ${row[1]} ${row[2]}`), GPA_LINE]
};
const MARKS_SHEET = ['101 3 78 B', '102 4 85 A', '103 3 91 A', '104 2 66 C', '105 3 74 B', 'Total 15 394'];
const NOISE = '٠ 1 ١ . 1 . د اوت . . ۴ اا ١ 1 أ! ٍ ١ 1: ۱ َ ان ِ :';

test('C42-06 direction marks do not hide GPA, degree or local claims and raw evidence stays exact', () => {
  const rawEnglish = '\u200eCumulative GPA: 3.27 / 4.00\u200f';
  const plainEnglish = parseAcademicLine('Cumulative GPA: 3.27 / 4.00').find(claim => claim.field === 'gpa');
  const markedEnglish = parseAcademicLine(rawEnglish).find(claim => claim.field === 'gpa');
  assert.ok(plainEnglish);
  assert.ok(markedEnglish, 'bidi-wrapped English GPA must be offered');
  assert.deepEqual(markedEnglish.value, {gpa: 3.27, scale: 4});
  assert.equal(markedEnglish.uncertain, plainEnglish.uncertain);
  assert.equal(markedEnglish.sourceExcerpt, rawEnglish);

  for (const raw of ['\u200fمعدل: 3.60/4.0\u200e', '\u061C\u202Aمعدل: 3.60 / 4.0\u202C\u2069']) {
    const claim = parseAcademicLine(raw).find(item => item.field === 'gpa');
    assert.ok(claim, raw);
    assert.deepEqual(claim.value, {gpa: 3.6, scale: 4});
    assert.equal(claim.sourceExcerpt, raw, 'raw OCR excerpt and direction marks are preserved');
  }

  const text = `Header\n${rawEnglish}\n\u200eDegree: Bachelor of Science\u200f\n\u200fمدرک تحصیلی: لیسانس\u200e`;
  const claims = extractAcademicClaims(text);
  const gpa = claims.find(claim => claim.field === 'gpa');
  const degree = claims.filter(claim => claim.field === 'degree');
  assert.ok(gpa);
  assert.equal(gpa.start, text.indexOf(rawEnglish), 'offset points at the original OCR line');
  assert.equal(gpa.sourceExcerpt, rawEnglish);
  assert.equal(degree.length, 2);
  assert.equal(degree[1].sourceExcerpt, '\u200fمدرک تحصیلی: لیسانس\u200e');
  assert.equal(degree[1].start, text.indexOf('\u200fمدرک تحصیلی: لیسانس\u200e'));
  assert.equal(degree[1].value, 'bachelor');
});

test('C42-06 damage and Arabic combining marks are never invented or rewritten', () => {
  const damaged = '\u200eCumulative GPA: 3.2x / 4.00\u200f';
  assert.equal(parseAcademicLine(damaged).some(claim => claim.field === 'gpa'), false);
  const claims = extractAcademicClaims(`Degree: bachelor\n${damaged}`);
  assert.equal(claims.some(claim => claim.field === 'gpa'), false);
  assert.equal(claims.find(claim => claim.field === 'degree').uncertain, undefined,
    'an unreadable GPA does not mark an unrelated exact degree uncertain');

  const vocalized = '\u200fمعدل: 3.60/4.0\u200e';
  const claim = parseAcademicLine(vocalized).find(item => item.field === 'gpa');
  assert.equal(claim.sourceExcerpt, vocalized);
  assert.equal(claim.sourceExcerpt.includes('\u200e'), true);
  const withDiacritic = '\u200fمدرک تحصیلی: لِیسانس\u200e';
  const arabic = parseAcademicLine(withDiacritic).find(item => item.field === 'degree');
  assert.ok(arabic, 'existing OCR orthographic matching still recognizes the label');
  assert.equal(arabic.uncertain, true, 'removing a combining mark is flagged, never silently exact');
  assert.equal(arabic.sourceExcerpt, withDiacritic, 'the combining mark and bidi marks stay in the raw evidence');
});

test('C42-06 parser handles every bidi control listed by the audit without touching other text', () => {
  for (const mark of ['\u061C', '\u200E', '\u200F', '\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069']) {
    const line = `${mark}GPA: 3.41/4${mark}`;
    const claim = parseAcademicLine(line).find(item => item.field === 'gpa');
    assert.ok(claim, JSON.stringify(mark));
    assert.deepEqual(claim.value, {gpa: 3.41, scale: 4});
    assert.equal(claim.sourceExcerpt, line);
  }
});

function jpegHeader(width, height, {stray = false} = {}) {
  const app0 = Buffer.from('ffe000104a46494600010100000100010000', 'hex');
  const payload = Buffer.alloc(15);
  payload[0] = 8;
  payload.writeUInt16BE(height, 1);
  payload.writeUInt16BE(width, 3);
  payload[5] = 3;
  const sof = Buffer.concat([Buffer.from('ffc00011', 'hex'), payload]);
  return Buffer.concat([
    Buffer.from('ffd8', 'hex'), app0,
    ...(stray ? [Buffer.from([0x00])] : []),
    sof,
    Buffer.from('ffda0003011100ffd9', 'hex'), Buffer.alloc(20)
  ]);
}

test('JPEG pre-decode size check finds oversized dimensions past a stray byte', () => {
  assert.deepEqual(imageDimensionsFromHeader(jpegHeader(12000, 12000), 'image/jpeg'), {width: 12000, height: 12000});
  assert.deepEqual(imageDimensionsFromHeader(jpegHeader(12000, 12000, {stray: true}), 'image/jpeg'), {width: 12000, height: 12000},
    'a stray byte before SOF must not hide the image size');
  assert.deepEqual(imageDimensionsFromHeader(jpegHeader(4032, 3024, {stray: true}), 'image/jpeg'), {width: 4032, height: 3024});
});

test('JPEG oversized photos are refused before createImageBitmap and damaged files stay refused', async () => {
  const prior = globalThis.createImageBitmap;
  let decoded = 0;
  globalThis.createImageBitmap = async () => { decoded += 1; return {width: 100, height: 100, close() {}}; };
  const file = bytes => ({name: 'photo.jpg', size: bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer});
  try {
    await assert.rejects(
      () => extractDocumentText(file(jpegHeader(12000, 12000, {stray: true})), {ocrLoader: async () => { throw Error('must not load OCR'); }}),
      error => error.code === 'imageDimensions'
    );
    assert.equal(decoded, 0, 'oversized JPEG was not handed to the browser decoder');
    for (const bytes of [jpegHeader(100, 100).subarray(0, 12), [0xff, 0xd8, 0xff], Buffer.from('ffd8ffc000110800640064', 'hex')]) {
      await assert.rejects(() => extractDocumentText(file(bytes), {ocrLoader: async () => ({})}), {code: 'invalidImage'});
    }
  } finally {
    if (prior === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = prior;
  }
});

const richData = (lines, confidence = 93) => ({
  confidence,
  text: lines.join('\n'),
  lines: lines.map((text, index) => ({
    confidence,
    bbox: {y0: index * 30, y1: index * 30 + 24},
    words: [{text, confidence, bbox: {x0: 0, x1: 80, y0: index * 30, y1: index * 30 + 24}}]
  }))
});

async function extractWith(lines, {ocrLanguage = 'auto', confidence = 93} = {}) {
  const priorBitmap = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => ({width: 900, height: 320, close() {}});
  try {
    const ocrLoader = async () => ({
      createWorker: async () => ({
        recognize: async () => ({data: richData(lines, confidence)}),
        terminate: async () => {}
      })
    });
    const file = {name: 'scan.png', size: 10, arrayBuffer: async () => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]).buffer};
    return await extractDocumentText(file, {ocrLanguage, ocrLoader});
  } finally {
    if (priorBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = priorBitmap;
  }
}

test('C42-01 automatic mode keeps every English transcript table layout and the marks sheet', async () => {
      for (const [name, lines] of Object.entries(LAYOUTS)) {
    const result = await extractWith(lines);
    const page = result.review.pages[0];
    assert.ok(result.text.includes(GPA_LINE), `${name}: GPA line kept`);
    if (/^[AB] /.test(name)) assert.ok(result.text.includes('MTH 101'), `${name}: course code kept (${result.text.slice(0, 80)})`);
    else assert.ok(result.text.includes('Calculus I'), `${name}: course title kept (${result.text.slice(0, 80)})`);
    assert.ok(result.text.includes('HERAT INVENTED UNIVERSITY'), `${name}: header kept`);
    assert.ok(result.text.includes('12.0') || result.text.includes('General Physics'), `${name}: numeric columns kept`);
    assert.equal(page.warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable'), false, name);
  }
  const marks = await extractWith(MARKS_SHEET);
  assert.equal(marks.text, MARKS_SHEET.join('\n'));
  assert.equal(marks.review.pages[0].warnings.some(code => code === 'ocr_content_rejected'), false);
});

test('C42-01 automatic mode still rejects wordless noise and random digit/letter debris', async () => {
  const wordless = await extractWith([NOISE], {confidence: 62}).catch(error => error);
  assert.equal(wordless.code, 'emptyFile');
  const highConfidenceNoise = await extractWith([NOISE], {confidence: 92}).catch(error => error);
  assert.equal(highConfidenceNoise.code, 'emptyFile', 'ordinary confidence does not make random marks readable');
  assert.equal(highConfidenceNoise.rejection, 'ocr_content_rejected');
  const debris = await extractWith(['12 34 56 78', '90 11 22 33', '44 55 66 77', '88 99 10 11'], {confidence: 92}).catch(error => error);
  assert.equal(debris.code, 'emptyFile', 'numbers without any letter content are not an academic table');
  const randomGrid = await extractWith(['11 22 33 44', '55 66 77 88', '99 10 11 12', '13 14 15 16', '17 18 19 20', '21 22 23 24'], {confidence: 92}).catch(error => error);
  assert.equal(randomGrid.code, 'emptyFile', 'a numeric grid without academic evidence is not a transcript');
  assert.equal(randomGrid.rejection, 'ocr_content_rejected');
  const singleDigits = await extractWith(['1 2 3 4', '5 6 7 8', '9 0 1 2', '3 4 5 6', '7 8 9 0', '1 3 5 7'], {confidence: 92}).catch(error => error);
  assert.equal(singleDigits.code, 'emptyFile', 'isolated single digits are not readable text');
  const letterGrid = await extractWith(['A B C D', 'E F G H', 'I J K L', 'M N O P', 'Q R S T', 'U V W X'], {confidence: 92}).catch(error => error);
  assert.equal(letterGrid.code, 'emptyFile', 'a grid of single letters without academic evidence is not a transcript');
});

test('C42-02 rejected PDF pages keep successful pages and carry page-specific warnings', async () => {
  const prior = globalThis.document;
  const priorBitmap = globalThis.createImageBitmap;
  globalThis.document = {createElement: () => {
    const canvas = {width: 0, height: 0, toDataURL: () => 'data:image/jpeg;base64,AA'};
    const context = {canvas, fillRect() {}};
    canvas.getContext = () => context;
    return canvas;
  }};
  globalThis.createImageBitmap = async () => ({width: 900, height: 1200, close() {}});
  try {
    const pdfFile = {name: 'table.pdf', size: 8, arrayBuffer: async () => new TextEncoder().encode('%PDF-1.4').buffer};
    const pdfLoader = async () => ({GlobalWorkerOptions: {}, getDocument: () => ({promise: Promise.resolve({
      numPages: 3,
      getPage: async pageNumber => ({
        getViewport: ({scale = 1} = {}) => ({width: 612 * scale, height: 792 * scale, scale}),
        getTextContent: async () => ({items: []}),
        render: ({canvasContext} = {}) => { if (canvasContext?.canvas) canvasContext.canvas.pageNumber = pageNumber; return {promise: Promise.resolve()}; },
        cleanup() {}
      }),
      destroy: async () => {}
    })})});
    let calls = 0;
    const ocrLoader = async () => ({createWorker: async () => ({
      recognize: async input => {
        const page = input?.pageNumber ?? ++calls;
        return {data: page === 2 ? richData(LAYOUTS['A code credits grade points']) : page === 1 ? richData(HEADER) : richData([NOISE], 62)};
      },
      terminate: async () => {}
    })});
    const result = await extractDocumentText(pdfFile, {pdfLoader, ocrLoader, ocrLanguage: 'auto'});
    assert.ok(result.text.includes('HERAT INVENTED UNIVERSITY'), 'page 1 stays');
    assert.ok(result.text.includes(GPA_LINE), 'page 2 table and GPA stay');
    const rejected = result.review.pages.find(page => page.page === 3);
    assert.ok(rejected, 'page 3 review entry exists');
    assert.equal(rejected.status, 'review');
    assert.equal(rejected.warnings.includes('ocr_unreadable') || rejected.warnings.includes('ocr_content_rejected'), true);
    assert.equal(result.review.warnings.some(code => code === 'ocr_unreadable' || code === 'ocr_content_rejected'), true);
    assert.equal(result.pageProvenance.pages.find(page => page.page === 3).chars, 0);
    assert.equal(result.pageProvenance.pages.find(page => page.page === 1).chars > 0, true);
    assert.equal(result.pageProvenance.pages.find(page => page.page === 2).chars > 0, true);
  } finally {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
    if (priorBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = priorBitmap;
  }
});

test('C42-02 localized warnings name the page, the reason and recovery actions', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const copy = scanRecoveryCopy[language];
    for (const code of ['ocr_content_rejected', 'ocr_unreadable']) {
      const message = copy.warnings[code];
      assert.ok(message?.includes('{page}'), `${language}.${code} page placeholder`);
      assert.match(message, /\p{Script=Arabic}|reprocess|type/iu);
    }
    assert.ok(copy.rejectedManual?.trim(), `${language}.rejectedManual`);
    if (language !== 'en') assert.match(copy.rejectedManual, /\p{Script=Arabic}/u);
  }
  assert.match(scanRecoveryCopy.en.warnings.ocr_content_rejected, /Page \{page\}/);
  assert.match(scanRecoveryCopy.en.warnings.ocr_content_rejected, /reprocess/i);
  assert.match(scanRecoveryCopy.en.warnings.ocr_unreadable, /type/i);
  assert.match(scanRecoveryCopy.en.rejectedManual, /another OCR language|type/i);
  assert.match(scanRecoveryCopy.fa.rejectedManual, /OCR/);
  assert.match(scanRecoveryCopy.ps.rejectedManual, /OCR/);
});

test('C42-02 a rejected single photo exposes the rejection reason to the UI', async () => {
  const error = await extractWith(LAYOUTS['A code credits grade points'].map(() => NOISE), {confidence: 92}).catch(value => value);
  assert.equal(error.code, 'emptyFile');
  assert.equal(error.rejection, 'ocr_content_rejected');
});

test('C42-08 stray lowercase Latin inside Dari and Pashto lines is flagged uncertain, not removed', () => {
  const dari = 'دانشگاه نمونه هرات\nکارنامه تحصیلی\nمدرک: لیسانس pole\nمعدل: ۳,۶۱ از ۴\nتاریخ صدور: ۱۴۰۴';
  const dariDetection = detectOcrLanguage(dari, {selection: 'auto', confidence: 92});
  assert.equal(dariDetection.uncertain, true);
  assert.equal(dariDetection.reason, 'stray_latin_in_arabic_text');
  assert.deepEqual(dariDetection.languages, ['fas']);
  assert.deepEqual(dariDetection.strayLatin, ['pole']);
  assert.equal(suggestedOcrLanguage(dariDetection), 'fas');

  const pashto = 'د هرات نمونه يي پوهنتون\nد زده کوونکي aly\nد زده کړې کچه: لېسانس\nاوسط: ۳۱۱۸ له ۴\nنېټه: ۱۴۰۴';
  const pashtoDetection = detectOcrLanguage(pashto, {selection: 'auto', confidence: 88});
  assert.equal(pashtoDetection.uncertain, true);
  assert.equal(pashtoDetection.reason, 'stray_latin_in_arabic_text');
  assert.deepEqual(pashtoDetection.languages, ['pus']);
  assert.deepEqual(pashtoDetection.strayLatin, ['aly']);
  assert.equal(pashtoDetection.detected, 'pus');
  assert.equal(suggestedOcrLanguage(pashtoDetection), 'pus');

  const legitimate = ['Kabul Synthetic University', 'Degree: Bachelor of Science', 'Cumulative GPA: 3.27 / 4.00', 'دانشگاه نمونه هرات', 'مدرک: لیسانس علوم'].join('\n');
  const mixed = detectOcrLanguage(legitimate, {selection: 'auto', confidence: 92});
  assert.equal(mixed.uncertain, false);
  assert.equal(mixed.reason, 'clear');
  assert.deepEqual(mixed.languages, ['eng', 'fas']);
  assert.equal(mixed.strayLatin, undefined);
});

function withStore(run) {
  const store = DocumentStore.memory();
  try { return run(store); } finally { store.close?.(); }
}

test('Uncertain OCR GPA does not silently decide eligibility and the result names the uncertainty', () => withStore(store => {
  const doc = store.upload('student', {
    consent: true, mime: 'text/plain', text: 'Degree: bachelor\nGPA: 2.41/4.0\n',
    extractionMethod: 'local_image_ocr'
  });
  const profile = store.review('student', doc.id, Object.fromEntries(doc.pending.map(claim => [claim.id, {action: 'accept'}])));
  assert.equal(profile.gpa.uncertain, true);
  assert.equal(profile.degree.uncertain, true);

  const rule = {id: 'gpa', type: 'minimum_gpa', gpaMin: 3, scale: 4, sourceUrl: 'https://example.edu', sourceExcerpt: 'fixture', ambiguous: false};
  const assessment = assessScholarship([rule], profile);
  assert.equal(assessment.summary, 'unknown');
  assert.equal(assessment.results[0].status, 'unknown');
  assert.equal(assessment.results[0].reason, 'uncertain_evidence_requires_confirmation');
  assert.equal(assessment.results[0].usedFacts[0].uncertain, true);
  assert.match(JSON.stringify(assessment), /uncertain/i);

  const degreeRule = {id: 'degree', type: 'minimum_degree', minimum: 'master', sourceUrl: 'https://example.edu', sourceExcerpt: 'fixture', ambiguous: false};
  const degree = assessRequirement(degreeRule, profile);
  assert.equal(degree.status, 'unknown');
  assert.equal(degree.reason, 'uncertain_evidence_requires_confirmation');

  // A student-confirmed value can still be evaluated normally.
  const confirmed = store.updateProfile('student', {consent: true, values: {gpa: {gpa: 2.41, scale: 4}}});
  const decided = assessScholarship([rule], confirmed);
  assert.equal(decided.results[0].status, 'not_met');
  assert.equal(decided.results[0].usedFacts[0].uncertain, undefined);
}));

test('Uncertain language evidence cannot grant or refuse a language policy result', () => {
  const certificate = {kind: 'ielts_academic', overall: 7, sections: {listening: 7, reading: 7, writing: 7, speaking: 7}, takenOn: '2026-06-01'};
  const profile = {
    languageCertificate: {
      value: certificate, origin: 'document_extracted', claimIds: ['claim-1'],
      reviewStatus: 'accepted_by_user', verificationStatus: 'not_verified', uncertain: true
    }
  };
  assert.equal(languageCertificateState(profile, {asOf: '2026-12-01'}).usable, false);
  const ubc = evaluateUbcLanguage(profile, {asOf: '2026-12-01'});
  assert.equal(ubc.status, 'unknown');
  assert.equal(ubc.reason, 'uncertain_evidence_requires_confirmation');
});

test('C42-01 adjudicated tabular gate rejects generic-header junk grids and keeps headerless marks rows', async () => {
  const genericHeader = ['ID Value Qty', 'A1 22 33', 'A2 44 55', 'A3 66 77', 'A4 88 99'];
  const genericTerm = ['Term 1 2024', 'A 12 33', 'B 44 55', 'C 66 77', 'D 88 99'];
  for (const lines of [genericHeader, genericTerm]) {
    const error = await extractWith(lines, {confidence: 92}).catch(value => value);
    assert.equal(error.code, 'emptyFile', lines[0]);
    assert.equal(error.rejection, 'ocr_content_rejected', lines[0]);
  }
  const headerless = ['Mathematics 85 100 4', 'Physics 78 100 4', 'Chemistry 90 100 4', 'Biology 88 100 4'];
  const kept = await extractWith(headerless);
  assert.equal(kept.text, headerless.join('\n'));
  assert.equal(kept.review.pages[0].warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable'), false);
});

test('C42-08 contact addresses and URLs on an Arabic line are not stray Latin words', () => {
  for (const line of ['ایمیل: info@uni.edu', 'وب‌سایت: https://uni.edu/about', 'www.uni.edu']) {
    const detection = detectOcrLanguage(`دانشگاه نمونه هرات\nکارنامه تحصیلی\n${line}\nمدرک: لیسانس`, {selection: 'auto', confidence: 92});
    assert.equal(detection.uncertain, false, line);
    assert.equal(detection.reason, 'clear', line);
    assert.deepEqual(detection.languages, ['fas'], line);
    assert.equal(detection.strayLatin, undefined, line);
  }
});

test('Uncertain waiver, offer and instruction facts return the shared visible uncertainty reason', () => {
  const fact = value => ({value, origin: 'issuer_verified', claimIds: ['verified'], uncertain: true});
  const waiver = {institution: 'University of British Columbia', programme: 'BA', intake: '2027/28', scope: 'english', approvedOn: '2026-05-01'};
  const ubc = evaluateUbcLanguage({languageWaiver: fact(waiver)}, {
    asOf: '2026-12-01',
    assessmentContext: {institution: 'University of British Columbia', programme: 'BA', intake: '2027/28', courseStartDate: '2027-01-10'}
  });
  assert.equal(ubc.status, 'unknown');
  assert.equal(ubc.reason, 'uncertain_evidence_requires_confirmation');

  const instruction = {institution: 'ETH Zurich', country: 'Switzerland', language: 'English', level: 'bachelor', entireProgramme: true, officiallyConfirmed: true};
  const eth = evaluateEthLanguage({languageOfInstruction: fact(instruction)}, {asOf: '2026-12-01'});
  assert.equal(eth.status, 'unknown');
  assert.equal(eth.reason, 'uncertain_evidence_requires_confirmation');

  const offer = {institution: 'University of Oxford', programme: 'MSc Economics', intake: '2027/28', level: 'postgraduate', status: 'conditional', issuedOn: '2026-05-01', englishCondition: true, englishLevel: 'standard'};
  const oxford = evaluateOxfordLanguage({graduateOffer: fact(offer)}, {asOf: '2026-12-01'});
  assert.equal(oxford.status, 'unknown');
  assert.equal(oxford.reason, 'uncertain_evidence_requires_confirmation');
});

test('Dependent uncertain credential, completion and test-expiry facts mark usedFacts uncertain', () => {
  const documentFact = (value, extra = {}) => ({value, origin: 'document_extracted', claimIds: ['claim'], reviewStatus: 'accepted_by_user', verificationStatus: 'not_verified', ...extra});
  const degreeRule = {id: 'degree', type: 'minimum_degree', minimum: 'bachelor', sourceUrl: 'https://example.edu', sourceExcerpt: 'fixture', ambiguous: false};
  for (const extraField of ['credentialType', 'completion']) {
    const profile = {
      degree: documentFact('bachelor'),
      credentialType: documentFact('bachelor'),
      completion: documentFact('awarded')
    };
    profile[extraField] = {...profile[extraField], uncertain: true};
    const result = assessRequirement(degreeRule, profile);
    assert.equal(result.status, 'unknown', extraField);
    assert.equal(result.reason, 'uncertain_evidence_requires_confirmation', extraField);
    assert.equal(result.usedFacts[0].uncertain, true, extraField);
  }
  const ieltsProfile = {
    languageTest: documentFact({test: 'IELTS Academic', overall: 7, bands: {listening: 7, reading: 7, writing: 7, speaking: 7}}),
    testExpiry: documentFact('2027-06-01', {uncertain: true})
  };
  const ieltsRule = {id: 'english', type: 'ielts_academic', test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6, sourceUrl: 'https://example.edu', sourceExcerpt: 'fixture', ambiguous: false};
  const english = assessRequirement(ieltsRule, ieltsProfile);
  assert.equal(english.status, 'unknown');
  assert.equal(english.reason, 'uncertain_evidence_requires_confirmation');
  assert.equal(english.usedFacts[0].uncertain, true);
});

test('Uncertain Afghan credential or completion data never yields a reported_award assessment', () => {
  const fact = (value, extra = {}) => ({value, origin: 'document_extracted', claimIds: ['claim'], reviewStatus: 'accepted_by_user', verificationStatus: 'not_verified', ...extra});
  for (const uncertainField of ['credentialType', 'completion']) {
    const profile = {
      educationCountry: fact('AF'),
      credentialType: fact('bachelor'),
      completion: fact('awarded')
    };
    profile[uncertainField] = {...profile[uncertainField], uncertain: true};
    const qualification = interpretAfghanQualification(profile);
    assert.ok(qualification, uncertainField);
    assert.equal(qualification.assessment, 'unknown', uncertainField);
  }
});
