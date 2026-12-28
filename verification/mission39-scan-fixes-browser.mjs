// Mission 39 scan-reading fixes, checked with the REAL PDF.js and Tesseract
// assets, the real extractor and the real engine API (sign-in mocked only).
// Synthetic fixtures. Run: node verification/mission39-scan-fixes-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {multiPagePdf} from './fixtures/synthetic-pdf.mjs';

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m39-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const noInference = () => { throw Error('No inference allowed'); };
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents, quota: {reserve: noInference}, infer: async () => noInference(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;
// The real reader, which stops working at the third page and stays broken when it
// is started again: every page is drawn from its own canvas, so the third new
// default-layout input is page three.
const failingReader = `import {ocrRuntime as real} from '/src/ocr-runtime.js?real';
let pages=0;
export async function ocrRuntime(){const runtime=await real();return {createWorker:async language=>{const worker=await runtime.createWorker(language);
 return {recognize:async(input,options)=>{if(!options&&++pages>2)throw Error('reader lost');return worker.recognize(input,options);},terminate:()=>worker.terminate()};}};}`;

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const offOrigin = [];

async function open(user, language = 'en', {losePageThree = false} = {}) {
  const context = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await context.newPage();
  page.on('request', request => { const url = request.url(); if (/^https?:/.test(url) && !url.startsWith(origin)) offOrigin.push(url); });
  await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  if (losePageThree) await page.route(url => url.pathname === '/src/ocr-runtime.js' && !url.searchParams.has('real'), route => route.fulfill({contentType: 'text/javascript', body: failingReader}));
  await page.route('**/api/**', async route => {
    const request = route.request();
    const response = await fetch(apiBase + new URL(request.url()).pathname, {method: request.method(), headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'}, ...(['POST', 'PUT'].includes(request.method()) ? {body: request.postData()} : {})});
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  const preview = page.locator('.document-extraction-preview');
  const idle = () => expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 60000});
  return {
    page, context, preview, idle, text: preview.locator('textarea'), status: page.locator('#documents > [role=status]'),
    async read(name, mimeType, buffer) {
      await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
      await form.locator('input[type=checkbox]').check();
      await form.locator('select').first().selectOption('eng');
      await form.locator('input[type=file]').setInputFiles({name, mimeType, buffer});
      await form.locator('button[type=submit]').click();
      await expect(preview).toBeVisible({timeout: 90000});
      await idle();
    },
    async save() {
      await preview.locator('.document-preview-actions button').first().click();
      await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
      await idle();
      const all = documents.list(user);
      return documents.get(user, all.at(-1).id);
    }
  };
}

const drawScan = (page, lines, {marks = 0} = {}) => page.evaluate(({lines, marks}) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1275; canvas.height = 1650;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#111111'; g.font = '34px sans-serif';
  lines.forEach((line, index) => g.fillText(line, 110, 180 + index * 80));
  // Stray strokes, like a damaged photocopy: the reader sees marks, not words.
  let seed = 39;
  const random = limit => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 * limit; };
  g.lineWidth = 4;
  for (let index = 0; index < marks; index++) {
    const x = 100 + random(1000), y = 100 + random(1400);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + random(40) - 20, y + random(40) - 20); g.stroke();
  }
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}, {lines, marks}).then(data => Buffer.from(data, 'base64'));
const count = (text, part) => text.split(part).length - 1;
const record = ['SYNTHETIC ACADEMIC RECORD', 'Degree: bachelor', 'GPA: 3.4/4', 'Prepared only for software testing'];

