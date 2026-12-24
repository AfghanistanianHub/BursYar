// Mission 38 synthetic academic-document benchmark (local, deterministic).
// Compares the staging baseline (4bfdd76, best_int models, fixed 1.3 raster
// scale) with Mission 38 standard (300 DPI, full models, conservative
// preprocessing/retries) and high-accuracy (400 DPI target, extra retries).
//
// All fixtures are synthetic browser-rendered scans/PDFs. No real documents,
// no network services and no inference APIs are used. Results are written to
// docs/mission38/evidence/benchmark-results.json (merged by fixture+variant).
//
// Usage:
//   node verification/mission38-benchmark.mjs --phase=accuracy
//   node verification/mission38-benchmark.mjs --phase=pages
//   node verification/mission38-benchmark.mjs --phase=all --baseline=/tmp/m38-baseline
// Variants: baseline,standard,high,standard_best (default baseline,standard,high).
// standard_best is a controlled model ablation: the current standard pipeline
// with the compressed best_int models instead of full models.
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {multiPagePdf} from './fixtures/synthetic-pdf.mjs';
import {DocumentStore} from '../engine/documents.js';
import {extractAcademicClaims} from '../engine/academic-parser.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(arg);
  return m ? [m[1], m[2] ?? 'true'] : [arg, 'true'];
}));
const PHASE = args.phase || 'all';
const BASELINE_ROOT = resolve(args.baseline || process.env.M38_BASELINE || '/tmp/m38-baseline');
const OUT = resolve(args.out || join(ROOT, 'docs/mission38/evidence/benchmark-results.json'));
const VARIANTS = String(args.variants || 'baseline,standard,high').split(',').map(s => s.trim()).filter(Boolean);
const LABELS = {
  baseline: 'Baseline (4bfdd76, best_int, fixed 1.3 scale)',
  standard: 'Mission 38 standard (300 DPI, full models, conservative preprocessing)',
  high: 'Mission 38 high accuracy (400 DPI target, extra PSM/orientation checks)',
  standard_best: 'Ablation: Mission 38 standard pipeline with compressed best_int models'
};

// ---------------------------------------------------------------------------
// Scoring helpers (Unicode-tolerant for Persian/Pashto OCR)
// ---------------------------------------------------------------------------
const mapDigits = value => String(value ?? '')
  .replace(/[\u06F0-\u06F9]/gu, ch => String(ch.codePointAt(0) - 0x06F0))
  .replace(/[\u0660-\u0669]/gu, ch => String(ch.codePointAt(0) - 0x0660));
const normalizeText = value => mapDigits(String(value ?? '').normalize('NFC'))
  .replace(/[\u064B-\u065F\u0640\u200C\u200D\u200E\u200F\u202A-\u202E]/gu, '')
  .replace(/\u064A/gu, '\u06CC').replace(/\u0643/gu, '\u06A9')
  .replace(/\u066B/gu, '.').replace(/\u066C/gu, '')
  .replace(/[\u00A0\u2000-\u200A]/gu, ' ')
  .replace(/\s+/gu, ' ').trim();

