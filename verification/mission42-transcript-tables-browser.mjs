// Mission 42 final remediation: real OCR regression for C42-01, C42-02,
// C42-03, C42-06 and C42-08. Uses the real browser extractor, real PDF.js and
// self-hosted Tesseract assets, the real UI and engine API (sign-in mocked
// only), synthetic fixtures and pinned fonts. Records browser, font, OCR model
// and fixture hashes with the results. No network or inference is used.
// Run: node verification/mission42-transcript-tables-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {multiPagePdf} from './fixtures/synthetic-pdf.mjs';
import {normalizeText} from './mission38-benchmark-lib.mjs';
import {
  ROOT, buildFixtures, browserMetadata, fontMetadata, installPinnedFonts, ocrModelMetadata, renderSpecs, sha256
} from './mission42-remediation-lib.mjs';

const reportPath = process.env.MISSION42_TABLE_REPORT ?? 'docs/mission42/evidence/transcript-table-regressions.json';
const fixtures = buildFixtures();
const cases = [];
const reportError = {value: null};
const record = (id, details = {}) => { cases.push({id, pass: true, ...details}); console.log(`PASS ${id}`); };

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m42-tables-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const noInference = () => { throw Error('No inference allowed'); };
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve: noInference}, infer: async () => noInference(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};}export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const offOrigin = [];
const meta = {
  browser: browserMetadata(browser),
  fonts: fontMetadata(),
  ocrModels: ocrModelMetadata(),
  fixtures: {}
};
let fontSetup = null;
let fixtureImages = {};
let pdfs = {};

function toFile(image, name) {
  const bytes = Buffer.from(image.base64, 'base64');
  return {bytes, width: image.width, height: image.height, mime: image.mime, name, base64: image.base64};
}
function imageHashEntry(image, extra = {}) {
  return {name: image.name, mime: image.mime, width: image.width, height: image.height, bytes: image.bytes.length, sha256: sha256(image.bytes), ...extra};
}
function buildPdfFromImages(images) {
  return multiPagePdf(images.map(image => ({
    image: {bytes: image.bytes, width: image.width, height: image.height},
    rect: {x: 0, y: 0, width: 612, height: 792}
  })));
}

async function openUi(user, language, {viewport = {width: 1280, height: 900}} = {}) {
  const context = await browser.newContext({viewport});
  const page = await context.newPage();
  page.on('pageerror', error => console.error('PAGEERROR', error.message));
  page.on('request', request => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(origin)) offOrigin.push(url);
  });
  if (language) await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  const writes = [];
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') writes.push({method: request.method(), path, body: request.postData() ?? ''});
    const response = await fetch(apiBase + path, {
      method: request.method(),
      headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'},
      ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData()} : {})
    });
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  const preview = page.locator('.document-extraction-preview');
  const ui = {
    context, page, form, preview, writes,
    select: form.locator('select'),
    textarea: preview.locator('textarea'),
    status: page.locator('#documents > [role=status]'),
    missing: preview.locator('.document-review-missing'),
    detectLabel: preview.locator('.document-review-language'),
    override: preview.locator('.document-language-override'),
    overrideSelect: preview.locator('.document-language-override select'),
    overrideButton: preview.locator('[data-action="reprocess-language"]'),
    tabs: preview.locator('.document-review-tab'),
    reprocess: preview.locator('[data-action="reprocess-page"]'),
    reprocessStatus: preview.locator('.document-review-reprocess-status'),
    idle: () => expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 180000}),
    async upload(name, bytes, mimeType = 'image/jpeg') {
      await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 30000});
      if (!(await form.locator('input[type=checkbox]').isChecked())) await form.locator('input[type=checkbox]').check();
      await form.locator('input[type=file]').setInputFiles({name, mimeType, buffer: bytes});
      await form.locator('button[type=submit]').click();
      await expect(preview).toBeVisible({timeout: 180000});
      await ui.idle();
    },
    async discard() {
      await preview.locator('.document-preview-actions button').nth(1).click();
      await expect(preview).toBeHidden({timeout: 10000});
    },
    async save() {
      await preview.locator('.document-preview-actions button').first().click();
      await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
      await ui.idle();
      const all = documents.list(user);
      return documents.get(user, all.at(-1).id);
    }
  };
  return ui;
}

