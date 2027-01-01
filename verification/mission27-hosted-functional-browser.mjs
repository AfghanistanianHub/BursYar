// Mission 27 hosted functional regression gate (M27-01..M27-07).
// Real Vite app, real engine HTTP API, real PDF.js for password/corruption and
// real local extractor/UI. Auth is mocked only to switch capability states and
// delay identity resolution deterministically. Synthetic fixtures only.
// Run: node verification/mission27-hosted-functional-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {passwordProtectedPdf, textPdf} from './fixtures/synthetic-pdf.mjs';
import {authStatusCopy} from '../src/auth-status.js';
import {authCopy} from '../src/auth-copy.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

if (typeof globalThis.document === 'undefined') globalThis.document = {addEventListener() {}};
const {documentsCopy} = await import('../src/documents.js');

const reportPath = process.env.MISSION27_REPORT ?? 'docs/mission27/evidence/mission27-browser-report.json';
const shotDir = process.env.MISSION27_SCREENSHOTS ?? 'docs/mission27/evidence/screenshots';
mkdirSync(join(reportPath, '..'), {recursive: true});
mkdirSync(shotDir, {recursive: true});

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m27-browser-'));
const documents = new DocumentStore(join(dir, 'docs.db'));
const api = createInferenceServer({
 projectId: 'demo-bursyar', origin, documents,
 quota: {reserve() { throw Error('No inference allowed'); }},
 infer: async () => { throw Error('No inference allowed'); },
 verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiBase = 'http://127.0.0.1:' + api.address().port;

const authMock = `
const config=()=>window.__m27Auth??{current:null,capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'},authDelay:0,capabilityDelay:0};
const listeners=new Set();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function keepSignedIn(){return false;}
export function setKeepSignedIn(){}
export async function signIn(){}
export function __m27Switch(next){const c=config();Object.assign(c,next);for(const listener of listeners)listener(c.current);}
export async function signOut(){const c=config();if(c.current){c.current=null;for(const listener of listeners)listener(null);}}
export async function onAuthChange(callback){const c=config();listeners.add(callback);setTimeout(()=>callback(c.current),c.authDelay??0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){const c=config();if(!c.current)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});return c.current.uid;}
export async function currentAccount(){const user=config().current;if(!user)return null;const providers=user.providerData?.map(p=>p.providerId)??['password'];return {uid:user.uid,email:user.email??'',emailVerified:!!user.emailVerified,displayName:user.displayName??'',providers,usesPassword:providers.includes('password'),usesGoogle:providers.includes('google.com')};}
export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){const c=config();await wait(c.capabilityDelay??0);return c.current?c.capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
export async function accountAction(){throw Object.assign(Error('Not used'),{code:'auth/unexpected'});}
`;
const enrolledUser = uid => ({uid,email:`${uid}@example.test`,displayName:'Synthetic Student',emailVerified:true,providerData:[{providerId:'password'}]});
const passwordPdf = passwordProtectedPdf([['SYNTHETIC ENCRYPTED SECRET', 'Degree: master']], {userPassword: 'synthetic-user-pass', ownerPassword: 'synthetic-owner-pass'});
const onePagePdf = textPdf([['SYNTHETIC TEXT PAGE ONE', 'Degree: bachelor']]);
const twoPagePdf = textPdf([['SYNTHETIC TEXT PAGE ONE'], ['SYNTHETIC TEXT PAGE TWO']]);

const checks = [];
let failures = 0;
const shots = [];
const check = (id, condition, detail) => {
 const line = `${condition ? 'PASS' : 'FAIL'} ${id} ${detail ?? ''}`;
 checks.push({id, pass: !!condition, detail: detail ?? ''});
 console.log(line);
 if (!condition) failures++;
};
let browser;
const contexts = [];
const newContext = async ({language = 'en', auth, routes = [], init} = {}) => {
 const context = await browser.newContext({viewport: {width: 1280, height: 900}});
 contexts.push(context);
 await context.addInitScript(({language, auth}) => {
  try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', language); } catch {}
  if (auth) window.__m27Auth = auth;
 }, {language, auth});
 const page = await context.newPage();
 const errors = [];
 const externalWrites = [];
 const privateWrites = [];
 page.on('pageerror', error => errors.push(error.message));
 page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
 page.on('request', request => {
  const url = new URL(request.url());
  if (url.origin !== origin && url.origin !== apiBase && request.method() !== 'GET') externalWrites.push(request.method() + ' ' + url.origin);
  if (request.method() !== 'GET' && /^\/api\/(?:documents|profile|personal|qualification|language|saved-scholarships|plans|verifications|erase)/.test(url.pathname)) privateWrites.push(request.method() + ' ' + url.pathname);
 });
 await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
 for (const [pattern, body] of routes) await page.route(pattern, route => route.fulfill({contentType: 'text/javascript', body}));
 await page.route('**/api/**', async route => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
  const response = await fetch(apiBase + path, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData() ?? undefined} : {})});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
 });
 if (init) await page.addInitScript(init);
 return {page, context, errors, externalWrites, privateWrites};
};
const shot = async (page, name) => {
 const file = join(shotDir, `${name}.png`);
 await page.screenshot({path: file, fullPage: true});
 shots.push(file);
};
const leaveDashboard = async page => {
 if (await page.locator('#student-dashboard:not([hidden])').count()) {
  await page.locator('.dashboard-brand').click();
  await expect(page.locator('.site:not([hidden])')).toBeVisible({timeout: 10000});
 }
};
const openResearch = async page => {
 await leaveDashboard(page);
 await page.evaluate(() => {
  const details = document.querySelector('.resources');
  if (details) details.open = true;
  if (location.hash !== '#research-explorer-mount') location.hash = '#research-explorer-mount';
 });
 await expect(page.locator('[data-research-save]').first()).toBeVisible({timeout: 15000});
};
const openDocuments = async page => {
 await leaveDashboard(page);
 await page.evaluate(() => {
  const details = document.querySelector('.workspace');
  if (details) details.open = true;
  if (location.hash !== '#documents-mount') location.hash = '#documents-mount';
 });
 const form = page.locator('#documents > form');
 await expect(form).toBeVisible({timeout: 15000});
 await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
 return form;
};
const uploadPdf = async (page, form, name, buffer) => {
 if (!(await form.locator('#document-consent').isChecked())) await form.locator('#document-consent').check();
 const file = form.locator('input[type=file]');
 if (await file.count()) await file.setInputFiles({name, mimeType: 'application/pdf', buffer});
 await form.locator('button[type=submit]').click();
};
const expectAccessPanel = async (page, state) => {
 await expect(page.locator(`#student-dashboard .dashboard-access[data-access-state="${state}"]`)).toBeVisible({timeout: 15000});
};
const expectAccessPanelAccount = async (page, state, timeout = 15000) => {
 await expect(page.locator(`#student-dashboard .dashboard-access-account[data-access-state="${state}"]`)).toBeVisible({timeout});
};

