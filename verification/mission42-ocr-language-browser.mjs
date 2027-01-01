// Mission 42: OCR document language is independent of the interface language.
// REAL PDF.js/Tesseract assets, the real extractor and the real engine API
// (sign-in mocked only, synthetic fixtures). Covers every interface-language x
// document-language combination (en/fa/ps interface x English transcript,
// English certificate, Dari, Pashto and mixed documents), uncertain detection
// with manual override, combined vs single model loading, low-memory saving,
// axe, 320px layout and RTL/LTR direction.
// Run: node verification/mission42-ocr-language-browser.mjs
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {faCertificateLines, psCertificateLines} from './mission38-benchmark-lib.mjs';

const registry = JSON.parse(readFileSync(new URL('../docs/TRANSLATION-REVIEW.json', import.meta.url), 'utf8'));
const rows = registry.pendingStrings.filter(row => row.addedInMission42);
const copy = Object.fromEntries(rows.map(row => [row.key, {en: row.en, fa: row.fa, ps: row.ps}]));
const copyRow = key => copy[key] ?? registry.pendingStrings.find(row => row.source === 'src/documents.js' && row.key === key);
const text = (language, key, values = {}) => String(copyRow(key)[language]).replace(/\{(\w+)\}/g, (match, token) => String(values[token] ?? match));
const languages = {eng: 'languageNameEnglish', fas: 'languageNameDari', pus: 'languageNamePashto'};
const labelFor = (language, codes, uncertain = false) => text(language, uncertain ? 'languageDetectedUncertain' : 'languageDetected', {
  language: codes.map(code => text(language, languages[code])).join(' + ')
});
const normalize = value => String(value ?? '').replace(/\u064A/g, '\u06CC').replace(/\u0643/g, '\u06A9');

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m42-'));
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

const previewPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';
const extractionMock = `
const png=${JSON.stringify(previewPng)};
const original='Kabul Synthetic University\\nDegree: Bachelor of Science\\nCumulative GPA: 3.48 / 4.00';
export function progressSummary(){return null;}
export async function extractDocumentText(file,options={}){
 window.__m42Calls=window.__m42Calls||[];
 window.__m42Calls.push({name:file.name,ocrLanguage:options.ocrLanguage??'',mode:options.mode||'standard',pages:options.pages});
 const reprocess=options.mode==='high';
 const languageDetection=reprocess
  ?{mode:'manual',requested:'eng',languages:['eng'],detected:'eng',uncertain:false,reason:'clear',scripts:{latin:100,arabic:0},confidence:93}
  :{mode:'auto',requested:'auto',languages:['eng'],detected:'eng',uncertain:true,reason:'low_confidence',scripts:{latin:100,arabic:0},confidence:54};
 const warnings=languageDetection.uncertain?['language_uncertain']:[];
 const page={page:1,method:'ocr',confidence:languageDetection.confidence,lowConfidenceLines:[],warnings,preprocessing:[],orientationDegrees:0,status:languageDetection.uncertain?'review':'ok',languageDetection,preview:png};
 return {text:original,method:'local_image_ocr',review:{mode:options.mode||'standard',pages:[page],warnings,retries:0}};
}`;

const browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
const offOrigin = [];
const pass = message => console.log(`PASS ${message}`);

function watch(page) {
  const requests = [];
  page.on('request', request => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(origin)) offOrigin.push(url);
    try {
      const parsed = new URL(url);
      if (parsed.origin === origin) requests.push(parsed.pathname);
    } catch {}
  });
  return requests;
}

async function openUi(user, language, {viewport = {width: 1280, height: 900}, mock = false} = {}) {
  const context = await browser.newContext({viewport});
  const page = await context.newPage();
  page.on('pageerror', error => console.error('PAGEERROR', error.message));
  const requests = watch(page);
  if (language) await page.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
  await page.addInitScript(() => localStorage.setItem('bursyar-document-advanced', 'open'));
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(user)}));
  if (mock) await page.route('**/src/document-extraction.js', route => route.fulfill({contentType: 'text/javascript', body: extractionMock}));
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
    context, page, form, preview, requests, writes,
    select: form.locator('select'),
    textarea: preview.locator('textarea'),
    status: page.locator('#documents > [role=status]'),
    languageLabel: preview.locator('.document-review-language'),
    languageNote: preview.locator('.document-review-language-note'),
    override: preview.locator('.document-language-override'),
    overrideSelect: preview.locator('.document-language-override select'),
    overrideButton: preview.locator('[data-action="reprocess-language"]'),
    reprocessStatus: preview.locator('.document-review-reprocess-status'),
    idle: () => expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 120000}),
    async upload(name, buffer) {
      await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 30000});
      if (!(await form.locator('input[type=checkbox]').isChecked())) await form.locator('input[type=checkbox]').check();
      await form.locator('input[type=file]').setInputFiles({name, mimeType: 'image/jpeg', buffer});
      await form.locator('button[type=submit]').click();
      await expect(preview).toBeVisible({timeout: 120000});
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
    },
    async axe() {
      const result = await new AxeBuilder({page}).include('.document-extraction-preview')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(result.violations.map(item => `${item.id}: ${item.nodes.map(node => node.target).join(', ')}`), `accessibility of preview (${language})`).toEqual([]);
    }
  };
  return ui;
}

