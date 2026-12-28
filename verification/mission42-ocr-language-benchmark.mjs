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
import {multiPagePdf} from './fixtures/synthetic-pdf.mjs';
import {buildFixtures, browserMetadata, fontMetadata, installPinnedFonts, ocrModelMetadata, renderSpecs, sha256} from './mission42-remediation-lib.mjs';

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
  },
  'en-transcript-table': {
    languages: ['eng'],
    fields: [
      ['institution', /herat invented university/i],
      ['course code', /mth\s*101/i],
      ['grade', /\bA\b/],
      ['gpa', /3\.52\s*\/\s*4\.0/]
    ]
  }
};

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const browserInfo = browserMetadata(browser);
const results = [];
const remediation = {cases: []};
let fontSetup = null;
let fixtureHashes = {};

async function runRemediationExtraction(page, {base64, mime, name, language = 'auto'}) {
  return page.evaluate(async ({base64, mime, name, language}) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    const module = await import('/src/document-extraction.js');
    const parser = await import('/engine/academic-parser.js');
    const file = new File([bytes], name, {type: mime});
    const started = performance.now();
    try {
      const result = await module.extractDocumentText(file, {ocrLanguage: language, mode: 'standard', lowMemory: false});
      const pageReview = result.review?.pages?.[0] ?? null;
      const claims = parser.extractAcademicClaims(result.text).map(claim => ({field: claim.field, value: claim.value, uncertain: !!claim.uncertain}));
      return {
        ok: true, durationMs: Math.round(performance.now() - started), text: result.text, method: result.method,
        pageCount: result.pageProvenance?.pageCount ?? 1,
        selectedPages: result.pageProvenance?.selectedPages ?? null,
        confidence: pageReview?.confidence ?? null,
        detection: pageReview?.languageDetection ?? null,
        warnings: result.review?.warnings ?? [],
        reviewPages: result.review?.pages?.map(entry => ({page: entry.page, status: entry.status, warnings: entry.warnings, detection: entry.languageDetection ?? null})) ?? [],
        claims
      };
    } catch (error) {
      return {ok: false, durationMs: Math.round(performance.now() - started), error: error?.code || 'extraction_failed', rejection: error?.rejection ?? null, text: '', method: null, pageCount: null, selectedPages: null, confidence: null, detection: null, warnings: [], reviewPages: [], claims: []};
    }
  }, {base64, mime, name, language});
}