async function runInPageExtraction(image, name, options = {}) {
  return page.evaluate(async ({base64, mime, name, options}) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    const extraction = await import('/src/document-extraction.js');
    const parser = await import('/engine/academic-parser.js');
    const file = new File([bytes], name, {type: mime});
    const started = performance.now();
    try {
      const result = await extraction.extractDocumentText(file, {ocrLanguage: 'auto', mode: 'standard', ...options});
      const claims = parser.extractAcademicClaims(result.text).map(claim => ({
        field: claim.field, value: claim.value, uncertain: !!claim.uncertain, excerpt: claim.sourceExcerpt ?? null
      }));
      if (/\.pdf$/i.test(name)) {
        return {
          ok: true, durationMs: Math.round(performance.now() - started), text: result.text, method: result.method,
          pageCount: result.pageProvenance?.pageCount ?? null, selectedPages: result.pageProvenance?.selectedPages ?? null, partial: result.pageProvenance?.partial ?? null,
          provenance: result.pageProvenance ? {
            pageCount: result.pageProvenance.pageCount, selectedPages: result.pageProvenance.selectedPages,
            partial: result.pageProvenance.partial, pages: result.pageProvenance.pages.map(entry => ({page: entry.page, method: entry.method, chars: entry.chars, start: entry.start, end: entry.end}))
          } : null,
          review: result.review ? {
            warnings: result.review.warnings,
            pages: result.review.pages.map(entry => ({
              page: entry.page, method: entry.method, status: entry.status, confidence: entry.confidence,
              warnings: entry.warnings, detection: entry.languageDetection ?? null
            }))
          } : null,
          claims
        };
      }
      const pageReview = result.review?.pages?.[0] ?? null;
      return {
        ok: true, durationMs: Math.round(performance.now() - started), text: result.text, method: result.method,
        confidence: pageReview?.confidence ?? null, warnings: result.review?.warnings ?? [],
        detection: pageReview?.languageDetection ?? null,
        pageStatus: pageReview?.status ?? null,
        claims
      };
    } catch (error) {
      return {ok: false, durationMs: Math.round(performance.now() - started), error: error?.code || String(error), rejection: error?.rejection ?? null};
    }
  }, {base64: image.base64, mime: image.mime, name, options});
}