try {
  {
    const ui = await open('m39-photo');
    await ui.read('photo.jpg', 'image/jpeg', await drawScan(ui.page, record));
    await expect(ui.text).toHaveValue(/GPA: 3\.4\/4/);
    const reprocess = ui.preview.locator('button[data-action="reprocess-page"]');
    for (let round = 1; round <= 2; round++) {
      await reprocess.click();
      await expect(ui.preview.locator('.document-review-reprocess-status')).toContainText('was reprocessed', {timeout: 90000});
      await ui.idle();
      const text = await ui.text.inputValue();
      expect(count(text, 'GPA:'), `GPA lines after reprocess ${round}`).toBe(1);
      expect(count(text, 'SYNTHETIC ACADEMIC RECORD')).toBe(1);
    }
    const saved = await ui.save();
    expect(saved.extractionMethod).toBe('local_image_ocr');
    expect(saved.consistency).not.toBe('discrepancy_requires_review');
    expect(saved.pending.map(claim => claim.field).sort()).toEqual(['degree', 'gpa']);
    await ui.context.close();
    console.log('PASS reprocessing a photo twice keeps one copy of its text');
  }
  {
    const ui = await open('m39-edited-photo');
    await ui.read('photo.jpg', 'image/jpeg', await drawScan(ui.page, record));
    const edited = (await ui.text.inputValue()).replace('3.4/4', '3.5/4');
    await ui.text.fill(edited);
    await ui.preview.locator('button[data-action="reprocess-page"]').click();
    await expect(ui.preview.locator('.document-review-reprocess-status')).toContainText('your edits are kept', {timeout: 90000});
    await expect(ui.text).toHaveValue(edited);
    await ui.context.close();
    console.log('PASS reprocessing an edited photo keeps the edit');
  }
  for (const marks of [20, 60]) {
    const ui = await open('m39-unreadable-' + marks);
    await ui.read('damaged.jpg', 'image/jpeg', await drawScan(ui.page, [], {marks}));
    await expect(ui.text).toHaveValue('');
    await expect(ui.status).toContainText('OCR could not read this scan');
    await ui.text.fill('Degree: master');
    expect((await ui.save()).extractionMethod).toBe('manual_transcription_from_image');
    await ui.context.close();
    console.log(`PASS an unreadable photo opens empty for manual typing (${marks} stray marks)`);
  }
  {
    const ui = await open('m39-rewritten');
    await ui.read('photo.jpg', 'image/jpeg', await drawScan(ui.page, ['Unrelated synthetic heading only']));
    await ui.text.fill('Degree: master');
    expect((await ui.save()).extractionMethod).toBe('manual_transcription_from_image');
    await ui.context.close();
    console.log('PASS text typed over the extraction is saved as the student\'s own');
  }
  for (const [language, unread] of [['en', '3–4'], ['fa', '۳–۴'], ['ps', '۳–۴']]) {
    const ui = await open('m39-long-' + language, language, {losePageThree: true});
    const pages = [];
    for (let number = 1; number <= 4; number++) pages.push({image: {bytes: await drawScan(ui.page, [`SYNTHETIC SCAN NUMBER ${number}`, ...record.slice(1)]), width: 1275, height: 1650}, rect: {x: 0, y: 0, width: 612, height: 792}});
    await ui.read('long.pdf', 'application/pdf', multiPagePdf(pages));
    const text = await ui.text.inputValue();
    expect([1, 2, 3, 4].map(number => text.includes(`SCAN NUMBER ${number}`))).toEqual([true, true, false, false]);
    await expect(ui.status).toContainText(unread);
    if (language === 'en') {
      await expect(ui.status).toContainText('Pages not read: 3–4');
      await expect(ui.preview.locator('.document-preview-provenance')).toContainText('Partial extraction');
      const saved = await ui.save();
      expect(saved.pageProvenance.partial).toBe(true);
      expect(saved.pageProvenance.selectedPages).toEqual([1, 2]);
    }
    await ui.context.close();
    console.log(`PASS an interrupted scan keeps its finished pages (${language})`);
  }
  expect(offOrigin, 'requests outside the application').toEqual([]);
  console.log('MISSION 39 SCAN FIXES PASSED');
} finally {
  await browser.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