try {
  const context = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await context.newPage();
  await page.route('**/src/auth.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};}export async function getInferenceToken(){return null;}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:false,enrolled:false,enrollment:null};}'
  }));
  await page.route('**/api/**', route => route.fulfill({status: 401, contentType: 'application/json', body: JSON.stringify({error: 'Sign in required', code: 'signInRequired'})}));
  await page.goto(origin);
  await page.waitForSelector('.site', {timeout: 20000});
  fontSetup = await installPinnedFonts(page);
  await page.evaluate(async fixtures => {
    const hashBytes = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const draw = list => {
      const canvas = document.createElement('canvas');
      canvas.width = 1275; canvas.height = 1650;
      const g = canvas.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#111111';
      list.forEach((item, index) => {
        const y = 200 + index * 88;
        if (item.rtl) {
          g.font = '700 46px "BenchNaskh", sans-serif';
          g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(item.value, canvas.width - 120, y);
        } else {
          g.font = '36px "BenchLatin", sans-serif';
          g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(item.value, 120, y);
        }
      });
      return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    };
    // Store base64 strings so each run decodes the exact same fixture image.
    window.__m42Fixtures = {};
    window.__m42FixtureHashes = {};
    for (const [name, fixture] of Object.entries(fixtures)) {
      const base64 = draw(fixture.lines);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      window.__m42Fixtures[name] = base64;
      window.__m42FixtureHashes[name] = await hashBytes(bytes);
    }
    const probe = document.createElement('canvas');
    probe.width = 1; probe.height = 1;
    return probe.toDataURL('image/png').slice(0, 22);
  }, Object.fromEntries(Object.entries(documents).filter(([, doc]) => doc.lines).map(([name, doc]) => [name, {lines: doc.lines}])))
    .then(dataUrlPrefix => { if (!dataUrlPrefix.startsWith('data:image/png')) throw Error('canvas unavailable'); });
  // Render the English transcript table with the pinned fonts and add it to
  // the same before/after matrix so tables are measured under EN/FA/PS too.
  const benchmarkRemediationFixtures = buildFixtures();
  const tableLayoutSpec = benchmarkRemediationFixtures['layout-a-code-credits-grade-points'].spec;
  const renderedTable = await renderSpecs(page, [tableLayoutSpec]);
  await page.evaluate(({name, base64, hash}) => {
    window.__m42Fixtures[name] = base64;
    window.__m42FixtureHashes[name] = hash;
  }, {name: 'en-transcript-table', base64: renderedTable[0].base64, hash: sha256(Buffer.from(renderedTable[0].base64, 'base64'))});
  fixtureHashes = await page.evaluate(() => window.__m42FixtureHashes);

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

  // Mission 42 final remediation coverage: table layouts, numeric marks,
  // mixed languages, bidi GPA, table-in-PDF, faint/noise and 19/50-page scans.
  const singleNames = [
    'layout-a-code-credits-grade-points', 'layout-b-code-title-credits-grade-points',
    'layout-c-title-credits-grade', 'layout-d-title-marks-max-credits-grade',
    'marks-sheet', 'mixed-en-fa-ps', 'bidi-gpa-mixed', 'stray-latin-dari',
    'faint-readable', 'faint-unreadable', 'random-noise', 'garbage-grid'
  ];
  const renderedSingles = await renderSpecs(page, singleNames.map(name => benchmarkRemediationFixtures[name].spec));
  const singleHashes = {};
  for (const [index, name] of singleNames.entries()) {
    const base64 = renderedSingles[index].base64;
    singleHashes[name] = sha256(Buffer.from(base64, 'base64'));
    const definition = benchmarkRemediationFixtures[name];
    const raw = await runRemediationExtraction(page, {base64, mime: renderedSingles[index].mime, name: `${name}.jpg`});
    const normalized = normalizeText(raw.text).toLowerCase();
    const expectedFields = definition.fields ?? [];
    const matched = expectedFields.filter(field => normalized.includes(normalizeText(field).toLowerCase()));
    remediation.cases.push({
      fixture: name, kind: definition.kind, input: 'image', pages: 1, sha256: singleHashes[name],
      ocrLanguage: 'auto', durationMs: raw.durationMs, ok: raw.ok, error: raw.error ?? null, rejection: raw.rejection ?? null,
      confidence: raw.confidence, detection: raw.detection, warnings: raw.warnings,
      fieldsMatched: matched, fieldsTotal: expectedFields.length,
      fields: expectedFields.map(field => ({field, matched: matched.includes(field)})),
      claims: raw.claims, textLength: raw.text.trim().length, sampleText: raw.text.trim().slice(0, 400)
    });
  }
  const pdfNames = ['table-pdf-pages', 'booklet-19', 'booklet-50'];
  const pdfHashes = {};
  for (const name of pdfNames) {
    const definition = benchmarkRemediationFixtures[name];
    const renderedPages = await renderSpecs(page, definition.pageSpecs);
    const images = renderedPages.map((image, index) => ({
      base64: image.base64, mime: image.mime, width: image.width, height: image.height,
      sha256: sha256(Buffer.from(image.base64, 'base64'))
    }));
    const pdf = multiPagePdf(images.map(image => ({
      image: {bytes: Buffer.from(image.base64, 'base64'), width: image.width, height: image.height},
      rect: {x: 0, y: 0, width: 612, height: 792}
    })));
    pdfHashes[name] = {bytes: pdf.length, sha256: sha256(pdf), pageCount: images.length, pages: images.map(image => ({sha256: image.sha256, width: image.width, height: image.height}))};
    const raw = await runRemediationExtraction(page, {base64: pdf.toString('base64'), mime: 'application/pdf', name: `${name}.pdf`});
    const normalized = normalizeText(raw.text).toLowerCase();
    const expectedFields = definition.fields ?? [];
    const matched = expectedFields.filter(field => normalized.includes(normalizeText(field).toLowerCase()));
    remediation.cases.push({
      fixture: name, kind: definition.kind, input: 'pdf', pages: definition.pageSpecs.length,
      sha256: pdfHashes[name].sha256, pageImageHashes: pdfHashes[name].pages,
      ocrLanguage: 'auto', durationMs: raw.durationMs, ok: raw.ok, error: raw.error ?? null, rejection: raw.rejection ?? null,
      confidence: raw.confidence, detection: raw.detection, warnings: raw.warnings, reviewPages: raw.reviewPages,
      pageCount: raw.pageCount, selectedPages: raw.selectedPages,
      fieldsMatched: matched, fieldsTotal: expectedFields.length,
      fields: expectedFields.map(field => ({field, matched: matched.includes(field)})),
      claims: raw.claims, textLength: raw.text.trim().length, sampleText: raw.text.trim().slice(0, 400)
    });
  }
  remediation.summary = {
    cases: remediation.cases.length,
    passedExtraction: remediation.cases.filter(item => item.ok).length,
    rejectedAsExpected: remediation.cases.filter(item => !item.ok).length,
    casesWithAllFields: remediation.cases.filter(item => item.ok && item.fieldsTotal > 0 && item.fieldsMatched.length === item.fieldsTotal).length,
    casesWithFields: remediation.cases.filter(item => item.fieldsTotal > 0).length,
    pageCounts: remediation.cases.filter(item => item.input === 'pdf').map(item => ({fixture: item.fixture, pages: item.pages, ok: item.ok, selectedPages: item.selectedPages?.length ?? null})),
    fixtureHashes: {...singleHashes, ...pdfHashes}
  };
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
    purpose: 'Before/after OCR language-selection benchmark: old UI-language model map versus default auto detection with the combined compact model set, extended with Mission 42 final remediation table, multilingual, bidi, PDF, faint/noise and 19/50-page fixtures.',
    method: 'Real browser Tesseract.js worker and compact 4.0.0_best_int models served from this origin; synthetic canvas fixtures rendered by the browser with pinned Inter, Vazirmatn and Noto Naskh Arabic fonts; standard extraction mode; no inference or network.',
    browser: browserInfo,
    fonts: fontMetadata(),
    fontsLoaded: fontSetup,
    ocrModels: ocrModelMetadata(),
    fixtureHashes,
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
  remediation,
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
