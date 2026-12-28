// Mission 25 real PDF regression gate. Uses the ACTUAL pinned PDF.js and
// self-hosted Tesseract assets served from the application origin, the real
// local extractor and the real engine HTTP API (mocked auth only). Synthetic
// fixtures only: mixed text+scan PDF, real RC4-128 password-protected PDF,
// low-quality readable and illegible scans, manual transcription fallback and
// a full 50-page save + retrieval + reload.
// Run: node verification/mission25-pdf-regressions-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {textPdf, multiPagePdf, passwordProtectedPdf} from './fixtures/synthetic-pdf.mjs';

const reportPath = process.env.MISSION25_PDF_REPORT ?? 'verification/artifacts/m25-pdf-regressions.json';
mkdirSync(join(reportPath, '..'), {recursive: true});

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m25-pdf-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve() { throw Error('No inference allowed'); }},
  infer: async () => { throw Error('No inference allowed'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const user = 'm25-pdf-regressions';
const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const checks = [];
let failures = 0;
const check = (id, condition, detail) => {
  const line = `${condition ? 'PASS' : 'FAIL'} ${id} ${detail}`;
  checks.push({id, pass: !!condition, detail});
  console.log(line);
  if (!condition) failures++;
};

const apiGet = async path => {
  const response = await fetch(apiBase + path, {headers: {authorization: `Bearer ${user}`, origin, 'content-type': 'application/json'}});
  const text = await response.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = text; }
  return {status: response.status, body};
};

try {
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  let writes = 0;
  const externalPosts = [];
  const consoleErrors = [];
  page.on('pageerror', error => consoleErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) consoleErrors.push(message.text()); });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.origin !== apiBase && request.method() !== 'GET') externalPosts.push(request.method() + ' ' + url.origin);
  });
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return "${user}";}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:'pilot'};}`}));
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && path === '/api/documents') writes++;
    const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
    const response = await fetch(apiBase + path, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData()} : {})});
    await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
  });
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  await expect(form).toBeVisible({timeout: 15000});
  await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
  const file = form.locator('input[type=file]');
  const status = page.locator('#documents > [role=status]');
  const preview = page.locator('.document-extraction-preview');
  const previewProvenance = page.locator('.document-preview-provenance');
  const submit = () => form.locator('button[type=submit]').click();
  const setFile = async (name, buffer) => {
    if (!(await form.locator('input[type=checkbox]').isChecked())) await form.locator('input[type=checkbox]').check();
    await file.setInputFiles({name, mimeType: 'application/pdf', buffer});
  };
  const expectPreview = async (id, timeout = 300000) => {
    try {
      await expect(preview).toBeVisible({timeout});
    } catch {
      const text = await status.textContent();
      check(id + '-preview', false, `preview hidden; status=${JSON.stringify((text || '').slice(0, 120))}`);
      throw Error(`${id}: preview did not open`);
    }
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  };
  const previewText = () => preview.locator('textarea').inputValue();
  const confirmPreview = async () => {
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
    await preview.locator('button').first().click();
    await expect(page.locator('.document-source')).not.toHaveCount(0, {timeout: 30000});
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  };
  const lastRecord = () => {
    const all = documents.list(user);
    return documents.get(user, all[all.length - 1].id);
  };
  const render = (lines, {type = 'image/jpeg', quality = 0.9, mode = 'clean'} = {}) => page.evaluate(async ({lines, type, quality, mode}) => {
    const canvas = document.createElement('canvas');
    const top = 64, lineHeight = 58;
    canvas.width = 900; canvas.height = top + lines.length * lineHeight;
    const g = canvas.getContext('2d');
    g.fillStyle = mode === 'faint' ? '#f8f8f8' : '#ffffff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (mode === 'degraded') {
      let seed = 20261222;
      const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      for (let index = 0; index < 1500; index++) {
        const shade = 200 + Math.floor(random() * 45);
        g.fillStyle = `rgb(${shade},${shade},${shade})`;
        g.fillRect(random() * canvas.width, random() * canvas.height, 1 + random() * 2, 1 + random() * 2);
      }
    }
    g.fillStyle = mode === 'degraded' ? '#555555' : mode === 'faint' ? '#f1f1f1' : '#111111';
    g.font = '36px sans-serif';
    lines.forEach((line, index) => g.fillText(line, 30, top + index * lineHeight));
    let out = canvas;
    if (mode === 'degraded') {
      // Slightly blurred, noisy, strongly JPEG-compressed scan capture.
      const blur = document.createElement('canvas');
      blur.width = canvas.width; blur.height = canvas.height;
      const bg = blur.getContext('2d');
      bg.filter = 'blur(0.4px)';
      bg.drawImage(canvas, 0, 0);
      out = blur;
    }
    const blob = await new Promise(resolve => out.toBlob(resolve, type, quality));
    return {bytes: [...new Uint8Array(await blob.arrayBuffer())], width: out.width, height: out.height};
  }, {lines, type, quality, mode});

  // ---- 1. Mixed scanned + selectable-text PDF ---------------------------------
  const scanned = await render(['SCANNED SYNTHETIC PAGE TWO', 'GPA: 3.2/4'], {quality: 0.92});
  const mixedPdf = multiPagePdf([
    ['SYNTHETIC TEXT PAGE ONE', 'Degree: bachelor'],
    {image: {bytes: Buffer.from(scanned.bytes), width: scanned.width, height: scanned.height}},
    ['SYNTHETIC TEXT PAGE THREE']
  ]);
  await setFile('synthetic-mixed-text-and-scan.pdf', mixedPdf);
  await submit();
  await expectPreview('01-mixed-pdf');
  const mixedText = await previewText();
  const mixedProvenance = await previewProvenance.textContent();
  check('01-mixed-pdf-text', /SYNTHETIC TEXT PAGE ONE/.test(mixedText) && /Degree:\s*bachelor/.test(mixedText) && /SYNTHETIC TEXT PAGE THREE/.test(mixedText), JSON.stringify(mixedText.slice(0, 100)));
  check('01-mixed-pdf-ocr-page', /SCANNED\s+SYNTHETIC\s+PAGE\s+TWO/i.test(mixedText) && /GPA:?\s*3\.2\s*\/\s*4/.test(mixedText), JSON.stringify(mixedText.replace(/\s+/g, ' ').slice(0, 140)));
  check('01-mixed-pdf-provenance', /Extracted 3 of 3 pages \(2 text layer, 1 OCR\)\./.test(mixedProvenance || ''), JSON.stringify(mixedProvenance));
  check('01-mixed-pdf-no-write-before-confirm', writes === 0 && documents.list(user).length === 0, `writes=${writes}`);

  await confirmPreview();
  const mixedStored = lastRecord();
  const mixedDoc = await apiGet(`/api/documents/${mixedStored.id}`);
  const mixedReaderProvenance = await page.locator('#documents .document-page-provenance').textContent();
  check('02-mixed-pdf-saved-provenance', mixedStored.authenticity === 'not_verified' && mixedStored.extractionMethod === 'local_pdf_text_or_ocr' && JSON.stringify(mixedStored.pageProvenance.pages.map(page => page.method)) === JSON.stringify(['text', 'ocr', 'text']), JSON.stringify(mixedStored.pageProvenance.pages.map(page => [page.page, page.method])));
  check('02-mixed-pdf-claims', mixedStored.pending.some(claim => claim.field === 'degree' && claim.sourcePage === 1) && mixedStored.pending.some(claim => claim.field === 'gpa' && claim.sourcePage === 2), JSON.stringify(mixedStored.pending.map(claim => [claim.field, claim.sourcePage])));
  const claimProvenance = await page.locator('#documents .document-claim .document-provenance').allTextContents();
  check('02-mixed-pdf-reader', /PDF: 3 pages · extracted 3 \(text layer \+ OCR\)/.test(mixedReaderProvenance || '') && claimProvenance.some(text => /Page 1/.test(text)) && claimProvenance.some(text => /Page 2/.test(text)), `provenance=${JSON.stringify(mixedReaderProvenance)} claims=${JSON.stringify(claimProvenance)}`);
  check('02-mixed-pdf-http-retrieval', mixedDoc.status === 200 && mixedDoc.body.id === mixedStored.id && /SYNTHETIC TEXT PAGE THREE/.test(mixedDoc.body.text) && mixedDoc.body.pageProvenance.pages[1].method === 'ocr', `status=${mixedDoc.status}`);

  // ---- 2. Real password-protected PDF -----------------------------------------
  const encryptedPdf = passwordProtectedPdf([['SYNTHETIC ENCRYPTED SECRET', 'Degree: master']], {
    userPassword: 'synthetic-user-pass', ownerPassword: 'synthetic-owner-pass'
  });
  const probe = await page.evaluate(async ({bytes, password}) => {
    const {pdfRuntime} = await import('/src/pdf-runtime.js');
    const lib = pdfRuntime();
    const options = {isEvalSupported: false, enableScripting: false, useSystemFonts: false, stopAtErrors: true};
    const missingTask = lib.getDocument({...options, data: new Uint8Array(bytes)});
    let missing;
    try { const document = await missingTask.promise; missing = {opened: true, pages: document.numPages}; await document.destroy(); }
    catch (error) { missing = {opened: false, name: error?.name, code: error?.code}; }
    try { await missingTask.destroy(); } catch {}
    const passwordTask = lib.getDocument({...options, data: new Uint8Array(bytes), password});
    let withPassword;
    try {
      const document = await passwordTask.promise;
      const loaded = await document.getPage(1);
      const content = await loaded.getTextContent();
      withPassword = {opened: true, pages: document.numPages, text: content.items.map(item => item.str ?? '').join(' ')};
      await document.destroy();
    } catch (error) { withPassword = {opened: false, name: error?.name, message: error?.message}; }
    return {missing, withPassword};
  }, {bytes: [...encryptedPdf], password: 'synthetic-user-pass'});
  check('03-encrypted-pdf-real-probe', probe.missing.opened === false && probe.missing.name === 'PasswordException' && probe.missing.code === 1 && probe.withPassword.opened === true && probe.withPassword.pages === 1 && /SYNTHETIC ENCRYPTED SECRET/.test(probe.withPassword.text || ''), JSON.stringify(probe));

  const writesBeforeEncrypted = writes;
  const countBeforeEncrypted = documents.list(user).length;
  await setFile('synthetic-password-protected.pdf', encryptedPdf);
  await submit();
  await expect(status).toContainText('This PDF is password-protected. Remove the password or export an unlocked copy, then try again. BursYar cannot open encrypted PDFs.', {timeout: 60000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  check('04-encrypted-pdf-rejected-safely', !(await preview.isVisible()) && writes === writesBeforeEncrypted && documents.list(user).length === countBeforeEncrypted, `status=${JSON.stringify((await status.textContent() || '').slice(0, 70))} writes=${writes}`);

  // ---- 3. Low-quality but readable scan ---------------------------------------
  const degraded = await render(['SYNTHETIC LOW QUALITY SCAN', 'Degree: master'], {quality: 0.6, mode: 'degraded'});
  const degradedPdf = multiPagePdf([{image: {bytes: Buffer.from(degraded.bytes), width: degraded.width, height: degraded.height}}]);
  const writesBeforeDegraded = writes;
  await setFile('synthetic-low-quality-scan.pdf', degradedPdf);
  await submit();
  await expectPreview('05-low-quality-scan');
  const degradedText = await previewText();
  const degradedProvenance = await previewProvenance.textContent();
  check('05-low-quality-scan-readable', /SYNTHETIC\s+LOW\s+QUALITY\s+SCAN/i.test(degradedText) && /Degree:?\s*master/i.test(degradedText), JSON.stringify(degradedText.replace(/\s+/g, ' ').slice(0, 120)));
  check('05-low-quality-scan-provenance', /Extracted 1 of 1 page \(0 text layer, 1 OCR\)\./.test(degradedProvenance || '') && writes === writesBeforeDegraded, JSON.stringify(degradedProvenance));
  await confirmPreview();
  const degradedStored = lastRecord();
  check('06-low-quality-scan-saved-unverified', degradedStored.authenticity === 'not_verified' && degradedStored.pageProvenance.pages[0].method === 'ocr' && degradedStored.pending.some(claim => claim.field === 'degree' && claim.sourcePage === 1), JSON.stringify(degradedStored.pending.map(claim => [claim.field, claim.sourcePage])));

  // ---- 4. Illegible low-quality scan -> explicit manual transcription ---------
  const faint = await render(['SYNTHETIC ILLEGIBLE SCAN', 'Degree: master'], {quality: 0.35, mode: 'faint'});
  const faintPdf = multiPagePdf([{image: {bytes: Buffer.from(faint.bytes), width: faint.width, height: faint.height}}]);
  const writesBeforeManual = writes;
  const countBeforeManual = documents.list(user).length;
  await setFile('synthetic-illegible-scan.pdf', faintPdf);
  await submit();
  await expectPreview('07-illegible-scan');
  const manualText = await previewText();
  const manualStatus = await status.textContent();
  check('07-illegible-scan-no-invented-text', manualText.trim() === '' && writes === writesBeforeManual && documents.list(user).length === countBeforeManual, `ocr=${JSON.stringify(manualText.slice(0, 60))} writes=${writes}`);
  check('07-illegible-scan-manual-fallback', /Text recognition \(OCR\) could not read this scan\. Type or paste the visible text below\. This is recorded as your own transcription, not as text read from the file or as proof of who issued it\./.test(manualStatus || ''), JSON.stringify((manualStatus || '').slice(0, 90)));
  await preview.locator('textarea').fill('Degree: master');
  await confirmPreview();
  const manualStored = lastRecord();
  check('08-manual-transcription-recorded', manualStored.extractionMethod === 'manual_transcription_from_pdf' && manualStored.authenticity === 'not_verified' && !manualStored.pageProvenance, `method=${manualStored.extractionMethod}`);
  const degreeClaim = page.locator('#documents .document-claim').filter({has: page.locator('legend', {hasText: 'Degree'})});
  await degreeClaim.locator('select').selectOption('accept');
  await page.locator('#documents form:has(.document-claim) button[type=submit]').click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(0, {timeout: 20000});
  const manualProfile = await apiGet('/api/profile');
  const degree = manualProfile.body.degree;
  check('08-manual-transcription-user-declared', degree?.value === 'master' && degree?.origin === 'user_declared' && degree?.verificationStatus === 'not_verified' && Array.isArray(degree?.claimIds) && degree.claimIds.length === 0, JSON.stringify({value: degree?.value, origin: degree?.origin, verificationStatus: degree?.verificationStatus, claimIds: degree?.claimIds}));

  // ---- 5. Full 50-page document save and retrieval ----------------------------
  const fiftyPages = Array.from({length: 50}, (_, index) => {
    const number = index + 1;
    if (number === 1) return ['SYNTHETIC FIFTY PAGE RECORD - NOT A CERTIFICATE', 'Degree: bachelor'];
    if (number === 50) return ['GPA: 3.5/4', 'SYNTHETIC END OF RECORD'];
    return [`SYNTHETIC TRANSCRIPT PAGE ${number}`];
  });
  const fiftyPdf = textPdf(fiftyPages);
  const writesBeforeFifty = writes;
  await setFile('synthetic-fifty-page-record.pdf', fiftyPdf);
  await submit();
  await expectPreview('09-fifty-page-preview');
  const fiftyText = await previewText();
  const fiftyProvenance = await previewProvenance.textContent();
  check('09-fifty-page-extracted', fiftyText.includes('SYNTHETIC FIFTY PAGE RECORD - NOT A CERTIFICATE') && fiftyText.includes('SYNTHETIC TRANSCRIPT PAGE 25') && fiftyText.includes('SYNTHETIC END OF RECORD') && /Degree:\s*bachelor/.test(fiftyText) && /GPA:\s*3\.5\/4/.test(fiftyText), `chars=${fiftyText.length}`);
  check('09-fifty-page-provenance', /Extracted 50 of 50 pages \(50 text layer, 0 OCR\)\./.test(fiftyProvenance || '') && writes === writesBeforeFifty, JSON.stringify(fiftyProvenance));
  await confirmPreview();
  const fiftyStored = lastRecord();
  const fiftyDoc = await apiGet(`/api/documents/${fiftyStored.id}`);
  const fiftyReaderProvenance = await page.locator('#documents .document-page-provenance').textContent();
  check('10-fifty-page-saved', fiftyStored.extractionMethod === 'local_pdf_text_or_ocr' && fiftyStored.authenticity === 'not_verified' && fiftyStored.pageProvenance.pageCount === 50 && fiftyStored.pageProvenance.selectedPages.length === 50 && writes === writesBeforeFifty + 1, `chars=${fiftyStored.text.length} writes=${writes}`);
  check('10-fifty-page-claims-pages', fiftyStored.pending.some(claim => claim.field === 'degree' && claim.sourcePage === 1) && fiftyStored.pending.some(claim => claim.field === 'gpa' && claim.sourcePage === 50), JSON.stringify(fiftyStored.pending.map(claim => [claim.field, claim.sourcePage])));
  check('10-fifty-page-http-retrieval', fiftyDoc.status === 200 && fiftyDoc.body.text === fiftyStored.text && fiftyDoc.body.pageProvenance.pageCount === 50 && /SYNTHETIC END OF RECORD/.test(fiftyDoc.body.text), `status=${fiftyDoc.status} chars=${fiftyDoc.body.text?.length}`);
  check('10-fifty-page-reader-provenance', /PDF: 50 pages · extracted 50 \(text layer\)/.test(fiftyReaderProvenance || ''), JSON.stringify(fiftyReaderProvenance));

  // Reload the page and reopen the saved 50-page document from the library.
  await page.reload();
  await expect(page.locator('html[data-view="tools"]')).toBeAttached({timeout: 15000});
  await expect(page.locator('#documents > form')).toBeVisible({timeout: 15000});
  // The library populates itself on mount (#91). Do not click refresh here: a
  // refresh in flight during selection replaces the options and resets the
  // chooser to the first document, so Open reopens the 3-page file instead.
  const chooser = page.locator('#documents > fieldset select');
  await expect.poll(async () => chooser.locator(`option[value="${fiftyStored.id}"]`).count(), {timeout: 30000}).toBeGreaterThan(0);
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  await chooser.selectOption(fiftyStored.id);
  await expect(chooser).toHaveValue(fiftyStored.id);
  await page.locator('#documents [data-action="open-document"]').click();
  // Wait for the selected 50-page reader itself, not just any visible reader.
  await expect(page.locator('#documents .document-page-provenance')).toContainText('PDF: 50 pages · extracted 50 (text layer)', {timeout: 30000});
  await expect(page.locator('#documents .document-source')).toContainText('SYNTHETIC END OF RECORD', {timeout: 15000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
  const reopenedProvenance = await page.locator('#documents .document-page-provenance').textContent();
  const reopenedText = await page.locator('#documents .document-source').textContent();
  check('11-fifty-page-reload-reopen', /PDF: 50 pages · extracted 50 \(text layer\)/.test(reopenedProvenance || '') && reopenedText.includes('SYNTHETIC FIFTY PAGE RECORD - NOT A CERTIFICATE') && reopenedText.includes('SYNTHETIC END OF RECORD'), `provenance=${JSON.stringify(reopenedProvenance)}`);

  check('privacy-no-exfil', externalPosts.length === 0, externalPosts.join(';') || 'no off-origin writes');
  check('no-console-errors', consoleErrors.length === 0, consoleErrors.join(' | ') || 'no page or console errors');
  await context.close();
} catch (error) {
  check('suite-error', false, String(error?.message ?? error).slice(0, 500));
  throw error;
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
  writeFileSync(reportPath, JSON.stringify({mode: 'REAL_PDFJS_REAL_TESSERACT_REAL_ENGINE_MOCKED_AUTH_SYNTHETIC_FIXTURES', generatedAt: new Date().toISOString(), checks, failures}, null, 2));
}
if (failures) {
  console.error(`MISSION 25 PDF REGRESSION FAILURES: ${failures}`);
  process.exit(1);
}
console.log('MISSION 25 PDF REGRESSIONS PASSED');
