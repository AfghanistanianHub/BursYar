// Mission 40: low-memory reading, partial results, recovery and the review pane,
// with the REAL PDF.js and Tesseract assets, the real extractor and the real
// engine API (sign-in mocked only). Synthetic fixtures.
// Run: node verification/mission40-scan-recovery-browser.mjs
// Engine: BROWSER=webkit (default chromium). WebKit on a desktop is not a phone.
import playwright, {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {analyzeFromTop} from './axe-from-top.mjs';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {multiPagePdf} from './fixtures/synthetic-pdf.mjs';
import {scanRecoveryCopy} from '../src/scan-recovery-copy.js';
import {OCR_MODEL_CACHE} from '../src/ocr-model.js';

const engine = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m40-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const noInference = () => { throw Error('No inference allowed'); };
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin, documents, quota: {reserve: noInference}, infer: async () => noInference(),
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;
const authMock = user => `export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return ${JSON.stringify(user)};}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;
// The real reader with one fault added.
const faultyReader = fault => `import {ocrRuntime as real} from '/src/ocr-runtime.js?real';
let pages=0;
export async function ocrRuntime(){const runtime=await real();return {createWorker:async language=>{const worker=await runtime.createWorker(language);
 return {recognize:async(input,options)=>{if(!options)pages++;${fault}},terminate:()=>worker.terminate()};}};}`;
const faults = {
  lost: `throw Error('reader lost');`,
  hangs: `if(pages>2)return new Promise(()=>{});return worker.recognize(input,options);`,
  // Two lines of print are left out of the result, as a real reader sometimes does.
  drops: `const result=await worker.recognize(input,options);for(const block of result.data.blocks??[])for(const part of block.paragraphs)part.lines=part.lines.filter(line=>!/GPA|Prepared/.test(line.text));return result;`
};

const browser = await playwright[engine].launch({headless: true, args: engine === 'chromium' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []});
const offOrigin = [], posts = [];

async function open(user, language = 'en', {fault, session, viewport = {width: 1280, height: 900}} = {}) {
  const context = await browser.newContext({viewport});
  const page = await context.newPage();
  page.on('request', request => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(origin)) offOrigin.push(url);
    if (request.method() !== 'GET') posts.push({url: new URL(url).pathname, body: request.postData() ?? ''});
  });
  await page.addInitScript(({language, session}) => {
    localStorage.setItem('bursyar-language', language);
    if (session && !sessionStorage.getItem('m40-seeded')) { sessionStorage.setItem('m40-seeded', '1'); sessionStorage.setItem('bursyar-reading-active', '1'); }
  }, {language, session});
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  if (fault) await page.route(url => url.pathname === '/src/ocr-runtime.js' && !url.searchParams.has('real'), route => route.fulfill({contentType: 'text/javascript', body: faultyReader(faults[fault])}));
  await page.route('**/api/**', async route => {
    const request = route.request();
    const response = await fetch(apiBase + new URL(request.url()).pathname, {method: request.method(), headers: {authorization: request.headers().authorization ?? '', origin, 'content-type': 'application/json'}, ...(['POST', 'PUT'].includes(request.method()) ? {body: request.postData()} : {})});
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
  });
  await page.goto(origin);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form = page.locator('#documents > form');
  const preview = page.locator('.document-extraction-preview');
  const idle = () => expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 90000});
  const ui = {
    page, context, form, preview, idle, text: preview.locator('textarea'), status: page.locator('#documents > [role=status]'),
    recovery: page.locator('.document-recovery'), tabs: preview.locator('.document-review-tab'), note: preview.locator('.document-review-note'),
    reprocess: preview.locator('button[data-action="reprocess-page"]'), reprocessStatus: preview.locator('.document-review-reprocess-status'),
    async submit(name, mimeType, buffer) {
      await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
      await form.locator('input[type=checkbox]').check();
      await form.locator('select').first().selectOption('eng');
      await form.locator('input[type=file]').setInputFiles({name, mimeType, buffer});
      await form.locator('button[type=submit]').click();
    },
    async read(...file) { await ui.submit(...file); await expect(preview).toBeVisible({timeout: 120000}); await idle(); },
    async save() {
      await preview.locator('.document-preview-actions button').first().click();
      await expect(page.locator('.document-source')).toBeVisible({timeout: 30000});
      await idle();
      return documents.get(user, documents.list(user).at(-1).id);
    },
    async axe(selector) {
      const result = await analyzeFromTop(page, new AxeBuilder({page}).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']));
      expect(result.violations.map(item => `${item.id}: ${item.nodes.map(node => node.target).join(', ')}`), `accessibility of ${selector} (${language})`).toEqual([]);
    }
  };
  return ui;
}

const drawScan = (page, lines, {width = 1275, height = 1650} = {}) => page.evaluate(({lines, width, height}) => {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  g.scale(width / 1275, width / 1275);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#111111'; g.font = '34px sans-serif';
  lines.forEach((line, index) => g.fillText(line, 110, 180 + index * 80));
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}, {lines, width, height}).then(data => Buffer.from(data, 'base64'));
const record = ['SYNTHETIC ACADEMIC RECORD', 'Degree: bachelor', 'GPA: 3.4/4', 'Prepared only for software testing'];
const photo = async ui => ['photo.jpg', 'image/jpeg', await drawScan(ui.page, record)];
async function longScan(ui, count) {
  const pages = [];
  for (let number = 1; number <= count; number++) pages.push({image: {bytes: await drawScan(ui.page, [`SYNTHETIC SCAN NUMBER ${number}`, ...record.slice(1)]), width: 1275, height: 1650}, rect: {x: 0, y: 0, width: 612, height: 792}});
  return ['long.pdf', 'application/pdf', multiPagePdf(pages)];
}
// A PNG whose picture data was overwritten.
const cutPng = () => Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), Buffer.alloc(200, 7)]);
const focused = page => page.evaluate(() => document.activeElement?.dataset?.page ?? document.activeElement?.dataset?.action ?? document.activeElement?.tagName);
const pass = message => console.log(`PASS [${engine}] ${message}`);

try {
  // A tab that died while reading comes back with a way forward.
  for (const language of ['en', 'fa', 'ps']) {
    const copy = scanRecoveryCopy[language];
    const ui = await open('m40-crash-' + language, language, {session: true, viewport: language === 'en' ? {width: 1280, height: 900} : {width: 375, height: 720}});
    await expect(ui.recovery).toContainText(copy.interrupted);
    await expect(ui.page.locator('#document-memory-low')).toBeChecked();
    await expect(ui.recovery.locator('[data-action="retry-low-memory"]')).toBeHidden();
    await expect(ui.page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
    expect(await ui.recovery.evaluate(element => getComputedStyle(element).direction)).toBe(language === 'en' ? 'ltr' : 'rtl');
    expect(await ui.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling').toBe(true);
    expect(await ui.page.evaluate(() => sessionStorage.getItem('bursyar-reading-active')), 'the mark is used once').toBeNull();
    await ui.idle();
    await ui.axe('#documents');
    await ui.recovery.locator('[data-action="type-text"]').click();
    await expect(ui.form.locator('.document-paste textarea')).toBeFocused();
    await expect(ui.recovery).toBeHidden();
    await ui.context.close();
    pass(`a reading cut off by the browser is explained, with low memory selected (${language})`);
  }
  // The reader never works: say so, offer less memory, then offer typing.
  for (const language of ['en', 'fa', 'ps']) {
    const copy = scanRecoveryCopy[language];
    const user = 'm40-lost-' + language, ui = await open(user, language, {fault: 'lost'});
    await ui.submit(...await photo(ui));
    await expect(ui.recovery).toContainText(copy.failed, {timeout: 120000});
    await ui.idle();
    await expect(ui.recovery.getByRole('button', {name: copy.retryLow})).toBeEnabled();
    await ui.axe('.document-recovery');
    await ui.recovery.getByRole('button', {name: copy.retryLow}).click();
    await expect(ui.recovery).toContainText(copy.failedLow, {timeout: 120000});
    await ui.idle();
    await expect(ui.page.locator('#document-memory-low')).toBeChecked();
    await expect(ui.recovery.locator('[data-action="retry-low-memory"]')).toBeHidden();
    await ui.recovery.getByRole('button', {name: copy.typeMyself}).click();
    await expect(ui.text).toBeFocused();
    await expect(ui.status).toHaveText(copy.typeHere);
    await ui.text.fill('Degree: master');
    const saved = await ui.save();
    expect(saved.extractionMethod).toBe('manual_transcription_from_image');
    expect(saved.pending.some(claim => claim.readFromImage), 'typed text is not a reading').toBe(false);
    await ui.context.close();
    pass(`a failed reading offers less memory, then typing (${language})`);
  }
  // Cancelling keeps finished pages; discarding is a separate choice.
  for (const language of ['en', 'fa', 'ps']) {
    const ui = await open('m40-cancel-' + language, language, {fault: 'hangs'});
    await ui.submit(...await longScan(ui, 4));
    const number = language === 'en' ? '3' : '۳';
    await expect(ui.form.locator('.document-progress-text')).toContainText(number, {timeout: 120000});
    await ui.form.locator('[data-action="cancel-extraction"]').click();
    await expect(ui.preview).toBeVisible({timeout: 20000});
    await ui.idle();
    const text = await ui.text.inputValue();
    expect([1, 2, 3, 4].map(page => text.includes(`SCAN NUMBER ${page}`))).toEqual([true, true, false, false]);
    await expect(ui.status).toHaveText(scanRecoveryCopy[language].cancelledKept.replace('{pages}', language === 'en' ? '3–4' : '۳–۴'));
    if (language === 'en') {
      expect((await ui.save()).pageProvenance.selectedPages).toEqual([1, 2]);
    } else {
      await ui.preview.locator('.document-preview-actions button').nth(1).click();
      await expect(ui.preview).toBeHidden();
      await expect(ui.text).toHaveValue('');
    }
    await ui.context.close();
    pass(`cancelling keeps the finished pages (${language})`);
  }
  {
    // D-08, D-09, D-10 on one three-page scan.
    const ui = await open('m40-review');
    await ui.read(...await longScan(ui, 3));
    await expect(ui.note).toContainText(scanRecoveryCopy.en.compareNumbers);
    await ui.axe('.document-extraction-preview');
    await ui.tabs.nth(1).focus();
    await ui.page.keyboard.press('Enter');
    await expect(ui.tabs.nth(1)).toHaveAttribute('aria-pressed', 'true');
    expect(await focused(ui.page), 'keyboard focus stays on the page tab').toBe('2');
    pass('choosing a page keeps keyboard focus');
    await ui.text.fill((await ui.text.inputValue()).replace('SCAN NUMBER 1', 'SCAN NUMBER 1 (my note)'));
    for (const index of [1, 2]) {
      await ui.tabs.nth(index).click();
      await ui.reprocess.click();
      await expect(ui.reprocessStatus).toContainText('was reprocessed', {timeout: 90000});
      await ui.idle();
    }
    const text = await ui.text.inputValue();
    expect(text).toContain('(my note)');
    expect(text.match(/GPA:/g).length).toBe(3);
    pass('two untouched pages can be reprocessed after an edit elsewhere');
    await ui.tabs.nth(0).click();
    await ui.reprocess.click();
    await expect(ui.reprocessStatus).toContainText('your edits are kept', {timeout: 90000});
    await ui.idle();
    await expect(ui.text).toHaveValue(text);
    pass('an edited page is never overwritten');
    await ui.context.close();
  }
  {
    const ui = await open('m40-stop', 'en');
    await ui.read(...await photo(ui));
    const before = await ui.text.inputValue();
    // Hold the model download, so the second reading is still running.
    await ui.page.route('**/ocr/worker.min.js', () => {});
    await ui.reprocess.click();
    await expect(ui.preview.locator('progress')).toBeVisible();
    const stop = ui.preview.locator('[data-action="cancel-reprocess"]');
    await expect(stop).toBeEnabled();
    await stop.click();
    await expect(ui.reprocessStatus).toHaveText(scanRecoveryCopy.en.reprocessStopped, {timeout: 20000});
    await ui.idle();
    await expect(stop).toBeHidden();
    await expect(ui.text).toHaveValue(before);
    expect(await focused(ui.page), 'focus returns to the reprocess button').toBe('reprocess-page');
    await ui.context.close();
    pass('reprocessing shows progress and can be stopped');
  }
  for (const language of ['en', 'fa', 'ps']) {
    const ui = await open('m40-missed-' + language, language, {fault: 'drops'});
    await ui.read(...await photo(ui));
    await expect(ui.note).toContainText(scanRecoveryCopy[language].warnings.missed_lines);
    await expect(ui.tabs.first()).toContainText('⚠');
    await ui.context.close();
    pass(`lines the reader left out are reported (${language})`);
  }
  for (const [width, height] of [[3024, 4032], [4284, 5712]]) {
    const ui = await open('m40-phone-' + width);
    await ui.read('IMG_0001.jpg', 'image/jpeg', await drawScan(ui.page, record, {width, height}));
    await expect(ui.text).toHaveValue(/GPA: 3\.4\/4/);
    await ui.context.close();
    pass(`a ${width} x ${height} phone photo is read`);
  }
  {
    // D-06 and D-11 for a photo, then D-12.
    const user = 'm40-facts', ui = await open(user);
    await ui.page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open('keyval-store');
      request.onupgradeneeded = () => request.result.createObjectStore('keyval');
      request.onerror = reject;
      request.onsuccess = () => { const database = request.result, change = database.transaction('keyval', 'readwrite'); change.objectStore('keyval').put(new Uint8Array(8), './eng.traineddata'); change.oncomplete = () => { database.close(); resolve(); }; };
    }));
    await ui.read(...await photo(ui));
    const stored = await ui.page.evaluate(async () => {
      const names = (await indexedDB.databases()).map(item => item.name);
      const keys = await new Promise(resolve => { const request = indexedDB.open('keyval-store'); request.onsuccess = () => { const all = request.result.transaction('keyval').objectStore('keyval').getAllKeys(); all.onsuccess = () => { request.result.close(); resolve(all.result); }; }; });
      return {names, keys, session: Object.entries(sessionStorage), local: Object.values(localStorage).join('\n'), caches: await globalThis.caches?.keys?.() ?? []};
    });
    expect(stored.keys, 'only the current model is kept').toEqual([`${OCR_MODEL_CACHE}/eng.traineddata`]);
    pass('an older reading model is replaced, not reused');
    expect(stored.names).toEqual(['keyval-store']);
    expect(stored.caches).toEqual([]);
    expect(JSON.stringify([stored.session, stored.local])).not.toMatch(/GPA|bachelor|photo\.jpg|data:image|base64/);
    expect(posts.filter(post => /data:image|base64|photo\.jpg|long\.pdf/.test(post.body)), 'no file content is sent').toEqual([]);
    pass('nothing from the document is stored in the browser or sent before saving');
    const saved = await ui.save();
    expect(saved.pending.map(claim => claim.readFromImage)).toEqual([true, true]);
    await expect(ui.page.locator('.document-claim-warning')).toHaveCount(2);
    for (const select of await ui.page.locator('.document-claim select').all()) await select.selectOption('accept');
    await ui.page.locator('.document-claim').first().locator('xpath=..').locator('button[type=submit]').click();
    await expect.poll(() => documents.profile(user).gpa?.uncertain, {timeout: 20000}).toBe(true);
    await expect(ui.page.locator('#profile-degree-origin')).toContainText(scanRecoveryCopy.en.factUncertain, {timeout: 20000});
    await ui.context.close();
    pass('values read from a photo keep their warning after they are accepted');
  }
  {
    // Mission 42: editing a scanned PDF must not lose the warnings, and a value
    // the student changed is their own statement.
    const user = 'm42-edited', ui = await open(user);
    await ui.read(...await longScan(ui, 1));
    const read = await ui.text.inputValue();
    expect(read).toContain('GPA: 3.4/4');
    await ui.text.fill(read.replace('GPA: 3.4/4', 'GPA: 3.98/4') + '\nchecked');
    const saved = await ui.save();
    expect(saved.pageProvenance, 'page positions no longer fit').toBeUndefined();
    expect(saved.pending.map(claim => [claim.field, claim.readFromImage, claim.studentEdited])).toEqual([['degree', true, undefined], ['gpa', true, true]]);
    await expect(ui.page.locator('.document-claim-warning')).toHaveCount(2);
    await expect(ui.page.locator('.document-claim').nth(1).locator('.document-method')).toHaveText('Your declaration');
    for (const select of await ui.page.locator('.document-claim select').all()) await select.selectOption('accept');
    await ui.page.locator('.document-claim').first().locator('xpath=..').locator('button[type=submit]').click();
    await expect.poll(() => documents.profile(user).gpa?.origin, {timeout: 20000}).toBe('user_declared');
    const profile = documents.profile(user);
    expect([profile.degree.origin, profile.degree.uncertain, profile.gpa.uncertain]).toEqual(['document_extracted', true, true]);
    await ui.context.close();
    pass('an edited scanned PDF keeps its warnings, and a changed value is the student\'s own');
  }
  {
    const ui = await open('m42-too-large');
    const scan = {image: {bytes: await drawScan(ui.page, record), width: 1275, height: 1650}, rect: {x: 0, y: 0, width: 612, height: 792}};
    await ui.read('mixed.pdf', 'application/pdf', multiPagePdf([scan, {...scan, mediaBox: [0, 0, 4000, 5000]}, scan]));
    expect((await ui.text.inputValue()).split('GPA: 3.4/4').length - 1, 'both normal pages are kept').toBe(2);
    await expect(ui.status).toContainText('Pages not read: 2.');
    await expect(ui.status).toContainText('Image dimensions are unsupported.');
    const saved = await ui.save();
    expect(saved.pageProvenance.selectedPages).toEqual([1, 3]);
    await ui.context.close();
    pass('a page that is too large is named and the other pages are kept');
  }
  {
    // Some phones add their own data after the photo.
    const ui = await open('m42-photo-trailer');
    const [name, type, bytes] = await photo(ui);
    await ui.read(name, type, Buffer.concat([bytes, Buffer.from('SEFHj\0\0\0SEFT')]));
    await expect(ui.text).toHaveValue(/GPA: 3\.4\/4/);
    await ui.context.close();
    const cut = await open('m42-photo-cut');
    await cut.submit(name, type, bytes.subarray(0, bytes.length >> 1));
    await expect(cut.status).toHaveText('Invalid image file.', {timeout: 60000});
    await cut.context.close();
    const png = cutPng();
    const damaged = await open('m42-png-damaged');
    await damaged.submit('scan.png', 'image/png', png);
    await expect(damaged.status).toHaveText('Invalid image file.', {timeout: 60000});
    await damaged.context.close();
    pass('photos with extra phone data are read, and cut or damaged images are called invalid');
  }
  expect(offOrigin, 'requests outside the application').toEqual([]);
  console.log(`MISSION 40 SCAN RECOVERY PASSED [${engine} ${browser.version()}]`);
} finally {
  await browser.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
