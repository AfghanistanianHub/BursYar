// Mission 33 — M28-D02 cross-tab saved-scholarship integrity regressions.
// Real Vite app, real engine HTTP API and SQLite DocumentStore, mocked identity
// only. Two real browser tabs share one origin/localStorage in the same context,
// matching Chrome's "Keep me signed in" cross-tab behaviour. Synthetic fixtures
// only; no hosted service, no production project.
//   node verification/mission33-two-tab-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

const reportPath = process.env.MISSION33_TWO_TAB_REPORT ?? 'verification/artifacts/mission33-two-tab.json';
const shotDir = process.env.MISSION33_SCREENSHOTS ?? 'verification/artifacts/mission33-two-tab';
mkdirSync(join(reportPath, '..'), {recursive: true});
mkdirSync(shotDir, {recursive: true});

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m33-two-tab-'));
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
const config=()=>window.__m33Auth??{current:null,capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'},authDelay:0,capabilityDelay:0};
const listeners=new Set();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function keepSignedIn(){return true;}
export function setKeepSignedIn(){}
export async function signIn(){}
export function __m33Switch(next){const c=config();Object.assign(c,next);for(const listener of listeners)listener(c.current);}
export async function signOut(){const c=config();if(c.current){c.current=null;for(const listener of listeners)listener(null);}}
export async function onAuthChange(callback){const c=config();listeners.add(callback);setTimeout(()=>callback(c.current),c.authDelay??0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){const c=config();if(!c.current)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});return c.current.uid;}
export async function currentAccount(){const user=config().current;if(!user)return null;const providers=user.providerData?.map(p=>p.providerId)??['password'];return {uid:user.uid,email:user.email??'',emailVerified:!!user.emailVerified,displayName:user.displayName??'',providers,usesPassword:providers.includes('password'),usesGoogle:providers.includes('google.com')};}
export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){const c=config();await wait(c.capabilityDelay??0);return c.current?c.capability:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
export async function accountAction(){throw Object.assign(Error('Not used'),{code:'auth/unexpected'});}
`;
const enrolledUser = uid => ({uid, email: `${uid}@example.test`, displayName: 'Synthetic Student', emailVerified: true, providerData: [{providerId: 'password'}]});
const enrolledAuth = uid => ({current: enrolledUser(uid), capability: {authenticated: true, enrolled: true, enrollment: 'enrolled'}, authDelay: 0, capabilityDelay: 0});
const scopedKey = uid => 'bursyar:research-saved:v1:account:' + encodeURIComponent(uid);

const checks = [];
let failures = 0;
const check = (id, condition, detail = '') => {
 const pass = !!condition;
 checks.push({id, pass, detail});
 console.log(`${pass ? 'PASS' : 'FAIL'} ${id}${detail ? ' — ' + detail : ''}`);
 if (!pass) failures++;
};
const waitFor = async (predicate, timeout = 8000, interval = 100) => {
 const started = Date.now();
 while (Date.now() - started < timeout) {
  if (await predicate().catch(() => false)) return true;
  await new Promise(resolve => setTimeout(resolve, interval));
 }
 return false;
};
const snapshotState = async (page, prompt, uid) => {
 const local = await localSaved(page, uid);
 const visible = await prompt.isVisible().catch(() => false);
 const rows = await page.locator('#student-dashboard .dashboard-saved-list li').count().catch(() => 0);
 return {local, visible, rows};
};
const waitForReprompt = async (page, prompt, uid, ids, timeout = 8000) => {
 await waitFor(async () => {
  const state = await snapshotState(page, prompt, uid);
  if (state.visible && state.rows === ids.length && state.local.length === ids.length && ids.every(id => state.local.includes(id))) return true;
  // A stale-window client silently settles by losing the new record: stop early
  // so the regression check records the loss instead of clicking a dead button.
  if (!state.visible) return true;
  return false;
 }, timeout);
 return snapshotState(page, prompt, uid);
};
const shots = [];
let browser;
const contexts = [];

async function newContext({language = 'en', viewport = {width: 1280, height: 900}} = {}) {
 const context = await browser.newContext({viewport});
 contexts.push(context);
 await context.addInitScript(value => { try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', value); } catch {} }, language);
 return context;
}
async function newTab(context, auth, {routeSetup = null} = {}) {
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
 await page.addInitScript(value => { window.__m33Auth = value; }, auth);
 await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
 await page.route('**/api/**', async route => {
  if (routeSetup) { const handled = await routeSetup(route); if (handled) return; }
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
  const response = await fetch(apiBase + path, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData() ?? undefined} : {})});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
 });
 return {page, errors};
}
const shot = async (page, name) => {
 const file = join(shotDir, `${name}.png`);
 await page.screenshot({path: file, fullPage: true});
 shots.push(file);
};
const openResearch = async page => {
 if (await page.locator('#student-dashboard:not([hidden])').count()) {
  await page.locator('.dashboard-brand').click();
  await expect(page.locator('.site:not([hidden])')).toBeVisible({timeout: 10000});
 }
 await page.evaluate(() => {
  const details = document.querySelector('.resources');
  if (details) details.open = true;
  if (location.hash !== '#research-explorer-mount') location.hash = '#research-explorer-mount';
 });
 await expect(page.locator('[data-research-save]').first()).toBeVisible({timeout: 15000});
};
const toggleResearch = async (page, id) => {
 const button = page.locator(`[data-research-save="${id}"]`);
 await expect(button).toBeVisible({timeout: 15000});
 const before = await button.getAttribute('aria-pressed');
 await button.click();
 await expect(button).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
};
const localSaved = (page, uid) => page.evaluate(key => {
 try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
}, scopedKey(uid));
const expectLocal = async (page, uid, ids, timeout = 10000) => {
 await expect.poll(async () => (await localSaved(page, uid)).slice().sort(), {timeout}).toEqual([...ids].sort());
};
const serverSaved = uid => documents.savedScholarships(uid);
const expectServer = async (uid, ids, timeout = 15000) => {
 await expect.poll(() => serverSaved(uid).ids.slice().sort(), {timeout}).toEqual([...ids].sort());
};
const eraseAccount = async uid => {
 const response = await fetch(apiBase + '/api/erase', {method: 'DELETE', headers: {authorization: `Bearer ${uid}`, origin, 'content-type': 'application/json'}});
 if (response.status !== 200) throw Error(`erase failed for ${uid}: ${response.status}`);
 return serverSaved(uid).erasedAt;
};
const openSaved = async page => {
 await page.evaluate(() => { location.hash = '#dashboard/saved'; });
 await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
};
const promptOf = page => page.locator('#student-dashboard [data-saved-reconcile]');
// Hold the first saved-list GET in Tab 1 long enough to click the confirmation
// that was rendered before Tab 2's save. This makes the stale-snapshot race
// deterministic instead of depending on how fast the storage event repaints.
const holdNextSavedGet = async page => {
 let release;
 const gate = new Promise(resolve => { release = resolve; });
 let entered;
 const enteredPromise = new Promise(resolve => { entered = resolve; });
 const handler = async route => {
  const request = route.request();
  if (request.method() === 'GET' && new URL(request.url()).pathname === '/api/saved-scholarships') {
   entered();
   await gate;
  }
  await route.fallback();
 };
 await page.route('**/api/saved-scholarships', handler);
 return {
  entered: enteredPromise,
  async release() {
   release();
   await page.unroute('**/api/saved-scholarships', handler).catch(() => {});
  }
 };
};
const enteredOrTimeout = (promise, ms = 5000) => Promise.race([
 promise.then(() => true),
 new Promise(resolve => setTimeout(() => resolve(false), ms))
]);
async function seedTwoAndSync(page, uid) {
 await page.goto(origin + '/#top');
 await expect.poll(() => page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
 await openResearch(page);
 for (const id of ['chevening-2027', 'gates-cambridge-2027']) await toggleResearch(page, id);
 await expectLocal(page, uid, ['chevening-2027', 'gates-cambridge-2027']);
 await openSaved(page);
 await expect(page.locator('[data-saved-sync]')).toBeVisible({timeout: 15000});
 await expectServer(uid, ['chevening-2027', 'gates-cambridge-2027']);
}
async function reloadIntoPrompt(page, uid, expectedCount) {
 await page.reload();
 const prompt = promptOf(page);
 await expect(prompt).toBeVisible({timeout: 15000});
 await expect(page.locator('#student-dashboard .dashboard-saved-list li')).toHaveCount(expectedCount, {timeout: 15000});
 return prompt;
}

try {
 browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});

 // ---- Scenario A: original Mission 28 reproduction in EN/FA/PS ----------------
 // Tab 1 shows an erasure prompt for a 2-item snapshot. Tab 2 saves a third
 // scholarship. Tab 1 must re-prompt and must not lose the third item.
 for (const language of ['en', 'fa', 'ps']) {
  const uid = `m33-tab-discard-${language}`;
  const context = await newContext({language});
  const tab1 = await newTab(context, enrolledAuth(uid));
  const tab2 = await newTab(context, enrolledAuth(uid));
  try {
   await seedTwoAndSync(tab1.page, uid);
   await eraseAccount(uid);
   const prompt = await reloadIntoPrompt(tab1.page, uid, 2);
   await expect(prompt.locator('[data-saved-reconcile-keep]')).toHaveText(dashboardCopy[language].savedReconcileKeep);
   await expect(prompt.locator('[data-saved-reconcile-discard]')).toHaveText(dashboardCopy[language].savedReconcileDiscard);
   const direction = await tab1.page.evaluate(() => ({dir: document.documentElement.dir, prompt: getComputedStyle(document.querySelector('#student-dashboard [data-saved-reconcile]')).direction}));
   check(`M28-D02-${language}-prompt-direction`, direction.dir === (language === 'en' ? 'ltr' : 'rtl') && direction.prompt === direction.dir, JSON.stringify(direction));
   const appearanceFocus = await tab1.page.evaluate(() => ({id: document.activeElement?.id ?? '', tag: document.activeElement?.tagName ?? ''}));
   check(`M28-D02-${language}-prompt-auto-focus`, appearanceFocus.id === 'dashboard-saved-reconcile-title', JSON.stringify(appearanceFocus));

   // Tab 2 saves a third scholarship while Tab 1 holds the pending confirmation.
   const hold = await holdNextSavedGet(tab1.page);
   await tab2.page.goto(origin + '/#top');
   await expect.poll(() => tab2.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
   await openResearch(tab2.page);
   await toggleResearch(tab2.page, 'kaust-2027');
   await expectLocal(tab2.page, uid, ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']);

   // Tab 1's stale Discard must not wipe kaust-2027. It must re-prompt with the
   // current 3-item snapshot, keep the local list intact and write nothing.
   await tab1.page.bringToFront();
   const intercepted = await enteredOrTimeout(hold.entered);
   check(`M28-D02-${language}-storage-event-starts-sync`, intercepted, 'Tab 1 storage event triggered a saved sync');
   await prompt.locator('[data-saved-reconcile-discard]').click();
   await hold.release();
   const expectedAfterDiscard = ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027'];
   const discardState = await waitForReprompt(tab1.page, prompt, uid, expectedAfterDiscard);
   await tab1.page.waitForTimeout(350);
   const preserved = discardState.local.length === 3 && expectedAfterDiscard.every(id => discardState.local.includes(id));
   const reprompted = discardState.visible && discardState.rows === 3;
   const afterStaleDiscard = discardState.local;
   const repromptRows = discardState.rows;
   check(`M28-D02-${language}-stale-discard-reprompts`, preserved && reprompted, `local=${JSON.stringify(afterStaleDiscard)} prompt=${discardState.visible} rows=${repromptRows}`);
   check(`M28-D02-${language}-stale-discard-no-server-write`, serverSaved(uid).ids.length === 0, JSON.stringify(serverSaved(uid)));
   await shot(tab1.page, `m33-${language}-reprompt-after-tab2-save`);

   // A fresh Discard bound to the refreshed 3-item snapshot clears local only.
   if (reprompted && discardState.local.length === 3) {
    await prompt.locator('[data-saved-reconcile-discard]').click();
    await expect(prompt).toHaveCount(0, {timeout: 15000});
    await expectLocal(tab1.page, uid, []);
    await expectServer(uid, []);
   }
   const erased = serverSaved(uid).erasedAt;
   const clearedAfterFreshDiscard = (await localSaved(tab1.page, uid)).length === 0 && !(await prompt.isVisible().catch(() => false));
   check(`M28-D02-${language}-fresh-discard-clears-local-only`, reprompted && clearedAfterFreshDiscard && !serverSaved(uid).ids.length, `erasedAt=${erased} local=${JSON.stringify(await localSaved(tab1.page, uid))}`);

   // Reload after acknowledgement: no prompt, no resurrection.
   await tab1.page.reload();
   const emptyOrNoPrompt = await waitFor(async () => !(await prompt.isVisible().catch(() => false)) && (await localSaved(tab1.page, uid)).length === 0);
   check(`M28-D02-${language}-reload-empty-no-prompt`, emptyOrNoPrompt && !serverSaved(uid).ids.length, `local=${JSON.stringify(await localSaved(tab1.page, uid))}`);
   check(`M28-D02-${language}-no-errors`, tab1.errors.length === 0 && tab2.errors.length === 0, [...tab1.errors, ...tab2.errors].join(' | '));
  } catch (scenarioError) {
   check(`M28-D02-${language}-scenario-error`, false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 // ---- Scenario B: Keep against a stale Tab 1 snapshot ------------------------
 {
  const uid = 'm33-tab-keep';
  const context = await newContext({language: 'en'});
  const tab1 = await newTab(context, enrolledAuth(uid));
  const tab2 = await newTab(context, enrolledAuth(uid));
  try {
   await seedTwoAndSync(tab1.page, uid);
   await eraseAccount(uid);
   const prompt = await reloadIntoPrompt(tab1.page, uid, 2);
   const hold = await holdNextSavedGet(tab1.page);
   await tab2.page.goto(origin + '/#top');
   await expect.poll(() => tab2.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
   await openResearch(tab2.page);
   await toggleResearch(tab2.page, 'kaust-2027');
   await expectLocal(tab2.page, uid, ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']);
   // Keep must be rejected against the stale 2-item snapshot and re-prompt.
   await tab1.page.bringToFront();
   const intercepted = await enteredOrTimeout(hold.entered);
   check('M28-D02-keep-storage-event-starts-sync', intercepted, 'Tab 1 storage event triggered a saved sync');
   await prompt.locator('[data-saved-reconcile-keep]').click();
   await hold.release();
   const expectedAfterKeep = ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027'];
   const keepState = await waitForReprompt(tab1.page, prompt, uid, expectedAfterKeep);
   await tab1.page.waitForTimeout(350);
   const keptPreserved = keepState.local.length === 3 && keepState.local.includes('kaust-2027');
   const keepReprompted = keepState.visible && keepState.rows === 3 && keptPreserved;
   const afterStaleKeep = keepState.local;
   check('M28-D02-keep-stale-reprompts', keptPreserved && keepReprompted, `local=${JSON.stringify(afterStaleKeep)} prompt=${keepState.visible} rows=${keepState.rows}`);
   check('M28-D02-keep-stale-no-server-write', serverSaved(uid).ids.length === 0, JSON.stringify(serverSaved(uid)));
   // Keep on the refreshed snapshot pushes all three with the current watermark.
   if (keepReprompted) {
    await prompt.locator('[data-saved-reconcile-keep]').click();
    await expect(prompt).toHaveCount(0, {timeout: 15000});
    await expectServer(uid, ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']);
    await expectLocal(tab1.page, uid, ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']);
   }
   check('M28-D02-keep-fresh-syncs-all', keepReprompted && ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027'].every(id => serverSaved(uid).ids.includes(id)), JSON.stringify(serverSaved(uid)));
   await tab1.page.reload();
   const keptAfterReload = await waitFor(async () => (await localSaved(tab1.page, uid)).length === 3);
   check('M28-D02-keep-reload-preserves', keepReprompted && keptAfterReload && serverSaved(uid).ids.length === 3, `local=${JSON.stringify(await localSaved(tab1.page, uid))}`);
   check('M28-D02-keep-no-errors', tab1.errors.length === 0 && tab2.errors.length === 0, [...tab1.errors, ...tab2.errors].join(' | '));
  } catch (scenarioError) {
   check('M28-D02-keep-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 // ---- Scenario C: concurrent addition and removal in Tab 2 -------------------
 {
  const uid = 'm33-tab-mixed';
  const context = await newContext({language: 'en'});
  const tab1 = await newTab(context, enrolledAuth(uid));
  const tab2 = await newTab(context, enrolledAuth(uid));
  try {
   await seedTwoAndSync(tab1.page, uid);
   await eraseAccount(uid);
   const prompt = await reloadIntoPrompt(tab1.page, uid, 2);
   const hold = await holdNextSavedGet(tab1.page);
   await tab2.page.goto(origin + '/#top');
   await expect.poll(() => tab2.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
   await openResearch(tab2.page);
   // Remove gates-cambridge-2027 and add kaust-2027 concurrently in Tab 2.
   await toggleResearch(tab2.page, 'gates-cambridge-2027');
   await toggleResearch(tab2.page, 'kaust-2027');
   await expectLocal(tab2.page, uid, ['chevening-2027', 'kaust-2027']);
   await tab1.page.bringToFront();
   const intercepted = await enteredOrTimeout(hold.entered);
   check('M28-D02-mixed-storage-event-starts-sync', intercepted, 'Tab 1 storage event triggered a saved sync');
   // Tap Discard before the Tab 1 UI has settled on any newer snapshot.
   await prompt.locator('[data-saved-reconcile-discard]').click();
   await hold.release();
   const expectedMixed = ['chevening-2027', 'kaust-2027'];
   const mixedState = await waitForReprompt(tab1.page, prompt, uid, expectedMixed);
   await tab1.page.waitForTimeout(350);
   const mixedPreserved = mixedState.local.length === 2 && mixedState.local.includes('chevening-2027') && mixedState.local.includes('kaust-2027') && !mixedState.local.includes('gates-cambridge-2027');
   const mixedReprompted = mixedState.visible && mixedState.rows === 2 && mixedPreserved;
   const afterMixed = mixedState.local;
   const mixedRows = mixedState.rows;
   check('M28-D02-mixed-stale-discard-reprompts', mixedPreserved && mixedReprompted, `local=${JSON.stringify(afterMixed)} prompt=${mixedState.visible} rows=${mixedRows}`);
   check('M28-D02-mixed-no-server-write', serverSaved(uid).ids.length === 0, JSON.stringify(serverSaved(uid)));
   // Fresh Keep uses the current list, not the stale snapshot or removed id.
   if (mixedReprompted) {
    await tab1.page.waitForTimeout(350);
    await prompt.locator('[data-saved-reconcile-keep]').click();
    await expect(prompt).toHaveCount(0, {timeout: 15000});
    await expectServer(uid, ['chevening-2027', 'kaust-2027']);
   }
   const finalMixed = serverSaved(uid).ids;
   check('M28-D02-mixed-keep-exact-current', mixedReprompted && finalMixed.length === 2 && !finalMixed.includes('gates-cambridge-2027') && finalMixed.includes('kaust-2027'), JSON.stringify(finalMixed));
   check('M28-D02-mixed-no-errors', tab1.errors.length === 0 && tab2.errors.length === 0, [...tab1.errors, ...tab2.errors].join(' | '));
  } catch (scenarioError) {
   check('M28-D02-mixed-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 // ---- Scenario D: newer server erasure during a pending confirmation ---------
 {
  const uid = 'm33-reerase';
  const context = await newContext({language: 'en'});
  const tab1 = await newTab(context, enrolledAuth(uid));
  try {
   await seedTwoAndSync(tab1.page, uid);
   const firstErase = await eraseAccount(uid);
   const prompt = await reloadIntoPrompt(tab1.page, uid, 2);
   await new Promise(resolve => setTimeout(resolve, 30));
   const secondErase = await eraseAccount(uid);
   check('M28-D02-reerase-setup', Boolean(firstErase) && Boolean(secondErase) && secondErase !== firstErase, `${firstErase} -> ${secondErase}`);
   await prompt.locator('[data-saved-reconcile-keep]').click();
   await expect(prompt).toBeVisible({timeout: 15000});
   await expect(pageSafe(tab1.page, '#student-dashboard .dashboard-saved-list li')).toHaveCount(2, {timeout: 15000});
   const bodyText = await prompt.locator('p').first().innerText();
   const beforeRetry = {local: await localSaved(tab1.page, uid), server: serverSaved(uid).ids};
   check('M28-D02-reerase-blocks-resurrection', serverSaved(uid).ids.length === 0 && beforeRetry.local.length === 2, JSON.stringify(beforeRetry));
   check('M28-D02-reerase-prompt-still-local', bodyText.length > 0 && dashboardCopy.en.savedReconcileKeep === await prompt.locator('[data-saved-reconcile-keep]').innerText(), bodyText.slice(0, 120));
   await prompt.locator('[data-saved-reconcile-keep]').click();
   await expect(prompt).toHaveCount(0, {timeout: 15000});
   await expectServer(uid, ['chevening-2027', 'gates-cambridge-2027']);
   check('M28-D02-reerase-keep-after-reconfirm', serverSaved(uid).ids.length === 2 && serverSaved(uid).erasedAt === secondErase, `erasedAt=${serverSaved(uid).erasedAt}`);
   check('M28-D02-reerase-no-errors', tab1.errors.length === 0, tab1.errors.join(' | '));
  } catch (scenarioError) {
   check('M28-D02-reerase-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 // ---- Scenario E: failed requests and clean retry ----------------------------
 {
  const uid = 'm33-retry';
  const context = await newContext({language: 'en'});
  let failGetOnce = true, failPutOnce = true;
  const routeSetup = async route => {
   const request = route.request();
   const path = new URL(request.url()).pathname;
   if (path === '/api/saved-scholarships' && request.method() === 'GET' && failGetOnce) {
    failGetOnce = false;
    await route.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({code: 'unavailable'})});
    return true;
   }
   if (path === '/api/saved-scholarships' && request.method() === 'PUT' && failPutOnce) {
    failPutOnce = false;
    await route.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({code: 'unavailable'})});
    return true;
   }
   return false;
  };
  const tab1 = await newTab(context, enrolledAuth(uid), {routeSetup});
  try {
   await tab1.page.goto(origin + '/#top');
   await expect.poll(() => tab1.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uid);
   await openResearch(tab1.page);
   for (const id of ['chevening-2027', 'gates-cambridge-2027']) await toggleResearch(tab1.page, id);
   await expectLocal(tab1.page, uid, ['chevening-2027', 'gates-cambridge-2027']);
   await openSaved(tab1.page);
   // First GET fails with 503: local rows stay intact, no prompt yet.
   await expect(tab1.page.locator('[data-saved-sync]')).toBeVisible({timeout: 15000});
   await expect.poll(async () => (await localSaved(tab1.page, uid)).length, {timeout: 10000}).toBe(2);
   check('M28-D02-failed-get-preserves-local', (await localSaved(tab1.page, uid)).length === 2 && serverSaved(uid).ids.length === 0, `local=${JSON.stringify(await localSaved(tab1.page, uid))}`);
   // Retry sync; server has an erasure watermark, so the prompt appears.
   await eraseAccount(uid);
   await tab1.page.locator('[data-saved-sync]').click();
   const prompt = promptOf(tab1.page);
   await expect(prompt).toBeVisible({timeout: 15000});
   await expect(pageSafe(tab1.page, '#student-dashboard .dashboard-saved-list li')).toHaveCount(2, {timeout: 15000});
   // Keep hits the injected 503: rows remain and nothing is claimed synced.
   await prompt.locator('[data-saved-reconcile-keep]').click();
   await expect.poll(async () => (await localSaved(tab1.page, uid)).length, {timeout: 10000}).toBe(2);
   check('M28-D02-failed-put-preserves-local', serverSaved(uid).ids.length === 0 && (await localSaved(tab1.page, uid)).length === 2, `server=${JSON.stringify(serverSaved(uid).ids)}`);
   // The next sync retries the exact confirmed snapshot and succeeds.
   await expect(tab1.page.locator('[data-saved-sync]')).toBeVisible({timeout: 15000});
   await tab1.page.locator('[data-saved-sync]').click();
   await expectServer(uid, ['chevening-2027', 'gates-cambridge-2027']);
   await expect(pageSafe(tab1.page, '#student-dashboard [data-saved-reconcile]')).toHaveCount(0, {timeout: 15000});
   check('M28-D02-retry-sync-succeeds', serverSaved(uid).ids.length === 2, JSON.stringify(serverSaved(uid).ids));
   check('M28-D02-retry-no-errors', tab1.errors.length === 0, tab1.errors.join(' | '));
  } catch (scenarioError) {
   check('M28-D02-retry-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 // ---- Scenario F: browser restart with a pending confirmation ----------------
 {
  const uid = 'm33-restart';
  const profileDir = mkdtempSync(join(tmpdir(), 'bursyar-m33-profile-'));
  let persistent;
  try {
   persistent = await chromium.launchPersistentContext(profileDir, {headless: true, viewport: {width: 1280, height: 900}, args: ['--no-sandbox', '--disable-dev-shm-usage']});
   await persistent.addInitScript(value => { try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', 'en'); } catch {} }, 'en');
   const page = await persistent.newPage();
   await page.addInitScript(value => { window.__m33Auth = value; }, enrolledAuth(uid));
   await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
   await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
    const response = await fetch(apiBase + path, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData() ?? undefined} : {})});
    await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
   });
   await seedTwoAndSync(page, uid);
   await eraseAccount(uid);
   await reloadIntoPrompt(page, uid, 2);
   await persistent.close();
   persistent = await chromium.launchPersistentContext(profileDir, {headless: true, viewport: {width: 1280, height: 900}, args: ['--no-sandbox', '--disable-dev-shm-usage']});
   await persistent.addInitScript(value => { try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', 'en'); } catch {} }, 'en');
   const restarted = await persistent.newPage();
   await restarted.addInitScript(value => { window.__m33Auth = value; }, enrolledAuth(uid));
   await restarted.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
   await restarted.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {authorization: request.headers().authorization ?? '', origin, 'content-type': request.headers()['content-type'] ?? 'application/json'};
    const response = await fetch(apiBase + path, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData() ?? undefined} : {})});
    await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
   });
   await restarted.goto(origin + '/#dashboard/saved');
   const prompt = promptOf(restarted);
   await expect(prompt).toBeVisible({timeout: 15000});
   await expect(restarted.locator('#student-dashboard .dashboard-saved-list li')).toHaveCount(2, {timeout: 15000});
   check('M28-D02-browser-restart-local-preserved', (await localSaved(restarted, uid)).length === 2, JSON.stringify(await localSaved(restarted, uid)));
   await prompt.locator('[data-saved-reconcile-discard]').click();
   await expect(prompt).toHaveCount(0, {timeout: 15000});
   await expectLocal(restarted, uid, []);
   check('M28-D02-browser-restart-discard-safe', serverSaved(uid).ids.length === 0 && (await localSaved(restarted, uid)).length === 0, `server=${JSON.stringify(serverSaved(uid).ids)}`);
  } catch (scenarioError) {
   check('M28-D02-restart-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally {
   await persistent?.close().catch(() => {});
   rmSync(profileDir, {recursive: true, force: true});
  }
 }

 // ---- Scenario G: different active identities in two tabs + account switch ---
 {
  const uidA = 'm33-identity-a', uidB = 'm33-identity-b';
  const context = await newContext({language: 'en'});
  const tabA = await newTab(context, enrolledAuth(uidA));
  const tabB = await newTab(context, enrolledAuth(uidB));
  try {
   await tabA.page.goto(origin + '/#top');
   await expect.poll(() => tabA.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uidA);
   await openResearch(tabA.page);
   await toggleResearch(tabA.page, 'chevening-2027');
   await expectLocal(tabA.page, uidA, ['chevening-2027']);
   await openSaved(tabA.page);
   await expectServer(uidA, ['chevening-2027']);

   await tabB.page.goto(origin + '/#top');
   await expect.poll(() => tabB.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uidB);
   await openResearch(tabB.page);
   await toggleResearch(tabB.page, 'gates-cambridge-2027');
   await expectLocal(tabB.page, uidB, ['gates-cambridge-2027']);
   // Tab A must stay on its own identity's list even after Tab B writes its key.
   await tabA.page.bringToFront();
   await tabA.page.waitForTimeout(150);
   const aList = await localSaved(tabA.page, uidA);
   const bList = await localSaved(tabB.page, uidB);
   const aVisible = await tabA.page.locator('#student-dashboard .dashboard-saved-list').innerText();
   check('M28-D02-different-identities-isolated-storage', aList.join(',') === 'chevening-2027' && bList.join(',') === 'gates-cambridge-2027', `A=${JSON.stringify(aList)} B=${JSON.stringify(bList)}`);
   check('M28-D02-different-identities-isolated-ui', /Chevening/.test(aVisible) && !/Gates Cambridge/.test(aVisible), aVisible.slice(0, 120));
   check('M28-D02-different-identities-no-cross-server-write', serverSaved(uidA).ids.join(',') === 'chevening-2027' && serverSaved(uidB).ids.length === 0, `A=${JSON.stringify(serverSaved(uidA).ids)} B=${JSON.stringify(serverSaved(uidB).ids)}`);

   // Switching Tab A to identity B must show B's scoped list, never A's.
   await tabA.page.evaluate(next => { window.__m33Auth = next; return import('/src/auth.js').then(auth => auth.__m33Switch(next)); }, enrolledAuth(uidB));
   await expect.poll(() => tabA.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uidB);
   await expect(pageSafe(tabA.page, '#student-dashboard .dashboard-saved-list li')).toHaveCount(1, {timeout: 15000});
   const switchedText = await tabA.page.locator('#student-dashboard .dashboard-saved-list').innerText();
   const afterSwitchA = await localSaved(tabA.page, uidA);
   check('M28-D02-account-switch-shows-own-list', /Gates Cambridge/.test(switchedText) && !/Chevening/.test(switchedText), switchedText.slice(0, 120));
   check('M28-D02-account-switch-preserves-old-account', afterSwitchA.join(',') === 'chevening-2027', JSON.stringify(afterSwitchA));

   // Switch Tab A back to identity A: its own list returns without B leakage.
   await tabA.page.evaluate(next => { window.__m33Auth = next; return import('/src/auth.js').then(auth => auth.__m33Switch(next)); }, enrolledAuth(uidA));
   await expect.poll(() => tabA.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uidA);
   await expect(pageSafe(tabA.page, '#student-dashboard .dashboard-saved-list li')).toHaveCount(1, {timeout: 15000});
   const backText = await tabA.page.locator('#student-dashboard .dashboard-saved-list').innerText();
   check('M28-D02-account-switch-back-restores', /Chevening/.test(backText) && !/Gates Cambridge/.test(backText), backText.slice(0, 120));

   // A pending reconciliation never follows the account switch to B.
   await eraseAccount(uidA);
   const prompt = await reloadIntoPrompt(tabA.page, uidA, 1);
   await tabA.page.evaluate(next => { window.__m33Auth = next; return import('/src/auth.js').then(auth => auth.__m33Switch(next)); }, enrolledAuth(uidB));
   await expect.poll(() => tabA.page.evaluate(async () => (await import('/src/research-account.js')).getCurrentAccountId())).toBe(uidB);
   await expect(prompt).toHaveCount(0, {timeout: 15000});
   await expect(pageSafe(tabA.page, '#student-dashboard .dashboard-saved-list li')).toHaveCount(1, {timeout: 15000});
   const bPromptText = await tabA.page.locator('#student-dashboard .dashboard-saved-list').innerText();
   check('M28-D02-account-switch-clears-pending-reconcile', /Gates Cambridge/.test(bPromptText) && !/Chevening/.test(bPromptText) && (await localSaved(tabA.page, uidA)).join(',') === 'chevening-2027', bPromptText.slice(0, 120));
   check('M28-D02-identities-no-errors', tabA.errors.length === 0 && tabB.errors.length === 0, [...tabA.errors, ...tabB.errors].join(' | '));
  } catch (scenarioError) {
   check('M28-D02-identities-scenario-error', false, String(scenarioError?.message ?? scenarioError).slice(0, 300));
  } finally { await context.close(); }
 }

 writeFileSync(reportPath, JSON.stringify({mode: 'REAL_VITE_REAL_ENGINE_TWO_TAB_MOCK_IDENTITY_SYNTHETIC_ACCOUNT', generatedAt: new Date().toISOString(), checks, failures, screenshots: shots}, null, 2));
 console.log(failures ? `\n${failures} failing checks — see ${reportPath}` : `\nMISSION 33 TWO-TAB REGRESSION PASSED (${checks.length} checks, ${shots.length} screenshots)`);
 process.exitCode = failures ? 1 : 0;
} catch (error) {
 writeFileSync(reportPath, JSON.stringify({mode: 'REAL_VITE_REAL_ENGINE_TWO_TAB_MOCK_IDENTITY_SYNTHETIC_ACCOUNT', generatedAt: new Date().toISOString(), checks, failures, screenshots: shots, error: String(error?.stack ?? error)}, null, 2));
 console.error(error);
 process.exitCode = 1;
} finally {
 for (const context of contexts) await context.close().catch(() => {});
 await browser?.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 documents.close();
 await vite.close();
 rmSync(dir, {recursive: true, force: true});
}

function pageSafe(page, selector) {
 return page.locator(selector);
}
