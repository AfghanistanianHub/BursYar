// Mission 52B authentication UX browser regression (M52-03, 05, 07, 08, 14, 23).
//
// Runs the real Firebase SDK and real src/auth.js against the Firebase Auth
// emulator in Chromium, Firefox or WebKit (BROWSER=firefox|webkit). No src/
// module is mocked. Google's own page is simulated with the same minimal gapi
// relay used by Mission 50 so the unauthorized-domain redirect outcome can be
// observed in the real sign-in panel. Synthetic accounts only (example.test).
//
//   firebase emulators:exec --config firebase.emulator.json --project demo-bursyar --only auth \
//     "node verification/mission52b-auth-browser.mjs"
//   BROWSER=webkit ... (same command)
import assert from 'node:assert/strict';
import {chromium, firefox, webkit} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {authCopy} from '../src/auth-copy.js';
import {authStatusCopy} from '../src/auth-status.js';
import {signInFeedback} from '../src/auth-feedback.js';
import {LRI, PDI} from '../src/ltr-isolate.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Firebase Auth emulator');
const EMU = `http://${authHost}`;
const browserName = ['chromium', 'firefox', 'webkit'].includes(process.env.BROWSER) ? process.env.BROWSER : 'chromium';
const password = 'long pass phrase mission 52b';
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const outDir = 'docs/mission52b/evidence/after/auth';
mkdirSync(outDir, {recursive: true});