const lines = {
  'en-transcript': [
    'SYNTHETIC ACADEMIC TRANSCRIPT',
    'Kabul Synthetic University',
    'Student Name: Synthetic Sample',
    'Degree: Bachelor of Science',
    'Cumulative GPA: 3.48 / 4.00',
    'Award Date: 2026-07-15',
    'Program: Computer Science',
    'This is a synthetic test document'
  ].map(value => ({value, rtl: false})),
  'en-certificate': [
    'SYNTHETIC DEGREE CERTIFICATE',
    'Kabul Synthetic University',
    'This certifies the award of the degree',
    'Degree: Bachelor of Science',
    'Cumulative GPA: 3.48 / 4.00',
    'Award Date: 2026-07-15',
    'Issued for software testing only'
  ].map(value => ({value, rtl: false})),
  'fa-document': faCertificateLines().filter(line => !line.includes('1405-0042')).map(value => ({value, rtl: true})),
  'ps-document': psCertificateLines().filter(line => !line.includes('1405-0077')).map(value => ({value, rtl: true})),
  'mixed-document': [
    {value: 'Kabul Synthetic University', rtl: false},
    {value: 'Degree: Bachelor of Science', rtl: false},
    {value: 'Cumulative GPA: 3.48 / 4.00', rtl: false},
    ...faCertificateLines().filter(line => /دانشگاه|مدرک|معدل/.test(line) && !line.includes('1405-0042')).map(value => ({value, rtl: true}))
  ]
};
const expectations = {
  'en-transcript': {codes: ['eng'], pattern: /Kabul Synthetic University/i, second: /Cumulative GPA|Degree|Bachelor/i},
  'en-certificate': {codes: ['eng'], pattern: /Kabul Synthetic University/i, second: /Certificate|Degree|Cumulative GPA/i},
  'fa-document': {codes: ['fas'], pattern: /دانشگاه|مدرک|لیسانس/, second: /لیسانس|معدل/},
  'ps-document': {codes: ['pus'], pattern: /پوهنتون|لېسانس|لېسانس|اوسط/, second: /ل[ېيی]سانس|درجه|اوسط/},
  'mixed-document': {codes: ['eng', 'fas'], pattern: /Kabul|Degree|GPA/i, second: /دانشگاه|مدرک|لیسانس/}
};

async function renderScan(page, items) {
  return page.evaluate(async list => {
    const c = document.createElement('canvas');
    c.width = 1275; c.height = 1650;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#111111';
    await document.fonts.load('700 46px "Noto Naskh Arabic"', list.filter(item => item.rtl).map(item => item.value).join(' ') || 'سند');
    await document.fonts.load('700 46px "Vazirmatn"', '3.60/4.0 1405/04/12');
    list.forEach((item, index) => {
      const y = 200 + index * 88;
      if (item.rtl) {
        g.font = '700 46px "Noto Naskh Arabic", "Vazirmatn", sans-serif';
        g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(item.value, c.width - 120, y);
      } else {
        g.font = '36px sans-serif';
        g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(item.value, 120, y);
      }
    });
    const data = c.toDataURL('image/jpeg', 0.9).split(',')[1];
    return Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
  }, items).then(values => Buffer.from(values));
}
const renderShort = page => page.evaluate(() => {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 360;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#111111'; g.font = '700 96px sans-serif';
  g.fillText('GPA 3.4/4', 80, 220);
  const data = c.toDataURL('image/jpeg', 0.9).split(',')[1];
  return Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
}).then(values => Buffer.from(values));
const modelFiles = requests => [...new Set(requests.filter(path => /^\/ocr\/lang\/.*\.traineddata\.gz$/.test(path)).map(path => path.split('/').at(-1).replace('.traineddata.gz', '')))].sort();

