// Mission 52B DOC-01/DOC-02 browser acceptance with synthetic local fixtures.
// Real UI, real Vite server and real local document API run here. Only identity
// and the local extraction worker are mocked; no hosted service or inference is
// contacted. Run: node verification/mission52b-doc-recovery-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const outDir = 'verification/artifacts/mission52b-doc-recovery';
mkdirSync(outDir, {recursive: true});
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m52b-doc-recovery-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const forbidden = () => { throw Error('Inference is forbidden in DOC browser checks'); };
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve: forbidden}, infer: async () => forbidden(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';

function authMock(uid) {
  return `
let current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student',email:'student@example.test'};const listeners=new Set();
export function keepSignedIn(){return false;}export function setKeepSignedIn(){}
export async function signIn(){current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student',email:'student@example.test'};for(const listener of listeners)listener(current);}
export async function signOut(){current=null;for(const listener of listeners)listener(null);}
export async function onAuthChange(callback){listeners.add(callback);setTimeout(()=>callback(current),0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){if(current)return current.uid;throw Object.assign(Error('Sign in required'),{code:'signInRequired'});}
export async function accountAction(){throw Error();}export async function currentAccount(){return null;}
export function identityEndsSession(){return true;}
export async function recheckIdentity(){return null;}
export async function getAccountCapability(){return current?{authenticated:true,enrolled:true,enrollment:'enrolled'}:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}`;
}

const extractionMock = `
const png=${JSON.stringify(PNG)};
export function progressSummary(){return null;}
export async function extractDocumentText(file,options={}){
 window.__calls=window.__calls||[];
 window.__calls.push({name:file.name,ocrLanguage:options.ocrLanguage??null,pages:options.pages??null,mode:options.mode??'standard'});
 if(/\.txt$/i.test(file.name)){const text=await file.text();return {text,method:'utf8_text'};}
 if(options.pages){
  if(window.__reprocessResult)return structuredClone(window.__reprocessResult);
  return {text:'',method:'local_pdf_text_or_ocr',review:{mode:'high',pages:[{page:Number(options.pages),method:'ocr',confidence:0,lowConfidenceLines:[],warnings:['ocr_unreadable'],preprocessing:[],orientationDegrees:0,status:'review',preview:png}],warnings:[],retries:0}};
 }
 return structuredClone(window.__extractionPlan);
}`;

function planForPdf(pageCount, {emptyPages = []} = {}) {
  let text = '', cursor = 0;
  const pages = [], reviewPages = [];
  for (let page = 1; page <= pageCount; page += 1) {
    if (page > 1) { text += '\n'; cursor += 1; }
    const empty = emptyPages.includes(page);
    const body = empty ? '' : `Page ${page}: synthetic record ${page}`;
    const start = cursor;
    text += body; cursor += body.length;
    const method = empty || page % 2 === 0 ? 'ocr' : 'text';
    pages.push({page, method, chars: body.length, start, end: cursor});
    reviewPages.push({page, method, confidence: empty ? 0 : 88, lowConfidenceLines: [], warnings: empty ? ['ocr_unreadable'] : [], preprocessing: [], orientationDegrees: 0, status: empty ? 'review' : 'ok', preview: PNG});
  }
  return {text, method: 'local_pdf_text_or_ocr', pageProvenance: {pageCount, selectedPages: Array.from({length: pageCount}, (_, index) => index + 1), partial: false, pages}, review: {mode: 'standard', pages: reviewPages, warnings: [], retries: 0}};
}

function provenanceForTexts(texts, methods, languages) {
  let text = '', cursor = 0;
  const pages = [];
  for (const [index, body] of texts.entries()) {
    if (index > 0) { text += '\n'; cursor += 1; }
    const start = cursor; text += body; cursor += body.length;
    pages.push({page: index + 1, method: methods[index], chars: body.length, start, end: cursor, confidence: 88, status: index === 0 ? 'review' : 'ok', warnings: index === 0 ? ['language_uncertain'] : [], language: languages[index]});
  }
  return {text, pageProvenance: {pageCount: texts.length, selectedPages: texts.map((_, index) => index + 1), partial: false, pages}};
}

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const contexts = [];
const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({name, ok: !!condition, detail: String(detail)});
  console.log(`${condition ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) throw Error(`Check failed: ${name}${detail ? ` — ${detail}` : ''}`);
};

async function openDocumentsPage(page) {
  await page.waitForTimeout(400);
  if (await page.locator('#student-dashboard:not([hidden])').count()) {
    await page.locator('.dashboard-brand').click();
    await expect(page.locator('.site:not([hidden])')).toBeVisible({timeout: 15000});
  }
  await page.evaluate(() => { location.hash = '#top'; });
  await expect(page.locator('.bx-hero')).toBeVisible({timeout: 15000});
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  await expect(page.locator('#documents')).toBeVisible({timeout: 15000});
}

async function newPage(uid, language = 'en', viewport = {width: 1280, height: 900}) {
  const context = await browser.newContext({viewport, reducedMotion: 'reduce'});
  contexts.push(context);
  const page = await context.newPage();
  page.on('pageerror', error => console.log('PAGE ERROR', uid, String(error).slice(0, 180)));
  await page.addInitScript(lang => { try { localStorage.setItem('bursyar-language', lang); } catch {} }, language);
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(uid)}));
  await page.route('**/src/document-extraction.js', route => route.fulfill({contentType: 'text/javascript', body: extractionMock}));
  const state = {dropNextUpload: false, staleListBody: null, uploads: 0};
  await page.route('**/api/**', async route => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/analyze') throw Error('inference forbidden');
    if (request.method() === 'POST' && pathname === '/api/documents') state.uploads += 1;
    if (request.method() === 'GET' && pathname === '/api/documents' && state.staleListBody) {
      const body = state.staleListBody; state.staleListBody = null;
      await route.fulfill({status: 200, contentType: 'application/json', body});
      return;
    }
    const response = await fetch(apiUrl + pathname, {
      method: request.method(),
      headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'},
      ...(['POST', 'PUT', 'PATCH'].includes(request.method()) ? {body: request.postData() ?? ''} : {})
    });
    if (request.method() === 'POST' && pathname === '/api/documents' && state.dropNextUpload) {
      state.dropNextUpload = false;
      await route.abort('failed');
      return;
    }
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  await page.goto(origin + '/#top', {waitUntil: 'domcontentloaded'});
  await openDocumentsPage(page);
  return {page, state};
}

async function waitLibraryReady(page) {
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  await expect(page.locator('#documents > form')).toBeVisible({timeout: 15000});
}

async function uploadExtraction(page, {name, mime, plan, ocrLanguage}) {
  await page.evaluate(plan => { window.__extractionPlan = plan; window.__calls = []; window.__reprocessResult = null; }, plan);
  const form = page.locator('#documents > form');
  if (ocrLanguage) await form.locator('select').first().selectOption(ocrLanguage);
  await form.locator('input[type=file]').setInputFiles({name, mimeType: mime, buffer: Buffer.from('%PDF-1.4 synthetic fixture')});
  await form.locator('input[type=checkbox]').check();
  await form.locator('button[type=submit]').click();
  await expect(page.locator('.document-extraction-preview')).toBeVisible({timeout: 20000});
}

async function savePreview(page) {
  await page.locator('.document-preview-actions button').first().click();
  await expect(page.locator('#documents .document-source')).toBeVisible({timeout: 20000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
}

async function uploadPaste(page, text) {
  await page.locator('#documents .document-paste summary').click();
  await page.locator('#documents .document-paste textarea').fill(text);
  await page.locator('#document-consent').check();
  await page.locator('#documents > form button[type=submit]').click();
  await expect(page.locator('#documents .document-source')).toContainText(text.split('\n')[0], {timeout: 20000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
}

async function acceptClaim(page) {
  // A card click opens the document under the shared busy lock. Wait for that
  // render to finish before selecting, or the new render can reset the select.
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  const select = page.locator('#documents .document-claim select').first();
  await expect(select).toBeVisible({timeout: 15000});
  await select.selectOption('accept');
  const submit = page.locator('#documents form').filter({has: page.locator('.document-claim')}).locator('button[type=submit]');
  await expect(submit).toBeEnabled({timeout: 15000});
  await submit.click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(0, {timeout: 20000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
}

async function confirmDeleteFromReader(page) {
  await page.locator('#documents [data-action="delete-document"]').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

try {
  // ---------------- Main owner: uploads, reader, manual/reprocess, evidence ----------------
  const uid = 'doc-recovery-main';
  const {page, state} = await newPage(uid, 'en');
  await waitLibraryReady(page);
  check('library-empty-state', await page.locator('#documents .document-library-item').count() === 0);

  // 1-page PDF + image document with preserved OCR language.
  await uploadExtraction(page, {name: 'one-page.pdf', mime: 'application/pdf', plan: planForPdf(1), ocrLanguage: 'eng'});
  let calls = await page.evaluate(() => window.__calls);
  check('ocr-language-sent-1page', calls.at(-1)?.ocrLanguage === 'eng', JSON.stringify(calls.at(-1)));
  check('preview-1page-tabs', await page.locator('.document-review-tabs button').count() === 1);
  check('preview-1page-original', await page.locator('.document-review-original img').isVisible());
  await savePreview(page);
  await waitLibraryReady(page);
  let savedList = documents.list(uid);
  const onePage = savedList.find(doc => doc.pageCount === 1 && doc.ocrLanguage === 'eng');
  check('server-1page-metadata', !!onePage && documents.get(uid, onePage.id).pageProvenance.pages.length === 1, JSON.stringify(onePage));
  check('library-card-actions', await page.locator(`#documents .document-library-item[data-document-id="${onePage.id}"] button[data-action="open-document-item"]`).isVisible() && await page.locator(`#documents .document-library-item[data-document-id="${onePage.id}"] button[data-action="review-document-item"]`).isVisible() && await page.locator(`#documents .document-library-item[data-document-id="${onePage.id}"] button[data-action="delete-document-item"]`).isVisible());
  check('reader-1page-numbering', await page.locator('.document-page-reader-status').textContent() === 'Page 1 of 1');

  // 19-page PDF with empty pages 2 and 3: page-specific reprocess and manual transcription.
  await uploadExtraction(page, {name: 'nineteen.pdf', mime: 'application/pdf', plan: planForPdf(19, {emptyPages: [2, 3]}), ocrLanguage: 'mixed'});
  check('preview-19page-tabs', await page.locator('.document-review-tabs button').count() === 19);
  await expect(page.locator('.document-review-missing')).toContainText('Page 2', {timeout: 10000});
  await expect(page.locator('.document-review-missing')).toContainText('Page 3', {timeout: 10000});
  check('preview-19page-unreadable-warning', true);
  await page.locator('.document-review-tabs button[data-page="2"]').click();
  await page.evaluate(png => {
    window.__reprocessResult = {text: 'Reprocessed page two has readable text.', method: 'local_pdf_text_or_ocr', review: {mode: 'high', pages: [{page: 2, method: 'ocr', confidence: 91, lowConfidenceLines: [], warnings: [], preprocessing: [], orientationDegrees: 0, status: 'ok', preview: png}], warnings: [], retries: 0}};
  }, PNG);
  await page.locator('[data-action="reprocess-page"]').click();
  await expect(page.locator('.document-extraction-preview textarea')).toHaveValue(/Reprocessed page two has readable text\./, {timeout: 20000});
  calls = await page.evaluate(() => window.__calls);
  check('page-reprocess-is-page-specific', calls.filter(call => call.pages === '2').length === 1 && calls.at(-1).ocrLanguage === 'mixed', JSON.stringify(calls.at(-1)));
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  await page.locator('.document-review-tabs button[data-page="3"]').click();
  await page.locator('[data-action="manual-page-text"]').click();
  const manualDialog = page.locator('.document-manual-dialog');
  await expect(manualDialog).toBeVisible();
  check('manual-dialog-single-preview-textarea', await page.locator('.document-extraction-preview textarea').count() === 1);
  await manualDialog.locator('textarea').fill('د پاڼې درېیم متن\nDegree: master');
  await manualDialog.locator('button.primary-link').click();
  await expect(manualDialog).not.toBeVisible();
  await expect(page.locator('.document-extraction-preview textarea')).toHaveValue(/د پاڼې درېیم متن/);
  await savePreview(page);
  await waitLibraryReady(page);
  savedList = documents.list(uid);
  const nineteen = savedList.find(doc => doc.pageCount === 19);
  const nineteenDetail = documents.get(uid, nineteen.id);
  check('server-19page-provenance', nineteenDetail.pageProvenance.pages.length === 19 && nineteenDetail.text.includes('Reprocessed page two') && nineteenDetail.text.includes('د پاڼې درېیم متن'), JSON.stringify({pages: nineteenDetail.pageProvenance.pages.length, language: nineteenDetail.ocrLanguage}));
  const manualPage = nineteenDetail.pageProvenance.pages.find(page => page.page === 3);
  check('manual-transcription-provenance', manualPage?.warnings?.includes('manual_transcription') === true && manualPage.status === 'review' && manualPage.chars > 0, JSON.stringify(manualPage));
  check('reader-19page-select-options', await page.locator('#document-reader-page-select option').count() === 19);
  // The reader may open on the page of a pending claim; selecting page 1 must
  // always show reliable numbering and navigation.
  await page.locator('#document-reader-page-select').selectOption('1');
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 1 of 19');
  check('reader-19page-numbering', (await page.locator('.document-page-reader-status').textContent()) === 'Page 1 of 19' && await page.locator('[data-action="reader-previous-page"]').isDisabled());
  check('reader-19page-original-preview', await page.locator('.document-reader-original').isVisible() && await page.locator('[data-action="enlarge-reader-page"]').isVisible());
  await page.locator('[data-action="reader-next-page"]').click();
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 2 of 19');
  await expect(page.locator('.document-page-text')).toContainText('Reprocessed page two');
  await page.locator('[data-action="reader-next-page"]').click();
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 3 of 19');
  await expect(page.locator('.document-page-text')).toContainText('د پاڼې درېیم متن');
  // Edit a saved page in the reopened reader: the edit is owner-scoped, saved
  // to the server, keeps page numbering and marks the page manual.
  await expect(page.locator('[data-action="edit-reader-page"]')).toBeVisible();
  await page.locator('[data-action="edit-reader-page"]').click();
  await expect(manualDialog).toBeVisible();
  await manualDialog.locator('textarea').fill('Saved page three manual text\nDegree: master');
  await manualDialog.locator('button.primary-link').click();
  await expect(manualDialog).not.toBeVisible();
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 3 of 19');
  check('reader-saved-page-edit-text', (await page.locator('.document-page-text').textContent()).includes('Saved page three manual text'));
  const editedDetail = documents.get(uid, nineteen.id);
  const editedPage = editedDetail.pageProvenance.pages.find(entry => entry.page === 3);
  check('reader-saved-page-edit-persisted', editedDetail.text.includes('Saved page three manual text') && editedDetail.pageProvenance.pages.length === 19 && editedPage?.warnings?.includes('manual_transcription') === true && editedPage?.status === 'review', JSON.stringify(editedPage));
  check('reader-saved-page-edit-focus', await page.locator('#documents').evaluate(node => node.contains(document.activeElement) && document.activeElement !== document.body));
  await page.locator('#document-reader-page-select').selectOption('19');
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 19 of 19');
  await expect(page.locator('.document-page-text')).toContainText('Page 19: synthetic record 19');
  await page.locator('[data-action="enlarge-reader-page"]').click();
  const enlarge = page.locator('dialog.document-original-dialog');
  await expect(enlarge).toBeVisible();
  await enlarge.locator('[data-action="zoom-in"]').click();
  check('reader-zoom-enlargement', await enlarge.locator('.document-original-dialog-viewport').getAttribute('data-zoom') === '125');
  await enlarge.locator('[data-action="fullscreen-page"]').click();
  await expect(enlarge.locator('[data-action="fullscreen-page"]')).toHaveAttribute('aria-pressed', 'true');
  const fullscreenActive = await page.evaluate(() => document.fullscreenElement?.classList?.contains('document-original-dialog') === true || document.querySelector('dialog.document-original-dialog')?.classList?.contains('is-fullscreen-fallback') === true);
  check('reader-fullscreen-toggle', fullscreenActive);
  await enlarge.locator('[data-action="fullscreen-page"]').click();
  await expect(enlarge.locator('[data-action="fullscreen-page"]')).toHaveAttribute('aria-pressed', 'false');
  await enlarge.locator('[data-action="close-enlarged-page"]').click();
  await expect(enlarge).not.toBeVisible();

  // 50-page PDF: page navigation reaches the last page and preserves metadata.
  await uploadExtraction(page, {name: 'fifty.pdf', mime: 'application/pdf', plan: planForPdf(50), ocrLanguage: 'fas'});
  check('preview-50page-tabs', await page.locator('.document-review-tabs button').count() === 50);
  await savePreview(page);
  await waitLibraryReady(page);
  savedList = documents.list(uid);
  const fifty = savedList.find(doc => doc.pageCount === 50);
  check('server-50page-metadata', documents.get(uid, fifty.id).pageProvenance.pages.length === 50 && fifty.ocrLanguage === 'fas', JSON.stringify(fifty));
  check('reader-50page-select', await page.locator('#document-reader-page-select option').count() === 50);
  await page.locator('#document-reader-page-select').selectOption('50');
  await expect(page.locator('.document-page-reader-status')).toHaveText('Page 50 of 50');
  await expect(page.locator('.document-page-text')).toContainText('Page 50: synthetic record 50');

  // Supported image document with Pashto OCR language selection.
  await uploadExtraction(page, {
    name: 'pashto-scan.png', mime: 'image/png', ocrLanguage: 'pus',
    plan: {text: 'IMAGE SYNTHETIC ONLY\nDegree: bachelor', method: 'local_image_ocr', review: {mode: 'standard', pages: [{page: 1, method: 'ocr', confidence: 66, lowConfidenceLines: [], warnings: ['language_uncertain'], preprocessing: ['grayscale'], orientationDegrees: 0, status: 'review', preview: PNG}], warnings: [], retries: 0}}
  });
  await expect(page.locator('.document-page-original img')).toBeVisible();
  await savePreview(page);
  await waitLibraryReady(page);
  savedList = documents.list(uid);
  const imageDoc = savedList.find(doc => doc.ocrLanguage === 'pus');
  const imageDetail = documents.get(uid, imageDoc.id);
  check('server-image-method', imageDetail.extractionMethod === 'local_image_ocr', imageDetail.extractionMethod);
  check('server-image-ocr-language', imageDetail.ocrLanguage === 'pus' && imageDoc.pageCount === 1, JSON.stringify({pageCount: imageDoc.pageCount, ocrLanguage: imageDoc.ocrLanguage}));
  check('reader-image-single-page', (await page.locator('.document-page-reader-status').textContent()) === 'Page 1 of 1' && (await page.locator('.document-page-text').textContent()).includes('IMAGE SYNTHETIC ONLY'));
  await page.screenshot({path: `${outDir}/reader-en-desktop.png`, fullPage: true});

  // Manual profile restoration + multi-document evidence + card actions + delete dialog.
  documents.updateProfile(uid, {consent: true, values: {degree: 'master'}});
  await uploadPaste(page, 'SYNTHETIC TEXT A\nDegree: bachelor');
  await waitLibraryReady(page);
  const allDocs = owner => documents.list(owner).map(doc => documents.get(owner, doc.id));
  const textA = allDocs(uid).find(doc => doc.text.includes('SYNTHETIC TEXT A'));
  // Use the library card's Review action, which opens the record and focuses the claim.
  await page.locator(`#documents .document-library-item[data-document-id="${textA.id}"] [data-action="review-document-item"]`).click();
  await acceptClaim(page);
  check('reviewed-fact-applied', documents.profile(uid).degree.value === 'bachelor');
  // Delete the document: dialog identifies it, cancel preserves it, confirm restores manual master.
  let dialog = await confirmDeleteFromReader(page);
  check('delete-dialog-identifies-document', (await dialog.textContent()).includes('SYNTHETIC TEXT A') && (await dialog.textContent()).includes(textA.id) && await dialog.getAttribute('aria-modal') === 'true');
  await dialog.locator('[data-action="cancel-delete-document"]').click();
  await expect(dialog).not.toBeVisible();
  check('delete-cancel-preserves', documents.list(uid).some(doc => doc.id === textA.id));
  const beforeDeleteList = documents.list(uid);
  await page.locator('#documents [data-action="delete-document"]').click();
  dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  check('delete-dialog-focus-trap', await dialog.evaluate(node => node.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  check('delete-escape-preserves', documents.list(uid).some(doc => doc.id === textA.id));
  await page.locator('#documents [data-action="delete-document"]').click();
  await page.getByRole('alertdialog').locator('[data-action="confirm-delete-document"]').click();
  await expect(page.locator('#documents .document-source')).toHaveCount(0, {timeout: 20000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  check('manual-declaration-restored', documents.profile(uid).degree?.value === 'master' && documents.profile(uid).degree?.origin === 'user_declared' && !documents.list(uid).some(doc => doc.id === textA.id), JSON.stringify(documents.profile(uid).degree));
  check('delete-confirm-moves-focus', await page.evaluate(() => !!document.activeElement && document.activeElement !== document.body && !!document.activeElement.closest('#documents')));
  // A stale list response that still contains the deleted record must not resurrect its card.
  state.staleListBody = JSON.stringify(beforeDeleteList);
  await page.locator('#documents [data-action="refresh-library"]').click();
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  check('stale-library-sync-does-not-readd', await page.locator(`#documents .document-library-item[data-document-id="${textA.id}"]`).count() === 0);

  // Two documents support the same field; deleting the newer one keeps the older evidence.
  documents.updateProfile(uid, {consent: true, values: {degree: 'master'}});
  await uploadPaste(page, 'SYNTHETIC TEXT B\nDegree: bachelor');
  await acceptClaim(page);
  await uploadPaste(page, 'SYNTHETIC TEXT C\nDegree: master');
  await acceptClaim(page);
  check('second-doc-newer-fact', documents.profile(uid).degree.value === 'master');
  const textC = allDocs(uid).find(doc => doc.text.includes('SYNTHETIC TEXT C'));
  await page.locator(`#documents .document-library-item[data-document-id="${textC.id}"] [data-action="open-document-item"]`).click();
  await expect(page.locator('#documents .document-source')).toContainText('SYNTHETIC TEXT C');
  await page.locator('#documents [data-action="delete-document"]').click();
  await page.getByRole('alertdialog').locator('[data-action="confirm-delete-document"]').click();
  await expect(page.locator('#documents .document-source')).toHaveCount(0, {timeout: 20000});
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  const afterMultiDelete = documents.profile(uid).degree;
  check('other-document-evidence-preserved', afterMultiDelete?.value === 'bachelor' && afterMultiDelete?.sourceDocumentId === allDocs(uid).find(doc => doc.text.includes('SYNTHETIC TEXT B')).id, JSON.stringify(afterMultiDelete));

  // Persistence after refresh, sign-out and sign-in.
  const countBeforeAuth = documents.list(uid).length;
  await page.reload({waitUntil: 'domcontentloaded'});
  await openDocumentsPage(page);
  await waitLibraryReady(page);
  await expect(page.locator('#documents .document-library-item')).toHaveCount(countBeforeAuth, {timeout: 20000});
  check('refresh-persistence', await page.locator('#documents .document-library-item').count() === countBeforeAuth && documents.list(uid).length === countBeforeAuth);
  await page.evaluate(async () => { const auth = await import('/src/auth.js'); await auth.signOut(); });
  await expect(page.locator('#documents .sign-in-action')).toBeVisible({timeout: 15000});
  await page.evaluate(async () => { const auth = await import('/src/auth.js'); await auth.signIn(); });
  await waitLibraryReady(page);
  await expect(page.locator('#documents .document-library-item')).toHaveCount(countBeforeAuth, {timeout: 20000});
  check('sign-out-in-persistence', await page.locator('#documents .document-library-item').count() === countBeforeAuth && documents.list(uid).length === countBeforeAuth);
  await page.locator('.document-library-actions button[data-action="delete-document-item"]').first().waitFor({state: 'visible'});

  // Stale lost-response upload retry after deletion must not recreate the record.
  const raceUid = 'doc-recovery-race';
  const {page: racePage, state: raceState} = await newPage(raceUid, 'en');
  await waitLibraryReady(racePage);
  const pasteBox = racePage.locator('#documents .document-paste');
  if (!(await pasteBox.evaluate(node => node.open))) await pasteBox.locator('summary').click();
  await pasteBox.locator('textarea').fill('SYNTHETIC LOST RESPONSE RETRY\nDegree: bachelor');
  await racePage.locator('#document-consent').check();
  raceState.dropNextUpload = true;
  await racePage.locator('#documents > form button[type=submit]').click();
  await expect(racePage.locator('#documents > [role=status]')).toContainText(/lost|uncertain|check your connection/i, {timeout: 15000});
  check('lost-response-committed-once', documents.list(raceUid).length === 1 && raceState.uploads === 1);
  await expect(racePage.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  // Refresh sees the committed record, then delete it from its library card.
  await racePage.locator('#documents [data-action="refresh-library"]').click();
  await expect(racePage.locator('#documents .document-library-item')).toHaveCount(1, {timeout: 20000});
  const raceDoc = documents.list(raceUid)[0];
  await racePage.locator(`#documents .document-library-item[data-document-id="${raceDoc.id}"] [data-action="delete-document-item"]`).click();
  await racePage.getByRole('alertdialog').locator('[data-action="confirm-delete-document"]').click();
  await expect(racePage.locator('#documents .document-library-item')).toHaveCount(0, {timeout: 20000});
  await expect(racePage.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  check('deleted-before-stale-retry', documents.list(raceUid).length === 0);
  // The same paste and preserved request key is submitted again after delete.
  if (!(await pasteBox.evaluate(node => node.open))) await pasteBox.locator('summary').click();
  if (!(await racePage.locator('#document-consent').isChecked())) await racePage.locator('#document-consent').check();
  await racePage.locator('#documents > form button[type=submit]').click();
  await expect(racePage.locator('#documents > [role=status]')).not.toBeEmpty({timeout: 15000});
  await expect(racePage.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  check('stale-retry-cannot-resurrect', documents.list(raceUid).length === 0 && await racePage.locator('#documents .document-source').count() === 0 && await racePage.locator('#documents .document-library-item').count() === 0 && raceState.uploads === 2, await racePage.locator('#documents > [role=status]').textContent());

  // Language/layout checks for English LTR, Persian RTL, Pashto RTL with mixed text.
  for (const language of ['en', 'fa', 'ps']) {
    const layoutUid = `doc-recovery-layout-${language}`;
    const mixed = provenanceForTexts(
      ['EN heading\nDegree: bachelor', 'سند نمونه دری\nGPA: 3.5/4', 'د پښتو درېیمه پاڼه\nTOEFL iBT: overall=100'],
      ['text', 'ocr', 'ocr'], ['eng', 'fas', 'pus']
    );
    const seeded = documents.upload(layoutUid, {consent: true, mime: 'text/plain', text: mixed.text, extractionMethod: 'local_pdf_text_or_ocr', ocrLanguage: 'mixed', pageProvenance: mixed.pageProvenance});
    const {page: layoutPage} = await newPage(layoutUid, language, {width: 1280, height: 900});
    await waitLibraryReady(layoutPage);
    await expect(layoutPage.locator('#documents .document-library-item')).toHaveCount(1, {timeout: 20000});
    const item = layoutPage.locator('#documents .document-library-item');
    for (const action of ['open-document-item', 'review-document-item', 'delete-document-item']) {
      check(`${language}-card-action-visible-${action}`, await item.locator(`button[data-action="${action}"]`).isVisible());
    }
    await item.locator('[data-action="open-document-item"]').click();
    await expect(layoutPage.locator('.document-page-reader')).toBeVisible({timeout: 15000});
    await expect(layoutPage.locator('.document-page-reader-status')).toHaveText(language === 'en' ? 'Page 1 of 3' : language === 'fa' ? 'صفحهٔ ۱ از ۳' : 'پاڼه ۱ له ۳ څخه');
    const dir = await layoutPage.locator('html').getAttribute('dir');
    check(`${language}-direction`, dir === (language === 'en' ? 'ltr' : 'rtl'), `dir=${dir}`);
    await layoutPage.locator('[data-action="reader-next-page"]').click();
    await expect(layoutPage.locator('.document-page-text')).toContainText('سند نمونه دری');
    check(`${language}-mixed-language-provenance`, /Dari|دری|دري/.test(await layoutPage.locator('.document-page-provenance-line').textContent()));
    await layoutPage.locator('[data-action="reader-next-page"]').click();
    await expect(layoutPage.locator('.document-page-text')).toContainText('د پښتو درېیمه پاڼه');
    check(`${language}-unreadable-page-flag`, await layoutPage.locator('.document-page-flag-unreadable, .document-page-flag-uncertain').count() >= 1);
    const dialog = await confirmDeleteFromReader(layoutPage);
    check(`${language}-delete-dialog`, (await dialog.textContent()).includes(seeded.id));
    await dialog.locator('[data-action="cancel-delete-document"]').click();
    check(`${language}-desktop-no-overflow`, await layoutPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await layoutPage.setViewportSize({width: 390, height: 844});
    check(`${language}-mobile-no-overflow`, await layoutPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await layoutPage.screenshot({path: `${outDir}/layout-${language}.png`, fullPage: true});
  }

  writeFileSync(`${outDir}/report.json`, JSON.stringify({passed: true, checks}, null, 2));
  console.log(`DOC recovery browser checks passed: ${checks.length}`);
} catch (error) {
  writeFileSync(`${outDir}/report.json`, JSON.stringify({passed: false, checks, error: String(error?.stack || error)}, null, 2));
  console.error(error?.stack || String(error));
  process.exitCode = 1;
} finally {
  for (const context of contexts) await context.close().catch(() => {});
  await browser.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