function levenshtein(a, b) {
  const left = Array.from(a), right = Array.from(b);
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;
  if (left.length < right.length) return levenshtein(b, a);
  let previous = new Array(right.length + 1);
  let current = new Array(right.length + 1);
  for (let j = 0; j <= right.length; j += 1) previous[j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    current[0] = i;
    const ca = left[i - 1];
    for (let j = 1; j <= right.length; j += 1) {
      const cost = ca === right[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    [previous, current] = [current, previous];
  }
  return previous[right.length];
}
function cer(reference, hypothesis) {
  const ref = normalizeText(reference), hyp = normalizeText(hypothesis);
  const refChars = Array.from(ref);
  if (!refChars.length) return {value: hyp.length ? 1 : 0, refChars: 0, edits: hyp.length};
  const edits = levenshtein(ref, hyp);
  return {value: edits / refChars.length, refChars: refChars.length, edits};
}
function wer(reference, hypothesis) {
  const ref = normalizeText(reference).split(' ').filter(Boolean);
  const hyp = normalizeText(hypothesis).split(' ').filter(Boolean);
  if (!ref.length) return {value: hyp.length ? 1 : 0, refWords: 0, edits: hyp.length};
  const edits = levenshteinArr(ref, hyp);
  return {value: edits / ref.length, refWords: ref.length, edits};
}
function levenshteinArr(a, b) {
  let previous = Array.from({length: b.length + 1}, (_, j) => j);
  let current = new Array(b.length + 1);
  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    [previous, current] = [current, previous];
  }
  return previous[b.length];
}
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function fieldAccuracy(text, fields = []) {
  const normalized = normalizeText(text);
  const missing = [];
  for (const field of fields) {
    const value = normalizeText(field);
    const pattern = new RegExp(`(^|[^0-9A-Za-z])${escapeRegExp(value)}($|[^0-9A-Za-z])`, 'u');
    if (!pattern.test(normalized)) missing.push(field);
  }
  return {matched: fields.length - missing.length, total: fields.length, accuracy: fields.length ? (fields.length - missing.length) / fields.length : 1, missing};
}
function orderPreserved(text, tokens = []) {
  if (!tokens.length) return null;
  const normalized = normalizeText(text);
  let last = -1;
  for (const token of tokens) {
    const index = normalized.indexOf(normalizeText(token));
    if (index < 0 || index <= last) return false;
    last = index;
  }
  return true;
}
function summarizeClaims(text) {
  const claims = extractAcademicClaims(String(text ?? '')).map(claim => ({field: claim.field, value: claim.value, uncertain: !!claim.uncertain, line: claim.sourceExcerpt ?? null}));
  return claims;
}

// ---------------------------------------------------------------------------
// Synthetic fixture definitions
// ---------------------------------------------------------------------------
const fonts = {
  'BenchLatin:400': readFileSync(join(ROOT, 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2')).toString('base64'),
  'BenchLatin:700': readFileSync(join(ROOT, 'node_modules/@fontsource/inter/files/inter-latin-700-normal.woff2')).toString('base64'),
  'BenchArabic:400': readFileSync(join(ROOT, 'node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2')).toString('base64'),
  'BenchArabic:700': readFileSync(join(ROOT, 'node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2')).toString('base64'),
  'BenchNaskh:400': readFileSync(join(ROOT, 'node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2')).toString('base64'),
  'BenchNaskh:700': readFileSync(join(ROOT, 'node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-700-normal.woff2')).toString('base64')
};

const fontLatin = (weight, px) => `${weight} ${Math.round(px)}px BenchLatin`;
const fontArabic = (weight, px) => `${weight} ${Math.round(px)}px BenchArabic`;
const fontNaskh = (weight, px) => `${weight} ${Math.round(px)}px BenchNaskh`;
const line = (text, x, y, font, extra = {}) => ({text, x: Math.round(x), y: Math.round(y), font, ...extra});

function transcriptContent(values = {}) {
  const v = {
    id: 'STU-2026-00184', degree: 'Bachelor of Science', gpa: '3.48', scale: '4.00', overall: '90',
    listening: '21', reading: '24', writing: '23', speaking: '22', date: '2026-07-15', credits: '132', ...values
  };
  return [
    'SYNTHETIC TRANSCRIPT ONLY - NOT A CERTIFICATE',
    'Kabul Synthetic University',
    'Office of the Registrar',
    `Student ID: ${v.id}`,
    'Program: Computer Science',
    `Degree: ${v.degree}`,
    `Cumulative GPA: ${v.gpa} / ${v.scale}`,
    `TOEFL iBT: overall=${v.overall}; listening=${v.listening}; reading=${v.reading}; writing=${v.writing}; speaking=${v.speaking}`,
    `Award Date: ${v.date}`,
    `Credits Earned: ${v.credits}; Credits Required: ${v.credits}`
  ];
}
function transcriptSpec(lines, {width = 1275, height = 1650, fontScale = 1, degrade = {}} = {}) {
  const s = (width / 1275) * fontScale;
  const xScale = width / 1275;
  const scaleY = height / 1650;
  const ys = [150, 235, 295, 400, 460, 540, 600, 690, 780, 840];
  const fontSpecs = [[700, 34], [700, 44], [400, 28], [400, 32], [400, 32], [400, 32], [400, 32], [400, 28], [400, 32], [400, 28]];
  return {
    width, height, paper: degrade.paper || '#faf9f5', color: degrade.color || '#111111', degrade,
    lines: [
      ...lines.map((text, index) => line(text, 95 * xScale, ys[index] * scaleY, fontLatin(fontSpecs[index][0], fontSpecs[index][1] * s))),
      line('This synthetic document is for OCR testing only.', 95 * xScale, 1480 * scaleY, fontLatin(400, 24 * s), {color: '#333333'})
    ]
  };
}

function faCertificateLines() {
  return [
    'سند موقت تحصیلی - نمونه آزمایشی',
    'دانشگاه نمونه کابل',
    'به این سند می‌گوید که',
    'نام: مریم نمونه',
    'شماره دانشجویی: 1405-0042',
    'مدرک تحصیلی: لیسانس',
    'معدل: 3.60/4.0',
    'تاریخ فراغت: 1405/04/12',
    'این سند فقط برای آزمایش است'
  ];
}
function psCertificateLines() {
  return [
    'د تحصیلي سند نمونه - یوازې د ازموینې لپاره',
    'نمونه پوهنتون کابل',
    'دې ته د لېسانس سند ورکوي',
    'نوم: زرغونه نمونه',
    'د زده کوونکي شپږنه: 1405-0077',
    'درجه تحصیلی: لېسانس',
    'د نمرو اوسط: 3.40/4.0',
    'د فراغت نېټه: 1405/05/20',
    'دا سند یوازې د ازموینې لپاره دی'
  ];
}
function rtlCertificateSpec(lines, {width = 1275, height = 1650, font = fontArabic, weight = 700, degrade = {}} = {}) {
  const sizes = [28, 32, 24, 27, 27, 32, 28, 28, 22];
  const ys = [150, 245, 330, 430, 510, 610, 690, 780, 1480];
  return {
    width, height, paper: degrade.paper || '#fbfaf6', color: degrade.color || '#111111', degrade,
    lines: lines.map((text, index) => line(text, width - 90, ys[index], font(weight, sizes[index]), {dir: 'rtl', align: 'right'}))
  };
}
const rtlLinesText = lines => lines.map(entry => typeof entry === 'string' ? entry : entry.text);
function tableSpec() {
  const rows = [
    ['CS-101', 'Introduction to Programming', '4', 'A'],
    ['MATH-201', 'Calculus II', '4', 'B+'],
    ['CS-240', 'Data Structures', '3', 'A-'],
    ['PHY-120', 'General Physics', '4', 'B'],
    ['ENG-110', 'Academic Writing', '3', 'A'],
    ['STAT-210', 'Applied Statistics', '3', 'A-']
  ];
  const lines = [
    line('SYNTHETIC ACADEMIC RECORD - NOT A CERTIFICATE', 95, 120, fontLatin(700, 32)),
    line('Kabul Synthetic University - Course Grades', 95, 178, fontLatin(400, 25)),
    line('Student ID: STU-2026-00291', 95, 245, fontLatin(400, 28)),
    line('Code', 85, 325, fontLatin(700, 24)), line('Course Title', 300, 325, fontLatin(700, 24)),
    line('Credits', 880, 325, fontLatin(700, 24)), line('Grade', 1040, 325, fontLatin(700, 24)),
    line('GPA: 3.62/4.0', 95, 830, fontLatin(700, 30))
  ];
  rows.forEach((row, index) => {
    const y = 390 + index * 58;
    lines.push(line(row[0], 85, y, fontLatin(400, 25)));
    lines.push(line(row[1], 300, y, fontLatin(400, 25)));
    lines.push(line(row[2], 890, y, fontLatin(400, 25)));
    lines.push(line(row[3], 1050, y, fontLatin(400, 25)));
  });
  lines.push(line('This synthetic document is for OCR testing only.', 95, 1480, fontLatin(400, 22), {color: '#333333'}));
  const reference = [
    'SYNTHETIC ACADEMIC RECORD - NOT A CERTIFICATE', 'Kabul Synthetic University - Course Grades', 'Student ID: STU-2026-00291',
    'Code Course Title Credits Grade', ...rows.map(row => row.join(' ')), 'GPA: 3.62/4.0',
    'This synthetic document is for OCR testing only.'
  ].join('\n');
  return {spec: {width: 1275, height: 1650, paper: '#faf9f5', color: '#111111', lines}, reference};
}
function languageTestSpec() {
  const lines = [
    'SYNTHETIC LANGUAGE TEST REPORT - NOT AN OFFICIAL SCORE',
    'International Synthetic Testing Board',
    'Test Taker: Amina Synthetic',
    'Candidate ID: LTR-2026-0457',
    'IELTS Academic: overall=7.0; listening=7.5; reading=6.5; writing=7.0; speaking=8.0',
    'Test Date: 2026-03-21',
    'Valid Until: 2028-03-20',
    'This synthetic document is for OCR testing only.'
  ];
  const ys = [150, 245, 350, 430, 530, 640, 720, 1480];
  const sizes = [32, 38, 31, 31, 27, 31, 31, 23];
  return {
    reference: lines.join('\n'),
    spec: {
      width: 1275, height: 1650, paper: '#faf9f5', color: '#111111', degrade: {grain: 5},
      lines: lines.map((text, index) => line(text, 95, ys[index], fontLatin(index === 0 || index === 1 ? 700 : 400, sizes[index])))
    }
  };
}
function bookletPageSpec(pageNumber, total, kind) {
  const width = 1000, height = 1294, s = width / 1275, sy = height / 1650;
  const degrade = {grain: 7};
  if (kind === 'b5' && pageNumber === 1) {
    degrade.grain = 10;
  }
  if (kind === 'b19') {
    if (pageNumber === 7) degrade.rotate = 2.2;
    if (pageNumber === 13) degrade.blur = 0.65;
  }
  const lines = [];
  const reference = [];
  const add = (text, x, y, font, extra = {}) => { lines.push(line(text, x * s, y * sy, font, extra)); reference.push(text); };
  if (pageNumber === 1) {
    if (kind === 'b5') {
      add('SYNTHETIC FIVE PAGE RECORD - NOT A CERTIFICATE', 95, 140, fontLatin(700, 32));
      add('Kabul Synthetic University', 95, 220, fontLatin(700, 40));
      add('Student ID: STU-2026-00505', 95, 340, fontLatin(400, 31));
      add('Degree: bachelor', 95, 410, fontLatin(400, 31));
      add('Cumulative GPA: 3.55 / 4.0', 95, 480, fontLatin(400, 31));
      add('This synthetic document is for OCR testing only.', 95, 1480, fontLatin(400, 23), {color: '#333333'});
    } else if (kind === 'b19') {
      add('SYNTHETIC NINETEEN PAGE ACADEMIC RECORD', 95, 130, fontLatin(700, 32));
      add('NOT A CERTIFICATE - OCR DEFECT SCENARIO', 95, 180, fontLatin(700, 25));
      add('Kabul Synthetic University', 95, 260, fontLatin(700, 40));
      add('Office of the Registrar', 95, 310, fontLatin(400, 26));
      add('Student ID: STU-2026-01919', 95, 410, fontLatin(400, 31));
      add('Degree: Bachelor of Science', 95, 480, fontLatin(400, 31));
      add('Cumulative GPA: 3.25 / 4.0', 95, 550, fontLatin(400, 31));
      add('This synthetic document is for OCR testing only.', 95, 1480, fontLatin(400, 23), {color: '#333333'});
    } else if (kind === 'b50') {
      add('SYNTHETIC FIFTY PAGE RECORD - NOT A CERTIFICATE', 95, 140, fontLatin(700, 32));
      add('Kabul Synthetic University', 95, 220, fontLatin(700, 40));
      add('Student ID: STU-2026-05050', 95, 340, fontLatin(400, 31));
      add('Degree: bachelor', 95, 410, fontLatin(400, 31));
      add('This synthetic document is for OCR testing only.', 95, 1480, fontLatin(400, 23), {color: '#333333'});
    }
  } else if (pageNumber === total) {
    if (kind === 'b5') {
      add('Award Date: 2026-06-30', 95, 300, fontLatin(700, 34));
      add('SYNTHETIC END OF RECORD', 95, 430, fontLatin(700, 30));
    } else if (kind === 'b19') {
      add('Award Date: 2026-07-15', 95, 300, fontLatin(700, 34));
      add('Credits Earned: 132; Credits Required: 132', 95, 380, fontLatin(400, 30));
      add('SYNTHETIC END OF RECORD', 95, 480, fontLatin(700, 30));
    } else if (kind === 'b50') {
      add('GPA: 3.50/4.0', 95, 300, fontLatin(700, 34));
      add('Award Date: 2026-08-01', 95, 380, fontLatin(400, 31));
      add('SYNTHETIC END OF RECORD', 95, 480, fontLatin(700, 30));
    }
  } else if (pageNumber <= 0 || pageNumber > total) {
    throw Error('Invalid booklet page');
  } else {
    add(`SYNTHETIC TRANSCRIPT PAGE ${pageNumber} OF ${total}`, 95, 160, fontLatin(700, 32));
    add(`Course Code: CS-${100 + pageNumber}`, 95, 290, fontLatin(400, 30));
    add(`Course Title: Synthetic Course ${pageNumber}`, 95, 370, fontLatin(400, 30));
    add('Credits: 3', 95, 450, fontLatin(400, 30));
    add(`Grade: A`, 95, 530, fontLatin(400, 30));
  }
  return {spec: {width, height, paper: '#faf9f5', color: '#111111', degrade: {type: 'image/jpeg', jpegQuality: 0.78, ...degrade}, lines}, reference: reference.join('\n')};
}

const fixtureDefs = [];
function addFixture(def) { fixtureDefs.push(def); }
const defaultTranscriptReference = [...transcriptContent(), 'This synthetic document is for OCR testing only.'].join('\n');

// --- Accuracy/category fixtures (phase: accuracy) ---
{
  const lines = transcriptContent();
  const transcriptReference = [...lines, 'This synthetic document is for OCR testing only.'].join('\n');
  addFixture({
    id: 'en_transcript_clear', phase: 'accuracy', category: 'transcript', language: 'eng', pages: 1, pdfKind: 'image',
    reference: transcriptReference, numericFields: ['STU-2026-00184', '3.48', '4.00', '90', '21', '24', '23', '22', '2026-07-15', '132'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.48}, {field: 'languageTest', test: 'TOEFL iBT', overall: 90}],
    spec: transcriptSpec(lines)
  });
  addFixture({
    id: 'en_transcript_blurry', phase: 'accuracy', category: 'transcript', language: 'eng', pages: 1, pdfKind: 'image',
    reference: transcriptReference, numericFields: ['STU-2026-00184', '3.48', '4.00', '90', '21', '24', '23', '22', '2026-07-15', '132'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.48}, {field: 'languageTest', test: 'TOEFL iBT', overall: 90}],
    spec: transcriptSpec(lines, {fontScale: 0.62, degrade: {blur: 1.35, grain: 8, jpegQuality: 0.64, color: '#3c3c3c', paper: '#dedbd0'}})
  });
  addFixture({
    id: 'en_transcript_rotated', phase: 'accuracy', category: 'transcript', language: 'eng', pages: 1, pdfKind: 'image',
    reference: transcriptReference, numericFields: ['STU-2026-00184', '3.48', '4.00', '90', '21', '24', '23', '22', '2026-07-15', '132'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.48}, {field: 'languageTest', test: 'TOEFL iBT', overall: 90}],
    spec: transcriptSpec(lines, {degrade: {rotate: 3.4, grain: 8, jpegQuality: 0.78}})
  });
  addFixture({
    id: 'en_transcript_lowres', phase: 'accuracy', category: 'transcript', language: 'eng', pages: 1, pdfKind: 'image',
    reference: transcriptReference, numericFields: ['STU-2026-00184', '3.48', '4.00', '90', '21', '24', '23', '22', '2026-07-15', '132'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.48}, {field: 'languageTest', test: 'TOEFL iBT', overall: 90}],
    spec: transcriptSpec(lines, {fontScale: 0.58, degrade: {grain: 4, jpegQuality: 0.78}})
  });
}
{
  const table = tableSpec();
  addFixture({
    id: 'en_table_transcript', phase: 'accuracy', category: 'transcript', language: 'eng', pages: 1, pdfKind: 'image',
    reference: table.reference, numericFields: ['STU-2026-00291', 'CS-101', 'MATH-201', 'CS-240', 'PHY-120', 'ENG-110', 'STAT-210', '3.62', '4.0'],
    orderTokens: ['CS-101', 'MATH-201', 'CS-240', 'PHY-120', 'ENG-110', 'STAT-210'],
    expectedClaims: [{field: 'gpa', value: 3.62}], spec: table.spec
  });
}
{
  const test = languageTestSpec();
  addFixture({
    id: 'en_language_test', phase: 'accuracy', category: 'language_test', language: 'eng', pages: 1, pdfKind: 'image',
    reference: test.reference, numericFields: ['LTR-2026-0457', '7.0', '7.5', '6.5', '8.0', '2026-03-21', '2028-03-20'],
    expectedClaims: [{field: 'languageTest', test: 'IELTS Academic', overall: 7.0}], spec: test.spec
  });
}
{
  const faLines = faCertificateLines();
  addFixture({
    id: 'fa_certificate_clear', phase: 'accuracy', category: 'certificate', language: 'fas', pages: 1, pdfKind: 'image',
    reference: rtlLinesText(faLines).join('\n'), numericFields: ['1405-0042', '3.60', '4.0', '1405/04/12'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.6}],
    spec: rtlCertificateSpec(faLines, {font: fontNaskh, weight: 700})
  });
  const psLines = psCertificateLines();
  addFixture({
    id: 'ps_certificate_clear', phase: 'accuracy', category: 'certificate', language: 'pus', pages: 1, pdfKind: 'image',
    reference: rtlLinesText(psLines).join('\n'), numericFields: ['1405-0077', '3.40', '4.0', '1405/05/20'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.4}],
    spec: rtlCertificateSpec(psLines, {font: fontNaskh, weight: 700})
  });
}
{
  // Poor embedded text layer over a readable scan: baseline trusts the layer;
  // Mission 38 detects it as incomplete and retries OCR locally.
  const lines = transcriptContent();
  addFixture({
    id: 'en_poor_text_layer', phase: 'accuracy', category: 'mixed_text_layer', language: 'eng', pages: 1, pdfKind: 'poor_text_layer',
    reference: defaultTranscriptReference, numericFields: ['STU-2026-00184', '3.48', '4.00', '90', '2026-07-15'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.48}],
    spec: transcriptSpec(lines), embeddedText: ['Pge 1 - 5ynthetic trancript']
  });
}
{
  // Two-page conflicting degree record (server-side duplicate field conflict).
  const pageA = ['SYNTHETIC RECORD PAGE 1 - NOT A CERTIFICATE', 'Kabul Synthetic University', 'Student ID: STU-2026-03301', 'Degree: Bachelor of Science', 'GPA: 3.20/4.0'];
  const pageB = ['SYNTHETIC RECORD PAGE 2 - NOT A CERTIFICATE', 'Kabul Synthetic University', 'Student ID: STU-2026-03301', 'Degree: Master of Science', 'Cumulative GPA: 3.70 / 4.0'];
  const buildPage = (lines, rotate) => ({
    width: 1275, height: 1650, paper: '#faf9f5', color: '#111111', degrade: {grain: 8, rotate, jpegQuality: 0.8},
    lines: lines.map((text, index) => line(text, 95, 180 + index * 110, fontLatin(index === 0 ? 700 : 400, index === 0 ? 34 : 32)))
  });
  addFixture({
    id: 'en_conflict_two_pages', phase: 'accuracy', category: 'conflict', language: 'eng', pages: 2, pdfKind: 'pages',
    reference: [...pageA, ...pageB].join('\n'),
    numericFields: ['STU-2026-03301', '3.20', '4.0', '3.70'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'degree', value: 'master'}, {field: 'gpa', value: 3.2}, {field: 'gpa', value: 3.7}],
    expectConflict: true,
    specs: [buildPage(pageA, 0), buildPage(pageB, 2.4)]
  });
}
{
  // Mixed selectable/scanned PDF: selectable page 1, scanned page 2, selectable page 3.
  const p1 = ['SYNTHETIC MIXED PDF PAGE ONE - NOT A CERTIFICATE', 'Kabul Synthetic University', 'Student ID: STU-2026-04001', 'Degree: bachelor'];
  const p2Lines = ['SYNTHETIC MIXED PDF PAGE TWO - SCANNED', 'IELTS Academic: overall=6.5; listening=6.5; reading=6.0; writing=6.5; speaking=7.0', 'Test Date: 2026-04-12'];
  const p3 = ['SYNTHETIC MIXED PDF PAGE THREE - TEXT LAYER', 'GPA: 3.10/4.0', 'Award Date: 2026-07-30'];
  addFixture({
    id: 'mixed_three_page', phase: 'accuracy', category: 'mixed_pdf', language: 'eng', pages: 3, pdfKind: 'mixed',
    reference: [...p1, ...p2Lines, ...p3].join('\n'),
    numericFields: ['STU-2026-04001', '6.5', '6.0', '7.0', '2026-04-12', '3.10', '4.0', '2026-07-30'],
    expectedClaims: [{field: 'degree', value: 'bachelor'}, {field: 'languageTest', test: 'IELTS Academic', overall: 6.5}, {field: 'gpa', value: 3.1}],
    textPages: [p1, p3], scannedSpec: {
      width: 1275, height: 1650, paper: '#faf9f5', color: '#111111', degrade: {grain: 8, rotate: 2.0, jpegQuality: 0.8},
      lines: p2Lines.map((text, index) => line(text, 95, 220 + index * 110, fontLatin(index === 0 ? 700 : 400, index === 0 ? 34 : 29)))
    }
  });
}

