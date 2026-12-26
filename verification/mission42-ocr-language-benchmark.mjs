// Mission 42 before/after OCR language benchmark.
// "Before" reproduces the old UI-language model map (en -> eng, fa -> fas,
// ps -> pus). "After" uses the default auto mode that loads the three compact
// models together and classifies the recognised document text. Every run uses
// the real browser extractor, real PDF.js/Tesseract assets and synthetic
// fixtures only. No network or inference is used.
// Run: node verification/mission42-ocr-language-benchmark.mjs [--out=path]
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {faCertificateLines, psCertificateLines, normalizeText} from './mission38-benchmark-lib.mjs';

const outArg = process.argv.find(argument => argument.startsWith('--out='));
const outFile = outArg ? outArg.slice('--out='.length) : 'docs/mission42/evidence/ocr-language-benchmark.json';
const BASELINE = '4e03bf39876e2b00b8dbac585ce033dedb3f953a';
const BEFORE_MODEL = {en: 'eng', fa: 'fas', ps: 'pus'};
const documents = {
  'en-transcript': {
    lines: [
      'SYNTHETIC ACADEMIC TRANSCRIPT', 'Kabul Synthetic University', 'Student Name: Synthetic Sample',
      'Degree: Bachelor of Science', 'Cumulative GPA: 3.48 / 4.00', 'Award Date: 2026-07-15',
      'Program: Computer Science', 'This is a synthetic test document'
    ].map(value => ({value, rtl: false})),
    languages: ['eng'],
    fields: [
      ['institution', /kabul synthetic university/i],
      ['degree', /bachelor of science/i],
      ['gpa', /3\.48\s*\/\s*4\.0/],
      ['award date', /2026-07-15/]
    ]
  },
  'en-certificate': {
    lines: [
      'SYNTHETIC DEGREE CERTIFICATE', 'Kabul Synthetic University', 'This certifies the award of the degree',
      'Degree: Bachelor of Science', 'Cumulative GPA: 3.48 / 4.00', 'Award Date: 2026-07-15',
      'Issued for software testing only'
    ].map(value => ({value, rtl: false})),
    languages: ['eng'],
    fields: [
      ['institution', /kabul synthetic university/i],
      ['degree', /bachelor of science/i],
      ['gpa', /3\.48\s*\/\s*4\.0/],
      ['award date', /2026-07-15/]
    ]
  },
  'fa-document': {
    lines: faCertificateLines().filter(line => !line.includes('1405-0042')).map(value => ({value, rtl: true})),
    languages: ['fas'],
    fields: [
      ['university', /دانشگاه/],
      ['record', /مدرک/],
      ['degree', /لیسانس/],
      ['gpa label', /معدل/],
      ['gpa value', /3\.60/],
      ['date year', /1405/]
    ]
  },
  'ps-document': {
    lines: psCertificateLines().filter(line => !line.includes('1405-0077')).map(value => ({value, rtl: true})),
    languages: ['pus'],
    fields: [
      ['university', /پوهنتون/],
      ['degree', /ل[ېيی]سانس/],
      ['gpa label', /اوسط/],
      ['gpa value', /3\.40/],
      ['date year', /1405/]
    ]
  },
  'mixed-document': {
    lines: [
      {value: 'Kabul Synthetic University', rtl: false},
      {value: 'Degree: Bachelor of Science', rtl: false},
      {value: 'Cumulative GPA: 3.48 / 4.00', rtl: false},
      ...faCertificateLines().filter(line => /دانشگاه|مدرک|معدل/.test(line) && !line.includes('1405-0042')).map(value => ({value, rtl: true}))
    ],
    languages: ['eng', 'fas'],
    fields: [
      ['institution', /kabul synthetic university/i],
      ['degree', /bachelor of science/i],
      ['gpa', /3\.48\s*\/\s*4\.0/],
      ['university', /دانشگاه/],
      ['record', /مدرک/],
      ['local degree', /لیسانس/]
    ]
  }
};

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const results = [];

