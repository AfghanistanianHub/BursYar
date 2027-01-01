// Signed-out document upload: the sign-in prompt and the way back.
//
// Real Firebase SDK and real src/auth.js against the Auth emulator, with the
// real BursYar API and a temporary document store. Google's own page is
// simulated. Synthetic accounts only (example.test).
//
//   npm run test:signed-out-upload
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, mkdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const projectId = 'demo-bursyar';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Firebase Auth emulator');
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const EMU = `http://${authHost}`;
const password = 'long pass phrase upload';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: 'demo-api-key', VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: EMU});
const admin = getAuth(initializeApp({projectId}, 'signed-out-upload'));
const directory = mkdtempSync(join(tmpdir(), 'bursyar-signed-out-upload-'));
const shots = process.env.SHOT_DIR;
if (shots) mkdirSync(shots, {recursive: true});
const vite = await createServer({cacheDir: join(directory, 'vite'), server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const api = createInferenceServer({
 projectId, origin: url, documents: new DocumentStore(join(directory, 'documents.db')),
 quota: {reserve() { throw Error('inference forbidden'); }},
 infer: async () => { throw Error('inference forbidden'); },
 verify: token => admin.verifyIdToken(token, true), diagnose() {}
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const googleToken = email => `${part({alg: 'none', typ: 'JWT'})}.${part({sub: `google-${email}`, email, email_verified: true, name: 'Synthetic Student', iss: 'https://accounts.google.com', aud: 'demo'})}.`;
const gapi = `window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){return cb({restyle:async()=>{},ping:async c=>c(),send(){},register(n,h){window.__relay=h;window.__redirectEvent().then(e=>{if(e)h({authEvent:e})})}})}}}}};window[new URL(document.currentScript.src).searchParams.get('onload')]();`;

let browser, passed = 0;
const failures = [];
const check = (condition, message) => { if (condition) passed++; else { failures.push(message); console.log(`FAIL ${message}`); } };
const account = async (email, options = {}) => {
 const user = await admin.createUser({email, password, emailVerified: true, ...options});
 await admin.setCustomUserClaims(user.uid, {bursyarDemo: true});
 return user;
};

const googleAccount = async email => {
 const uid = `google-uid-${email.split('@')[0]}`;
 await admin.importUsers([{uid, email, emailVerified: true, customClaims: {bursyarDemo: true}, providerData: [{uid: `google-${email}`, providerId: 'google.com', email}]}]);
};

async function open({language, width = 390, hash}) {
 const context = await browser.newContext({viewport: {width, height: 844}});
 await context.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
 const page = await context.newPage();
 const state = {page, context, writes: [], errors: [], redirectEvent: null, redirectNext: null};
 page.on('pageerror', error => state.errors.push(error.message));
 await page.exposeFunction('__redirectEvent', () => { const event = state.redirectEvent; state.redirectEvent = null; return event; });
 await page.route('https://apis.google.com/**', route => route.fulfill({contentType: 'text/javascript', body: gapi}));
 await page.route('**/api/**', async route => {
  const request = route.request(), {pathname} = new URL(request.url());
  if (request.method() !== 'GET') state.writes.push(`${request.method()} ${pathname}`);
  const response = await fetch(apiUrl + pathname, {method: request.method(), headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'}, body: request.postData() ?? undefined});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()}).catch(() => {});
 });
 // Firebase returns a redirect sign-in to the address it left, hash included.
 await context.route(EMU + '/emulator/auth/handler**', route => {
  const back = new URL(route.request().url()).searchParams.get('redirectUrl');
  if (state.redirectNext) { state.redirectEvent = state.redirectNext; state.redirectNext = null; }
  return route.fulfill({contentType: 'text/html', body: state.redirectEvent ? `<script>location.replace(${JSON.stringify(back)})</script>` : 'popup'});
 });
 await page.goto(`${url}/${hash}`);
 return state;
}
const prompt = page => page.locator('#documents .sign-in-action:not(.sign-in-action--compact)');
const waitPrompt = async page => { await prompt(page).locator('[data-action=sign-in]').waitFor({timeout: 20000}); await page.waitForTimeout(400); };
// What the student meets after signing in.
async function landing(page) {
 await page.locator('#documents form').first().waitFor({state: 'visible', timeout: 20000});
 await page.waitForTimeout(1500);
 return page.evaluate(() => {
  const box = document.querySelector('#documents').getBoundingClientRect();
  const active = document.activeElement;
  return {
   hash: location.hash, top: Math.round(box.top), bottom: Math.round(box.bottom), height: innerHeight,
   focus: active?.id || active?.className || active?.tagName, focusInside: Boolean(active?.closest('#documents')),
   dialog: Boolean(document.querySelector('.site details.account')?.open),
   prompt: document.querySelectorAll('#documents .sign-in-action').length,
   consent: [...document.querySelectorAll('#documents form input[type=checkbox]')].map(node => node.checked)
  };
 });
}
function checkLanding(name, state, seen, {hash}) {
 console.log(name, JSON.stringify(seen));
 check(seen.hash === hash, `${name}: keeps the address (${seen.hash})`);
 check(seen.prompt === 0, `${name}: the prompt is gone`);
 check(!seen.dialog, `${name}: the account dialog is closed`);
 check(seen.top < seen.height * 0.6 && seen.bottom > 80, `${name}: documents are in view (top ${seen.top})`);
 // The dashboard already moves focus to its own page title.
 check(seen.focusInside || (hash.startsWith('#dashboard') && seen.focus === 'dashboard-title'), `${name}: focus is at the documents (${seen.focus})`);
 check(seen.consent.length > 0 && seen.consent.every(value => value === false), `${name}: consent is still unticked`);
 check(state.writes.filter(item => item.includes('/api/documents')).length === 0, `${name}: nothing was uploaded`);
 check(state.errors.length === 0, `${name}: no page errors (${state.errors.join('; ')})`);
}
async function emailSignIn(state, email) {
 const {page} = state, dialog = page.locator('.site details.account .account-dialog');
 await prompt(page).locator('[data-action=sign-in-email]').click();
 await dialog.locator('input[type=email]').fill(email);
 await dialog.locator('input[name=password]').fill(password);
 await dialog.locator('.bx-auth-submit').click();
}

const scenarios = [];
for (const language of ['en', 'fa', 'ps']) {
 for (const width of [320, 390, 1440]) scenarios.push([`prompt ${language} ${width}`, async name => {
  const state = await open({language, width, hash: '#/prepare'}), {page} = state;
  await waitPrompt(page);
  const seen = await page.evaluate(() => {
   const card = document.querySelector('#documents .sign-in-action'), style = getComputedStyle(card);
   const why = card.querySelector('.sign-in-why');
   return {dir: getComputedStyle(card).direction, overflow: document.documentElement.scrollWidth - innerWidth, why: why?.textContent ?? '', whyShown: Boolean(why?.getClientRects().length), font: style.fontFamily,
    form: [...document.querySelectorAll('#documents form')].some(node => node.getClientRects().length), files: [...document.querySelectorAll('#documents input[type=file]')].filter(node => node.getClientRects().length).length,
    small: [...card.querySelectorAll('button')].filter(node => node.getClientRects().length && node.getBoundingClientRect().height < 24).length};
  });
  check(seen.dir === (language === 'en' ? 'ltr' : 'rtl'), `${name}: direction`);
  check(seen.overflow <= 0, `${name}: no sideways scrolling (${seen.overflow})`);
  check(seen.whyShown && seen.why.length > 60, `${name}: says why an account is needed`);
  check(!seen.form && seen.files === 0, `${name}: no unusable upload form`);
  const status = page.locator('#document-status');
  check((await status.boundingBox())?.width <= 4 && /\S/.test(await status.textContent()), `${name}: the same request is not repeated on screen`);
  check(seen.small === 0, `${name}: controls are at least 24px high`);
  const axe = await new AxeBuilder({page}).include('#documents').analyze();
  check(axe.violations.length === 0, `${name}: axe (${axe.violations.map(item => item.id).join(', ')})`);
  check(state.writes.length === 0 && state.errors.length === 0, `${name}: no writes or errors (${state.errors.join('; ')})`);
  if (shots) await page.locator('#documents').screenshot({path: join(shots, `prompt-${language}-${width}.png`)});
  await state.context.close();
 }]);
 scenarios.push([`public ${language}`, async name => {
  const state = await open({language, hash: '#/find'}), {page} = state;
  await page.locator('#research-explorer .research-count').first().waitFor({state: 'visible', timeout: 20000});
  check(true, `${name}: scholarships are listed`);
  check(!await page.locator('.site details.account').evaluate(node => node.open), `${name}: no sign-in is forced on the list`);
  await page.goto(`${url}/#eligibility-mount`);
  await page.locator('#eligibility-mount').locator('button, input, select').first().waitFor({state: 'visible', timeout: 20000});
  check(await page.locator('#eligibility-mount .sign-in-action').count() === 0, `${name}: the guided example needs no account`);
  check(state.errors.length === 0, `${name}: no page errors`);
  await state.context.close();
 }]);
 scenarios.push([`email ${language}`, async name => {
  const email = `upload-email-${language}@example.test`; await account(email);
  const state = await open({language, hash: '#/prepare'});
  await waitPrompt(state.page); await emailSignIn(state, email);
  checkLanding(name, state, await landing(state.page), {hash: '#/prepare'});
  await state.context.close();
 }]);
 scenarios.push([`google popup ${language}`, async name => {
  const email = `upload-popup-${language}@example.test`;
  const state = await open({language, width: 1280, hash: '#/prepare'}), {page, context} = state;
  await waitPrompt(page);
  await googleAccount(email);
  const opened = context.waitForEvent('page');
  await prompt(page).locator('[data-action=sign-in]').click();
  const popup = await opened; await popup.waitForURL(/eventId=/);
  const eventId = new URL(popup.url()).searchParams.get('eventId');
  await page.waitForFunction(() => window.__relay);
  await page.evaluate(event => window.__relay({authEvent: event}), {type: 'signInViaPopup', eventId, urlResponse: 'http://localhost', sessionId: 's', postBody: `id_token=${googleToken(email)}&providerId=google.com`, tenantId: null, error: null});
  checkLanding(name, state, await landing(page), {hash: '#/prepare'});
  await context.close();
 }]);
 scenarios.push([`google redirect ${language}`, async name => {
  const email = `upload-redirect-${language}@example.test`; await googleAccount(email);
  const state = await open({language, hash: '#/prepare'}), {page} = state;
  await waitPrompt(page);
  await page.evaluate(() => { window.open = () => null; });
  state.redirectNext = {type: 'signInViaRedirect', eventId: `r${Math.random()}`, urlResponse: 'http://localhost', sessionId: 's', postBody: `id_token=${googleToken(email)}&providerId=google.com`, tenantId: null, error: null};
  await prompt(page).locator('[data-action=sign-in]').click();
  checkLanding(name, state, await landing(page), {hash: '#/prepare'});
  await state.context.close();
 }]);
 scenarios.push([`dashboard ${language}`, async name => {
  const email = `upload-dashboard-${language}@example.test`; await account(email);
  const state = await open({language, width: 1280, hash: '#dashboard/documents'}), {page} = state;
  const dialog = page.locator('.site details.account .account-dialog');
  await dialog.locator('input[type=email]').fill(email); await dialog.locator('input[name=password]').fill(password);
  await dialog.locator('.bx-auth-submit').click();
  await page.waitForFunction(() => !document.querySelector('.site details.account')?.open, null, {timeout: 15000}).catch(() => {});
  await page.waitForTimeout(1200);
  checkLanding(name, state, await landing(page), {hash: '#dashboard/documents'});
  await state.context.close();
 }]);
}
scenarios.push(['unverified en', async name => {
 const email = 'upload-unverified@example.test'; await admin.createUser({email, password, emailVerified: false});
 const state = await open({language: 'en', hash: '#/prepare'}), {page} = state;
 await waitPrompt(page); await emailSignIn(state, email); await page.waitForTimeout(3000);
 const library = await page.evaluate(async () => { const {getInferenceToken} = await import('/src/auth.js'); const token = await getInferenceToken(); return (await fetch('/api/documents', {headers: {authorization: `Bearer ${token}`}})).status; });
 check([401, 403].includes(library), `${name}: an unverified address still cannot reach documents (${library})`);
 await state.context.close();
}]);

try {
 browser = await chromium.launch();
 const only = process.env.ONLY;
 const queue = scenarios.filter(([name]) => !only || new RegExp(only).test(name));
 await Promise.all(Array.from({length: 4}, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
   const [name, run] = next;
   try { await run(name); } catch (error) { failures.push(name); console.log(`FAIL ${name}: ${String(error.message).split('\n')[0]}`); }
  }
 }));
} finally {
 await browser?.close(); await vite.close();
 await new Promise(resolve => api.close(resolve)); api.closeAllConnections?.();
 rmSync(directory, {recursive: true, force: true});
}
console.log(`${passed}/${passed + failures.length} signed-out upload checks passed`);
process.exitCode = failures.length ? 1 : 0;