// --- Page-count booklets (phase: pages) ---
for (const [kind, total, fields, claims] of [
  ['b5', 5, ['STU-2026-00505', '3.55', '4.0', '2026-06-30'], [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.55}]],
  ['b19', 19, ['STU-2026-01919', '3.25', '4.0', '2026-07-15', '132'], [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.25}]],
  ['b50', 50, ['STU-2026-05050', '3.50', '4.0', '2026-08-01'], [{field: 'degree', value: 'bachelor'}, {field: 'gpa', value: 3.5}]]
]) {
  const pageDefs = Array.from({length: total}, (_, index) => bookletPageSpec(index + 1, total, kind));
  addFixture({
    id: `booklet_${total}_pages`, phase: 'pages', category: 'booklet', language: 'eng', pages: total, pdfKind: 'pages',
    reference: pageDefs.map(page => page.reference).join('\n'), numericFields: fields,
    expectedClaims: claims, specs: pageDefs.map(page => page.spec), includeText: false
  });
}

// ---------------------------------------------------------------------------
// Browser orchestration
// ---------------------------------------------------------------------------
async function startServer(root, {modelSet = null} = {}) {
  // For the controlled model ablation, serve the compressed best_int assets
  // from node_modules on the same current source/pipeline server. Everything
  // except the traineddata files stays identical to the standard variant.
  const modelOverride = modelSet ? {
    name: 'm38-model-ablation',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = /^\/ocr\/lang\/(eng|fas|pus)\.traineddata\.gz(?:\?.*)?$/.exec(req.url || '');
        if (!match) return next();
        try {
          const file = join(root, 'node_modules/@tesseract.js-data', match[1], modelSet, `${match[1]}.traineddata.gz`);
          const body = readFileSync(file);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/gzip');
          res.setHeader('Content-Length', String(body.length));
          res.setHeader('Cache-Control', 'no-store');
          res.end(body);
        } catch (error) { next(error); }
      });
    }
  } : null;
  const server = await createServer({
    root, configFile: false, logLevel: 'error', plugins: modelOverride ? [modelOverride] : [],
    server: {host: '127.0.0.1', port: 0, hmr: false, ws: false}
  });
  await server.listen();
  return {server, origin: `http://127.0.0.1:${server.httpServer.address().port}`};
}

