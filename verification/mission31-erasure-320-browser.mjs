// Mission 31: the erasure-confirmation prompt at the narrowest matrix width.
// Real Vite app and real local engine; auth is mocked only to establish an
// enrolled account. Synthetic fixtures only, no inference.
// Run: node verification/mission31-erasure-320-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {formatLocalizedDate} from '../src/localized-date.js';

const WIDTH = 320;
const HEIGHT = 720;
const LANGUAGES = ['en', 'fa', 'ps'];
const reportPath = process.env.MISSION31_ERASURE_REPORT ?? 'verification/artifacts/mission31-erasure-320.json';
mkdirSync(join(reportPath, '..'), {recursive: true});

if (typeof globalThis.document === 'undefined') globalThis.document = {addEventListener() {}};
const {documentsCopy} = await import('../src/documents.js');

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m31-erasure-'));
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
const config=()=>window.__m31Auth??{current:null,capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'},authDelay:0,capabilityDelay:0};
const listeners=new Set();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function keepSignedIn(){return false;}
export function setKeepSignedIn(){}
export async function signIn(){}
export async function signOut(){}
export async function onAuthChange(callback){const c=config();listeners.add(callback);setTimeout(()=>callback(c.current),c.authDelay??0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){const c=config();if(!c.current)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});return c.current.uid;}
export async function currentAccount(){const user=config().current;if(!user)return null;const providers=user.providerData?.map(p=>p.providerId)??['password'];return {uid:user.uid,email:user.email??'',emailVerified:!!user.emailVerified,displayName:user.displayName??'',providers,usesPassword:providers.includes('password'),usesGoogle:providers.includes('google.com')};}
export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){const c=config();await wait(c.capabilityDelay??0);return c.current?c.capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
export async function accountAction(){throw Object.assign(Error('Not used'),{code:'auth/unexpected'});}
`;
const enrolledUser = uid => ({uid, email: `${uid}@example.test`, displayName: 'Synthetic Student', emailVerified: true, providerData: [{providerId: 'password'}]});

const cases = [];
let failures = 0;
const check = (language, id, condition, detail) => {
 const pass = !!condition;
 cases.push({language, width: WIDTH, id, pass, detail: detail ?? ''});
 console.log(`${pass ? 'PASS' : 'FAIL'} ${language} ${WIDTH}px ${id}${detail ? ' — ' + detail : ''}`);
 if (!pass) failures++;
};

let browser;
try {
 browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
 for (const language of LANGUAGES) {
  const uid = `m31-erasure-320-${language}`;
  const auth = {current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0};
  const context = await browser.newContext({viewport: {width: WIDTH, height: HEIGHT}});
  await context.addInitScript(({language, auth}) => {
   try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', language); } catch {}
   window.__m31Auth = auth;
  }, {language, auth});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
  await page.route('**/api/**', async route => {
   const request = route.request();
   const path = new URL(request.url()).pathname;
   const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
   const response = await fetch(apiBase + path, {method: request.method(), headers, ...(request.method() !== 'GET' ? {body: request.postData() ?? undefined} : {})});
   await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
  });
  try {
   await page.goto(origin + '/#top');
   await expect(page.locator('html')).toHaveAttribute('lang', language, {timeout: 15000});
   await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
   // Save two real catalog rows on this device and sync them to the account.
   await page.evaluate(() => {
    const details = document.querySelector('.resources');
    if (details) details.open = true;
    if (location.hash !== '#research-explorer-mount') location.hash = '#research-explorer-mount';
   });
   await expect(page.locator('[data-research-save]').first()).toBeVisible({timeout: 15000});
   for (const id of ['chevening-2027', 'gates-cambridge-2027']) {
    const button = page.locator(`[data-research-save="${id}"]`);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
   }
   await page.evaluate(() => { location.hash = '#dashboard/saved'; });
   await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 15000});
   await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(2);
   // Erase the account elsewhere; this device keeps its stale list.
   const erased = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${uid}`, origin, 'content-type': 'application/json'}});
   check(language, 'erase-accepted', erased.status === 200 && !!documents.savedScholarships(uid).erasedAt, `status=${erased.status}`);
   await page.waitForTimeout(120);
   // Save one more after the erasure, then reopen Saved so reconciliation runs.
   await page.evaluate(() => { location.hash = '#research-explorer-mount'; });
   await expect(page.locator('[data-research-save="nyuad-2027"]')).toBeVisible({timeout: 15000});
   await page.locator('[data-research-save="nyuad-2027"]').click();
   await expect(page.locator('[data-research-save="nyuad-2027"]')).toHaveAttribute('aria-pressed', 'true');
   await page.evaluate(() => { location.hash = '#dashboard/saved'; });
   await page.reload();
   const prompt = page.locator('#student-dashboard [data-saved-reconcile]');
   await expect(prompt).toBeVisible({timeout: 15000});

   // 1. No horizontal overflow and the prompt stays inside the 320px viewport.
   const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
   check(language, 'no-horizontal-overflow', overflow <= 1, `overflow=${overflow}`);
   const box = await prompt.boundingBox();
   check(language, 'prompt-within-viewport', box && box.x >= -1 && box.x + box.width <= WIDTH + 1, JSON.stringify(box));

   // 2. RTL/LTR direction carried through the prompt and choice row.
   const direction = await page.evaluate(() => ({
    html: getComputedStyle(document.documentElement).direction,
    prompt: getComputedStyle(document.querySelector('#student-dashboard [data-saved-reconcile]')).direction,
    gap: parseFloat(getComputedStyle(document.querySelector('.dashboard-saved-reconcile-choices')).gap)
   }));
   check(language, 'text-direction', direction.html === (language === 'en' ? 'ltr' : 'rtl') && direction.prompt === direction.html, JSON.stringify(direction));

   // 3. Both choices name themselves and are real, enabled, focusable buttons.
   const keep = prompt.locator('[data-saved-reconcile-keep]');
   const discard = prompt.locator('[data-saved-reconcile-discard]');
   await expect(keep).toHaveText(dashboardCopy[language].savedReconcileKeep);
   await expect(discard).toHaveText(dashboardCopy[language].savedReconcileDiscard);
   const controls = await page.evaluate(() => {
    const prompt = document.querySelector('#student-dashboard [data-saved-reconcile]');
    return [...prompt.querySelectorAll('button')].map(el => {
     const rect = el.getBoundingClientRect();
     return {name: (el.getAttribute('aria-label') || el.textContent || '').trim(), tag: el.tagName,
      width: rect.width, height: rect.height, disabled: el.disabled,
      tabIndex: el.tabIndex, outlined: getComputedStyle(el).outlineStyle};
    });
   });
   check(language, 'two-accessible-buttons', controls.length === 2
    && controls[0].tag === 'BUTTON' && controls[1].tag === 'BUTTON'
    && controls[0].name === dashboardCopy[language].savedReconcileKeep
    && controls[1].name === dashboardCopy[language].savedReconcileDiscard
    && controls.every(control => !control.disabled && control.tabIndex >= 0), JSON.stringify(controls));
   check(language, 'buttons-fit-320', controls.every(control => control.width > 0 && control.height >= 24), JSON.stringify(controls.map(c => [c.width, c.height])));

   // 3b. A dynamically shown prompt moves focus to its heading so keyboard and
   // screen-reader users arrive at the explanation before the two choices.
   const arrivalFocus = await page.evaluate(() => {
    const el = document.activeElement;
    return {id: el?.id ?? '', tag: el?.tagName ?? '', text: el?.textContent ?? ''};
   });
   check(language, 'prompt-auto-focus-heading', arrivalFocus.id === 'dashboard-saved-reconcile-title' && arrivalFocus.tag === 'H3' && arrivalFocus.text === dashboardCopy[language].savedReconcileTitle, JSON.stringify({...arrivalFocus, text: arrivalFocus.text.slice(0, 60)}));

   // 4. Focus order: from the heading, Tab reaches keep, then discard, in DOM order.
   await prompt.locator('h3, h2').first().focus();
   const order = [];
   for (let step = 0; step < 6; step++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
     const el = document.activeElement;
     return el?.dataset?.savedReconcileKeep !== undefined ? 'keep'
      : el?.dataset?.savedReconcileDiscard !== undefined ? 'discard' : el?.tagName ?? 'none';
    });
    order.push(focused);
    if (focused === 'discard') break;
   }
   check(language, 'focus-order-keep-then-discard', order.indexOf('keep') >= 0 && order.indexOf('discard') > order.indexOf('keep'), JSON.stringify(order));
   const focusRing = await page.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return {outline: style.outlineStyle, width: style.outlineWidth, ring: style.boxShadow};
   });
   check(language, 'focused-choice-has-visible-ring', focusRing.outline !== 'none' || (focusRing.ring && focusRing.ring !== 'none'), JSON.stringify(focusRing));

   // 5. Date formatting: the erasure date is in the page's own language.
   const bodyText = await prompt.locator('p').first().innerText();
   const erasedAt = documents.savedScholarships(uid).erasedAt;
   const expected = formatLocalizedDate(erasedAt, language, {time: true});
   check(language, 'erasure-date-localized', bodyText.includes(expected), `expected "${expected}" in ${bodyText.slice(0, 160)}`);
   const eastern = /[\u06F0-\u06F9]/.test(bodyText);
   const latinDigit = /[0-9]/.test(bodyText) || /[A-Z][a-z]{2,} \d{1,2}, \d{4}/.test(bodyText);
   if (language === 'en') check(language, 'date-digits', /[0-9]/.test(bodyText) && !/[\u06F0-\u06F9]/.test(bodyText), bodyText.slice(0, 160));
   else check(language, 'date-digits', eastern && !latinDigit, bodyText.slice(0, 160));

   // 6. No server write before the explicit choice; local list preserved for it.
   check(language, 'no-write-before-choice', documents.savedScholarships(uid).ids.length === 0, `server=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
   await expect(page.locator('#student-dashboard .dashboard-saved-list li')).toHaveCount(3, {timeout: 10000});
   await expect(prompt).toContainText(dashboardCopy[language].savedReconcileTitle);

   // 7. Discard applies only to this device and leaves the server erased.
   await discard.click();
   await expect(prompt).toHaveCount(0, {timeout: 15000});
   await expect.poll(() => documents.savedScholarships(uid).ids.length, {timeout: 15000}).toBe(0);
   check(language, 'discard-keeps-account-erased', documents.savedScholarships(uid).ids.length === 0 && !!documents.savedScholarships(uid).erasedAt, `ids=${JSON.stringify(documents.savedScholarships(uid).ids)}`);
   check(language, 'no-console-errors', errors.length === 0, errors.join(' | '));
  } finally {
   await context.close();
  }
 }
 writeFileSync(reportPath, JSON.stringify({mode: 'BROWSER_REAL_LOCAL_API_MOCK_IDENTITY_SYNTHETIC_ACCOUNT', width: WIDTH, height: HEIGHT, languages: LANGUAGES, passed: failures === 0, cases}, null, 2));
 console.log(failures ? `\n${failures} failing checks — see ${reportPath}` : `\nONLY ERASURE CONFIRMATION AT ${WIDTH}px PASSED IN EN, FA AND PS`);
 process.exitCode = failures ? 1 : 0;
} catch (error) {
 writeFileSync(reportPath, JSON.stringify({mode: 'BROWSER_REAL_LOCAL_API_MOCK_IDENTITY_SYNTHETIC_ACCOUNT', width: WIDTH, height: HEIGHT, languages: LANGUAGES, passed: false, cases, error: String(error?.stack ?? error)}, null, 2));
 console.error(error);
 process.exitCode = 1;
} finally {
 await browser?.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 documents.close();
 await vite.close();
 rmSync(dir, {recursive: true, force: true});
}
