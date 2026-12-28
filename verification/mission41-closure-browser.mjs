// Browser regression for Mission 41 D-15: accessible page-tab names, page
// enlargement on desktop and narrow screens, and source-page visibility while
// pending academic claims are decided in the saved reader. The extractor is
// mocked with rich local review results; the real UI, server and document store
// are used. Run: node verification/mission41-closure-browser.mjs
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {deflateSync} from 'node:zlib';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
// A 900x1200 gray page, big enough to show real enlargement instead of a 1px fixture.
function syntheticPagePng(width = 900, height = 1200) {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x++) {
      const offset = y * stride + 1 + x * 3;
      raw[offset] = 225; raw[offset + 1] = 232; raw[offset + 2] = 240;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
  ]);
  return 'data:image/png;base64,' + png.toString('base64');
}

const copy = {
  en: {reviewEnlarge: 'Enlarge original page', reviewEnlargeTitle: 'Original page enlarged', reviewPreviewNote: 'Original page preview stays in this browser tab only. It is not uploaded or saved.'},
  fa: {reviewEnlarge: 'بزرگ‌کردن صفحهٔ اصلی', reviewEnlargeTitle: 'صفحهٔ اصلی بزرگ‌شده', reviewPreviewNote: 'پیش‌نمایش صفحهٔ اصلی فقط در همین زبانهٔ مرورگر می‌ماند و بارگذاری یا ذخیره نمی‌شود.'},
  ps: {reviewEnlarge: 'اصلي پاڼه لویول', reviewEnlargeTitle: 'اصلي پاڼه لویه شوې', reviewPreviewNote: 'د اصلي پاڼې مخکتنه یوازې په همدې براوزر کړکۍ کې پاتې کېږي؛ نه پورته کېږي او نه ساتل کېږي.'}
};
const pagePng = syntheticPagePng();
const extractionMock = `
const png=${JSON.stringify(pagePng)};
const p1='Degree: Bachelor of Science\\nCumulative GPA: 3.48 / 4.00\\nAward Date: 2026-07-15';
const p2='Award Date: 2026-07-15\\nSYNTHETIC END OF RECORD';
export function progressSummary(){return null;}
export async function extractDocumentText(file,options={}){
 window.__m41Calls=window.__m41Calls||[];
 window.__m41Calls.push({name:file.name,mode:options.mode||'standard',pages:options.pages});
 if(file.name.endsWith('.png')||file.name.endsWith('.jpg')||file.name.endsWith('.jpeg')){
  return {text:p1,method:'local_image_ocr',review:{mode:options.mode||'standard',pages:[{page:1,method:'ocr',confidence:72,lowConfidenceLines:[],warnings:[],preprocessing:[],orientationDegrees:0,status:'review',preview:png}],warnings:[],retries:0}};
 }
 const text=p1+'\\n'+p2;
 return {text,method:'local_pdf_text_or_ocr',
  pageProvenance:{pageCount:2,selectedPages:[1,2],partial:false,pages:[{page:1,method:'ocr',chars:p1.length,start:0,end:p1.length},{page:2,method:'ocr',chars:p2.length,start:p1.length+1,end:text.length}]},
  review:{mode:options.mode||'standard',pages:[
   {page:1,method:'ocr',confidence:72,lowConfidenceLines:[{text:'Cumulative GPA: 3.48 / 4.00',confidence:58}],warnings:[],preprocessing:['contrast'],orientationDegrees:0,pageType:'certificate',chosenPsm:'11',attempts:[{psm:'default',confidence:72,chars:p1.length},{psm:'11',confidence:74,chars:p1.length}],status:'review',preview:png},
   {page:2,method:'ocr',confidence:95,lowConfidenceLines:[],warnings:[],preprocessing:[],orientationDegrees:0,pageType:'certificate',chosenPsm:'default',attempts:[{psm:'default',confidence:95,chars:p2.length}],status:'ok',preview:png}
  ],warnings:[],retries:1}};
}`;
const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'silent'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m41-browser-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents,
  quota: {reserve() { throw Error('No inference allowed'); }},
  infer: async () => { throw Error('No inference allowed'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiOrigin = 'http://127.0.0.1:' + api.address().port;

async function wirePage(page, user) {
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  await page.route('**/src/document-extraction.js', route => route.fulfill({contentType: 'text/javascript', body: extractionMock}));
  const writes = [];
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.method() !== 'GET') writes.push({method: request.method(), path, body: request.postData() ?? ''});
    const response = await fetch(apiOrigin + path, {
      method: request.method(),
      headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'},
      ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData()} : {})
    });
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  return writes;
}
async function openPreview(page, user, language, {image = false} = {}) {
  page.on('pageerror', error => console.error('PAGEERROR', error.message));
  await page.addInitScript(lang => localStorage.setItem('bursyar-language', lang), language);
  const writes = await wirePage(page, user);
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  await form.locator('input[type=checkbox]').check();
  await form.locator('input[type=file]').setInputFiles(image
    ? {name: 'synthetic-photo.png', mimeType: 'image/png', buffer: Buffer.from('synthetic image fixture')}
    : {name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic fixture')});
  await form.locator('button[type=submit]').click();
  const preview = page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible();
  return {form, preview, writes};
}
async function expectAccessible(page, preview, language) {
  const tabs = preview.locator('.document-review-tabs .document-review-tab');
  await expect(tabs).toHaveCount(2);
  for (let index = 0; index < 2; index++) {
    await expect(tabs.nth(index)).not.toHaveAttribute('aria-label', /.*/);
    const text = (await tabs.nth(index).innerText()).trim();
    if (!text) throw Error(`${language}: empty visible page tab ${index}`);
  }
  await expect(preview.locator('.document-review-tabs').getByRole('button', {name: /Page|صفحه|پاڼه/})).toHaveCount(2);
  const result = await new AxeBuilder({page}).include('.document-extraction-preview')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations.map(item => `${item.id}: ${item.nodes.map(node => node.target).join(', ')}`), `accessibility of review preview (${language})`).toEqual([]);
}
async function closeDialog(dialog) {
  const close = dialog.locator('[data-action="close-enlarged-page"]');
  await expect(close).toBeVisible();
  await close.click();
  await expect(dialog).not.toBeVisible();
  await expect(dialog.locator('img')).toHaveCount(1);
  expect(await dialog.locator('img').getAttribute('src')).toBeNull();
}

let browser;
try {
  browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
  {
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage();
    const user = 'm41-en';
    const {preview, writes} = await openPreview(page, user, 'en');
    await expectAccessible(page, preview, 'en');
    const tabs = preview.locator('.document-review-tabs .document-review-tab');
    await expect(tabs.nth(0)).toContainText('Page 1');
    await expect(tabs.nth(0)).toContainText('72%');
    await expect(tabs.nth(0)).toContainText('⚠');
    const original = preview.locator('.document-review-original');
    const originalImage = original.locator('img');
    await expect(originalImage).toBeVisible();
    await expect(originalImage).toHaveAttribute('alt', /Original page 1 preview/);
    const originalBox = await originalImage.boundingBox();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).not.toBeVisible();
    const enlarge = preview.locator('.document-review-enlarge');
    await expect(enlarge).toBeVisible();
    await expect(enlarge).toHaveAccessibleName('Enlarge original page');
    await enlarge.click();
    await expect(dialog).toBeVisible();
    const dialogImage = dialog.locator('img');
    await expect(dialogImage).toBeVisible();
    expect(await dialogImage.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    await expect(dialog.locator('.document-review-caption')).toContainText('Original page · Page 1');
    const enlargedBox = await dialogImage.boundingBox();
    if (!originalBox || !enlargedBox || enlargedBox.width <= originalBox.width) throw Error(`Enlarged page (${enlargedBox?.width}) is not wider than the inline preview (${originalBox?.width})`);
    await closeDialog(dialog);

    // Save the reviewed preview, then check that original pages stay visible
    // beside pending claims without any preview data reaching the server.
    await preview.locator('.document-preview-actions button').first().click();
    await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true');
    const savedList = documents.list(user);
    expect(savedList).toHaveLength(1);
    const saved = documents.get(user, savedList[0].id);
    expect(saved.pending).toHaveLength(2);
    expect(saved.pending.every(claim => claim.uncertain === true)).toBe(true);
    const uploads = writes.filter(entry => entry.method === 'POST' && entry.path === '/api/documents');
    expect(uploads).toHaveLength(1);
    expect(uploads[0].body).not.toContain('data:image');
    expect(uploads[0].body).not.toContain('"preview"');
    const readerOriginal = page.locator('.document-reader-original');
    await expect(readerOriginal).toBeVisible();
    await expect(readerOriginal.locator('img')).toBeVisible();
    await expect(readerOriginal.locator('img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(page.locator('.document-reader-preview-note')).toContainText(copy.en.reviewPreviewNote);
    await expect(readerOriginal.locator('[data-action="enlarge-reader-page"]')).toBeVisible();
    const claimButtons = page.locator('.document-claim-source');
    await expect(claimButtons).toHaveCount(2);
    await expect(claimButtons.first()).toContainText('View original page 1');
    await claimButtons.first().click();
    await expect(dialog).toBeVisible();
    expect(await dialog.locator('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    await expect(dialog.locator('.document-review-caption')).toContainText('Page 1');
    await closeDialog(dialog);
    await readerOriginal.locator('[data-action="enlarge-reader-page"]').click();
    await expect(dialog).toBeVisible();
    expect(await dialog.locator('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    await closeDialog(dialog);

    // Deciding every claim clears the retained preview and the dialog image.
    const decisions = page.locator('.document-claim select');
    await expect(decisions).toHaveCount(2);
    for (let index = 0; index < 2; index++) await decisions.nth(index).selectOption('accept');
    await page.locator('#documents form').filter({has: page.locator('.document-claim')}).locator('button[type=submit]').click();
    await expect(page.locator('.document-claim')).toHaveCount(0);
    await expect(page.locator('.document-reader-original')).toHaveCount(0);
    await expect(page.locator('.document-claim-source')).toHaveCount(0);
    await expect(dialog).not.toBeVisible();
    expect(await dialog.locator('img').getAttribute('src')).toBeNull();
    const reviewed = documents.get(user, saved.id);
    expect(reviewed.reviewedAt).toBeTruthy();
    expect(reviewed.reviewHistory).toHaveLength(2);

    // Reloading and reopening the reviewed document must show no retained
    // preview, because it lived only in memory.
    await page.reload();
    const heroLink = page.locator('.bx-hero a[href="#documents-mount"]');
    if (await heroLink.isVisible()) await heroLink.click();
    await expect(page.locator('#documents')).toBeVisible({timeout: 15000});
    await page.locator('#documents fieldset select').selectOption(saved.id);
    await page.locator('#documents fieldset button').filter({hasText: /Open selected document/}).click();
    await expect(page.locator('.document-source')).toContainText('Degree: Bachelor of Science');
    await expect(page.locator('.document-reader-original')).toHaveCount(0);
    await expect(page.locator('.document-claim-source')).toHaveCount(0);
    await context.close();
  }
  {
    // Phone-width layout: the inline page cannot dominate the screen, and the
    // enlarge dialog stays inside the viewport.
    const context = await browser.newContext({viewport: {width: 320, height: 720}});
    const page = await context.newPage();
    const {preview} = await openPreview(page, 'm41-mobile', 'en');
    await expectAccessible(page, preview, 'en-mobile');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const inlineBox = await preview.locator('.document-review-original img').boundingBox();
    await preview.locator('.document-review-enlarge').click();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    const imageBox = await dialog.locator('img').boundingBox();
    if (!dialogBox || !imageBox || dialogBox.x < 0 || dialogBox.x + dialogBox.width > 320) throw Error(`Enlarge dialog does not fit the 320px viewport: ${JSON.stringify(dialogBox)}`);
    if (!inlineBox || imageBox.width < inlineBox.width) throw Error(`Enlarged page (${imageBox?.width}) is not at least as wide as the inline preview (${inlineBox?.width}) on a phone`);
    await closeDialog(dialog);
    await context.close();
  }
  for (const language of ['fa', 'ps']) {
    const context = await browser.newContext({viewport: {width: 390, height: 844}});
    const page = await context.newPage();
    const {preview} = await openPreview(page, 'm41-' + language, language);
    await expectAccessible(page, preview, language);
    const tabs = preview.locator('.document-review-tabs .document-review-tab');
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toContainText('⚠');
    const enlarge = preview.locator('.document-review-enlarge');
    await expect(enlarge).toBeVisible();
    await expect(enlarge).toHaveAccessibleName(copy[language].reviewEnlarge);
    await enlarge.click();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h3')).toHaveText(copy[language].reviewEnlargeTitle);
    await expect(dialog.locator('img')).toBeVisible();
    await closeDialog(dialog);
    await context.close();
  }
  {
    // A saved single-photo OCR result has no saved page provenance. Its claims
    // still offer the retained original page 1 while they are decided.
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage();
    const user = 'm41-image';
    const {preview, writes} = await openPreview(page, user, 'en', {image: true});
    const tabs = preview.locator('.document-review-tabs .document-review-tab');
    await expect(tabs).toHaveCount(1);
    await expect(tabs.first()).not.toHaveAttribute('aria-label', /.*/);
    await preview.locator('.document-preview-actions button').first().click();
    await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true');
    const savedList = documents.list(user);
    expect(savedList).toHaveLength(1);
    const saved = documents.get(user, savedList[0].id);
    expect(saved.extractionMethod).toBe('local_image_ocr');
    if (!saved.pending.length) throw Error('Saved photo OCR result did not keep pending claims');
    const uploads = writes.filter(entry => entry.method === 'POST' && entry.path === '/api/documents');
    expect(uploads).toHaveLength(1);
    expect(uploads[0].body).not.toContain('data:image');
    expect(uploads[0].body).not.toContain('"preview"');
    const readerOriginal = page.locator('.document-reader-original');
    await expect(readerOriginal).toBeVisible();
    await expect(readerOriginal.locator('img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    const claimButtons = page.locator('.document-claim-source');
    await expect(claimButtons).toHaveCount(saved.pending.length);
    await expect(claimButtons.first()).toContainText('View original page 1');
    await claimButtons.first().click();
    const dialog = page.locator('dialog.document-original-dialog');
    await expect(dialog).toBeVisible();
    expect(await dialog.locator('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    await expect(dialog.locator('.document-review-caption')).toContainText('Page 1');
    await closeDialog(dialog);
    const decisions = page.locator('.document-claim select');
    const decisionCount = await decisions.count();
    for (let index = 0; index < decisionCount; index++) await decisions.nth(index).selectOption('accept');
    await page.locator('#documents form').filter({has: page.locator('.document-claim')}).locator('button[type=submit]').click();
    await expect(page.locator('.document-claim')).toHaveCount(0);
    await expect(page.locator('.document-reader-original')).toHaveCount(0);
    await expect(page.locator('.document-claim-source')).toHaveCount(0);
    await context.close();
  }
  console.log('Mission 41 D-15 tab names, enlargement, mobile dialog, retained PDF and single-photo source previews passed in en/fa/ps');
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
