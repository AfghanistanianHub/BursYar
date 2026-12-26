// Mission 05 independent multilingual OCR verification.
// Real Vite app, real pinned self-hosted PDF.js/Tesseract assets, real Chromium
// and local-only extraction. Synthetic fixtures only; mocked identity/API.
// Focus: English documents processed through the Dari and Pashto interfaces,
// language fallback, local-script OCR, first-party assets and the PR #203
// saved single-photo original-page path.
// Run: node verification/mission05-multilingual-ocr.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

function textPdf(lines) {
  const offsets = [];
  let body = '%PDF-1.4\n';
  const push = text => { offsets.push(body.length); body += text; };
  const n = lines.length, fontId = 3 + n * 2;
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [' + lines.map((_, i) => `${3 + i * 2} 0 R`).join(' ') + `] /Count ${n} >>\nendobj\n`);
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  for (let i = 0; i < n; i++) {
    const content = lines[i].map((t, j) => `BT /F1 14 Tf 72 ${720 - j * 24} Td (${esc(t)}) Tj ET`).join('\n');
    push(`${3 + i * 2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>\nendobj\n`);
    push(`${4 + i * 2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  }
  push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  const xref = body.length;
  body += `xref\n0 ${fontId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontId; i++) body += `${String(offsets[i - 1]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${fontId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, 'latin1');
}
function imagePdf(jpegBytes, width, height) {
  const enc = new TextEncoder(), chunks = [], at = [];
  let off = 0;
  const push = s => { const b = typeof s === 'string' ? enc.encode(s) : s; at.push(off); chunks.push(b); off += b.length; };
  const raw = s => { const b = typeof s === 'string' ? enc.encode(s) : s; chunks.push(b); off += b.length; };
  push('%PDF-1.4\n');
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
  raw(jpegBytes); raw('\nendstream\nendobj\n');
  const draw = enc.encode(`q ${width} 0 0 ${height} 0 500 cm /Im1 Do Q`);
  push(`5 0 obj\n<< /Length ${draw.length} >>\nstream\n`);
  raw(draw); raw('\nendstream\nendobj\n');
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) xref += `${String(at[i]).padStart(10, '0')} 00000 n \n`;
  return Buffer.concat([...chunks, enc.encode(xref), enc.encode(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${off}\n%%EOF`)]);
}

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'silent'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m05-ocr-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve() { throw Error('No inference allowed'); }},
  infer: async () => { throw Error('No inference allowed'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const results = [];
let failures = 0;
const check = (id, pass, detail) => {
  const line = `${pass ? 'PASS' : 'FAIL'} ${id} ${detail ?? ''}`.trim();
  results.push(line); console.log(line);
  if (!pass) failures++;
};

const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:'pilot'};}`;

async function openSession(language, user) {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}});
  await context.addInitScript(lang => { try { localStorage.setItem('bursyar-language', lang); } catch {} }, language);
  const page = await context.newPage();
  const docsRequests = [], offOrigin = [], uploads = [], pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => {
    const url = request.url();
    let parsed;
    try { parsed = new URL(url); } catch { return; }
    if (parsed.origin === origin && parsed.pathname.startsWith('/ocr/')) docsRequests.push(parsed.pathname);
    if (['http:', 'https:'].includes(parsed.protocol) && parsed.origin !== origin && parsed.origin !== apiBase) offOrigin.push(url);
  });
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') uploads.push({method: request.method(), path, body: request.postData() ?? ''});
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
  const status = page.locator('#documents > [role=status]');
  const fileInput = form.locator('input[type=file]');
  const consent = form.locator('input[type=checkbox]');
  const ocrSelect = form.locator('select');
  await expect(form).toBeVisible();
  const choose = async (name, mimeType, buffer) => {
    if (!(await consent.isChecked())) await consent.check();
    await fileInput.setInputFiles({name, mimeType, buffer});
    await form.locator('button[type=submit]').click();
  };
  const waitPreview = async () => {
    await expect(preview).toBeVisible({timeout: 180000});
    return preview.locator('textarea').inputValue();
  };
  const discard = async () => {
    await preview.locator('button').nth(1).click();
    await expect(preview).toBeHidden();
  };
  const save = async () => {
    await preview.locator('.document-preview-actions button').first().click();
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  };
  const render = (lines, rtl, type = 'image/png', layout = {}) => page.evaluate(async ({lines, rtl, type, layout}) => {
    const canvas = document.createElement('canvas');
    const lineGap = rtl ? 56 : 68;
    canvas.width = rtl ? (layout.width ?? 900) : 980;
    canvas.height = (layout.top ?? (rtl ? 60 : 60)) + lines.length * lineGap;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#111';
    if (rtl) {
      await document.fonts.load('700 48px "Noto Naskh Arabic"', lines.join(' '));
      g.font = '700 48px "Noto Naskh Arabic", sans-serif';
      g.direction = 'rtl'; g.textAlign = 'right';
    } else {
      g.font = '38px sans-serif';
    }
    lines.forEach((line, i) => g.fillText(line, rtl ? canvas.width - 30 : 30, (rtl ? 60 : 70) + i * lineGap));
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.92));
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, {lines, rtl, type, layout});
  return {context, page, form, preview, status, fileInput, consent, ocrSelect, choose, waitPreview, discard, save, render, docsRequests, offOrigin, uploads, pageErrors};
}

const marker = 'SYNTHETIC ENGLISH SCAN';
const englishLines = [marker, 'Degree: bachelor', 'GPA: 3.4/4'];
const englishPdfText = ['SYNTHETIC ENGLISH TEXT LAYER', 'Degree: bachelor', 'GPA: 3.4/4'];
try {
  for (const [language, defaultOcr, modelName] of [['fa', 'fas', 'fas'], ['ps', 'pus', 'pus']]) {
    const session = await openSession(language, 'm05-ocr-' + language);
    const {page, form, preview, ocrSelect, choose, waitPreview, discard, save, render, docsRequests, uploads} = session;
    check(`interface-${language}`, (await page.evaluate(() => document.documentElement.lang)) === language && (await page.evaluate(() => document.documentElement.dir)) === 'rtl', `${language} RTL document`);
    check(`default-ocr-${language}`, (await ocrSelect.inputValue()) === defaultOcr, `default=${await ocrSelect.inputValue()}`);

    // 1. English text-layer PDF: no OCR model should be needed.
    const beforeTextPdf = docsRequests.length;
    await choose('synthetic-english-text.pdf', 'application/pdf', textPdf([englishPdfText]));
    const pdfText = await waitPreview();
    const languagesLoaded = docsRequests.slice(beforeTextPdf).filter(path => path.startsWith('/ocr/lang/'));
    check(`text-pdf-${language}`, /SYNTHETIC ENGLISH TEXT LAYER/.test(pdfText) && /Degree:\s*bachelor/.test(pdfText) && /GPA:\s*3\.4\/4/.test(pdfText), JSON.stringify(pdfText.slice(0, 90)));
    check(`text-pdf-no-ocr-${language}`, languagesLoaded.length === 0, languagesLoaded.join(',') || 'no OCR language model loaded');
    await discard();

    // 2. English scanned PNG with the interface default (Dari/Pashto model).
    // The reading must fall back to English instead of showing manual fallback.
    const beforeScan = docsRequests.length;
    const png = Buffer.from(await render(englishLines, false));
    await choose('synthetic-english-scan.png', 'image/png', png);
    const scanText = await waitPreview();
    const scanModels = [...new Set(docsRequests.slice(beforeScan).filter(path => path.startsWith('/ocr/lang/')))];
    check(`scan-default-${language}`, scanText.includes(marker) && /Degree:\s*bachelor/.test(scanText) && /GPA:\s*3\.4\/4/.test(scanText), JSON.stringify(scanText.slice(0, 90)));
    check(`scan-default-fallback-${language}`, scanModels.some(path => path.endsWith(`/${modelName}.traineddata.gz`)) && scanModels.some(path => path.endsWith('/eng.traineddata.gz')), scanModels.join(' -> '));
    await expect(preview.locator('.document-review-original img')).toBeVisible();
    await save();
    const savedList = documents.list('m05-ocr-' + language);
    const saved = savedList.length ? documents.get('m05-ocr-' + language, savedList[savedList.length - 1].id) : null;
    check(`saved-photo-${language}`, !!saved && saved.extractionMethod === 'local_image_ocr' && saved.authenticity === 'not_verified' && saved.pending.length > 0, `method=${saved?.extractionMethod} authenticity=${saved?.authenticity} pending=${saved?.pending?.length}`);
    const uploadBodies = uploads.filter(entry => entry.method === 'POST' && entry.path === '/api/documents').map(entry => entry.body);
    check(`photo-privacy-${language}`, uploadBodies.length === 1 && !uploadBodies[0].includes('data:image') && !uploadBodies[0].includes('"preview"'), `upload body bytes=${uploadBodies[0]?.length ?? 0}`);

    // 3. PR #203 saved single-photo original page in the localized reader.
    const readerOriginal = page.locator('.document-reader-original');
    await expect(readerOriginal).toBeVisible({timeout: 20000});
    await expect(readerOriginal.locator('img')).toHaveAttribute('src', /^data:image\/(png|jpeg);base64,/);
    const claimSource = page.locator('.document-claim-source');
    await expect(claimSource.first()).toBeVisible();
    await claimSource.first().click();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveAttribute('src', /^data:image\/(png|jpeg);base64,/);
    check(`single-photo-original-${language}`, (await claimSource.first().textContent()).trim().length > 0, `localized source control "${(await claimSource.first().textContent()).trim()}"`);
    await dialog.locator('button').first().click();
    await expect(dialog).toBeHidden();

    // 4. English scanned PDF (image-only) with the interface default.
    const jpeg = Buffer.from(await render(englishLines, false, 'image/jpeg'));
    const beforePdfScan = docsRequests.length;
    await choose('synthetic-english-scan.pdf', 'application/pdf', imagePdf(jpeg, 980, 60 + englishLines.length * 68));
    const scannedPdfText = await waitPreview();
    const pdfModels = [...new Set(docsRequests.slice(beforePdfScan).filter(path => path.startsWith('/ocr/lang/')))];
    check(`scanned-pdf-default-${language}`, scannedPdfText.includes(marker) && /Degree:\s*bachelor/.test(scannedPdfText), JSON.stringify(scannedPdfText.slice(0, 90)));
    check(`scanned-pdf-fallback-${language}`, (await ocrSelect.inputValue()) === defaultOcr && pdfModels.every(path => path.startsWith('/ocr/lang/')), `selector=${await ocrSelect.inputValue()} models=${pdfModels.join(',') || 'already cached'}`);
    await discard();

    // 5. Local-script OCR must still work with the interface default model.
    const localLine = language === 'fa' ? 'مدرک تحصیلی: لیسانس' : 'تحصیلي کچه: لېسانس';
    const localPng = Buffer.from(await render(language === 'fa' ? [localLine, 'معدل: 17.5/20'] : [localLine], true));
    await choose(language === 'fa' ? 'synthetic-dari.png' : 'synthetic-pashto.png', 'image/png', localPng);
    const localText = await waitPreview();
    const localPass = language === 'fa' ? /لیسانس/.test(localText) : /(لېسانس|لبسانس)/.test(localText);
    check(`local-ocr-${language}`, localPass, JSON.stringify(localText.slice(0, 70)));
    await discard();

    check(`first-party-only-${language}`, session.offOrigin.length === 0, session.offOrigin.join(';') || 'no off-origin requests');
    check(`page-errors-${language}`, session.pageErrors.length === 0, session.pageErrors.join(';') || 'no page errors');
    await session.context.close();
  }

  // 6. Explicit English selection in the Pashto interface (no fallback needed).
  {
    const session = await openSession('ps', 'm05-ocr-explicit');
    const {ocrSelect, choose, waitPreview, discard, render, docsRequests} = session;
    await ocrSelect.selectOption('eng');
    const before = docsRequests.length;
    const png = Buffer.from(await render(englishLines, false));
    await choose('explicit-english.png', 'image/png', png);
    const text = await waitPreview();
    const models = [...new Set(docsRequests.slice(before).filter(path => path.startsWith('/ocr/lang/')))];
    check('explicit-eng-in-ps', text.includes(marker) && /Degree:\s*bachelor/.test(text), JSON.stringify(text.slice(0, 90)));
    check('explicit-eng-model-only', models.length === 1 && models[0].endsWith('/eng.traineddata.gz'), models.join(','));
    await discard();
    await session.context.close();
  }
  console.log(results.join('\n'));
} finally {
  await browser.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
if (failures) {
  console.error(`MISSION 05 MULTILINGUAL OCR FAILURES: ${failures}`);
  process.exit(1);
}
console.log('MISSION 05 MULTILINGUAL OCR PASSED');
