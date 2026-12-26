// Mission 42 OCR language selection in the real browser UI. An English
// certificate is read with the default automatic language in the English, Dari
// and Pashto interfaces. REAL PDF/Tesseract assets from this origin; sign-in is
// mocked, extraction and the engine API are real, and all fixtures are invented.
// Run: node verification/mission42-ocr-language-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m42-ocr-'));
const documents = new DocumentStore(join(dir, 'documents.db'));
const noInference = () => { throw Error('No inference allowed'); };
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents, quota: {reserve: noInference}, infer: async () => noInference(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const offOrigin = [];
try {
  for (const language of ['en', 'fa', 'ps']) {
    const user = `m42-${language}`;
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage();
    page.on('pageerror', error => console.error('PAGEERROR', error.message));
    page.on('request', request => {
      const url = request.url();
      if (/^https?:/.test(url) && !url.startsWith(origin)) offOrigin.push(url);
    });
    await page.addInitScript(lang => localStorage.setItem('bursyar-language', lang), language);
    await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
    await page.route('**/api/**', async route => {
      const request = route.request();
      const response = await fetch(apiBase + new URL(request.url()).pathname, {
        method: request.method(),
        headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'},
        ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData()} : {})
      });
      await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
    });
    await page.goto(origin);
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form = page.locator('#documents > form');
    const ocrSelect = form.locator('select').first();
    // The recognition language defaults to automatic in every interface and
    // manual English/Dari/Pashto choices are still offered.
    await expect(ocrSelect).toHaveValue('auto');
    expect(await ocrSelect.locator('option').evaluateAll(options => options.map(option => option.value))).toEqual(['auto', 'eng', 'fas', 'pus']);
    const optionTexts = await ocrSelect.locator('option').allInnerTexts();
    expect(optionTexts.every(text => text.trim().length > 0)).toBe(true);
    expect(optionTexts[1]).toBe('English');
    expect(optionTexts[2]).toBe('دری');
    expect(optionTexts[3]).toBe('پښتو');

    const jpeg = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1275; canvas.height = 900;
      const g = canvas.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#111111'; g.font = 'bold 56px Arial, sans-serif';
      ['SYNTHETIC ENGLISH CERTIFICATE', 'Degree: bachelor', 'GPA: 3.41/4', 'Student ID: 1405-0042']
        .forEach((line, index) => g.fillText(line, 90, 190 + index * 135));
      return Buffer.from(canvas.toDataURL('image/jpeg', 0.92).split(',')[1], 'base64');
    });
    await form.locator('input[type=checkbox]').check();
    await form.locator('input[type=file]').setInputFiles({name: 'english-certificate.jpg', mimeType: 'image/jpeg', buffer: jpeg});
    await form.locator('button[type=submit]').click();
    const preview = page.locator('.document-extraction-preview');
    await expect(preview).toBeVisible({timeout: 120000});
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 120000});
    const text = await preview.locator('textarea').inputValue();
    expect(text, `${language}: English certificate line`).toContain('Degree: bachelor');
    expect(text, `${language}: GPA digits`).toMatch(/GPA:\s*3\.41\s*\/\s*4/);
    expect(text, `${language}: student identifier digits`).toMatch(/1405-0042/);

    await preview.locator('.document-preview-actions button').first().click();
    await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 30000});
    const saved = documents.get(user, documents.list(user).at(-1).id);
    expect(saved.extractionMethod, `${language}: local image OCR`).toBe('local_image_ocr');
    expect(saved.pending.map(claim => claim.field).sort(), `${language}: exact claims`).toEqual(['degree', 'gpa']);
    expect(saved.pending.every(claim => claim.readFromImage === true), `${language}: OCR provenance`).toBe(true);
    console.log(`PASS [chromium] ${language}: English certificate read with automatic OCR language`);
    await context.close();
  }
  expect(offOrigin, 'no request leaves the application origin').toEqual([]);
  console.log('PASS [chromium] no external origin requests and no external AI service');
} finally {
  await browser.close();
  await new Promise(resolve => api.close(resolve)).catch(() => {});
  try { documents.db.close(); } catch {}
  rmSync(dir, {recursive: true, force: true});
  await vite.close();
}