const pageHelpers = `
window.__renderSpecs = async specs => {
  const toBase64 = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const results = [];
  for (const spec of specs) {
    const width = spec.width, height = spec.height;
    const base = document.createElement('canvas'); base.width = width; base.height = height;
    const g = base.getContext('2d');
    g.fillStyle = spec.paper || '#faf9f5'; g.fillRect(0, 0, width, height);
    for (const item of spec.lines || []) {
      g.save();
      g.font = item.font; g.fillStyle = item.color || spec.color || '#111111';
      g.direction = item.dir || 'ltr'; g.textAlign = item.align || 'left'; g.textBaseline = 'alphabetic';
      if (item.rotate) { g.translate(item.x, item.y); g.rotate(item.rotate * Math.PI / 180); g.fillText(item.text, 0, 0); }
      else g.fillText(item.text, item.x, item.y);
      g.restore();
    }
    let out = base;
    const d = spec.degrade || {};
    if (d.blur) {
      const blurred = document.createElement('canvas'); blurred.width = width; blurred.height = height;
      const b = blurred.getContext('2d'); b.fillStyle = spec.paper || '#faf9f5'; b.fillRect(0, 0, width, height);
      b.filter = 'blur(' + d.blur + 'px)'; b.drawImage(base, 0, 0); out = blurred;
    }
    if (d.rotate) {
      const rotated = document.createElement('canvas'); rotated.width = width; rotated.height = height;
      const r = rotated.getContext('2d'); r.fillStyle = spec.paper || '#faf9f5'; r.fillRect(0, 0, width, height);
      r.translate(width / 2, height / 2); r.rotate(d.rotate * Math.PI / 180); r.drawImage(out, -width / 2, -height / 2); out = rotated;
    }
    if (d.grain || d.speckles) {
      const ctx2 = out.getContext('2d');
      const image = ctx2.getImageData(0, 0, width, height);
      const data = image.data;
      let seed = 0x5eed1234 ^ (width * 31 + height);
      const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const grain = d.grain || 0;
      if (grain) {
        for (let i = 0; i < data.length; i += 4) {
          const delta = Math.round((random() * 2 - 1) * grain);
          data[i] = Math.max(0, Math.min(255, data[i] + delta));
          data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + delta));
          data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + delta));
        }
      }
      ctx2.putImageData(image, 0, 0);
      if (d.speckles) {
        for (let i = 0; i < d.speckles; i++) {
          const shade = 150 + Math.floor(random() * 100);
          ctx2.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
          ctx2.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 2);
        }
      }
    }
    const type = d.type || 'image/jpeg';
    const quality = d.jpegQuality ?? 0.85;
    const blob = await new Promise(resolve => out.toBlob(resolve, type, quality));
    results.push({base64: await toBase64(blob), width: out.width, height: out.height, mime: type});
  }
  return results;
};
window.__m38Extract = async ({base64, name, mime, lang, mode, pages, includeText}) => {
  const module = await import('/src/document-extraction.js');
  const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
  const file = new File([bytes], name, {type: mime});
  const memory = performance.memory;
  let peakHeap = memory ? memory.usedJSHeapSize : null;
  const timer = setInterval(() => { if (performance.memory) peakHeap = Math.max(peakHeap, performance.memory.usedJSHeapSize); }, 20);
  const started = performance.now();
  try {
    const out = await module.extractDocumentText(file, {ocrLanguage: lang, mode, pages});
    const durationMs = performance.now() - started;
    const review = out.review && Array.isArray(out.review.pages) ? {
      pageCount: out.review.pageCount,
      pages: out.review.pages.map(page => ({
        page: page.page, method: page.method, confidence: page.confidence,
        status: page.status, warnings: page.warnings || [], preprocessing: page.preprocessing || [],
        orientationDegrees: page.orientationDegrees || 0,
        pageType: page.pageType || null, chosenPsm: page.chosenPsm || null,
        attempts: (page.attempts || []).map(item => ({psm: item.psm, confidence: item.confidence ?? null, chars: item.chars ?? null})),
        lowConfidenceLines: (page.lowConfidenceLines || []).length,
        hasPreview: typeof page.preview === 'string' && /^data:image\\/(jpeg|png);base64,/.test(page.preview),
        previewBytes: typeof page.preview === 'string' ? page.preview.length : 0
      }))
    } : null;
    return {
      ok: true, durationMs, text: includeText === false ? null : out.text, textLength: out.text.length,
      method: out.method, pageProvenance: out.pageProvenance || null, review,
      peakJsHeapBytes: peakHeap, memorySupported: !!memory
    };
  } catch (error) {
    return {ok: false, durationMs: performance.now() - started, errorCode: error?.code || String(error?.message || error), peakJsHeapBytes: peakHeap, memorySupported: !!memory};
  } finally { clearInterval(timer); }
};
`;