Object.assign(process.env, {
 VITE_FIREBASE_API_KEY: 'demo-api-key',
 VITE_FIREBASE_PROJECT_ID: projectId,
 VITE_FIREBASE_AUTH_DOMAIN: authHost,
 VITE_FIREBASE_AUTH_EMULATOR: EMU
});
const admin = getAuth(initializeApp({projectId}, 'mission52b-auth-browser'));
const directory = mkdtempSync(join(tmpdir(), 'bursyar-mission52b-auth-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({cacheDir: join(tmpdir(), `vite-m52b-${process.pid}`), server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const api = createInferenceServer({
 projectId, origin: url, documents,
 quota: {reserve() { throw Error('inference forbidden'); }},
 infer: async () => { throw Error('inference forbidden'); },
 verify: token => admin.verifyIdToken(token, true),
 diagnose() {}
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const idt = email => `${part({alg: 'none', typ: 'JWT'})}.${part({sub: `google-${email.toLowerCase()}`, email, email_verified: true, name: 'Synthetic Student', iss: 'https://accounts.google.com', aud: 'demo'})}.`;
const gapi = `window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){return cb({restyle:async()=>{},ping:async c=>c(),send(){},register(n,h){window.__relay=h;window.__redirectEvent().then(e=>{if(e)h({authEvent:e})})}})}}}}};window[new URL(document.currentScript.src).searchParams.get('onload')]();`;

let browser;
let checks = 0, failed = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const mk = async (email, {verified = false} = {}) => admin.createUser({email, password, emailVerified: verified});

async function open({language = 'en', width = 390, height = 800, context = null} = {}) {
 const state = {redirectEvent: null, redirectNext: null, handlerUrl: null, hooks: {}, counts: {}, errors: [], language};
 const ctx = context ?? await browser.newContext({viewport: {width, height}, deviceScaleFactor: 1});
 state.context = ctx;
 await ctx.addInitScript(lang => { try { localStorage.setItem('bursyar-language', lang); } catch {} }, language);
 const page = await ctx.newPage();
 state.page = page;
 page.on('pageerror', error => state.errors.push(error.message));
 page.on('console', message => { if (message.type() === 'error' && /client_error/.test(message.text())) state.errors.push(message.text()); });
 await page.exposeFunction('__redirectEvent', () => { const event = state.redirectEvent; state.redirectEvent = null; return event; });
 await page.route('https://apis.google.com/**', route => route.fulfill({contentType: 'text/javascript', body: gapi}));
 await page.route('**/api/**', async route => {
  const request = route.request();
  const response = await fetch(apiUrl + new URL(request.url()).pathname, {method: request.method(), headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'}, body: request.postData() ?? undefined});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()}).catch(() => {});
 });
 await ctx.route(EMU + '/emulator/auth/handler**', route => {
  state.handlerUrl = route.request().url();
  if (state.redirectNext) { state.redirectEvent = state.redirectNext; state.redirectNext = null; }
  return route.fulfill({contentType: 'text/html', body: state.redirectEvent ? `<script>location.replace(${JSON.stringify(url + '/#top')})</script>` : 'popup'});
 });
 await page.route(EMU + '/identitytoolkit.googleapis.com/**', async route => {
  const name = new URL(route.request().url()).pathname.split(':').pop();
  state.counts[name] = (state.counts[name] ?? 0) + 1;
  const hook = state.hooks[name];
  if (hook && route.request().method() === 'POST' && await hook(route, state.counts[name])) return;
  await route.continue().catch(() => {});
 });
 await page.goto(url + '/#top');
 await page.waitForFunction(() => document.querySelector('.site details.account .bx-auth-body, #account-controls .bx-auth-primary'));
 state.dlg = page.locator('.site details.account .account-dialog');
 state.openDlg = async () => {
  if (!await state.dlg.isVisible()) await page.locator('.site details.account > summary').click();
  await state.dlg.locator('.bx-auth-form').waitFor();
 };
 state.fill = async (email, pass) => { await state.dlg.locator('input[type=email]').fill(email); await state.dlg.locator('input[name=password]').fill(pass); };
 state.submit = () => state.dlg.locator('.bx-auth-submit').click();
 state.status = async () => state.page.evaluate(() => [...document.querySelectorAll('.account-dialog [role=status]')].map(node => node.textContent?.trim() ?? '').find(Boolean) ?? '');
 state.waitStatus = async expected => {
  await page.waitForFunction(text => [...document.querySelectorAll('.account-dialog [role=status]')].some(node => node.textContent?.trim() === text), expected, {timeout: 12000});
  return state.status();
 };
 return state;
}

async function redirectSignIn(state, email, error) {
 await state.openDlg();
 await state.page.evaluate(() => { window.open = () => null; });
 state.handlerUrl = null;
 state.redirectNext = {type: 'signInViaRedirect', eventId: `r${Math.random()}`, urlResponse: 'http://localhost', sessionId: 's', postBody: `id_token=${idt(email)}&providerId=google.com`, tenantId: null, error};
 await state.dlg.locator('button.bx-auth-primary').click();
 for (let i = 0; i < 120 && !state.handlerUrl; i++) await wait(100);
 assert.ok(state.handlerUrl, 'redirect reached the simulated Firebase helper handler');
 await state.page.waitForURL(candidate => candidate.origin === url && candidate.pathname === '/', {timeout: 20000});
 await state.page.waitForFunction(() => document.querySelector('#account-controls'));
 await wait(1800);
 // A redirect failure returns to the page with the account dialog closed; the
 // student opens it to see the error beside the sign-in controls.
 if (!await state.dlg.isVisible()) await state.page.locator('.site details.account > summary').click();
 await state.dlg.waitFor({state: 'visible', timeout: 10000});
}

const scenarios = [];
const scenario = (name, run) => scenarios.push({name, run});

// ---------- M52-03 + M52-08: mobile error visibility and required-field priority ----------
scenario('MOBILE_ERRORS: rejected sign-in stays visible beside the form at 320, 360, 390 and 430 px', async () => {
 await mk('m52-mobile@example.test');
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authCopy[language];
  for (const width of [320, 360, 390, 430]) {
   const s = await open({language, width, height: 780});
   await s.openDlg();
   // Mission 59: use the same real Firebase-emulator dialog. At the narrowest
   // width, each mode retains the right hint, error association and input order.
   if (width === 320) {
    const verifyHint = async (mode, expected) => {
     const form = s.dlg.locator('.bx-auth-form[data-mode="' + mode + '"]');
     await form.waitFor();
     const state = await form.evaluate(el => {
      const email = el.querySelector('input[type=email]');
      const ids = email.getAttribute('aria-describedby').split(/\s+/);
      const hint = ids.map(id => document.getElementById(id)).find(node => node?.id.endsWith('-email-hint'));
      const error = ids.map(id => document.getElementById(id)).find(node => node?.id.endsWith('-email-error'));
      const rect = email.getBoundingClientRect();
      return {text: hint?.textContent ?? null, visible: Boolean(hint?.getClientRects().length), error: Boolean(error), below: Boolean(hint && hint.getBoundingClientRect().top >= rect.bottom - 1), overflow: el.closest('dialog').scrollWidth - el.closest('dialog').clientWidth};
     });
     check(state.error && state.overflow <= 1, `${language} ${mode}: error association and no horizontal overflow`);
     check(state.text === expected && (expected === null ? !state.visible : state.visible && state.below), `${language} ${mode}: accurate mode-specific email hint`);
    };
    await verifyHint('signIn', copy.emailHintSignIn);
    await s.dlg.locator('button[data-action="forgot"]').click();
    await verifyHint('reset', null);
    await s.dlg.getByRole('button', {name: copy.back, exact: true}).click();
    await s.dlg.locator('.bx-auth-form[data-mode="signIn"]').waitFor();
    await s.dlg.locator('button[data-mode="create"]').click();
    await verifyHint('create', copy.emailHintCreate);
    await s.dlg.locator('button[data-mode="signIn"]').click();
    await verifyHint('signIn', copy.emailHintSignIn);
   }
   await s.fill('m52-mobile@example.test', 'definitely the wrong password');
   await s.submit();
   const text = await s.waitStatus(copy.wrongCredentials);
   check(text === copy.wrongCredentials, `${language} ${width}: generic wrong-credential message (${text.slice(0, 40)})`);
   const geometry = await s.page.evaluate(() => {
    const dialog = document.querySelector('.site details.account .account-dialog');
    const status = [...dialog.querySelectorAll('[role=status]')].find(node => node.textContent.trim());
    const submit = dialog.querySelector('.bx-auth-submit');
    const form = dialog.querySelector('.bx-auth-form');
    const email = dialog.querySelector('input[type=email]');
    const password = dialog.querySelector('input[name=password]');
    const r = status.getBoundingClientRect(), b = submit.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const style = getComputedStyle(status);
    return {
     inForm: form.contains(status),
     top: r.top, bottom: r.bottom, left: r.left, right: r.right, submitTop: b.top, vw, vh,
     dialogOverflow: dialog.scrollWidth - dialog.clientWidth,
     pageOverflow: document.documentElement.scrollWidth - innerWidth,
     borderColor: style.borderTopColor, background: style.backgroundColor,
     errorClass: status.classList.contains('is-error'), tone: status.dataset.tone, live: status.getAttribute('aria-live'),
     emailValue: email.value, passwordValue: password.value, passwordFocused: document.activeElement === password
    };
   });
   check(geometry.inForm, `${language} ${width}: status is inside the sign-in form`);
   check(geometry.top >= 0 && geometry.bottom <= geometry.vh && geometry.left >= 0 && geometry.right <= geometry.vw, `${language} ${width}: error is inside the viewport (${Math.round(geometry.top)}-${Math.round(geometry.bottom)} of ${geometry.vh})`);
   check(geometry.submitTop >= geometry.bottom - 2 && geometry.submitTop - geometry.bottom < 40, `${language} ${width}: error sits directly above the submit control`);
   check(geometry.dialogOverflow <= 1 && geometry.pageOverflow <= 1, `${language} ${width}: no sideways overflow`);
   check(geometry.errorClass && geometry.tone === 'error' && geometry.live === 'assertive', `${language} ${width}: error has error styling and assertive live feedback`);
   check(geometry.borderColor !== 'rgba(0, 0, 0, 0)' || geometry.background !== 'rgba(0, 0, 0, 0)', `${language} ${width}: error has a visible error style`);
   check(geometry.emailValue === 'm52-mobile@example.test', `${language} ${width}: entered email is preserved`);
   check(geometry.passwordValue === '' && geometry.passwordFocused, `${language} ${width}: password is cleared and focused`);
   if ((language === 'en' && width === 320) || (language === 'fa' && width === 430)) await s.page.screenshot({path: join(outDir, `${language}-${width}-signin-error.png`)});
   await s.context.close();
  }
 }
 // M52-08: optional names come after email and password at the narrowest width.
 const s = await open({language: 'en', width: 320, height: 780});
 await s.openDlg();
 await s.dlg.locator('[data-mode="create"]').click();
 await s.dlg.locator('.bx-auth-form[data-mode="create"]').waitFor();
 const order = await s.page.evaluate(() => {
  const form = document.querySelector('.account-dialog .bx-auth-form[data-mode="create"]');
  const y = selector => form.querySelector(selector).getBoundingClientRect().top;
  return {email: y('input[type=email]'), password: y('input[name=password]'), names: y('.bx-auth-optional'), submit: y('.bx-auth-submit')};
 });
 check(order.email < order.password && order.password < order.names, `M52-08 email and password precede optional names (${JSON.stringify(order)})`);
 const headingGap = await s.page.evaluate(() => {
  const tabs = document.querySelector('.account-dialog .bx-auth-tabs').getBoundingClientRect();
  const title = document.querySelector('.account-dialog .bx-auth-body h3').getBoundingClientRect();
  return title.top - tabs.bottom;
 });
 check(headingGap >= 8, `M52-14 account heading has visible spacing below tabs (${Math.round(headingGap)}px)`);
 await s.page.screenshot({path: join(outDir, 'en-320-create-order.png')});
 await s.context.close();
});

// ---------- M52-03 distinct failure classes ----------
scenario('ERROR_CLASSES: throttling, network and unauthorized-domain errors stay visible and distinct', async () => {
 await mk('m52-errors@example.test');
 const s = await open({language: 'en', width: 390, height: 800});
 await s.openDlg();
 await s.fill('m52-errors@example.test', password);
 s.hooks.signInWithPassword = async route => {
  s.hooks.signInWithPassword = null;
  await route.fulfill({status: 429, contentType: 'application/json', headers: cors, body: JSON.stringify({error: {code: 429, message: 'TOO_MANY_ATTEMPTS_TRY_LATER'}})});
  return true;
 };
 await s.submit();
 const throttled = await s.waitStatus(authCopy.en.tooMany);
 check(throttled === authCopy.en.tooMany, `throttling shows its own message (${throttled})`);
 check(await s.page.locator('.account-dialog .bx-auth-form .bx-auth-status.is-error').count() === 1, 'throttling error is styled inside the form');
 check(await s.dlg.locator('input[type=email]').inputValue() === 'm52-errors@example.test', 'email stays after throttling');
 s.hooks.signInWithPassword = async route => { s.hooks.signInWithPassword = null; await route.abort('internetdisconnected'); return true; };
 await s.fill('m52-errors@example.test', password);
 await s.submit();
 const network = await s.waitStatus(authCopy.en.network);
 check(network === authCopy.en.network && network !== throttled, `network failure shows its own message (${network})`);
 check(await s.page.locator('.account-dialog .bx-auth-form .bx-auth-status.is-error').count() === 1, 'network error is styled inside the form');
 await s.context.close();

 const d = await open({language: 'en', width: 390, height: 800});
 d.dlg = await d.page.locator('.site details.account .account-dialog');
 await redirectSignIn(d, 'm52-domain@example.test', {code: 'auth/unauthorized-domain', message: 'blocked'});
 const domain = await d.waitStatus(signInFeedback.en.host);
 check(domain === signInFeedback.en.host && domain !== network && domain !== throttled, `unauthorized-domain shows its own message (${domain})`);
 const domainVisible = await d.page.evaluate(() => {
  const status = [...document.querySelectorAll('.account-dialog [role=status]')].find(node => node.textContent.trim());
  const rect = status.getBoundingClientRect();
  return {inside: rect.top >= 0 && rect.bottom <= innerHeight, inForm: !!status.closest('.bx-auth-form'), styled: status.classList.contains('is-error')};
 });
 check(domainVisible.inside && domainVisible.inForm && domainVisible.styled, `unauthorized-domain error is visible beside the form (${JSON.stringify(domainVisible)})`);
 await d.page.screenshot({path: join(outDir, 'en-390-domain-error.png')});
 await d.context.close();
});

// ---------- M52-05: transient success clears after navigation; enrollment stays ----------
scenario('NAVIGATION: success banner clears after moving between pages while enrollment guidance stays', async () => {
 await mk('m52-nav@example.test', {verified: true});
 const s = await open({language: 'en', width: 390, height: 800});
 await s.openDlg();
 await s.fill('m52-nav@example.test', password);
 await s.submit();
 const banner = s.page.locator('#student-dashboard #auth-banner:not([hidden])');
 await banner.waitFor({timeout: 15000});
 await s.page.waitForFunction(() => document.querySelector('#student-dashboard .auth-banner-title')?.textContent?.trim().length > 0, null, {timeout: 15000});
 const firstTitle = (await banner.locator('.auth-banner-title').textContent())?.trim();
 check(firstTitle === authStatusCopy.en.signedInTitle, `sign-in landing shows the success banner (${firstTitle})`);
 await s.page.evaluate(() => { location.hash = '#dashboard/account'; });
 await s.page.waitForFunction(expected => {
  const title = document.querySelector('#student-dashboard .auth-banner-title')?.textContent?.trim() ?? '';
  return title !== expected && title.length > 0;
 }, authStatusCopy.en.signedInTitle, {timeout: 15000});
 const laterTitle = (await s.page.locator('#student-dashboard .auth-banner-title').textContent())?.trim();
 check(laterTitle === authStatusCopy.en.notEnrolledTitle, `later navigation removes the success title and keeps pilot access guidance (${laterTitle})`);
 check(await s.page.locator('#student-dashboard #auth-banner [data-auth-action="checkEnrollment"]').count() === 1, 'enrollment action stays available');
 await s.page.screenshot({path: join(outDir, 'en-390-navigation-guidance.png')});
 await s.context.close();
});

// ---------- M52-14 + M52-23: unverified account, duplicate errors and long email in RTL ----------
scenario('RTL_EMAIL: long address stays intact and does not overflow; unverified guidance is not repeated', async () => {
 await mk('m52-verify@example.test', {verified: false});
 const s = await open({language: 'en', width: 390, height: 800});
 await s.openDlg();
 await s.fill('m52-verify@example.test', password);
 await s.submit();
 await s.page.locator('#student-dashboard').waitFor({timeout: 15000});
 await s.page.waitForFunction(() => document.querySelector('#student-dashboard .bx-auth-verify'), null, {timeout: 15000});
 // Open the dashboard account menu (the dashboard keeps the shared controls inline).
 const accountMenu = s.page.locator('#student-dashboard .dashboard-account');
 if (!await accountMenu.evaluate(el => el.open)) await accountMenu.locator('summary').click();
 await s.page.locator('#student-dashboard #account-controls .bx-auth-verify').waitFor({timeout: 10000});
 // A failed verification check produces the duplicate-error state from M52-14.
 await s.page.locator('#student-dashboard #account-controls .bx-auth-verify [data-action="check-verification"]').click();
 await s.page.waitForFunction(() => [...document.querySelectorAll('#student-dashboard #account-controls [role=status]')].some(node => /not verified yet|still.*verified/i.test(node.textContent ?? '')), null, {timeout: 12000}).catch(() => {});
 const verify = await s.page.evaluate(() => {
  const controls = document.querySelector('#student-dashboard #account-controls');
  const outcome = controls?.querySelector('.bx-auth-outcome');
  const verify = controls?.querySelector('.bx-auth-verify');
  const feedback = controls?.querySelector('.bx-auth-verify-feedback');
  const status = controls?.querySelector('[role=status]');
  const style = status ? getComputedStyle(status) : null;
  return {
   verifyVisible: !!verify && verify.getClientRects().length > 0,
   outcomeHidden: !outcome || outcome.hidden === true,
   statusIsVisuallyHidden: !!style && (style.position === 'absolute' && (style.width === '1px' || style.clipPath === 'inset(50%)')),
   feedbackVisible: !!feedback && feedback.hidden === false && feedback.getClientRects().length > 0,
   feedbackText: feedback?.textContent?.trim() ?? '',
   outcomeText: outcome && !outcome.hidden ? outcome.innerText : '',
   statusText: status?.textContent?.trim() ?? ''
  };
 });
 check(verify.verifyVisible, 'unverified account shows its verification box');
 check(verify.outcomeHidden, `M52-14 generic verification error is not repeated in a second outcome block (${verify.outcomeText})`);
 check(verify.statusIsVisuallyHidden, `M52-14 live-region text does not draw a second visible verification error (${verify.statusText})`);
 check(verify.feedbackVisible && verify.feedbackText.length > 0, `M52-03/M52-14 specific verification action error stays visible inside the verification box (${verify.feedbackText})`);
 await s.context.close();

 for (const language of ['fa', 'ps']) {
  const email = `m52.${language}.${Date.now().toString(36)}@${'longsegment.'.repeat(5)}example.test`;
  const longState = await open({language, width: 320, height: 780});
  await longState.openDlg();
  await longState.dlg.locator('[data-mode="create"]').click();
  await longState.dlg.locator('.bx-auth-form[data-mode="create"]').waitFor();
  await longState.dlg.locator('input[type=email]').fill(email);
  await longState.dlg.locator('input[autocomplete="new-password"]').fill(password);
  await longState.submit();
  await longState.page.waitForFunction(
   value => document.body.innerText.replaceAll('\u2066', '').replaceAll('\u2069', '').includes(value),
   email,
   {timeout: 15000}
  ).catch(() => {});
  // Firefox innerText strips bidi control characters while Chromium/WebKit keep
  // them; inspect DOM textContent for the isolates and innerText for visible text.
  const textState = await longState.page.evaluate(() => ({visible: document.body.innerText, dom: document.body.textContent ?? ''}));
  check(textState.dom.includes(LRI) && textState.dom.includes(PDI), `${language}: long email is wrapped in Unicode LTR isolates`);
  check(textState.visible.replaceAll(LRI, '').replaceAll(PDI, '').includes(email), `${language}: every character of the long email is present`);
  const overflow = await longState.page.evaluate(() => ({page: document.documentElement.scrollWidth - innerWidth, dialog: (() => { const d = document.querySelector('.account-dialog'); return d ? d.scrollWidth - d.clientWidth : 0; })()}));
  check(overflow.page <= 1 && overflow.dialog <= 1, `${language}: long email causes no viewport overflow (${JSON.stringify(overflow)})`);
  await longState.page.screenshot({path: join(outDir, `${language}-320-long-email.png`)});
  await longState.context.close();
 }
});

// ---------- Run ----------
try {
 const launch = browserName === 'webkit'
  ? () => webkit.launch(process.env.WEBKIT_EXECUTABLE_PATH ? {executablePath: process.env.WEBKIT_EXECUTABLE_PATH} : {})
  : browserName === 'firefox'
   ? () => firefox.launch()
   : () => chromium.launch({args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']});
 browser = await launch();
 console.log(`Mission 52B auth browser suite on ${browserName} (${scenarios.length} scenarios)`);
 for (const entry of scenarios) {
  const started = Date.now();
  try {
   await entry.run();
   console.log(`PASS ${entry.name} (${Date.now() - started} ms)`);
  } catch (error) {
   failed++;
   console.log(`FAIL ${entry.name}: ${String(error?.stack ?? error?.message ?? error).slice(0, 1200)}`);
  }
 }
 console.log(JSON.stringify({browser: browserName, scenarios: scenarios.length, failed, checks}));
} finally {
 await browser?.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 await vite.close().catch(() => {});
 rmSync(directory, {recursive: true, force: true});
}
if (failed) process.exitCode = 1;