try {
  const context = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await context.newPage();
  await page.route('**/src/auth.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};}export async function getInferenceToken(){return null;}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability(){return {authenticated:false,enrolled:false,enrollment:null};}'
  }));
  await page.route('**/api/**', route => route.fulfill({status: 401, contentType: 'application/json', body: JSON.stringify({error: 'Sign in required', code: 'signInRequired'})}));
  await page.goto(origin);
  await page.waitForSelector('.site', {timeout: 20000});
  await page.evaluate(async fixtures => {
    await document.fonts.load('700 46px "Noto Naskh Arabic"', fixtures['fa-document'].lines.filter(item => item.rtl).map(item => item.value).join(' '));
    const draw = list => {
      const canvas = document.createElement('canvas');
      canvas.width = 1275; canvas.height = 1650;
      const g = canvas.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#111111';
      list.forEach((item, index) => {
        const y = 200 + index * 88;
        if (item.rtl) {
          g.font = '700 46px "Noto Naskh Arabic", sans-serif';
          g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(item.value, canvas.width - 120, y);
        } else {
          g.font = '36px sans-serif';
          g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(item.value, 120, y);
        }
      });
      return [...new TextEncoder().encode(canvas.toDataURL('image/jpeg', 0.9).split(',')[1])];
    };
    // Store base64 strings so each run decodes the exact same fixture image.
    window.__m42Fixtures = {};
    for (const [name, fixture] of Object.entries(fixtures)) {
      const bytes = draw(fixture.lines);
      window.__m42Fixtures[name] = new TextDecoder().decode(new Uint8Array(bytes));
    }
    const probe = document.createElement('canvas');
    probe.width = 1; probe.height = 1;
    return probe.toDataURL('image/png').slice(0, 22);
  }, Object.fromEntries(Object.entries(documents).map(([name, doc]) => [name, {lines: doc.lines}])))
    .then(dataUrlPrefix => { if (!dataUrlPrefix.startsWith('data:image/png')) throw Error('canvas unavailable'); });

  const runOne = async (documentName, uiLanguage, phase, language) => {
    const started = Date.now();
    const raw = await page.evaluate(async ({name, language}) => {
      const base64 = window.__m42Fixtures[name];
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      const module = await import('/src/document-extraction.js');
      const file = new File([bytes], `${name}.jpg`, {type: 'image/jpeg'});
      try {
        const result = await module.extractDocumentText(file, {ocrLanguage: language, mode: 'standard', lowMemory: false});
        const page = result.review?.pages?.[0] ?? null;
        return {
          text: result.text,
          method: result.method,
          confidence: page?.confidence ?? null,
          detection: page?.languageDetection ?? null,
          warnings: result.review?.warnings ?? [],
          pageStatus: page?.status ?? null
        };
      } catch (error) {
        return {error: error?.code || 'extraction_failed', text: '', method: null, confidence: null, detection: null, warnings: [], pageStatus: null};
      }
    }, {name: documentName, language});
    const fixture = documents[documentName];
    const normalized = normalizeText(raw.text);
    const fields = fixture.fields.map(([id, pattern]) => ({id, matched: pattern.test(normalized)}));
    const matchedFields = fields.filter(field => field.matched).map(field => field.id);
    const detection = raw.detection;
    const detectedCorrect = Boolean(detection) && fixture.languages.every(code => (detection.languages ?? []).includes(code));
    return {
      document: documentName,
      documentLanguages: fixture.languages,
      uiLanguage,
      phase,
      ocrLanguage: language,
      durationMs: Date.now() - started,
      method: raw.method,
      error: raw.error ?? null,
      confidence: typeof raw.confidence === 'number' ? Number(raw.confidence.toFixed(2)) : null,
      detected: detection?.detected ?? 'unknown',
      detectedLanguages: detection?.languages ?? [],
      detectionUncertain: detection?.uncertain ?? true,
      detectionReason: detection?.reason ?? 'missing',
      detectedCorrect,
      pageStatus: raw.pageStatus,
      warnings: raw.warnings,
      fieldsTotal: fields.length,
      fieldsMatched: fields.length ? matchedFields.length / fields.length : 0,
      matchedFields,
      missingFields: fields.filter(field => !field.matched).map(field => field.id),
      textLength: raw.text.trim().length,
      sampleText: raw.text.trim().slice(0, 300)
    };
  };

  for (const uiLanguage of ['en', 'fa', 'ps']) {
    for (const documentName of Object.keys(documents)) {
      results.push(await runOne(documentName, uiLanguage, 'before', BEFORE_MODEL[uiLanguage]));
      results.push(await runOne(documentName, uiLanguage, 'after', 'auto'));
    }
  }
  await context.close();
} finally {
  await browser.close();
  await vite.close();
}