async function openVariantPage(browser, origin, {debug = false} = {}) {
  const context = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await context.newPage();
  if (debug) {
    page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') console.log('[browser]', message.type(), message.text().slice(0, 240)); });
    page.on('pageerror', error => console.log('[browser pageerror]', String(error).slice(0, 400)));
  }
  await page.route(origin + '/', route => route.fulfill({contentType: 'text/html', body: '<!doctype html><html><body><canvas id="c"></canvas></body></html>'}));
  await page.goto(origin + '/');
  await page.evaluate(pageHelpers);
  return {context, page};
}

function readRssKiB(pid) {
  if (!pid) return null;
  try {
    const status = readFileSync(`/proc/${pid}/status`, 'utf8');
    const match = /VmRSS:\s+(\d+)\s+kB/.exec(status);
    return match ? Number(match[1]) : null;
  } catch { return null; }
}

function createStore(dbFile, StoreClass = DocumentStore) {
  const dir = mkdtempSync(join(tmpdir(), 'bursyar-m38-bench-'));
  const file = dbFile ? join(dir, dbFile) : join(dir, 'docs.db');
  const store = new StoreClass(file);
  return {store, cleanup: () => { try { store.close?.(); } catch {} }};
}

function evaluateFixtureResult(def, variant, outcome, rawPage, serverCheck) {
  const text = outcome.text ?? '';
  const ref = def.reference;
  const claims = summarizeClaims(text);
  const expectedClaims = def.expectedClaims || [];
  let claimsMatched = 0;
  for (const expected of expectedClaims) {
    const found = claims.some(claim => {
      if (claim.field !== expected.field) return false;
      if (expected.field === 'degree') return claim.value === expected.value;
      if (expected.field === 'gpa') return claim.value && claim.value.gpa === expected.value;
      if (expected.field === 'languageTest') return claim.value && claim.value.test === expected.test && claim.value.overall === expected.overall;
      return true;
    });
    if (found) claimsMatched += 1;
  }
  const detail = {
    cer: cer(ref, text), wer: wer(ref, text),
    numericFields: fieldAccuracy(text, def.numericFields || []),
    orderPreserved: orderPreserved(text, def.orderTokens || []),
    claims: {
      found: claims.map(claim => ({field: claim.field, value: claim.value, uncertain: claim.uncertain})),
      expected: expectedClaims.length, matched: claimsMatched,
      accuracy: expectedClaims.length ? claimsMatched / expectedClaims.length : 1
    },
    server: serverCheck,
    review: outcome.review ? {
      pagesWithPreview: outcome.review.pages.filter(page => page.hasPreview).length,
      pages: outcome.review.pages.map(page => ({page: page.page, method: page.method, confidence: page.confidence, status: page.status, warnings: page.warnings, preprocessing: page.preprocessing, orientationDegrees: page.orientationDegrees, pageType: page.pageType || null, chosenPsm: page.chosenPsm || null, attempts: page.attempts || [], lowConfidenceLines: page.lowConfidenceLines, hasPreview: page.hasPreview, previewBytes: page.previewBytes}))
    } : null
  };
  if (def.expectConflict) detail.conflictDetected = serverCheck?.consistency === 'discrepancy_requires_review';
  return {
    variant, fixture: def.id, phase: def.phase, category: def.category, language: def.language, pages: def.pages,
    ok: outcome.ok, errorCode: outcome.ok ? null : outcome.errorCode, method: outcome.method || null,
    durationMs: Math.round(outcome.durationMs), wallMs: rawPage.wallMs,
    peakJsHeapMiB: outcome.peakJsHeapBytes != null ? +(outcome.peakJsHeapBytes / 1048576).toFixed(2) : null,
    peakRssMiB: rawPage.peakRssKiB != null ? +(rawPage.peakRssKiB / 1024).toFixed(2) : null,
    rssStartMiB: rawPage.startRssKiB != null ? +(rawPage.startRssKiB / 1024).toFixed(2) : null,
    memorySource: {jsHeap: outcome.memorySupported ? 'performance.memory (precise)' : 'unavailable', rss: rawPage.peakRssKiB != null ? `renderer pid ${rawPage.rendererPid} VmRSS sampled` : 'unavailable'},
    metrics: detail, ...(def.includeText === false ? {} : {outputText: text})
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
const ONLY = args.only ? String(args.only).split(',').map(value => value.trim()).filter(Boolean) : null;
const selectedDefs = fixtureDefs.filter(def => (PHASE === 'all' || def.phase === PHASE) && (!ONLY || ONLY.includes(def.id)));
if (!selectedDefs.length) { console.error('No fixtures selected for phase', PHASE); process.exit(2); }
if (VARIANTS.includes('baseline') && !existsSync(join(BASELINE_ROOT, 'src/document-extraction.js'))) {
  console.error(`Baseline worktree not found at ${BASELINE_ROOT}. Create it with: git worktree add --detach ${BASELINE_ROOT} 4bfdd76 && ln -s "$PWD/node_modules" ${BASELINE_ROOT}/node_modules && (cd ${BASELINE_ROOT} && node scripts/prepare-ocr-assets.mjs)`);
  process.exit(2);
}

const servers = {
  current: await startServer(ROOT),
  ...(VARIANTS.includes('baseline') ? {baseline: await startServer(BASELINE_ROOT)} : {}),
  ...(VARIANTS.includes('standard_best') ? {best: await startServer(ROOT, {modelSet: '4.0.0_best_int'})} : {})
};
console.log(`[m38-benchmark] phase=${PHASE} fixtures=${selectedDefs.length} variants=${VARIANTS.join(',')} baselineServer=${servers.baseline ? BASELINE_ROOT : 'none'} modelAblationServer=${servers.best ? 'node_modules/@tesseract.js-data/*/4.0.0_best_int' : 'none'}`);

let fixturesBuilt;
try {
  // Render all fixture images once with the shared fonts and build PDFs.
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
  try {
    const {page} = await openVariantPage(browser, servers.current.origin);
    const fontInfo = await page.evaluate(async fontEntries => {
      const status = {};
      for (const [key, b64] of Object.entries(fontEntries)) {
        const [family, weight] = key.split(':');
        const binary = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
        try {
          const face = new FontFace(family, binary.buffer, {weight});
          await face.load(); document.fonts.add(face); status[key] = true;
        } catch (error) { status[key] = String(error && error.message || error); }
      }
      return status;
    }, fonts);
    console.log('[m38-benchmark] fonts', JSON.stringify(fontInfo));
    for (const def of selectedDefs) {
      let result = [];
      if (def.spec) result = await page.evaluate(specs => window.__renderSpecs(specs), [def.spec]);
      else if (def.specs) result = await page.evaluate(specs => window.__renderSpecs(specs), def.specs);
      else if (def.scannedSpec) result = await page.evaluate(specs => window.__renderSpecs(specs), [def.scannedSpec]);
      if (def.pdfKind === 'image') {
        const image = result[0];
        def.pdf = multiPagePdf([{image: {bytes: Buffer.from(image.base64, 'base64'), width: image.width, height: image.height}, rect: {x: 0, y: 0, width: 612, height: 792}}]);
        def.mime = 'application/pdf'; def.fileName = `${def.id}.pdf`;
      } else if (def.pdfKind === 'poor_text_layer') {
        const image = result[0];
        def.pdf = multiPagePdf([{lines: def.embeddedText, image: {bytes: Buffer.from(image.base64, 'base64'), width: image.width, height: image.height}, rect: {x: 0, y: 0, width: 612, height: 792}, invisibleText: true}]);
        def.mime = 'application/pdf'; def.fileName = `${def.id}.pdf`;
      } else if (def.pdfKind === 'pages') {
        const pages = result.map(image => ({image: {bytes: Buffer.from(image.base64, 'base64'), width: image.width, height: image.height}, rect: {x: 0, y: 0, width: 612, height: 792}}));
        def.pdf = multiPagePdf(pages);
        def.mime = 'application/pdf'; def.fileName = `${def.id}.pdf`;
      } else if (def.pdfKind === 'mixed') {
        const image = result[0];
        const middle = {image: {bytes: Buffer.from(image.base64, 'base64'), width: image.width, height: image.height}, rect: {x: 0, y: 0, width: 612, height: 792}};
        def.pdf = multiPagePdf([def.textPages[0], middle, def.textPages[1]]);
        def.mime = 'application/pdf'; def.fileName = `${def.id}.pdf`;
      }
      if (!def.pdf || !def.pdf.length) throw Error(`Fixture ${def.id} did not produce a PDF`);
      if (args.dumpDir) {
        mkdirSync(args.dumpDir, {recursive: true});
        writeFileSync(join(args.dumpDir, `${def.id}.pdf`), def.pdf);
        const imgs = Array.isArray(result) ? result : [];
        imgs.forEach((item, index) => {
          const extension = item.mime === 'image/png' ? 'png' : 'jpg';
          writeFileSync(join(args.dumpDir, `${def.id}-page${index + 1}.${extension}`), Buffer.from(item.base64, 'base64'));
        });
      }
      console.log(`[m38-benchmark] fixture ${def.id} pages=${def.pages} pdfBytes=${def.pdf.length}`);
    }
  } finally { await browser.close(); }
  fixturesBuilt = selectedDefs;
  if (args.dumpOnly) {
    console.log('[m38-benchmark] dumpOnly complete');
    await servers.current.server.close();
    if (servers.baseline) await servers.baseline.server.close();
    if (servers.best) await servers.best.server.close();
    process.exit(0);
  }

  const {store, cleanup} = createStore();
  // Use each revision's own server parser for the upload/claim-conflict check so
  // the benchmark measures before/after parser behaviour, not only OCR text.
  let baselineStoreHandle = null;
  if (VARIANTS.includes('baseline') && existsSync(join(BASELINE_ROOT, 'engine/documents.js'))) {
    try {
      const baselineDocuments = await import(pathToFileURL(join(BASELINE_ROOT, 'engine/documents.js')).href);
      baselineStoreHandle = createStore('baseline-docs.db', baselineDocuments.DocumentStore);
    } catch (error) { console.log('[m38-benchmark] baseline store unavailable', String(error?.message || error)); }
  }
  let merged = {meta: {}, runs: {}};
  if (existsSync(OUT)) {
    try {
      const existing = JSON.parse(readFileSync(OUT, 'utf8'));
      if (existing && typeof existing === 'object') merged = {meta: existing.meta || {}, runs: existing.runs || {}};
    } catch {}
  }
  merged.meta = {
    mission: 'Mission 38',
    baselineCommit: '4bfdd761c0202d7e303b0feface4032357cce73b',
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version, platform: `${process.platform} ${process.arch}`,
      chromium: (() => { try { return readFileSync(join(ROOT, 'node_modules/playwright-core/browsers.json'), 'utf8').match(/"revision":\s*"(\d+)"/)?.[1] ?? 'unknown'; } catch { return 'unknown'; } })()
    },
    labels: LABELS,
    method: 'Synthetic browser-rendered academic documents; local Tesseract.js OCR in Chromium; CER/WER use Levenshtein after light Unicode/digit normalization; peak JS heap from performance.memory (--enable-precise-memory-info); peak renderer RSS sampled from /proc/<renderer-pid>/status during extraction. standard_best is a controlled model ablation on identical current source/pipeline/rasterization/retries, differing only by serving compressed best_int traineddata assets.',
    ...merged.meta
  };
  const phases = new Set(Array.isArray(merged.meta.phases) ? merged.meta.phases : []);
  phases.add(PHASE); merged.meta.phases = [...phases];

  try {
    for (const variant of VARIANTS) {
      if (variant === 'high' && !VARIANTS.includes('standard')) { /* still allowed */ }
      if (variant === 'baseline' && !servers.baseline) continue;
      const origin = variant === 'baseline' ? servers.baseline.origin : variant === 'standard_best' ? servers.best.origin : servers.current.origin;
      const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-precise-memory-info']});
      let rendererPid = null;
      try {
        const {page} = await openVariantPage(browser, origin, {debug: !!args.debug});
        try {
          const cdp = await browser.newBrowserCDPSession();
          const info = await cdp.send('SystemInfo.getProcessInfo');
          const processList = info.processInfo || info.processes || [];
          const renderers = processList.filter(processInfo => processInfo.type === 'renderer').sort((a, b) => b.id - a.id);
          rendererPid = renderers[0]?.id ?? null;
          if (args.debug) console.log('[m38-benchmark] processInfo', JSON.stringify(processList));
        } catch (error) { if (args.debug) console.log('[m38-benchmark] processInfo error', String(error)); }
        console.log(`[m38-benchmark] variant=${variant} rendererPid=${rendererPid}`);
        for (const def of fixturesBuilt) {
          const startRssKiB = readRssKiB(rendererPid);
          let peakRssKiB = startRssKiB;
          const sample = () => { const value = readRssKiB(rendererPid); if (value != null) peakRssKiB = Math.max(peakRssKiB ?? 0, value); };
          const timer = setInterval(sample, 35);
          const mode = variant === 'high' ? 'high' : 'standard';
          const started = Date.now();
          let outcome;
          try {
            outcome = await page.evaluate(params => window.__m38Extract(params), {
              base64: def.pdf.toString('base64'), name: def.fileName, mime: def.mime,
              lang: def.language, mode, pages: undefined, includeText: true
            });
          } catch (error) {
            outcome = {ok: false, durationMs: 0, errorCode: `evaluate:${String(error?.message || error).slice(0, 160)}`};
          } finally { clearInterval(timer); sample(); }
          const wallMs = Date.now() - started;
          let serverCheck = null;
          if (outcome.ok) {
            const text = outcome.text ?? '';
            try {
              const uploadStore = variant === 'baseline' && baselineStoreHandle ? baselineStoreHandle.store : store;
              const record = uploadStore.upload(`m38-${def.id}-${variant}`, {
                consent: true, mime: 'text/plain', text,
                extractionMethod: outcome.method === 'local_pdf_text_or_ocr' ? 'local_pdf_text_or_ocr' : outcome.method === 'local_image_ocr' ? 'local_image_ocr' : 'utf8_text',
                pageProvenance: outcome.pageProvenance || undefined
              });
              serverCheck = {
                ok: true, consistency: record.consistency,
                pendingCount: record.pending.length,
                pendingFields: record.pending.map(claim => claim.field),
                pendingUncertain: record.pending.filter(claim => claim.uncertain === true).map(claim => claim.field),
                pageMapped: record.pending.every(claim => Number.isInteger(claim.sourcePage)),
                sourcePages: record.pending.map(claim => claim.sourcePage)
              };
            } catch (error) {
              serverCheck = {ok: false, code: error?.code || String(error?.message || error)};
            }
          }
          const fullOutcome = outcome.ok ? outcome : {...outcome, text: null, method: null, pageProvenance: null, review: null};
          const record = evaluateFixtureResult(def, variant, fullOutcome, {wallMs, peakRssKiB, startRssKiB, rendererPid}, serverCheck);
          merged.runs[`${variant}::${def.id}`] = record;
          const m = record.metrics;
          console.log(`[m38-benchmark] ${variant} ${def.id} ok=${record.ok}${record.errorCode ? `(${record.errorCode})` : ''} CER=${(m.cer.value * 100).toFixed(2)}% WER=${(m.wer.value * 100).toFixed(2)}% num=${m.numericFields.matched}/${m.numericFields.total} parser=${m.claims.matched}/${m.claims.expected} serverPending=${serverCheck?.pendingCount ?? 'n/a'}${record.metrics.conflictDetected != null ? ` conflict=${m.conflictDetected}` : ''} time=${(record.durationMs / 1000).toFixed(1)}s rss=${record.peakRssMiB ?? 'n/a'}MiB heap=${record.peakJsHeapMiB ?? 'n/a'}MiB`);
        }
      } finally { await browser.close(); }
    }
  } finally { cleanup(); baselineStoreHandle?.cleanup(); }

  mkdirSync(dirname(OUT), {recursive: true});
  writeFileSync(OUT, JSON.stringify(merged, null, 2) + '\n');
  console.log(`[m38-benchmark] wrote ${OUT} (${Object.keys(merged.runs).length} runs)`);
} finally {
  await servers.current.server.close();
  if (servers.baseline) await servers.baseline.server.close();
  if (servers.best) await servers.best.server.close();
}