let page;
try {
  page = await browser.newPage({viewport: {width: 1280, height: 900}});
  await page.goto(origin);
  await page.waitForSelector('.site', {timeout: 20000});
  fontSetup = await installPinnedFonts(page);
  assert.equal(fontSetup.allLoaded, true, 'pinned fonts load in the browser');

  // Render every fixture once in the browser and record SHA-256 hashes.
  const singleNames = [
    ...Object.keys(fixtures).filter(name => !fixtures[name].pageSpecs)
  ];
  const renderedSingles = await renderSpecs(page, singleNames.map(name => fixtures[name].spec));
  singleNames.forEach((name, index) => {
    fixtureImages[name] = toFile(renderedSingles[index], `${name}.jpg`);
    meta.fixtures[name] = imageHashEntry(fixtureImages[name], {kind: fixtures[name].kind});
  });
  for (const pdfName of ['table-pdf-pages', 'booklet-19', 'booklet-50']) {
    const definition = fixtures[pdfName];
    const rendered = await renderSpecs(page, definition.pageSpecs);
    const images = rendered.map((image, index) => toFile(image, `${pdfName}-page-${index + 1}.jpg`));
    const pdf = buildPdfFromImages(images);
    pdfs[pdfName] = {bytes: pdf, images};
    meta.fixtures[pdfName] = {
      kind: definition.kind, pages: images.length, bytes: pdf.length, sha256: sha256(pdf),
      pageImages: images.map(image => ({name: image.name, width: image.width, height: image.height, bytes: image.bytes.length, sha256: sha256(image.bytes)}))
    };
  }
  {
    const definition = fixtures['pdf-rejected-page'] ?? null;
    const cleanPages = fixtures['table-pdf-pages'].pageSpecs;
    const specs = definition?.pageSpecs ?? [cleanPages[0], fixtures['faint-unreadable'].spec, cleanPages[2]];
    const rendered = await renderSpecs(page, specs);
    const images = rendered.map((image, index) => toFile(image, `pdf-rejected-page-${index + 1}.jpg`));
    const pdf = buildPdfFromImages(images);
    pdfs['pdf-rejected-page'] = {bytes: pdf, images};
    meta.fixtures['pdf-rejected-page'] = {
      kind: 'pdf-rejected-page', pages: images.length, bytes: pdf.length, sha256: sha256(pdf),
      pageImages: images.map(image => ({name: image.name, width: image.width, height: image.height, bytes: image.bytes.length, sha256: sha256(image.bytes)}))
    };
  }
  meta.fontsLoaded = fontSetup.loaded;
  meta.fixtureCount = Object.keys(meta.fixtures).length;

  // 1. C42-01: every transcript layout and the numeric-heavy sheet survive auto.
  for (const name of Object.keys(fixtures).filter(key => fixtures[key].kind === 'transcript-layout')) {
    const image = fixtureImages[name];
    const result = await runInPageExtraction(image, `${name}.jpg`);
    assert.equal(result.ok, true, `${name}: extraction must not reject a valid transcript table`);
    const normalized = normalizeText(result.text);
    for (const field of fixtures[name].fields) assert.ok(normalized.includes(normalizeText(field)), `${name}: missing ${field} in ${JSON.stringify(result.text.slice(0, 200))}`);
    const gpa = result.claims.find(claim => claim.field === 'gpa');
    assert.ok(gpa && gpa.value.gpa === 3.52 && gpa.value.scale === 4, `${name}: GPA claim offered`);
    assert.equal(result.warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable'), false, name);
    assert.equal(result.detection.languages.includes('eng'), true, `${name}: English detected`);
    record(`C42-01 ${fixtures[name].label}`, {fixture: name, sha256: meta.fixtures[name].sha256, durationMs: result.durationMs, confidence: result.confidence, gpa: gpa.value, textLength: result.text.length});
  }
  {
    const image = fixtureImages['marks-sheet'];
    const result = await runInPageExtraction(image, 'marks-sheet.jpg');
    assert.equal(result.ok, true, 'numeric-heavy marks sheet must not be rejected');
    const normalized = normalizeText(result.text);
    for (const field of ['101', '78', 'B', 'Total', '15', '394']) assert.ok(normalized.includes(field), `marks sheet missing ${field}`);
    const rows = result.text.split(/\r?\n/).filter(Boolean);
    assert.ok(rows.length >= 6, 'marks sheet keeps its rows');
    assert.equal(result.warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable'), false);
    record('C42-01 numeric-heavy marks sheet preserved', {fixture: 'marks-sheet', sha256: meta.fixtures['marks-sheet'].sha256, durationMs: result.durationMs, confidence: result.confidence, rows: rows.length, text: result.text});
  }
  {
    const image = fixtureImages['mixed-en-fa-ps'];
    const result = await runInPageExtraction(image, 'mixed-en-fa-ps.jpg');
    assert.equal(result.ok, true);
    for (const field of fixtures['mixed-en-fa-ps'].fields) assert.ok(normalizeText(result.text).includes(normalizeText(field)), `mixed document missing ${field}`);
    const gpa = result.claims.find(claim => claim.field === 'gpa');
    assert.ok(gpa && gpa.value.gpa === 3.27, 'mixed document offers GPA for review');
    assert.ok(result.detection.languages.includes('eng'), 'mixed document keeps legitimate English');
    assert.ok(result.detection.languages.includes('fas') || result.detection.languages.includes('pus'), 'mixed document keeps Arabic-script language');
    record('C42-03 mixed English/Dari/Pashto document', {fixture: 'mixed-en-fa-ps', sha256: meta.fixtures['mixed-en-fa-ps'].sha256, durationMs: result.durationMs, detection: result.detection, claims: result.claims.map(claim => [claim.field, claim.uncertain])});
  }
  {
    const image = fixtureImages['bidi-gpa-mixed'];
    const result = await runInPageExtraction(image, 'bidi-gpa-mixed.jpg');
    assert.equal(result.ok, true);
    const gpa = result.claims.find(claim => claim.field === 'gpa');
    assert.ok(gpa && gpa.value.gpa === 3.27, 'mixed page GPA offered');
    const bidiCheck = await page.evaluate(async ({text}) => {
      const parser = await import('/engine/academic-parser.js');
      const lines = String(text).split(/\r?\n/);
      const index = lines.findIndex(line => /GPA/i.test(line));
      if (index < 0) return {found: false};
      const markedLine = `\u200f${lines[index].trim()}\u200e`;
      const markedText = lines.map((line, i) => i === index ? markedLine : line).join('\n');
      const rawLine = parser.parseAcademicLine(markedLine).find(claim => claim.field === 'gpa');
      const all = parser.extractAcademicClaims(markedText).filter(claim => claim.field === 'gpa');
      return {
        found: true, markedLine,
        rawLine: rawLine ? {field: rawLine.field, value: rawLine.value, uncertain: !!rawLine.uncertain, sourceExcerpt: rawLine.sourceExcerpt} : null,
        claims: all.map(claim => ({field: claim.field, value: claim.value, uncertain: !!claim.uncertain, sourceExcerpt: claim.sourceExcerpt}))
      };
    }, {text: result.text});
    assert.equal(bidiCheck.found, true, 'OCR text contains the GPA line');
    assert.ok(bidiCheck.rawLine && bidiCheck.rawLine.value.gpa === 3.27, 'direction-marked GPA line is parsed');
    assert.ok(bidiCheck.rawLine.sourceExcerpt.includes('\u200f') && bidiCheck.rawLine.sourceExcerpt.includes('\u200e'), 'raw bidi marks stay in sourceExcerpt');
    assert.ok(bidiCheck.claims.some(claim => claim.value.gpa === 3.27), 'extractAcademicClaims offers the marked GPA');
    assert.ok(result.text.includes('دانشگاه'), 'Arabic content preserved');
    assert.ok(/[\u200e\u200f]/.test(result.text), 'OCR direction marks preserved in extracted text');
    assert.ok(result.claims.every(claim => !claim.excerpt || result.text.includes(claim.excerpt)), 'claim excerpts are exact raw OCR substrings');
    record('C42-06 mixed page GPA and direction-marked GPA offered with raw marks preserved', {
      fixture: 'bidi-gpa-mixed', sha256: meta.fixtures['bidi-gpa-mixed'].sha256, durationMs: result.durationMs,
      ocrGpaLine: bidiCheck.markedLine, rawLine: bidiCheck.rawLine, claimCount: bidiCheck.claims.length,
      ocrHasBidiMarks: /[\u200e\u200f]/.test(result.text)
    });
  }
  {
    const image = fixtureImages['stray-latin-dari'];
    const result = await runInPageExtraction(image, 'stray-latin-dari.jpg');
    assert.equal(result.ok, true);
    assert.ok(result.text.includes('pole'), 'stray Latin token is preserved in raw OCR text, never rewritten');
    assert.equal(result.detection.languages.includes('eng'), false, 'minority stray Latin is not reported as English');
    assert.equal(result.detection.uncertain, true, 'stray Latin makes the detection uncertain');
    assert.equal(result.detection.reason, 'stray_latin_in_arabic_text');
    assert.ok(Array.isArray(result.detection.strayLatin) && result.detection.strayLatin.includes('pole'));
    assert.ok(result.warnings.includes('language_uncertain'));
    record('C42-08 stray Latin inside Dari line is flagged uncertain, not rewritten', {
      fixture: 'stray-latin-dari', sha256: meta.fixtures['stray-latin-dari'].sha256, durationMs: result.durationMs,
      detection: result.detection, text: result.text
    });
  }
  {
    const image = fixtureImages['faint-readable'];
    const result = await runInPageExtraction(image, 'faint-readable.jpg');
    assert.equal(result.ok, true);
    for (const field of fixtures['faint-readable'].fields) assert.ok(normalizeText(result.text).includes(field), `faint readable missing ${field}`);
    assert.ok(result.claims.some(claim => claim.field === 'gpa' && claim.value.gpa === 3.27), 'faint readable GPA offered');
    record('C42-03 faint readable scan keeps text and offers GPA', {fixture: 'faint-readable', sha256: meta.fixtures['faint-readable'].sha256, durationMs: result.durationMs, confidence: result.confidence});
  }
  for (const name of ['faint-unreadable', 'random-noise', 'garbage-grid']) {
    const image = fixtureImages[name];
    const result = await runInPageExtraction(image, `${name}.jpg`);
    assert.equal(result.ok, false, `${name}: must be rejected`);
    assert.equal(result.error, 'emptyFile');
    assert.ok(['ocr_unreadable', 'ocr_content_rejected'].includes(result.rejection), `${name}: rejection reason exposed`);
    if (name === 'garbage-grid') assert.equal(result.rejection, 'ocr_content_rejected', 'readable but non-academic numeric grid is rejected by the content gate');
    record(`C42-01/C42-02 ${name} rejected without invented text`, {fixture: name, sha256: meta.fixtures[name].sha256, durationMs: result.durationMs, error: result.error, rejection: result.rejection});
  }
  {
    const pdf = pdfs['table-pdf-pages'];
    const result = await runInPageExtraction({base64: pdf.bytes.toString('base64'), mime: 'application/pdf'}, 'table-in-multipage.pdf');
    assert.equal(result.ok, true);
    for (const field of fixtures['table-pdf-pages'].fields) assert.ok(normalizeText(result.text).includes(normalizeText(field)), `table PDF missing ${field}`);
    assert.equal(result.pageCount, 3);
    assert.equal(result.selectedPages.length, 3);
    assert.equal(result.review.pages.length, 3);
    assert.equal(result.review.pages[1].warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable'), false, 'table page not rejected');
    assert.ok(result.claims.some(claim => claim.field === 'gpa' && claim.value.gpa === 3.52), 'table PDF GPA offered');
    record('C42-01/C42-03 transcript table embedded in a 3-page PDF', {fixture: 'table-pdf-pages', sha256: meta.fixtures['table-pdf-pages'].sha256, durationMs: result.durationMs, selectedPages: result.selectedPages, pageWarnings: result.review.pages.map(entry => entry.warnings)});
  }
  for (const [name, total, expectedGpa] of [['booklet-19', 19, 3.25], ['booklet-50', 50, 3.5]]) {
    const pdf = pdfs[name];
    const result = await runInPageExtraction({base64: pdf.bytes.toString('base64'), mime: 'application/pdf'}, `${name}.pdf`);
    assert.equal(result.ok, true, `${name}: extraction must succeed`);
    assert.equal(result.pageCount, total);
    assert.equal(result.selectedPages.length, total, `${name}: all pages selected/kept`);
    assert.equal(result.provenance.pages.length, total, `${name}: provenance covers every page`);
    assert.ok(normalizeText(result.text).includes(fixtures[name].fields[0]), `${name}: first page text kept`);
    assert.ok(normalizeText(result.text).includes('SYNTHETIC END OF RECORD'), `${name}: last page text kept`);
    assert.equal(result.review.pages.length, total);
    assert.equal(result.review.pages.some(entry => entry.warnings.some(code => code === 'ocr_content_rejected' || code === 'ocr_unreadable')), false, `${name}: no page rejected`);
    assert.ok(result.claims.some(claim => claim.field === 'gpa' && Math.abs(claim.value.gpa - expectedGpa) < 0.01), `${name}: last page GPA offered`);
    record(`C42-03 real OCR ${total}-page scanned PDF`, {
      fixture: name, sha256: meta.fixtures[name].sha256, durationMs: result.durationMs,
      pages: result.selectedPages.length, textLength: result.text.length,
      claims: result.claims.map(claim => [claim.field, claim.value, claim.uncertain]).slice(0, 12)
    });
  }

  // 2. Real UI: English tables under EN/FA/PS interfaces and claims for review.
  for (const language of ['en', 'fa', 'ps']) {
    const user = `m42-table-ui-${language}`;
    const ui = await openUi(user, language);
    const image = fixtureImages['layout-a-code-credits-grade-points'];
    await ui.upload('transcript-table.jpg', image.bytes);
    const value = await ui.textarea.inputValue();
    assert.ok(normalizeText(value).includes('MTH 101') && normalizeText(value).includes('3.52'), `${language} interface table text ${JSON.stringify(value.slice(0, 160))}`);
    assert.ok(normalizeText(value).includes('HERAT INVENTED UNIVERSITY'));
    const label = (await ui.detectLabel.innerText()).trim();
    assert.match(label, language === 'en' ? /English/ : language === 'fa' ? /انگلیسی/ : /انګلیسي/, `${language} interface detects English table`);
    if (language === 'en') {
      const saved = await ui.save();
      assert.equal(saved.extractionMethod, 'local_image_ocr');
      assert.equal(saved.authenticity, 'not_verified');
      assert.ok(saved.pending.some(claim => claim.field === 'gpa' && claim.value.gpa === 3.52 && claim.uncertain === true), 'table GPA offered as uncertain pending claim');
    } else {
      await ui.discard();
    }
    await ui.context.close();
    record(`C42-03 English transcript table under ${language.toUpperCase()} interface`, {fixture: 'layout-a-code-credits-grade-points', interface: language, textLength: value.length, savedPending: language === 'en'});
  }
  {
    const ui = await openUi('m42-bidi-save', 'en');
    const image = fixtureImages['bidi-gpa-mixed'];
    await ui.upload('bidi-mixed.jpg', image.bytes);
    assert.match(normalizeText(await ui.textarea.inputValue()), /3\.27/);
    const saved = await ui.save();
    assert.ok(saved.pending.some(claim => claim.field === 'gpa' && claim.value.gpa === 3.27 && claim.uncertain === true), 'mixed-page GPA offered to the student as uncertain pending claim');
    assert.ok(saved.pending.every(claim => claim.uncertain === true), 'OCR claims stay uncertain');
    await ui.context.close();
    record('C42-06 mixed-page GPA offered as a student-owned pending claim', {fixture: 'bidi-gpa-mixed', savedPending: saved.pending.length});
  }

  // 3. C42-02 real UI: rejected single photo, rejected PDF page warning and per-page override.
  {
    const ui = await openUi('m42-rejected-photo', 'en');
    const image = fixtureImages['garbage-grid'];
    await ui.upload('numeric-grid.jpg', image.bytes);
    assert.equal((await ui.textarea.inputValue()).trim(), '', 'rejected photo opens empty, not with noise');
    const status = await ui.status.textContent();
    assert.match(status ?? '', /OCR found text on this scan, but it was rejected because it did not look like readable text\. Choose another OCR language above and try again, or type the visible text below\./);
    await ui.textarea.fill('Degree: bachelor');
    const saved = await ui.save();
    assert.equal(saved.extractionMethod, 'manual_transcription_from_image');
    assert.equal(saved.authenticity, 'not_verified');
    await ui.context.close();
    record('C42-02 rejected single photo explains the rejection and accepts manual transcription', {fixture: 'garbage-grid', extractionMethod: saved.extractionMethod});
  }
  for (const language of ['en', 'fa']) {
    const ui = await openUi(`m42-rejected-pdf-${language}`, language);
    const pdf = pdfs['pdf-rejected-page'];
    await ui.upload('rejected-page.pdf', pdf.bytes, 'application/pdf');
    const value = await ui.textarea.inputValue();
    assert.ok(normalizeText(value).includes('SYNTHETIC PDF PAGE ONE'), `${language}: successful page 1 kept`);
    assert.ok(normalizeText(value).includes('SYNTHETIC PDF PAGE THREE'), `${language}: successful page 3 kept`);
    assert.equal(await ui.tabs.count(), 3, `${language}: all 3 page tabs present`);
    await expect(ui.missing).toBeVisible();
    const warning = (await ui.missing.innerText()).trim();
    if (language === 'en') {
      assert.match(warning, /Page 2: OCR could not read legible text\. Type the page text yourself, or choose a language for this page and reprocess it\./);
    } else {
      assert.match(warning, /صفحهٔ ۲: OCR نتوانست متن خوانا بخواند/);
      assert.match(warning, /OCR/);
    }
    // Select the rejected page; the per-page language override and reprocess
    // controls must be available, and successful pages must stay intact.
    await ui.tabs.nth(1).click();
    await expect(ui.override).toBeVisible();
    await expect(ui.reprocess).toBeEnabled();
    const selectedBefore = await ui.textarea.inputValue();
    assert.ok(normalizeText(selectedBefore).includes('SYNTHETIC PDF PAGE ONE') && normalizeText(selectedBefore).includes('SYNTHETIC PDF PAGE THREE'));
    await ui.context.close();
    record(`C42-02 multi-page PDF rejected-page warning and per-page controls (${language})`, {language, warning, pageTabs: 3, preservedSuccessfulPages: true});
  }
  {
    const ui = await openUi('m42-rejected-pdf-retry', 'en');
    const pdf = pdfs['pdf-rejected-page'];
    await ui.upload('rejected-page.pdf', pdf.bytes, 'application/pdf');
    await ui.tabs.nth(1).click();
    await expect(ui.override).toBeVisible();
    const before = await ui.textarea.inputValue();
    await ui.overrideSelect.selectOption('eng');
    await expect(ui.overrideButton).toBeEnabled();
    await ui.overrideButton.click();
    await expect(ui.reprocessStatus).not.toHaveText('', {timeout: 120000});
    await ui.idle();
    const after = await ui.textarea.inputValue();
    assert.ok(normalizeText(after).includes('SYNTHETIC PDF PAGE ONE') && normalizeText(after).includes('SYNTHETIC PDF PAGE THREE'), 'per-page OCR override preserves successful pages');
    assert.equal(await ui.tabs.count(), 3);
    await expect(ui.missing).toBeVisible();
    await ui.context.close();
    record('C42-02 per-page OCR override reprocesses a rejected page and preserves the others', {beforeLength: before.length, afterLength: after.length});
  }

  assert.deepEqual(offOrigin, [], 'no requests left the application origin');
  await page.close();
  page = null;
} catch (error) {
  reportError.value = String(error?.stack ?? error);
  console.error(error);
} finally {
  try {
    if (page) await page.close();
    await browser.close();
  } catch {}
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
  let commit = null;
  try { commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: ROOT, encoding: 'utf8'}).trim(); } catch {}
  const report = {
    meta: {
      mission: 'Mission 42 final remediation',
      generatedAt: new Date().toISOString(),
      commit,
      ...meta,
      environment: {platform: process.platform, node: process.version},
      method: 'Real Chromium browser extractor, real PDF.js and self-hosted Tesseract.js 5.1.1 with 4.0.0_best_int models; synthetic canvas images/PDFs; pinned Inter, Vazirmatn and Noto Naskh Arabic fonts; sign-in mocked only.',
      notes: 'Field and claim checks are synthetic and browser-specific. OCR is probabilistic; these results do not claim universal 100% accuracy on real certificates or phone photos.'
    },
    summary: {
      cases: cases.length,
      passed: cases.length,
      failed: reportError.value ? 1 : 0,
      fixtureCount: Object.keys(meta.fixtures).length,
      transcriptLayouts: Object.keys(TRANSCRIPT_LAYOUT_KEYS(fixtures)).length,
      pageCountsCovered: [19, 50],
      interfaces: ['en', 'fa', 'ps']
    },
    cases,
    ...(reportError.value ? {error: reportError.value} : {})
  };
  mkdirSync(dirname(reportPath), {recursive: true});
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Mission 42 transcript/table regression report -> ${reportPath}`);
}
if (reportError.value) process.exitCode = 1;
else if (!cases.length) process.exitCode = 1;

function TRANSCRIPT_LAYOUT_KEYS(all) {
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value.kind === 'transcript-layout'));
}
