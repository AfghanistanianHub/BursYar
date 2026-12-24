// Browser regression for Mission 38: user-controlled high-accuracy mode,
// side-by-side original page + editable text review, uncertainty indicators,
// page tabs, per-page reprocessing and edit protection. The extractor is mocked
// with rich review results; real local OCR is covered by the benchmark and
// document-ocr-integration.mjs.
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'silent'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m38-browser-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve() { throw Error('No inference allowed'); }},
  infer: async () => { throw Error('No inference allowed'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiOrigin = 'http://127.0.0.1:' + api.address().port;

const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;

const previewPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';
const extractionMock = `
const png=${JSON.stringify(previewPng)};
const p1='Degree: Bachelor of Science\\nCumulative GPA: 3.48 / 4.00\\nStudent ID: STU-2026-03301\\nAward Date: 2026-07-15';
const p2='Award Date: 2026-07-15\\nSYNTHETIC END OF RECORD';
const p2high='Award Date: 2026-07-15\\nStudent Status: Synthetic record';
export function progressSummary(){return null;}
export async function extractDocumentText(file,options={}){
 window.__m38Calls=window.__m38Calls||[];
 window.__m38Calls.push({name:file.name,mode:options.mode||'standard',pages:options.pages});
 if(options.pages){
  return {text:p2high,method:'local_pdf_text_or_ocr',
   pageProvenance:{pageCount:2,selectedPages:[2],partial:true,pages:[{page:2,method:'ocr',chars:p2high.length,start:0,end:p2high.length}]},
   review:{mode:'high',pages:[{page:2,method:'ocr',confidence:98,lowConfidenceLines:[],warnings:[],preprocessing:['contrast','deskew'],orientationDegrees:0,pageType:'certificate',chosenPsm:'6',attempts:[{psm:'default',confidence:88,chars:p2high.length},{psm:'6',confidence:98,chars:p2high.length}],status:'ok',preview:png}],warnings:[],retries:1}};
 }
 const text=p1+'\\n'+p2;
 return {text,method:'local_pdf_text_or_ocr',
  pageProvenance:{pageCount:2,selectedPages:[1,2],partial:false,pages:[{page:1,method:'ocr',chars:p1.length,start:0,end:p1.length},{page:2,method:'ocr',chars:p2.length,start:p1.length+1,end:text.length}]},
  review:{mode:options.mode||'standard',pages:[
   {page:1,method:'ocr',confidence:72,lowConfidenceLines:[{text:'Cumulative GPA: 3.48 / 4.00',confidence:58}],warnings:[],preprocessing:['contrast'],orientationDegrees:0,pageType:'certificate',chosenPsm:'11',attempts:[{psm:'default',confidence:72,chars:p1.length},{psm:'11',confidence:74,chars:p1.length}],status:'review',preview:png},
   {page:2,method:'ocr',confidence:95,lowConfidenceLines:[],warnings:[],preprocessing:[],orientationDegrees:0,pageType:'certificate',chosenPsm:'default',attempts:[{psm:'default',confidence:95,chars:p2.length}],status:'ok',preview:png}
  ],warnings:[],retries:1}};
}`;

async function wirePage(page, user) {
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  await page.route('**/src/document-extraction.js', route => route.fulfill({contentType: 'text/javascript', body: extractionMock}));
  let writes = 0;
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && path === '/api/documents') writes++;
    const response = await fetch(apiOrigin + path, {
      method: request.method(),
      headers: {authorization: request.headers().authorization, origin, 'content-type': 'application/json'},
      ...(['POST', 'PUT'].includes(request.method()) ? {body: request.postData()} : {})
    });
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  return () => writes;
}

async function openReview(page, language, user, {high = false} = {}) {
  await page.addInitScript(lang => localStorage.setItem('bursyar-language', lang), language);
  const writes = await wirePage(page, user);
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  if (high) await page.locator('#document-mode-high').check();
  await form.locator('input[type=checkbox]').check();
  await form.locator('input[type=file]').setInputFiles({name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic fixture')});
  await form.locator('button[type=submit]').click();
  const preview = page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible();
  return {form, preview, writes};
}

let browser;
try {
  browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const user = 'm38-en';
    await page.addInitScript(lang => localStorage.setItem('bursyar-language', lang), 'en');
    const writes = await wirePage(page, user);
    await page.goto(origin);
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form = page.locator('#documents > form');
    const radios = form.locator('input[name=extractionMode]');
    await expect(radios).toHaveCount(2);
    await expect(page.locator('#document-mode-standard')).toBeChecked();
    await expect(page.locator('#document-mode-high')).not.toBeChecked();
    const radioBox = await page.locator('#document-mode-high').boundingBox();
    if (!radioBox || radioBox.width < 24 || radioBox.height < 24) throw Error('High-accuracy radio target is smaller than 24px');
    await page.locator('#document-mode-high').check();
    await form.locator('input[type=checkbox]').check();
    await form.locator('input[type=file]').setInputFiles({name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic fixture')});
    await form.locator('button[type=submit]').click();
    const preview = page.locator('.document-extraction-preview');
    await expect(preview).toBeVisible();
    const calls = await page.evaluate(() => window.__m38Calls);
    if (calls.length !== 1 || calls[0].mode !== 'high' || calls[0].pages !== '') throw Error('High-accuracy extraction mode was not sent to the local extractor: ' + JSON.stringify(calls));
    expect(writes()).toBe(0);
    expect(documents.list(user)).toHaveLength(0);

    const actionTexts = await preview.locator('.document-preview-actions button').allTextContents();
    if (actionTexts.length < 2 || !/Save reviewed extracted text/.test(actionTexts[0]) || !/Discard extraction/.test(actionTexts[1])) throw Error('Confirm/cancel actions are no longer the first two preview buttons: ' + JSON.stringify(actionTexts));
    await expect(preview.locator('textarea')).toHaveCount(1);
    const textarea = preview.locator('textarea');
    await expect(textarea).toHaveValue(/Degree: Bachelor of Science/);
    const image = preview.locator('.document-review-original img');
    await expect(image).toBeVisible();
    const src = await image.getAttribute('src');
    if (!src || !src.startsWith('data:image/')) throw Error('Original page preview is missing its local image data');
    await expect(image).toHaveAttribute('alt', /Original page 1 preview/);
    const caption = preview.locator('.document-review-caption');
    await expect(caption).toContainText('Original page · Page 1 · OCR');
    await expect(caption).toContainText('OCR confidence 72%');
    await expect(caption).toContainText('Check this page carefully');
    const originalBox = await preview.locator('.document-review-original').boundingBox();
    const textBox = await preview.locator('.document-review-text').boundingBox();
    if (!originalBox || !textBox || !(originalBox.x > 0 && originalBox.x < textBox.x)) throw Error('English review is not laid out left-to-right (original then text)');
    await expect(preview.locator('.document-review-note')).toBeVisible();
    await expect(preview.locator('.document-review-note')).toContainText('Some pages need a careful check');
    await expect(preview.locator('.document-review-low-lines')).toContainText('Cumulative GPA: 3.48 / 4.00');
    const tabs = preview.locator('.document-review-tab');
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(tabs.nth(0)).toContainText('Page 1');
    await expect(tabs.nth(0)).toContainText('72%');
    await expect(tabs.nth(0)).toContainText('⚠');
    expect(writes()).toBe(0);

    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(image).toHaveAttribute('alt', /Original page 2 preview/);
    await expect(caption).toContainText('OCR confidence 95%');
    const reprocess = preview.locator('button[data-action="reprocess-page"]');
    await expect(reprocess).toBeVisible();
    await expect(reprocess).toBeEnabled();
    await reprocess.click();
    await expect(preview.locator('.document-review-reprocess-status')).toContainText('Page 2 was reprocessed');
    await expect(textarea).toHaveValue(/Student Status: Synthetic record/);
    await expect(textarea).not.toHaveValue(/SYNTHETIC END OF RECORD/);
    await expect(tabs.nth(1)).toContainText('98%');
    const reprocessCalls = await page.evaluate(() => window.__m38Calls);
    const lastCall = reprocessCalls.at(-1);
    if (reprocessCalls.length !== 2 || lastCall.mode !== 'high' || lastCall.pages !== '2') throw Error('Per-page reprocess did not request high accuracy for page 2: ' + JSON.stringify(reprocessCalls));
    expect(writes()).toBe(0);

    // Editing the selected page protects the student's edits from being overwritten.
    const editedText = (await textarea.inputValue()).replace('Student Status: Synthetic record', 'Student Status: Edited manually');
    await textarea.fill(editedText);
    await reprocess.click();
    await expect(preview.locator('.document-review-reprocess-status')).toContainText('This page was edited');
    await expect(textarea).toHaveValue(/Edited manually/);
    await expect(textarea).toHaveValue(/Degree: Bachelor of Science/);
    const protectedCalls = await page.evaluate(() => window.__m38Calls);
    if (protectedCalls.length !== 3) throw Error('Edited page still triggered an unexpected reprocess call count');
    expect(writes()).toBe(0);

    // Restore the reviewed page, save, and confirm the server still treats OCR
    // output as unverified and uncertain tolerant claims as pending review.
    const cleanText = (await textarea.inputValue()).replace('Student Status: Edited manually', 'Student Status: Synthetic record');
    await textarea.fill(cleanText);
    await preview.locator('.document-preview-actions button').first().click();
    await expect(page.locator('.document-source')).toContainText('Degree: Bachelor of Science');
    expect(writes()).toBe(1);
    const docs = documents.list(user);
    expect(docs).toHaveLength(1);
    const saved = documents.get(user, docs[0].id);
    if (saved.authenticity !== 'not_verified' || saved.translationStatus !== 'not_assessed') throw Error('OCR preview was promoted to verified evidence');
    if (saved.consistency !== 'not_assessed' || saved.pending.length !== 2) throw Error('Saved tolerant claims are not pending review as expected');
    if (saved.pending.find(claim => claim.field === 'degree')?.uncertain !== true || saved.pending.find(claim => claim.field === 'gpa')?.uncertain !== true) throw Error('Tolerant claims lost their uncertain flag');
    await expect(page.locator('#documents').getByText('Review every claim before approval')).toBeVisible();
    await context.close();
  }
  for (const language of ['fa', 'ps']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const user = 'm38-' + language;
    await page.addInitScript(lang => localStorage.setItem('bursyar-language', lang), language);
    const writes = await wirePage(page, user);
    await page.goto(origin);
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form = page.locator('#documents > form');
    await expect(form.locator('input[name=extractionMode]')).toHaveCount(2);
    const modeText = await form.locator('.document-mode-field legend').textContent();
    if (!modeText || !modeText.trim()) throw Error('Extraction mode legend is missing in ' + language);
    await form.locator('input[type=checkbox]').check();
    await form.locator('input[type=file]').setInputFiles({name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic fixture')});
    await form.locator('button[type=submit]').click();
    const preview = page.locator('.document-extraction-preview');
    await expect(preview).toBeVisible();
    const image = preview.locator('.document-review-original img');
    await expect(image).toBeVisible();
    await expect(preview.locator('.document-review-tab')).toHaveCount(2);
    await expect(preview.locator('.document-review-note')).toBeVisible();
    await expect(preview.locator('.document-review-low-lines')).toBeVisible();
    const originalBox = await preview.locator('.document-review-original').boundingBox();
    const textBox = await preview.locator('.document-review-text').boundingBox();
    if (!originalBox || !textBox || !(originalBox.x > textBox.x)) throw Error(language + ' review grid did not preserve RTL order (original page on the right)');
    const actionTexts = await preview.locator('.document-preview-actions button').allTextContents();
    if (actionTexts.length < 2) throw Error('Preview actions missing in ' + language);
    expect(writes()).toBe(0);
    const calls = await page.evaluate(() => window.__m38Calls);
    if (calls.length !== 1 || calls[0].mode !== 'standard') throw Error(language + ' extraction mode default is not standard');
    await preview.locator('.document-preview-actions button').nth(1).click();
    await expect(preview).toBeHidden();
    await context.close();
  }
  console.log('Mission 38 review, high-accuracy mode, per-page reprocess, edit protection and RTL layout passed in en/fa/ps');
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