try {
 browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});

 // ---- M27-01: Saved synchronization works when Saved is the first dashboard route ----
 {
  const uid = 'm27-sync-first';
  const {page, errors, externalWrites} = await newContext({
   auth: {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 450, capabilityDelay: 30}
  });
  await page.goto(origin + '/#top');
  await expect.poll(() => page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
  await openResearch(page);
  const saveButton = page.locator('[data-research-save="chevening-2027"]');
  const savedId = await saveButton.getAttribute('data-research-save');
  await saveButton.click();
  await expect(saveButton).toHaveAttribute('aria-pressed', 'true');
  check('M27-01-saved-before-dashboard', documents.savedScholarships(uid).ids.length === 0, 'server starts empty before any dashboard work');
  check('M27-01-account-scope-not-started', await page.evaluate(async () => (await import('/src/account-scope.js')).accountId()) === null, 'account scope not initialized before Saved');
  await page.evaluate(() => { location.hash = '#dashboard/saved'; });
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 10000});
  await expect(page.locator('#student-dashboard .dashboard-saved-list')).toContainText('Chevening', {timeout: 10000});
  await expect.poll(() => documents.savedScholarships(uid).ids.includes(savedId), {timeout: 15000}).toBe(true);
  check('M27-01-saved-first-route-syncs', documents.savedScholarships(uid).ids.includes(savedId) && (await page.evaluate(() => location.hash)) === '#dashboard/saved', `ids=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
  check('M27-01-no-assessments-visit', await page.evaluate(async () => (await import('/src/account-scope.js')).accountId()) === uid, 'identity resolved for Saved');
  await shot(page, '01-saved-first-route-sync');
  check('M27-01-no-errors', errors.length === 0 && externalWrites.length === 0, `${errors.join(' | ')} ${externalWrites.join(';')}`);
 }

 // ---- M27-02: Erasure needs explicit confirmation; no silent loss or resurrection ----
 {
  const uid = 'm27-erasure';
  const auth = {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0};
  const {page, errors, externalWrites} = await newContext({auth});
  await page.goto(origin + '/#top');
  await openResearch(page);
  for (const id of ['chevening-2027', 'gates-cambridge-2027']) {
   const button = page.locator(`[data-research-save="${id}"]`);
   await button.click();
   await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await page.evaluate(() => { location.hash = '#dashboard/saved'; });
  await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 10000});
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(2);
  check('M27-02-setup-two-saved', documents.savedScholarships(uid).ids.length === 2, JSON.stringify(documents.savedScholarships(uid).ids));
  // Erase the account on another device while this browser keeps its stale list.
  const eraseResponse = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${uid}`, origin, 'content-type': 'application/json'}});
  check('M27-02-erase-accepted', eraseResponse.status === 200 && !!documents.savedScholarships(uid).erasedAt, `status=${eraseResponse.status} erasedAt=${documents.savedScholarships(uid).erasedAt}`);
  await page.waitForTimeout(120);
  // Save a new record after the erasure on the stale device as well.
  await openResearch(page);
  const newButton = page.locator('[data-research-save="nyuad-2027"]');
  await newButton.click();
  await expect(newButton).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => { location.hash = '#dashboard/saved'; });
  // Reopen the stale browser on Saved: this restarts the mount and auto-sync.
  await page.reload();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  const prompt = page.locator('#student-dashboard [data-saved-reconcile]');
  await expect(prompt).toBeVisible({timeout: 15000});
  await expect(prompt).toContainText(dashboardCopy.en.savedReconcileTitle);
  await expect(prompt).toContainText('Your account data was deleted from BursYar');
  await expect(prompt.locator('[data-saved-reconcile-keep]')).toHaveText(dashboardCopy.en.savedReconcileKeep);
  await expect(prompt.locator('[data-saved-reconcile-discard]')).toHaveText(dashboardCopy.en.savedReconcileDiscard);
  await expect(page.locator('[data-saved-sync]')).toBeHidden();
  await expect(page.locator('#student-dashboard .dashboard-saved-list li')).toHaveCount(3, {timeout: 10000});
  check('M27-02-prompt-before-any-write', documents.savedScholarships(uid).ids.length === 0, `server=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
  const promptListText = await page.locator('#student-dashboard .dashboard-saved-list').innerText();
  check('M27-02-local-list-preserved-for-choice', /Chevening/.test(promptListText) && /Gates Cambridge/.test(promptListText) && /NYU Abu Dhabi/.test(promptListText), promptListText.slice(0, 120));
  await shot(page, '02-erasure-confirmation');
  // Explicit keep syncs the local list as new saves for the current erasure generation.
  await prompt.locator('[data-saved-reconcile-keep]').click();
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(3);
  await expect(prompt).toHaveCount(0, {timeout: 15000});
  const keptIds = documents.savedScholarships(uid).ids;
  check('M27-02-explicit-keep-syncs-local-list', ['chevening-2027', 'gates-cambridge-2027', 'nyuad-2027'].every(id => keptIds.includes(id)), JSON.stringify(keptIds));
  await expect(page.locator('#student-dashboard .dashboard-saved-list li')).toHaveCount(3);
  await shot(page, '02b-explicit-keep-synced');
  // A fresh device with empty storage acknowledges erasure automatically and a new save syncs normally.
  const freshUid = 'm27-erasure-fresh';
  const freshErase = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${freshUid}`, origin, 'content-type': 'application/json'}});
  check('M27-02-fresh-erase-setup', freshErase.status === 200 && !!documents.savedScholarships(freshUid).erasedAt, `status=${freshErase.status}`);
  const fresh = await newContext({auth: {current: enrolledUser(freshUid), capability: auth.capability, authDelay: 300, capabilityDelay: 20}});
  await fresh.page.goto(origin + '/#dashboard/saved');
  await expect(fresh.page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  await expect(fresh.page.locator('[data-saved-sync]')).toBeVisible({timeout: 15000});
  await expect(fresh.page.locator('#student-dashboard [data-saved-reconcile]')).toHaveCount(0);
  await openResearch(fresh.page);
  const freshSave = fresh.page.locator('[data-research-save="nyuad-2027"]');
  await freshSave.click();
  await expect(freshSave).toHaveAttribute('aria-pressed', 'true');
  await fresh.page.evaluate(() => { location.hash = '#dashboard/saved'; });
  const freshSync = fresh.page.locator('[data-saved-sync]');
  await expect(freshSync).toBeVisible({timeout: 15000});
  await expect(fresh.page.locator('#student-dashboard [data-saved-reconcile]')).toHaveCount(0);
  await freshSync.click();
  await expect.poll(() => documents.savedScholarships(freshUid).ids.join(','), {timeout: 15000}).toBe('nyuad-2027');
  const freshText = await fresh.page.locator('#student-dashboard .dashboard-saved-list').innerText();
  check('M27-02-fresh-post-erasure-save-syncs', documents.savedScholarships(freshUid).ids.join(',') === 'nyuad-2027' && freshText.includes('NYU Abu Dhabi') && !/Chevening|Gates Cambridge/.test(freshText), freshText.slice(0, 100));
  await expect(freshSync).toBeVisible({timeout: 10000});
  await shot(fresh.page, '03-fresh-device-after-erasure');
  check('M27-02-no-errors', errors.length === 0 && fresh.errors.length === 0 && externalWrites.length === 0 && fresh.externalWrites.length === 0, [...errors, ...fresh.errors].join(' | '));
  await fresh.context.close();
 }
 // Explicit discard in Persian RTL: local list clears only after confirmation; server stays erased.
 {
  const uid = 'm27-erasure-discard';
  const auth = {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0};
  const {page, errors} = await newContext({language: 'fa', auth});
  await page.goto(origin + '/#top');
  await openResearch(page);
  for (const id of ['chevening-2027', 'gates-cambridge-2027']) {
   const button = page.locator(`[data-research-save="${id}"]`);
   await button.click();
   await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await page.evaluate(() => { location.hash = '#dashboard/saved'; });
  await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 10000});
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(2);
  const eraseResponse = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${uid}`, origin, 'content-type': 'application/json'}});
  check('M27-02-discard-erase-accepted', eraseResponse.status === 200 && !!documents.savedScholarships(uid).erasedAt, `status=${eraseResponse.status}`);
  await page.waitForTimeout(120);
  await page.reload();
  const prompt = page.locator('#student-dashboard [data-saved-reconcile]');
  await expect(prompt).toBeVisible({timeout: 15000});
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(prompt).toContainText(dashboardCopy.fa.savedReconcileTitle);
  await expect(prompt.locator('[data-saved-reconcile-keep]')).toHaveText(dashboardCopy.fa.savedReconcileKeep);
  await expect(prompt.locator('[data-saved-reconcile-discard]')).toHaveText(dashboardCopy.fa.savedReconcileDiscard);
  const gap = await prompt.locator('.dashboard-saved-reconcile-choices').evaluate(el => getComputedStyle(el).gap);
  check('M27-02-prompt-fa-rtl', parseFloat(gap) >= 6, `gap=${gap}`);
  await shot(page, '02c-erasure-confirmation-fa');
  check('M27-02-discard-not-written-before-choice', documents.savedScholarships(uid).ids.length === 0 && (await page.locator('#student-dashboard .dashboard-saved-list li').count()) === 2, `server=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
  await prompt.locator('[data-saved-reconcile-discard]').click();
  await expect(prompt).toHaveCount(0, {timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-saved-empty')).toBeVisible({timeout: 15000});
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(0);
  const localAfterDiscard = await page.evaluate(account => JSON.parse(localStorage.getItem('bursyar:research-saved:v1:account:' + encodeURIComponent(account)) ?? '[]').length, uid);
  check('M27-02-explicit-discard-clears-local-only', documents.savedScholarships(uid).ids.length === 0 && localAfterDiscard === 0, `local=${localAfterDiscard} server=${documents.savedScholarships(uid).ids.length}`);
  check('M27-02-discard-no-errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
 }

 // Explicit discard in Pashto RTL: the same prompt, and the erasure date in
 // Pashto digits instead of the browser's English date fallback.
 {
  const uid = 'm27-erasure-discard-ps';
  const auth = {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0};
  const {page, errors} = await newContext({language: 'ps', auth});
  await page.goto(origin + '/#top');
  await openResearch(page);
  for (const id of ['chevening-2027', 'gates-cambridge-2027']) {
   const button = page.locator(`[data-research-save="${id}"]`);
   await button.click();
   await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await page.evaluate(() => { location.hash = '#dashboard/saved'; });
  await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 10000});
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(2);
  const eraseResponse = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${uid}`, origin, 'content-type': 'application/json'}});
  check('M27-02-ps-erase-accepted', eraseResponse.status === 200 && !!documents.savedScholarships(uid).erasedAt, `status=${eraseResponse.status}`);
  await page.waitForTimeout(120);
  await page.reload();
  const prompt = page.locator('#student-dashboard [data-saved-reconcile]');
  await expect(prompt).toBeVisible({timeout: 15000});
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ps');
  await expect(prompt).toContainText(dashboardCopy.ps.savedReconcileTitle);
  await expect(prompt.locator('[data-saved-reconcile-keep]')).toHaveText(dashboardCopy.ps.savedReconcileKeep);
  await expect(prompt.locator('[data-saved-reconcile-discard]')).toHaveText(dashboardCopy.ps.savedReconcileDiscard);
  // Chromium ships no ps-AF date pattern: without the shared formatter this
  // paragraph says "Dec 22, 2026" while the rest of the prompt is Pashto.
  const reconcileBody = await prompt.locator('p').first().innerText();
  check('M27-02-ps-erasure-date-is-pashto', /[\u06F0-\u06F9]/.test(reconcileBody) && !/[A-Z][a-z]{2} \d{1,2}, \d{4}/.test(reconcileBody), reconcileBody.slice(0, 160));
  const gap = await prompt.locator('.dashboard-saved-reconcile-choices').evaluate(el => getComputedStyle(el).gap);
  check('M27-02-ps-prompt-rtl', parseFloat(gap) >= 6, `gap=${gap}`);
  await shot(page, '02d-erasure-confirmation-ps');
  check('M27-02-ps-discard-not-written-before-choice', documents.savedScholarships(uid).ids.length === 0 && (await page.locator('#student-dashboard .dashboard-saved-list li').count()) === 2, `server=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
  await prompt.locator('[data-saved-reconcile-discard]').click();
  await expect(prompt).toHaveCount(0, {timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-saved-empty')).toBeVisible({timeout: 15000});
  await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(0);
  check('M27-02-ps-discard-clears-local-only', documents.savedScholarships(uid).ids.length === 0, `server=${documents.savedScholarships(uid).ids.length}`);
  check('M27-02-ps-discard-no-errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
 }

 // ---- M27-03: tooMany cooldown is localized and never invites immediate retry ----
 for (const language of ['en', 'fa', 'ps']) {
  const uid = `m27-toomany-${language}`;
  const user = {uid, email: `${uid}@example.test`, displayName: 'Synthetic Student', emailVerified: false, providerData: [{providerId: 'password'}]};
  const {page, errors} = await newContext({language, auth: {current: user, capability: {authenticated: true, enrolled: false, enrollment: 'email_unverified'}, authDelay: 50, capabilityDelay: 20}});
  const {context} = {context: page.context()};
  await page.goto(origin + '/#dashboard');
  await expectAccessPanel(page, 'unverified');
  await page.evaluate(async email => {
   const status = await import('/src/auth-status.js');
   status.setAuthNotice({kind: 'verificationSendFailed', reason: 'tooMany', email, uid: window.__m27Auth.current.uid});
  }, user.email);
  const banner = page.locator('#auth-banner');
  await expect(banner).toBeVisible({timeout: 10000});
  await expect(banner).toContainText(authStatusCopy[language].verificationTooManyTitle);
  await expect(banner).toContainText(authStatusCopy[language].verificationTooManyBody(user.email));
  await expect(banner).toHaveAttribute('data-tone', 'warning');
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveCount(0);
  await expect(banner.locator('[data-auth-action="checkVerification"]')).toHaveCount(1);
  const copy = await banner.innerText();
  check(`M27-03-${language}-cooldown`, copy.includes(authStatusCopy[language].verificationTooManyTitle) && copy.includes(authStatusCopy[language].verificationTooManyBody(user.email)) && !/\bFirebase\b/.test(copy), `status=${authCopy[language].tooMany}`);
  check(`M27-03-${language}-direction`, (await page.evaluate(() => document.documentElement.dir)) === (language === 'en' ? 'ltr' : 'rtl'), language);
  await shot(page, `04-toomany-${language}`);
  // A rate-limited verification check (actionMessage tooMany) must show the
  // same cooldown and also withhold resend.
  await page.evaluate(async () => {
   const status = await import('/src/auth-status.js');
   status.resetAuthStatus();
   status.setAuthCapability({state: 'unverified'});
   status.setAuthActionMessage({key: 'tooMany'});
  });
  await expect(banner).toContainText(authStatusCopy[language].verificationTooManyTitle);
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveCount(0);
  await expect(banner.locator('[data-auth-action="checkVerification"]')).toHaveCount(1);
  const checkCopy = await banner.innerText();
  check(`M27-03-${language}-check-cooldown`, checkCopy.includes(authStatusCopy[language].verificationTooManyTitle) && checkCopy.includes(authStatusCopy[language].verificationTooManyBody(user.email)) && !/\bFirebase\b/.test(checkCopy), `status=${authCopy[language].tooMany}`);
  check(`M27-03-${language}-no-errors`, errors.length === 0, errors.join(' | '));
  await context.close();
 }

 // ---- M27-06: authenticated-but-unenrolled never gets private-workspace actions ----
 for (const variant of [
  {state: 'unverified', uid: 'm27-unverified', user: {uid: 'm27-unverified', email: 'unverified@example.test', displayName: 'Unverified Student', emailVerified: false, providerData: [{providerId: 'password'}]}, capability: {authenticated: true, enrolled: false, enrollment: 'email_unverified'}},
  {state: 'not_enrolled', uid: 'm27-not-enrolled', user: {uid: 'm27-not-enrolled', email: 'closed@example.test', displayName: '', emailVerified: true, providerData: [{providerId: 'google.com'}]}, capability: {authenticated: true, enrolled: false, enrollment: 'closed_pilot'}}
 ]) {
  const {page, errors, privateWrites} = await newContext({auth: {current: variant.user, capability: variant.capability, authDelay: 50, capabilityDelay: 20}});
  await page.goto(origin + '/#dashboard');
  await expectAccessPanel(page, variant.state);
  const copy = variant.state === 'unverified'
   ? {title: dashboardCopy.en.accessUnverifiedTitle, body: dashboardCopy.en.accessUnverifiedBody}
   : {title: dashboardCopy.en.accessNotEnrolledTitle, body: dashboardCopy.en.accessNotEnrolledBody};
  await expect(page.locator('#student-dashboard .dashboard-access')).toContainText(copy.title);
  await expect(page.locator('#student-dashboard .dashboard-access')).toContainText(copy.body);
  await expect(page.locator('#student-dashboard .dashboard-access a[href="#research-explorer-mount"]')).toBeVisible();
  await expect(page.locator('#student-dashboard .dashboard-access a[href="#documents-mount"], #student-dashboard .dashboard-access button')).toHaveCount(0);
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/documents"]')).toBeHidden();
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/saved"]')).toBeHidden();
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/assessments"]')).toBeHidden();
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/verifications"]')).toBeHidden();
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard"]')).toBeVisible();
  for (const route of ['#dashboard/saved', '#dashboard/documents']) {
   await page.evaluate(hash => { location.hash = hash; }, route);
   await expectAccessPanel(page, variant.state);
   await expect(page.locator('#student-dashboard .dashboard-panel #documents-mount')).toHaveCount(0);
   await expect(page.locator('#student-dashboard .dashboard-panel form')).toHaveCount(0);
   await expect(page.locator('#student-dashboard .dashboard-panel [data-saved-sync], #student-dashboard .dashboard-panel [data-saved-clear]')).toHaveCount(0);
  }
  await page.evaluate(() => { location.hash = '#dashboard/account'; });
  await expect(page.locator('#student-dashboard .dashboard-security')).toBeVisible({timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-access-account')).toContainText(dashboardCopy.en.accessAccountNote);
  await expect(page.locator('#student-dashboard .privacy-block')).toHaveCount(0);
  await expect(page.locator('#student-dashboard .dashboard-personal-details')).toHaveCount(0);
  await expect(page.locator('#student-dashboard [data-account="sign-out"]')).toBeVisible();
  check(`M27-06-${variant.state}-no-private-actions`, privateWrites.length === 0, privateWrites.join(';') || 'no private writes');
  check(`M27-06-${variant.state}-distinct-copy`, dashboardCopy.en.accessUnverifiedBody !== dashboardCopy.en.accessNotEnrolledBody && dashboardCopy.en.accessUnverifiedTitle !== dashboardCopy.en.accessNotEnrolledTitle, variant.state);
  await shot(page, `05-${variant.state}-account`);
  check(`M27-06-${variant.state}-no-errors`, errors.length === 0, errors.join(' | '));
  await page.context().close();
 }

 // ---- M27-06: switching accounts never carries confirmed access to the next account ----
 {
  const first = enrolledUser('m27-switch-enrolled');
  const closed = {uid: 'm27-switch-closed', email: 'switch-closed@example.test', displayName: 'Closed Student', emailVerified: true, providerData: [{providerId: 'google.com'}]};
  const {page, errors, privateWrites} = await newContext({auth: {current: first, capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0}});
  await page.goto(origin + '/#dashboard/saved');
  const savedSync = page.locator('#student-dashboard [data-saved-sync]');
  await expect(savedSync).toBeVisible({timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/documents"]')).toBeVisible();
  const writesBefore = privateWrites.length;
  await page.evaluate(async next => {
   const auth = await import('/src/auth.js');
   auth.__m27Switch(next);
  }, {current: closed, capability: {authenticated: true, enrolled: false, enrollment: 'closed_pilot'}, capabilityDelay: 800});
  await expectAccessPanel(page, 'checking');
  await expect(page.locator('#student-dashboard .dashboard-panel [data-saved-sync], #student-dashboard .dashboard-panel [data-saved-clear], #student-dashboard .dashboard-panel .dashboard-saved-list, #student-dashboard .dashboard-panel #documents-mount')).toHaveCount(0);
  await expect(page.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/saved"]')).toBeHidden();
  check('M27-06-account-switch-checking-hides-private', privateWrites.length === writesBefore, `writes=${privateWrites.length}`);
  await expectAccessPanel(page, 'not_enrolled', 20000);
  await expect(page.locator('#student-dashboard .dashboard-access')).toContainText(dashboardCopy.en.accessNotEnrolledTitle);
  await expect(page.locator('#student-dashboard .dashboard-panel [data-saved-sync], #student-dashboard .dashboard-panel .dashboard-saved-list, #student-dashboard .dashboard-panel #documents-mount')).toHaveCount(0);
  check('M27-06-account-switch-settled-closed', privateWrites.length === writesBefore && errors.length === 0, `${privateWrites.join(';')} ${errors.join(' | ')}`);
  await page.context().close();
 }
 {
  const first = enrolledUser('m27-switch-account-open');
  const closed = {uid: 'm27-switch-account-closed', email: 'switch-account-closed@example.test', displayName: '', emailVerified: true, providerData: [{providerId: 'google.com'}]};
  const {page, errors, privateWrites} = await newContext({auth: {current: first, capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0}});
  await page.goto(origin + '/#dashboard/account');
  await expect(page.locator('#student-dashboard .dashboard-personal-details')).toBeVisible({timeout: 15000});
  await expect(page.locator('#student-dashboard .privacy-block').first()).toBeVisible();
  const writesBefore = privateWrites.length;
  await page.evaluate(async next => {
   const auth = await import('/src/auth.js');
   auth.__m27Switch(next);
  }, {current: closed, capability: {authenticated: true, enrolled: false, enrollment: 'closed_pilot'}, capabilityDelay: 800});
  await expectAccessPanelAccount(page, 'checking');
  await expect(page.locator('#student-dashboard .dashboard-personal-details, #student-dashboard .privacy-block')).toHaveCount(0);
  await expect(page.locator('#student-dashboard .dashboard-access-account')).toHaveAttribute('data-access-state', 'checking');
  check('M27-06-account-switch-account-route-checking', privateWrites.length === writesBefore, `writes=${privateWrites.length}`);
  await expectAccessPanelAccount(page, 'not_enrolled', 20000);
  await expect(page.locator('#student-dashboard .dashboard-access-account')).toContainText(dashboardCopy.en.accessAccountNote);
  await expect(page.locator('#student-dashboard .dashboard-personal-details, #student-dashboard .privacy-block')).toHaveCount(0);
  check('M27-06-account-switch-account-route-settled', privateWrites.length === writesBefore && errors.length === 0, `${privateWrites.join(';')} ${errors.join(' | ')}`);
  await page.context().close();
 }

 // ---- M27-04/M27-07: OCR progress + cancellation, preview notice once, page wording, RTL spacing ----
 {
  const uid = 'm27-ocr';
  const renderProbe = `
   window.__m27Trace=window.__m27Trace||{};
   export function pdfRuntime(){
    const scanned={numPages:1,getPage:async()=>{window.__m27Trace.getPage=(window.__m27Trace.getPage||0)+1;
     return {getTextContent:async()=>({items:[]}),getViewport:()=>({width:500,height:700}),
      render:()=>{window.__m27Trace.render=(window.__m27Trace.render||0)+1;return {promise:window.__m27RenderPending?new Promise(resolve=>{window.__releaseRender=resolve;}):Promise.resolve()};},
      cleanup:()=>{window.__m27Trace.cleanup=(window.__m27Trace.cleanup||0)+1;}};
    },destroy:async()=>{window.__m27Trace.destroy=(window.__m27Trace.destroy||0)+1;}};
    const twoPages={numPages:2,getPage:async number=>({getTextContent:async()=>({items:[{str:'SYNTHETIC TEXT PAGE '+number}]}),cleanup:()=>{}}),destroy:async()=>{}};
    return {GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve(window.__m27TwoPages?twoPages:scanned)})};
   }`;
  const ocrProbe = `
   window.__m27Trace=window.__m27Trace||{};
   export async function ocrRuntime(){return {createWorker:async()=>{window.__m27Trace.worker=(window.__m27Trace.worker||0)+1;
    return {recognize:async()=>{window.__m27Trace.ocr=(window.__m27Trace.ocr||0)+1;
      if(window.__m27OcrPending)return new Promise(resolve=>{window.__releaseOcr=()=>resolve({data:{text:'Degree: bachelor'}});});
      return {data:{text:'Degree: bachelor'}};
     },terminate:async()=>{window.__m27Trace.terminated=(window.__m27Trace.terminated||0)+1;}};
   }};}`;
  const {page, errors, externalWrites, privateWrites} = await newContext({
   auth: {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0},
   routes: [['**/src/pdf-runtime.js*', renderProbe], ['**/src/ocr-runtime.js*', ocrProbe]]
  });
  await page.goto(origin + '/#top');
  const form = await openDocuments(page);
  await page.evaluate(() => { window.__m27RenderPending = true; window.__m27OcrPending = false; window.__m27Trace = {}; });
  await uploadPdf(page, form, 'm27-scan.pdf', Buffer.from('%PDF-1.4 synthetic scan'));
  const progressText = page.locator('.document-progress-text');
  const progressBar = page.locator('#document-progress');
  await expect(progressText).toHaveText(documentsCopy.en.renderScanPage.replace('{page}', '1').replace('{total}', '1'), {timeout: 15000});
  await expect(progressBar).toHaveAttribute('value', '0');
  await expect(progressBar).toHaveAttribute('max', '1');
  check('M27-04-render-progress', true, await progressText.textContent());
  const cancel = page.locator('[data-action="cancel-extraction"]');
  await expect(cancel).toBeVisible();
  await cancel.click();
  await expect(page.locator('#documents > [role=status]')).toHaveText(documentsCopy.en.extractionCancelled, {timeout: 10000});
  await expect(page.locator('.document-progress')).toBeHidden();
  await expect(page.locator('.document-extraction-preview')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__m27Trace.cleanup || 0)).toBeGreaterThan(0);
  check('M27-04-render-cancel-cleanup', await page.evaluate(() => (window.__m27Trace.cleanup || 0) >= 1 && (window.__m27Trace.destroy || 0) >= 1 && !window.__m27Trace.ocr), JSON.stringify(await page.evaluate(() => window.__m27Trace)));
  await shot(page, '06-ocr-render-progress');

  // OCR working state: page render finished, OCR pending; bar stays on completed pages only.
  await page.evaluate(() => { window.__m27RenderPending = false; window.__m27OcrPending = true; window.__m27Trace = {}; });
  await uploadPdf(page, form, 'm27-scan.pdf', Buffer.from('%PDF-1.4 synthetic scan'));
  await expect(progressText).toHaveText(documentsCopy.en.extractOcrProgress.replace('{page}', '1').replace('{total}', '1'), {timeout: 15000});
  await page.waitForFunction(() => (window.__m27Trace.ocr || 0) >= 1);
  await expect(progressBar).toHaveAttribute('value', '0');
  await expect(progressBar).toHaveAttribute('max', '1');
  const ocrWorkingText = await progressText.textContent();
  await cancel.click();
  await expect(page.locator('#documents > [role=status]')).toHaveText(documentsCopy.en.extractionCancelled, {timeout: 10000});
  await expect.poll(() => page.evaluate(() => window.__m27Trace.terminated || 0)).toBeGreaterThan(0);
  check('M27-04-ocr-progress-and-cancel', /Reading scan page 1 of 1/.test(ocrWorkingText) && (await page.locator('.document-extraction-preview').isHidden()) && (await page.evaluate(() => (window.__m27Trace.cleanup || 0) >= 1 && (window.__m27Trace.destroy || 0) >= 1 && (window.__m27Trace.terminated || 0) >= 1)), `${ocrWorkingText} trace=${JSON.stringify(await page.evaluate(() => window.__m27Trace))}`);
  check('M27-04-no-writes-on-cancel', privateWrites.length === 0, privateWrites.join(';'));

  // Successful OCR: preview notice appears once, singular provenance, action buttons spaced.
  await page.evaluate(() => { window.__m27RenderPending = false; window.__m27OcrPending = false; window.__m27Trace = {}; });
  await uploadPdf(page, form, 'm27-scan.pdf', Buffer.from('%PDF-1.4 synthetic scan'));
  const preview = page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout: 20000});
  await expect(page.locator('.document-preview-provenance')).toContainText('Extracted 1 of 1 page (0 text layer, 1 OCR).');
  const docsText = await page.locator('#documents').innerText();
  const statusText = await page.locator('#documents > [role=status]').textContent();
  check('M27-07-preview-notice-once', docsText.split(documentsCopy.en.previewNote).length - 1 === 1 && !statusText.includes(documentsCopy.en.previewNote), `count=${docsText.split(documentsCopy.en.previewNote).length - 1}`);
  check('M27-07-preview-actions-wrapper', (await preview.locator('.document-preview-actions button').count()) === 2, 'two actions in shared flex row');
  check('M27-04-ocr-success-cleanup', await page.evaluate(() => (window.__m27Trace.terminated || 0) >= 1 && (window.__m27Trace.cleanup || 0) >= 1), JSON.stringify(await page.evaluate(() => window.__m27Trace)));

  // Two-page plural wording in the preview.
  await preview.locator('.document-preview-actions .text-button').click();
  await expect(preview).toBeHidden({timeout: 10000});
  await page.evaluate(() => { window.__m27TwoPages = true; });
  await uploadPdf(page, form, 'm27-two-pages.pdf', twoPagePdf);
  await expect(preview).toBeVisible({timeout: 20000});
  const twoPageProvenance = await page.locator('.document-preview-provenance').textContent();
  check('M27-07-plural-pages', /Extracted 2 of 2 pages \(2 text layer, 0 OCR\)\./.test(twoPageProvenance || ''), JSON.stringify(twoPageProvenance));
  await preview.locator('.document-preview-actions .text-button').click();
  await expect(preview).toBeHidden({timeout: 10000});

  // RTL FA and PS preview action spacing and localized singular provenance.
  for (const language of ['fa', 'ps']) {
   await page.evaluate(lang => { localStorage.setItem('bursyar-language', lang); location.reload(); }, language);
   await expect(page.locator('.site')).toBeVisible({timeout: 15000});
   const localizedForm = await openDocuments(page);
   await page.evaluate(() => { window.__m27RenderPending = false; window.__m27OcrPending = false; window.__m27TwoPages = false; window.__m27Trace = {}; });
   await uploadPdf(page, localizedForm, 'm27-scan.pdf', Buffer.from('%PDF-1.4 synthetic scan'));
   await expect(page.locator('.document-extraction-preview')).toBeVisible({timeout: 20000});
   const buttons = page.locator('.document-preview-actions button');
   await expect(buttons).toHaveCount(2);
   const [a, b] = await Promise.all([buttons.nth(0).boundingBox(), buttons.nth(1).boundingBox()]);
   const gap = b.x > a.x ? b.x - (a.x + a.width) : a.x - (b.x + b.width);
   const htmlDir = await page.evaluate(() => document.documentElement.dir);
   const rtlText = await page.locator('.document-preview-provenance').textContent();
   check(`M27-07-${language}-rtl-spacing`, htmlDir === 'rtl' && gap >= 6, `dir=${htmlDir} gap=${gap.toFixed(1)}`);
   check(`M27-07-${language}-localized-singular`, /OCR/.test(rtlText || '') && !/1 of 1 page/.test(rtlText || ''), JSON.stringify(rtlText));
   await shot(page, `07-preview-${language}-rtl`);
   await page.locator('.document-preview-actions .text-button').click();
   await expect(page.locator('.document-extraction-preview')).toBeHidden({timeout: 10000});
  }
  check('M27-04/07-no-errors', errors.length === 0 && externalWrites.length === 0 && privateWrites.length === 0, `${errors.join(' | ')} writes=${privateWrites.join(';')}`);
  await page.context().close();
 }

 // ---- M27-05: password-protected PDFs vs corrupt files, localized EN/FA/PS ----
 for (const language of ['en', 'fa', 'ps']) {
  const uid = `m27-password-${language}`;
  const {page, errors, privateWrites} = await newContext({language, auth: {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0}});
  await page.goto(origin + '/#top');
  const form = await openDocuments(page);
  await uploadPdf(page, form, 'synthetic-password.pdf', passwordPdf);
  const status = page.locator('#documents > [role=status]');
  await expect(status).toContainText(documentsCopy[language].pdfPasswordProtected, {timeout: 60000});
  await expect(page.locator('.document-extraction-preview')).toBeHidden();
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
  const shown = await status.textContent();
  check(`M27-05-${language}-password-message`, shown.includes(documentsCopy[language].pdfPasswordProtected) && !shown.includes(documentsCopy[language].invalidPdf), JSON.stringify(shown.slice(0, 80)));
  if (language === 'en') {
   await uploadPdf(page, form, 'broken.pdf', Buffer.from('%PDF-1.4 not a valid pdf'));
   await expect(status).toContainText(documentsCopy.en.invalidPdf, {timeout: 30000});
   const corrupt = await status.textContent();
   check('M27-05-corrupt-not-password', corrupt.includes(documentsCopy.en.invalidPdf) && !corrupt.includes(documentsCopy.en.pdfPasswordProtected), JSON.stringify(corrupt.slice(0, 80)));
   // Valid unlock URL hardening check inside the real browser module.
   const returnUrl = await page.evaluate(async origin => {
    const {actionCodeSettings} = await import('/src/auth-email.js');
    return {
     registered: actionCodeSettings({origin, authorized: true, hosts: new URL(origin).hostname === '127.0.0.1' ? ['127.0.0.1'] : []}),
     foreign: actionCodeSettings({origin: 'https://evil.example', authorized: true, hosts: ['127.0.0.1']}),
     credentials: actionCodeSettings({origin: 'https://user:pass@127.0.0.1', authorized: true, hosts: ['127.0.0.1']}),
     unregisteredHttpsLoopback: actionCodeSettings({origin: 'https://localhost', authorized: true, hosts: ['bursyar.vercel.app']}),
     unregisteredHttpLoopback: actionCodeSettings({origin: 'http://127.0.0.1:5173', authorized: true, hosts: ['bursyar.vercel.app']}),
     insecureRemote: actionCodeSettings({origin: 'http://bursyar.vercel.app', authorized: true, hosts: ['bursyar.vercel.app']})
    };
   }, origin);
   check('M27-07-verified-return-url', returnUrl.registered?.url === `${origin}/#dashboard/account` && !returnUrl.foreign && !returnUrl.credentials && !returnUrl.unregisteredHttpsLoopback && !returnUrl.unregisteredHttpLoopback && !returnUrl.insecureRemote, JSON.stringify(returnUrl));
  }
  check(`M27-05-${language}-no-writes`, privateWrites.length === 0 && errors.length === 0, `${privateWrites.join(';')} ${errors.join(' | ')}`);
  await shot(page, `08-password-${language}`);
  await page.context().close();
 }

 await Promise.all(contexts.map(context => context.close().catch(() => {})));
} catch (error) {
 check('suite-error', false, String(error?.message ?? error).slice(0, 600));
 console.error(error);
} finally {
 await browser?.close();
 await vite.close();
 await new Promise(resolve => api.close(resolve));
 documents.close();
 rmSync(dir, {recursive: true, force: true});
 writeFileSync(reportPath, JSON.stringify({
  mode: 'REAL_VITE_REAL_ENGINE_REAL_PDFJS_MOCKED_AUTH_SYNTHETIC_FIXTURES',
  generatedAt: new Date().toISOString(),
  base: 'mission24/functional-remediation',
  checks, failures, screenshots: shots
 }, null, 2));
}
if (failures) {
 console.error(`MISSION 27 BROWSER FAILURES: ${failures}`);
 process.exit(1);
}
console.log(`MISSION 27 HOSTED FUNCTIONAL BROWSER PASSED (${checks.length} checks, ${shots.length} screenshots)`);