try {
  // 1. All 15 interface-language x document-language combinations with real OCR.
  {
    const ui = await openUi('m42-matrix', null, {viewport: {width: 1280, height: 900}});
    const {page, form, preview} = ui;
    const fixtures = {};
    for (const [name, items] of Object.entries(lines)) fixtures[name] = await renderScan(page, items);
    let modelChecked = false;
    for (const language of ['en', 'fa', 'ps']) {
      await page.evaluate(value => localStorage.setItem('bursyar-language', value), language);
      await page.reload();
      if (!page.url().includes('#documents-mount')) await page.locator('.bx-hero a[href="#documents-mount"]').click();
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
      await expect(ui.select).toHaveValue('auto');
      const optionLabels = await ui.select.locator('option').allTextContents();
      expect(optionLabels).toEqual([
        text(language, 'ocrLanguageAuto'), text(language, 'languageNameEnglish'),
        text(language, 'languageNameDari'), text(language, 'languageNamePashto'),
        text(language, 'ocrLanguageMixed')
      ]);
      for (const [name, expected] of Object.entries(expectations)) {
        if (!modelChecked && name === 'en-transcript') ui.requests.length = 0;
        await ui.upload(`${name}.jpg`, fixtures[name]);
        if (!modelChecked && name === 'en-transcript') {
          expect(modelFiles(ui.requests), 'auto mode loads all three compact models').toEqual(['eng', 'fas', 'pus']);
          modelChecked = true;
        }
        const value = await ui.textarea.inputValue();
        if (!expected.pattern.test(value) || !expected.pattern.test(normalize(value)) || !expected.second.test(normalize(value))) {
          throw Error(`${language} interface x ${name}: unexpected text ${JSON.stringify(value.slice(0, 160))}`);
        }
        const label = (await ui.languageLabel.innerText()).trim();
        expect(label, `${language} x ${name} detection label`).toBe(labelFor(language, expected.codes));
        await expect(ui.languageLabel).not.toHaveClass(/document-review-language-uncertain/);
        await expect(ui.override).toBeHidden();
        expect(await ui.languageLabel.evaluate(element => getComputedStyle(element).direction)).toBe(language === 'en' ? 'ltr' : 'rtl');
        if (name === 'en-transcript') await ui.axe();
        expect(ui.writes, `${language} x ${name} must not save before review`).toHaveLength(0);
        await ui.discard();
      }
      pass(`real OCR detects en transcript, en certificate, Dari, Pashto and mixed documents under the ${language} interface (decoupled selector defaults to auto)`);
    }
    await ui.context.close();
  }

  // 2. Manual selection loads only its single model, and an uncertain result can
  //    be overridden manually with the suggested document language.
  {
    const ui = await openUi('m42-manual', 'en');
    await ui.select.selectOption('eng');
    const english = await renderScan(ui.page, lines['en-transcript']);
    await ui.upload('manual-eng.jpg', english);
    expect(modelFiles(ui.requests), 'manual eng loads only the eng model').toEqual(['eng']);
    expect(await ui.textarea.inputValue()).toMatch(/Kabul Synthetic University/);
    expect(await ui.languageLabel.innerText()).toBe(labelFor('en', ['eng']));
    await ui.discard();
    pass('manual OCR language loads only the selected single model');
    await ui.context.close();
  }
  {
    const ui = await openUi('m42-override', 'fa');
    const short = await renderShort(ui.page);
    await ui.upload('short-gpa.jpg', short);
    await expect(ui.override).toBeVisible();
    await expect(ui.languageLabel).toHaveClass(/document-review-language-uncertain/);
    await expect(ui.languageNote).toHaveText(text('fa', 'languageUncertainNote'));
    await expect(ui.overrideSelect).toHaveValue('eng');
    await expect(ui.overrideButton).toHaveAccessibleName(text('fa', 'languageOverrideAction'));
    await ui.axe();
    await ui.overrideButton.click();
    await expect(ui.override).toBeHidden({timeout: 120000});
    await ui.idle();
    expect(await ui.languageLabel.innerText()).toBe(labelFor('fa', ['eng']));
    expect(await ui.textarea.inputValue()).toMatch(/GPA\s*3\.4\s*\/\s*4/);
    await expect(ui.reprocessStatus).not.toHaveText('');
    pass('an uncertain document language shows localized override controls and manual reprocessing resolves it under the Dari interface');
    await ui.context.close();
  }

  // 3. Low-memory mobile-width save: OCR evidence stays unverified and pending.
  {
    const user = 'm42-save';
    const ui = await openUi(user, 'en', {viewport: {width: 320, height: 720}});
    expect(await ui.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await ui.page.locator('#document-memory-low').check();
    const english = await renderScan(ui.page, lines['en-transcript']);
    await ui.upload('mobile-transcript.jpg', english);
    await expect(ui.languageLabel).toHaveText(labelFor('en', ['eng']));
    expect(await ui.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await ui.axe();
    const saved = await ui.save();
    expect(saved.extractionMethod).toBe('local_image_ocr');
    expect(saved.authenticity).toBe('not_verified');
    expect(saved.reviewedAt).toBeFalsy();
    expect(saved.pending.length).toBeGreaterThan(0);
    expect(saved.pending.every(claim => claim.uncertain === true), 'tolerant OCR claims stay uncertain').toBe(true);
    const uploads = ui.writes.filter(entry => entry.method === 'POST' && entry.path === '/api/documents');
    expect(uploads).toHaveLength(1);
    expect(uploads[0].body).not.toContain('data:image');
    expect(uploads[0].body).not.toContain('"preview"');
    expect(uploads[0].body).not.toContain('languageDetection');
    await expect(ui.page.locator('.document-source')).toContainText('Kabul Synthetic University');
    pass('low-memory phone-width OCR with auto language saves only reviewed text and keeps every OCR claim unverified/pending');
    await ui.context.close();
  }

  // 4. Uncertain/override UI at 320px in en/fa/ps with a mocked rich result:
  //    axe, RTL/LTR, overflow, override action and edit protection.
  for (const language of ['en', 'fa', 'ps']) {
    const ui = await openUi('m42-mock-' + language, language, {viewport: {width: 320, height: 720}, mock: true});
    await expect(ui.page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
    await ui.upload('synthetic-photo.jpg', Buffer.from('synthetic image fixture'));
    await expect(ui.override).toBeVisible();
    await expect(ui.languageLabel).toHaveText(labelFor(language, ['eng'], true));
    await expect(ui.languageNote).toHaveText(text(language, 'languageUncertainNote'));
    await expect(ui.overrideSelect).toHaveValue('eng');
    const legend = (await ui.override.locator('.document-language-override-title').innerText()).trim();
    expect(legend).toBe(text(language, 'languageOverrideLegend'));
    expect(await ui.override.getAttribute('role')).toBe('group');
    expect(await ui.override.getAttribute('aria-label')).toBe(text(language, 'languageOverrideLegend'));
    expect(await ui.overrideSelect.getAttribute('aria-label')).toBe(text(language, 'languageOverrideLegend'));
    expect(await ui.override.evaluate(element => getComputedStyle(element).direction)).toBe(language === 'en' ? 'ltr' : 'rtl');
    expect(await ui.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await ui.page.evaluate(() => document.querySelector('.document-extraction-preview').scrollWidth <= document.querySelector('.document-extraction-preview').clientWidth + 1)).toBe(true);
    await ui.axe();
    if (language === 'en') {
      await ui.overrideButton.click();
      await expect(ui.override).toBeHidden({timeout: 20000});
      await ui.idle();
      expect(await ui.languageLabel.innerText()).toBe(labelFor('en', ['eng']));
      const calls = await ui.page.evaluate(() => window.__m42Calls);
      expect(calls.at(-1)).toMatchObject({ocrLanguage: 'eng', mode: 'high'});
      // A second uncertain upload with a student edit must keep that edit.
      await ui.discard();
      await ui.upload('synthetic-photo.jpg', Buffer.from('synthetic image fixture'));
      await expect(ui.override).toBeVisible();
      const original = await ui.textarea.inputValue();
      const edited = original.replace('3.48', '9.99');
      await ui.textarea.fill(edited);
      await ui.overrideButton.click();
      await expect(ui.reprocessStatus).toHaveText(text('en', 'reviewReprocessEdited'), {timeout: 20000});
      await ui.idle();
      await expect(ui.textarea).toHaveValue(edited);
      expect(await ui.languageLabel.innerText()).toBe(labelFor('en', ['eng'], true));
    }
    await ui.context.close();
    pass(`uncertain detection and override controls are accessible, overflow-free and correctly directed at 320px (${language})`);
  }

  expect(offOrigin, 'requests outside the application').toEqual([]);
  console.log('MISSION 42 OCR LANGUAGE BROWSER PASSED');
} finally {
  await browser.close();
  await vite.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(dir, {recursive: true, force: true});
}