const aggregate = phase => {
  const runs = results.filter(run => run.phase === phase);
  const totalFields = runs.reduce((sum, run) => sum + run.fieldsTotal, 0);
  const matchedFields = runs.reduce((sum, run) => sum + Math.round(run.fieldsMatched * run.fieldsTotal), 0);
  const confidences = runs.map(run => run.confidence).filter(value => typeof value === 'number');
  const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const round = value => value === null ? null : Number(value.toFixed(4));
  const by = key => Object.fromEntries([...new Set(runs.map(run => run[key]))].map(value => {
    const group = runs.filter(run => run[key] === value);
    const groupFields = group.reduce((sum, run) => sum + run.fieldsTotal, 0);
    const groupMatched = group.reduce((sum, run) => sum + Math.round(run.fieldsMatched * run.fieldsTotal), 0);
    return [value, {
      runs: group.length,
      fieldRecall: groupFields ? round(groupMatched / groupFields) : null,
      detectedCorrect: group.filter(run => run.detectedCorrect).length,
      uncertainPages: group.filter(run => run.detectionUncertain).length,
      meanConfidence: round(mean(group.map(run => run.confidence).filter(value => typeof value === 'number')))
    }];
  }));
  return {
    runs: runs.length,
    fieldsMatched: matchedFields,
    fieldsTotal: totalFields,
    fieldRecall: totalFields ? round(matchedFields / totalFields) : null,
    meanRunRecall: round(mean(runs.map(run => run.fieldsMatched))),
    meanConfidence: round(mean(confidences)),
    confidenceRuns: confidences.length,
    failedRuns: runs.filter(run => run.error).length,
    errorCodes: [...new Set(runs.map(run => run.error).filter(Boolean))].sort(),
    detectedCorrect: runs.filter(run => run.detectedCorrect).length,
    detectionUncertain: runs.filter(run => run.detectionUncertain).length,
    meanDurationMs: Math.round(mean(runs.map(run => run.durationMs)) ?? 0),
    byInterface: by('uiLanguage'),
    byDocument: by('document')
  };
};
const before = aggregate('before');
const after = aggregate('after');
const pairs = [];
for (const uiLanguage of ['en', 'fa', 'ps']) {
  for (const documentName of Object.keys(documents)) {
    const previous = results.find(run => run.uiLanguage === uiLanguage && run.document === documentName && run.phase === 'before');
    const next = results.find(run => run.uiLanguage === uiLanguage && run.document === documentName && run.phase === 'after');
    pairs.push({
      uiLanguage, document: documentName,
      beforeLanguage: previous.ocrLanguage, afterLanguage: next.ocrLanguage,
      beforeRecall: previous.fieldsMatched, afterRecall: next.fieldsMatched,
      beforeDetected: previous.detected, afterDetected: next.detected,
      deltaRecall: Number((next.fieldsMatched - previous.fieldsMatched).toFixed(4)),
      deltaConfidence: typeof previous.confidence === 'number' && typeof next.confidence === 'number'
        ? Number((next.confidence - previous.confidence).toFixed(2)) : null
    });
  }
}
const report = {
  meta: {
    mission: 'Mission 42',
    auditedBaseline: BASELINE,
    generatedAt: new Date().toISOString(),
    purpose: 'Before/after OCR language-selection benchmark: old UI-language model map versus default auto detection with the combined compact model set.',
    method: 'Real browser Tesseract.js worker and compact 4.0.0_best_int models served from this origin; synthetic canvas fixtures rendered by the browser; standard extraction mode; no inference or network.',
    beforePolicy: BEFORE_MODEL,
    beforeDescription: 'Before Mission 42 the OCR model followed the interface language: English UI -> eng, Dari UI -> fas, Pashto UI -> pus.',
    afterPolicy: 'auto',
    afterDescription: 'After Mission 42 the default auto mode loads eng+fas+pus and classifies the recognised text; detection is flagged uncertain when evidence is weak or contradictory.',
    fixtures: Object.fromEntries(Object.entries(documents).map(([name, doc]) => [name, {languages: doc.languages, fields: doc.fields.map(([id]) => id)}])),
    notes: 'Field recall is the fraction of expected synthetic fields matched after Unicode/digit normalization. OCR is probabilistic; this compares the same fixtures before and after, not real certificates.'
  },
  summary: {
    before, after,
    pairs: {
      total: pairs.length,
      improved: pairs.filter(pair => pair.deltaRecall > 0).length,
      equal: pairs.filter(pair => pair.deltaRecall === 0).length,
      regressed: pairs.filter(pair => pair.deltaRecall < 0).length,
      items: pairs
    }
  },
  runs: results
};
mkdirSync(dirname(outFile), {recursive: true});
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Mission 42 OCR language benchmark -> ${outFile}`);
console.log(`Before (UI-language model): recall ${(before.fieldRecall * 100).toFixed(1)}% (${before.fieldsMatched}/${before.fieldsTotal}), detected correct ${before.detectedCorrect}/${before.runs}, uncertain ${before.detectionUncertain}/${before.runs}, failed ${before.failedRuns}/${before.runs}, mean confidence ${before.meanConfidence ?? 'n/a'} over ${before.confidenceRuns} pages`);
console.log(`After  (auto combined):     recall ${(after.fieldRecall * 100).toFixed(1)}% (${after.fieldsMatched}/${after.fieldsTotal}), detected correct ${after.detectedCorrect}/${after.runs}, uncertain ${after.detectionUncertain}/${after.runs}, failed ${after.failedRuns}/${after.runs}, mean confidence ${after.meanConfidence ?? 'n/a'} over ${after.confidenceRuns} pages`);
for (const item of report.summary.pairs.items) {
  console.log(`  ${item.uiLanguage} UI x ${item.document}: ${(item.beforeRecall * 100).toFixed(0)}% ${item.beforeLanguage} -> ${(item.afterRecall * 100).toFixed(0)}% ${item.afterDetected} (${item.deltaRecall >= 0 ? '+' : ''}${(item.deltaRecall * 100).toFixed(0)} pts)`);
}
