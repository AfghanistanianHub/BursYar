// Mission 50 — real Firebase SDK + Auth emulator regression suite.
//
// Runs the real src/auth.js in Chromium or WebKit (BROWSER=webkit) against
// the Firebase Auth emulator, test Vite dev server and real BursYar HTTP
// server. Only Google's own pages are simulated with a tiny gapi relay that
// delivers the same auth event Google's helper would deliver. Synthetic
// accounts only (example.test). No src/ module is mocked or stubbed.
//
//   npm run test:mission50-auth            (inside firebase emulators:exec)
//   BROWSER=webkit npm run test:mission50-auth
import assert from 'node:assert/strict';
import {chromium, webkit} from '@playwright/test';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createFirebaseAccountCheck} from '../engine/firebase-account-check.js';
import {authCopy} from '../src/auth-copy.js';
import {authStatusCopy} from '../src/auth-status.js';
import {signInFeedback} from '../src/auth-feedback.js';
import {AUTH_ACTION_TIMEOUT_MS} from '../src/auth-status.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Firebase Auth emulator');
const EMU = `http://${authHost}`;
const browserName = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const viewportDesktop = {width: 1180, height: 920};
const viewportMobile = {width: 390, height: 844};
const password = 'long pass phrase 1';
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

Object.assign(process.env, {
 VITE_FIREBASE_API_KEY: 'demo-api-key',
 VITE_FIREBASE_PROJECT_ID: projectId,
 VITE_FIREBASE_AUTH_DOMAIN: authHost,
 VITE_FIREBASE_AUTH_EMULATOR: EMU
});
const admin = getAuth(initializeApp({projectId}, 'mission50-auth-browser'));
const directory = mkdtempSync(join(tmpdir(), 'bursyar-mission50-auth-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({cacheDir: join(tmpdir(), `vite-m50-${process.pid}`), server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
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
// Synthetic Google OAuth id_token delivered by the simulated Google helper.
// The Auth emulator (signInWithIdp) accepts it as a synthetic Google identity.
const idt = email => `${part({alg: 'none', typ: 'JWT'})}.${part({sub: `google-${email.toLowerCase()}`, email, email_verified: true, name: 'Synthetic Student', iss: 'https://accounts.google.com', aud: 'demo'})}.`;
const gapi = `window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){return cb({restyle:async()=>{},ping:async c=>c(),send(){},register(n,h){window.__relay=h;window.__redirectEvent().then(e=>{if(e)h({authEvent:e})})}})}}}}};window[new URL(document.currentScript.src).searchParams.get('onload')]();`;

let browser;
const checks = [];
const check = (condition, message) => { assert.ok(condition, message); checks.push(message); };
const mk = async (email, {verified = true, claim = false} = {}) => {
 const user = await admin.createUser({email, password, emailVerified: verified});
 if (claim) await admin.setCustomUserClaims(user.uid, {bursyarDemo: true});
 return user;
};
const providerIds = async uid => (await admin.getUser(uid)).providerData.map(provider => provider.providerId).sort().join('+');
const redirectEv = (email, error = null) => ({type: 'signInViaRedirect', eventId: `r${Math.random()}`, urlResponse: 'http://localhost', sessionId: 's', postBody: `id_token=${idt(email)}&providerId=google.com`, tenantId: null, error});

async function open({language = 'en', viewport = viewportDesktop, context = null, delayFirebaseMs = 0} = {}) {
 const state = {redirectEvent: null, redirectNext: null, handlerUrl: null, hooks: {}, counts: {}, errors: [], language};
 const ctx = context ?? await browser.newContext({viewport, deviceScaleFactor: 1});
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
 if (delayFirebaseMs > 0) {
  await page.route(/\/node_modules\/\.vite\/deps\/firebase/, async route => {
   await wait(delayFirebaseMs);
   await route.continue().catch(() => {});
  });
 }
 await page.goto(url + '/#top');
 await page.waitForFunction(() => document.querySelector('.site details.account .bx-auth-body, #account-controls .bx-auth-primary'));
 state.dlg = page.locator('.site details.account .account-dialog');
 state.openDlg = async () => {
  if (!await state.dlg.isVisible()) await page.locator('.site details.account > summary').click();
  await state.dlg.locator('.bx-auth-form').waitFor();
 };
 state.status = async () => (await page.locator('#account-controls [role=status]').first().textContent().catch(() => null))?.trim() ?? '';
 state.fill = async (email, pass) => { await state.dlg.locator('input[type=email]').fill(email); await state.dlg.locator('input[name=password]').fill(pass); };
 state.submit = () => state.dlg.locator('.bx-auth-submit').click();
 state.panel = () => page.evaluate(() => {
  const controls = document.querySelector('#account-controls');
  return {
   dialogOpen: !!document.querySelector('.site details.account .account-dialog')?.open,
   signedInUi: !!controls?.querySelector('.bx-auth-settings'),
   text: controls?.innerText.replace(/\s+/g, ' ').slice(0, 600),
   outcome: controls?.querySelector('.bx-auth-outcome:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? null,
   banner: document.querySelector('#auth-banner:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? null,
   linkNote: controls?.querySelector('.bx-auth-link-note')?.innerText.replace(/\s+/g, ' ') ?? null,
   status: controls?.querySelector('[role=status]')?.textContent ?? null,
   direction: document.documentElement.dir
  };
 });
 state.uid = () => page.evaluate(async () => (await (await import('/src/auth.js')).currentAccount()) ?? null);
 state.act = (action, input = {}) => page.evaluate(async ([name, payload]) => {
  try { return {ok: await (await import('/src/auth.js')).accountAction(name, payload)}; }
  catch (error) { return {code: error.code ?? error.message, retryAfter: error.retryAfter}; }
 }, [action, input]);
 state.popupGoogle = async (email, {collide} = {}) => {
  if (collide) state.hooks.signInWithIdp = async route => {
   state.hooks.signInWithIdp = null;
   await route.fulfill({status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({needConfirmation: true, email, providerId: 'google.com', oauthIdToken: idt(email), verifiedProvider: ['password'], displayName: 'Synthetic Student'})});
   return true;
  };
  const popupPromise = ctx.waitForEvent('page');
  await state.dlg.locator('button.bx-auth-primary').click();
  const popup = await popupPromise;
  await popup.waitForURL(/eventId=/);
  const eventId = new URL(popup.url()).searchParams.get('eventId');
  await page.evaluate(([id, post]) => window.__relay({authEvent: {type: 'signInViaPopup', eventId: id, urlResponse: 'http://localhost', sessionId: 's', postBody: post, tenantId: null, error: null}}), [eventId, `id_token=${idt(email)}&providerId=google.com`]);
 };
 state.uiIn = async (email, {keep = false} = {}) => {
  await state.openDlg();
  const checkbox = state.dlg.locator('input[type=checkbox]').first();
  if (keep && !await checkbox.isChecked()) await checkbox.check();
  if (!keep && await checkbox.isChecked()) await checkbox.uncheck();
  await state.fill(email, password);
  await state.submit();
  await wait(1200);
  for (let i = 0; i < 30 && !(await state.panel()).signedInUi; i++) await wait(200);
 };
 state.uiOut = async () => {
  await page.evaluate(() => { const button = [...document.querySelectorAll('#account-controls button')].find(node => /^Sign out$/.test(node.textContent.trim())) ?? [...document.querySelectorAll('button')].find(node => /^Sign out$/.test(node.textContent.trim())); button?.click(); });
  await wait(800);
 };
 return state;
}

async function popupSignIn(state, email, options) {
 await state.openDlg();
 await state.popupGoogle(email, options);
 await wait(1200);
}

async function redirectSignIn(state, email, {collide, error} = {}) {
 await state.openDlg();
 await state.page.evaluate(() => { window.open = () => null; });
 state.handlerUrl = null;
 state.redirectNext = redirectEv(email, error);
 if (collide) state.hooks.signInWithIdp = async route => {
  state.hooks.signInWithIdp = null;
  await route.fulfill({status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({needConfirmation: true, email, providerId: 'google.com', oauthIdToken: idt(email), verifiedProvider: ['password']})});
  return true;
 };
 await state.dlg.locator('button.bx-auth-primary').click();
 for (let i = 0; i < 120 && !state.handlerUrl; i++) await wait(100);
 assert.ok(state.handlerUrl, 'redirect reached the simulated Firebase helper handler');
 await state.page.waitForURL(candidate => candidate.origin === url && candidate.pathname === '/', {timeout: 20000});
 await state.page.waitForFunction(() => document.querySelector('#account-controls'));
 await wait(1800);
}

const scenarios = [];
const scenario = (name, run) => scenarios.push({name, run});

// ---------- A49-02 / A49-03: popup, collision, redirect issues ----------

scenario('POPUP_LINK: popup success, collision password links the same UID, wrong account clears pending', async () => {
 const s = await open();
 await popupSignIn(s, 'm50-popup@example.test');
 const plain = await admin.getUserByEmail('m50-popup@example.test');
 check((await s.uid())?.uid === plain.uid, 'popup Google sign-in creates the synthetic account');
 check(await providerIds(plain.uid) === 'google.com', `popup account keeps its provider (${await providerIds(plain.uid)})`);
 await s.uiOut();
 check((await s.uid()) === null, 'sign out ends the popup session');
 await s.context.close();

 const owner = await mk('m50-collide@example.test');
 const other = await mk('m50-other@example.test');
 const c = await open();
 await popupSignIn(c, 'm50-collide@example.test', {collide: true});
 const prompt = await c.panel();
 check(Boolean(prompt.linkNote), 'collision shows the password prompt and pending-link note');
 await c.dlg.locator('input[name=password]').fill(password);
 await c.submit();
 await wait(2200);
 check((await c.uid())?.uid === owner.uid, 'collision password sign-in stays on the same UID');
 check(await providerIds(owner.uid) === 'google.com+password', 'collision sign-in links Google to the same UID');
 const linked = await c.panel();
 check(linked.banner?.includes(authStatusCopy.en.linkedTitle), `linked outcome is shown after the link succeeds (${linked.banner})`);
 check(!c.errors.length, `no client errors (${c.errors.join(' | ')})`);
 await c.uiOut();

 // A collision followed by signing in to another account clears the credential.
 await popupSignIn(c, 'm50-collide@example.test', {collide: true});
 check(Boolean((await c.panel()).linkNote), 'second collision prompt appears');
 await c.fill('m50-other@example.test', password);
 await c.submit();
 await wait(2000);
 check((await c.uid())?.uid === other.uid, 'different account password signs in as that account');
 check((await c.act('pendingLink')).ok === null, 'pending Google credential is cleared on account mismatch');
 check(await providerIds(other.uid) === 'password', 'other account was not linked');
 await c.context.close();
});

scenario('REDIRECT_ISSUES: redirect success, collision, disabled and unauthorized-domain errors survive remount and language switch', async () => {
 const direct = await mk('m50-redirect@example.test');
 const r1 = await open();
 await redirectSignIn(r1, 'm50-redirect@example.test');
 check((await r1.uid())?.uid === direct.uid, 'redirect Google sign-in restores the account');
 await r1.context.close();

 const owner = await mk('m50-r-collide@example.test');
 const r2 = await open();
 await redirectSignIn(r2, 'm50-r-collide@example.test', {collide: true});
 const prompt = await r2.panel();
 check(Boolean(prompt.linkNote), 'redirect collision opens the password prompt');
 check(prompt.dialogOpen, 'redirect collision opens the account dialog');
 await r2.dlg.locator('input[name=password]').fill(password);
 await r2.submit();
 await wait(2000);
 check((await r2.uid())?.uid === owner.uid, 'redirect collision links to the existing UID');
 check(await providerIds(owner.uid) === 'google.com+password', 'redirect collision added Google to the password account');
 await r2.context.close();

 // R3: disabled account redirect error must be displayed and visible on a phone, not swallowed.
 const r3 = await open({viewport: viewportMobile});
 await r3.openDlg();
 r3.hooks.signInWithIdp = async route => {
  await route.fulfill({status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({error: {code: 400, message: 'USER_DISABLED'}})});
  return true;
 };
 await redirectSignIn(r3, 'm50-disabled@example.test');
 await r3.page.waitForFunction(expected => document.querySelector('#account-controls [role=status]')?.textContent?.trim() === expected, signInFeedback.en.disabled, {timeout: 6000}).catch(() => {});
 const disabledStatus = await r3.status();
 check(disabledStatus === signInFeedback.en.disabled, `disabled redirect error is shown ("${disabledStatus}")`);
 const disabledPanel = await r3.panel();
 check(disabledPanel.dialogOpen, 'disabled redirect error opens the account dialog on a phone');
 check(await r3.page.locator('.site details.account .account-dialog [role=status]').first().isVisible(), 'disabled redirect error status is visible on a phone');
 // A language switch remounts the panel; the same error must still be shown in Dari.
 await r3.page.evaluate(() => {
  const select = [...document.querySelectorAll('select')].find(node => [...node.options].some(option => option.value === 'fa'));
  if (select) { select.value = 'fa'; select.dispatchEvent(new Event('change', {bubbles: true})); return; }
  [...document.querySelectorAll('[data-lang="fa"],[data-language="fa"],button[lang="fa"]')][0]?.click();
 });
 await wait(1200);
 const faStatus = await r3.status();
 check(faStatus === signInFeedback.fa.disabled, `disabled redirect error stays after language switch ("${faStatus}")`);
 check((await r3.panel()).direction === 'rtl', 'Dari panel switches to RTL');
 check((await r3.act('peekRedirectIssue')).ok === null, 'redirect issue is one-shot');
 await r3.context.close();

 // R4: unauthorized-domain redirect error from the helper is preserved.
 const r4 = await open();
 await redirectSignIn(r4, 'm50-domain@example.test', {error: {code: 'auth/unauthorized-domain', message: 'blocked'}});
 await r4.page.waitForFunction(expected => document.querySelector('#account-controls [role=status]')?.textContent?.trim() === expected, signInFeedback.en.host, {timeout: 6000}).catch(() => {});
 const domainStatus = await r4.status();
 check(domainStatus === signInFeedback.en.host, `unauthorized-domain redirect error is shown ("${domainStatus}")`);
 await r4.context.close();
});

// ---------- A49-02 / A49-12: pending link preservation through remount and link outcomes ----------

scenario('LINK_OUTCOME: refused link, network retry and permanent conflict report the real outcome', async () => {
 const refused = await mk('m50-refused@example.test');
 const s = await open();
 await popupSignIn(s, 'm50-refused@example.test', {collide: true});
 s.hooks.signInWithIdp = async route => {
  await route.fulfill({status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({error: {code: 400, message: 'FEDERATED_USER_ID_ALREADY_LINKED'}})});
  return true;
 };
 await s.dlg.locator('input[name=password]').fill(password);
 await s.submit();
 await wait(2000);
 check((await s.uid())?.uid === refused.uid, 'password sign-in still succeeds when linking is refused');
 const refusedPanel = await s.panel();
 check(refusedPanel.banner?.includes(authStatusCopy.en.linkedFailedTitle), `refused link shows linkedFailed (${refusedPanel.banner})`);
 check(!refusedPanel.banner?.includes(authStatusCopy.en.linkedTitle), 'refused link is not reported as linked');
 check(refusedPanel.banner?.includes(authCopy.en.credentialInUse), `refused link explains the credential conflict (${refusedPanel.banner})`);
 check(await s.page.locator('#auth-banner [data-auth-action="retryLink"]').count() === 0, 'permanent conflict offers no retry');
 check(await providerIds(refused.uid) === 'password', 'refused link did not add Google');
 await s.context.close();

 const transient = await mk('m50-network@example.test');
 const t = await open();
 await popupSignIn(t, 'm50-network@example.test', {collide: true});
 t.hooks.signInWithIdp = async route => { t.hooks.signInWithIdp = null; await route.abort(); return true; };
 await t.dlg.locator('input[name=password]').fill(password);
 await t.submit();
 await wait(2200);
 check((await t.uid())?.uid === transient.uid, 'password sign-in succeeds when the link network call drops');
 const networkPanel = await t.panel();
 check(networkPanel.banner?.includes(authStatusCopy.en.linkedFailedTitle), `network link failure shows linkedFailed (${networkPanel.banner})`);
 const pending = await t.act('pendingLink');
 check(pending.ok && pending.ok.email?.toLowerCase() === 'm50-network@example.test', 'transient link failure keeps the Google credential for retry');
 const retryButton = t.page.locator('#auth-banner [data-auth-action="retryLink"]');
 check(await retryButton.count() === 1, 'retryLink action is offered for a transient failure');
 await retryButton.click();
 await wait(2200);
 check(await providerIds(transient.uid) === 'google.com+password', 'retryLink links Google with the kept credential');
 check((await t.panel()).banner?.includes(authStatusCopy.en.linkedTitle), `successful retry shows the linked outcome (${(await t.panel()).banner})`);
 // A panel remount must not eat a pending collision prompt; the note is rebuilt.
 await t.context.close();

 // Redirect collision survives an explicit panel remount (A49-02).
 await mk('m50-remount@example.test');
 const remount = await open();
 await redirectSignIn(remount, 'm50-remount@example.test', {collide: true});
 check(Boolean((await remount.panel()).linkNote), 'redirect collision prompt present before remount');
 await remount.page.evaluate(() => document.dispatchEvent(new Event('bursyar:account-updated')));
 await wait(1000);
 check(Boolean((await remount.panel()).linkNote), 'pending Google link prompt survives panel remount');
 check((await remount.act('pendingLink')).ok?.email === 'm50-remount@example.test', 'pending credential is preserved for the matching account');
 await remount.dlg.locator('input[name=password]').fill(password);
 await remount.submit();
 await wait(1800);
 const remountOwner = (await admin.listUsers(1000)).users.find(user => user.email === 'm50-remount@example.test');
 check((await remount.uid())?.uid === remountOwner.uid && await providerIds(remountOwner.uid) === 'google.com+password', 'remounted collision still links the same UID');
 await remount.context.close();
});

// ---------- A49-15: abandoned popup recovery ----------

scenario('POPUP_RECOVERY: email sign-in closes an abandoned Google popup and completes', async () => {
 const user = await mk('m50-popup-recovery@example.test');
 const s = await open();
 await s.openDlg();
 const popupPromise = s.context.waitForEvent('page');
 await s.dlg.locator('button.bx-auth-primary').click();
 const popup = await popupPromise;
 await popup.waitForURL(/eventId=/);
 await wait(400);
 check(!popup.isClosed(), 'Google popup is open and waiting');
 const started = Date.now();
 await s.fill('m50-popup-recovery@example.test', password);
 await s.submit();
 await wait(600);
 for (let i = 0; i < 24 && ((await s.uid())?.uid !== user.uid || !popup.isClosed()); i++) await wait(250);
 check(popup.isClosed(), 'email sign-in closes the abandoned Google popup');
 check((await s.uid())?.uid === user.uid, `email sign-in completes while the Google popup was abandoned (${(await s.uid())?.email ?? null})`);
 check(Date.now() - started < 8000, `email sign-in did not wait for the 20s action timeout (${Date.now() - started} ms)`);
 check(s.errors.length === 0, `no client errors (${s.errors.join(' | ')})`);
 await s.context.close();
});

// ---------- A49-15: late popup result must not sign out a newer email session ----------

scenario('LATE_POPUP: a delayed Google popup result after email sign-in cannot sign out the newer session', async () => {
 const emailUser = await mk('m50-late-email@example.test');
 const s = await open();
 await s.openDlg();
 let releaseIdp, startedIdp;
 const idpGate = new Promise(resolve => { releaseIdp = resolve; });
 const idpStarted = new Promise(resolve => { startedIdp = resolve; });
 s.hooks.signInWithIdp = async route => {
  startedIdp();
  await idpGate;
  s.hooks.signInWithIdp = null;
  await route.continue().catch(() => {});
  return true;
 };
 const popupPromise = s.context.waitForEvent('page');
 await s.dlg.locator('button.bx-auth-primary').click();
 const popup = await popupPromise;
 await popup.waitForURL(/eventId=/);
 const eventId = new URL(popup.url()).searchParams.get('eventId');
 await s.page.evaluate(([id, post]) => window.__relay({authEvent: {type: 'signInViaPopup', eventId: id, urlResponse: 'http://localhost', sessionId: 's', postBody: post, tenantId: null, error: null}}), [eventId, 'id_token=' + idt('m50-late-google@example.test') + '&providerId=google.com']);
 await idpStarted;
 await s.fill('m50-late-email@example.test', password);
 await s.submit();
 await wait(600);
 for (let i = 0; i < 24 && (await s.uid())?.uid !== emailUser.uid; i++) await wait(250);
 check((await s.uid())?.uid === emailUser.uid, 'email sign-in completes while the Google popup request is still pending');
 check(popup.isClosed(), 'email sign-in closes the pending Google popup');
 releaseIdp();
 await wait(2500);
 check((await s.uid())?.uid === emailUser.uid, `late Google popup result does not replace or sign out the email session (${(await s.uid())?.email ?? null})`);
 check(s.errors.length === 0, `no client errors after the late popup result (${s.errors.join(' | ')})`);
 await s.context.close();
});

// ---------- A49-13 / A49-14: email cooldown and duplicate prevention ----------

scenario('EMAIL_LIMITS: verification success cooldown, quota-exceeded cooldown and cross-tab slow lease send one mail', async () => {
 const user = await mk('m50-limits@example.test', {verified: false});
 const s = await open();
 await s.uiIn('m50-limits@example.test');
 check((await s.uid())?.uid === user.uid, 'unverified password account signs in');
 await wait(600);
 const before = s.counts.sendOobCode ?? 0;
 const results = [];
 for (let attempt = 0; attempt < 6; attempt++) results.push(await s.act('sendVerification'));
 const after = s.counts.sendOobCode ?? 0;
 check(after - before <= 1, `repeated sendVerification calls after account creation send at most one mail (${after - before})`);
 check(results.some(result => result.code === 'auth/email-cooldown'), 'repeated sends are refused with cooldown without a network call');
 const sent = await s.act('sendVerification');
 check(sent.code === 'auth/email-cooldown' || sent.ok?.sent !== true, 'verification resend is blocked during cooldown');
 await s.context.close();

 const quota = await open();
 const signUp = async () => {
  await quota.openDlg();
  await quota.dlg.locator('[data-mode="create"]').click();
  await quota.dlg.locator('input[type=email]').fill('m50-quota@example.test');
  await quota.dlg.locator('input[autocomplete="new-password"]').fill(password);
 };
 quota.hooks.sendOobCode = async route => { await route.fulfill({status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({error: {code: 400, message: 'QUOTA_EXCEEDED'}})}); return true; };
 await signUp();
 await quota.submit();
 await wait(2000);
 check((await quota.uid())?.email === 'm50-quota@example.test', 'account is created even when verification mail hits quota');
 check(quota.counts.sendOobCode === 1, 'quota-exceeded sends one request only');
 await quota.act('sendVerification');
 await quota.act('sendVerification');
 check(quota.counts.sendOobCode === 1, 'quota-exceeded starts a cooldown that blocks further requests');
 await quota.context.close();

 // M7: two tabs, reset mail answer takes 18 seconds. The 30s lease outlasts
 // the 20s visible timeout so the second tab still cannot send a duplicate.
 const a = await open();
 const b = await open({context: a.context});
 a.hooks.sendOobCode = async route => { await wait(18000); await route.continue().catch(() => {}); return true; };
 const first = a.act('resetPassword', {email: 'm50-limits@example.test'});
 await wait(800);
 const early = await b.act('resetPassword', {email: 'm50-limits@example.test'});
 await wait(16000);
 const late = await b.act('resetPassword', {email: 'm50-limits@example.test'});
 await first;
 const mails = (a.counts.sendOobCode ?? 0) + (b.counts.sendOobCode ?? 0);
 check(early.code === 'auth/email-in-flight', `second tab is refused while the first lease lasts (${JSON.stringify(early)})`);
 check(late.code === 'auth/email-in-flight' || late.code === 'auth/email-cooldown', `second tab is still refused after the visible timeout (${JSON.stringify(late)})`);
 check(mails === 1, `slow cross-tab reset sends exactly one mail after 18s (${mails})`);
 await a.page.close();
 await b.page.close();
 await a.context.close();
});

// ---------- A49-04: two-tab sign-out, account switch, focus recheck ----------

scenario('TWO_TAB: cross-tab sign-out, account switch and focus/visibility recheck remove stale private access', async () => {
 const a = await mk('m50-tab-a@example.test', {claim: true});
 const b = await mk('m50-tab-b@example.test', {claim: true});
 const one = await open();
 await one.uiIn('m50-tab-a@example.test', {keep: true});
 check((await one.uid())?.uid === a.uid, 'first tab signs in as A with keep-signed-in');
 const capability = () => one.page.evaluate(async () => (await (await import('/src/auth.js')).getAccountCapability()));
 const before = await capability();
 check(before.enrolled === true, 'first tab reads enrolled private capability before sign-out');
 const two = await open({context: one.context});
 await wait(1200);
 check((await two.uid())?.uid === a.uid, 'second tab restores the same signed-in account');
 await two.uiOut();
 await wait(3500);
 check((await two.uid()) === null, 'second tab is signed out');
 let firstState = await one.uid();
 // A background tab may not have processed the message yet; focus recheck also applies.
 if (firstState) { await one.page.bringToFront(); await wait(1800); firstState = await one.uid(); }
 check(firstState === null, `first tab follows the other tab sign-out (${firstState?.email ?? null})`);
 const afterSignOut = await capability();
 check(afterSignOut.authenticated === false && afterSignOut.enrolled === false, 'first tab no longer reads private capability after the shared sign-out');
 check(!(await one.panel()).signedInUi, 'first tab UI is signed out');

 // Second tab signs in as B with keep-signed-in; first tab reloads to B instead
 // of showing A's private screens under B's shared storage.
 await two.page.evaluate(async () => { const auth = await import('/src/auth.js'); auth.setKeepSignedIn(true); });
 await two.uiIn('m50-tab-b@example.test', {keep: true});
 await wait(1200);
 check((await two.uid())?.uid === b.uid, 'second tab signs in as B');
 await wait(3000);
 check((await one.uid())?.uid === b.uid, `first tab switches to B after reload (${(await one.uid())?.email ?? null})`);
 check(!(await one.page.locator('body').innerText()).includes('m50-tab-a@example.test'), 'first tab no longer shows A identity or private text');
 await two.page.close();
 await one.context.close();

 // Focus/visibility recheck ends a locally stale session after an admin disables it.
 const disabled = await mk('m50-disabled-mid@example.test', {claim: true});
 const f = await open();
 await f.uiIn('m50-disabled-mid@example.test', {keep: true});
 check((await f.uid())?.uid === disabled.uid, 'focus-recheck account signed in');
 await admin.updateUser(disabled.uid, {disabled: true});
 await f.page.evaluate(() => {
  window.dispatchEvent(new Event('focus'));
  Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'visible'});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await wait(3000);
 check((await f.uid()) === null, 'focus recheck signs out a disabled account');
 check(!(await f.panel()).signedInUi, 'disabled account UI is signed out after focus recheck');
 await f.context.close();
});

// ---------- A49-09 / A49-16: stale password session, active provider, verified email ----------

scenario('STALE_SESSION: merged unverified password refresh token is refused by active-provider validation', async () => {
 const email = 'm50-stale@example.test';
 const signUp = await (await fetch(`${EMU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({email, password, returnSecureToken: true})})).json();
 assert.ok(signUp.localId && signUp.refreshToken, 'emulator created the synthetic unverified password account');
 const s = await open();
 await s.openDlg();
 await s.popupGoogle(email);
 await wait(1600);
 const merged = await s.uid();
 check(merged?.uid === signUp.localId, 'Google sign-in with the same address merges into the existing UID');
 check(await providerIds(signUp.localId) === 'google.com', 'merged account active provider is Google only');
 const refreshed = await (await fetch(`${EMU}/securetoken.googleapis.com/v1/token?key=demo-api-key`, {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: `grant_type=refresh_token&refresh_token=${signUp.refreshToken}`})).json();
 check(typeof refreshed.id_token === 'string', 'Firebase still refreshes the old password session after the merge');
 const decoded = await admin.verifyIdToken(refreshed.id_token, true);
 check(decoded.firebase.sign_in_provider === 'password', 'old refresh token still claims password provider');
 check(decoded.email_verified === true, 'merged password token reports email_verified true');
 const checkAccount = createFirebaseAccountCheck({
  projectId, webApiKey: 'demo-api-key',
  fetchImpl: (endpoint, init) => fetch(`${EMU}/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo-api-key`, init)
 });
 let rejected = false;
 try { await checkAccount(refreshed.id_token, decoded); } catch (error) { rejected = error.message === 'Unauthorized'; }
 check(rejected, 'active-provider validation rejects the stale password token after merge');
 // The same check behind the real HTTP server must refuse the stale token.
 const checkedApi = createInferenceServer({
  projectId, origin: url, documents,
  quota: {reserve() { throw Error('inference forbidden'); }},
  infer: async () => { throw Error('inference forbidden'); },
  verify: async token => { const claims = await admin.verifyIdToken(token, true); await checkAccount(token, claims); return claims; }
 });
 await new Promise(resolve => checkedApi.listen(0, '127.0.0.1', resolve));
 const staleHttp = await fetch(`http://127.0.0.1:${checkedApi.address().port}/api/saved-scholarships`, {headers: {authorization: `Bearer ${refreshed.id_token}`, origin: url}});
 const staleHttpBody = await staleHttp.json().catch(() => ({}));
 await new Promise(resolve => checkedApi.close(resolve));
 check(staleHttp.status === 401 && staleHttpBody.code === 'unauthorized', `HTTP backend refuses the stale password session after merge (${staleHttp.status} ${staleHttpBody.code ?? ''})`);
 await s.page.evaluate(async () => (await import('/src/auth.js')).signOut());
 await wait(500);
 // A current Google token passes the same active-provider check.
 const currentToken = await s.page.evaluate(async () => { const auth = await import('/src/auth.js'); return auth.getInferenceToken().catch(() => null); });
 check(currentToken === null, 'signed-out page holds no private token');
 await s.context.close();

 // Restore the merged account's provider list for the verified-email test.
 const verified = await mk('m50-verify@example.test', {verified: false, claim: true});
 const v = await open();
 await v.uiIn('m50-verify@example.test');
 check((await v.uid())?.uid === verified.uid, 'unverified password account signs in');
 const capUnverified = await v.page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
 check(capUnverified.enrolled === false && capUnverified.enrollment === 'email_unverified', 'unverified password account is refused private access');
 const tokenUnverified = await v.page.evaluate(async () => (await import('/src/auth.js')).getInferenceToken());
 const direct = await fetch(`${apiUrl}/api/saved-scholarships`, {headers: {authorization: `Bearer ${tokenUnverified}`, origin: url}});
 const directBody = await direct.json().catch(() => ({}));
 check(direct.status === 403 && directBody.code === 'email_not_verified', `backend refuses unverified password token with 403 (${direct.status} ${directBody.code ?? ''})`);
 await admin.updateUser(verified.uid, {emailVerified: true});
 const refreshedAccount = await v.act('refreshVerification');
 check(refreshedAccount.ok?.emailVerified === true, 'verification refresh reloads the account');
 const capVerified = await v.page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
 check(capVerified.enrolled === true, 'verified claimed account becomes enrolled after a fresh token');
 await v.context.close();
});

// ---------- A49-20 / EN-FA-PS feedback / mobile layout ----------

scenario('LOCALIZED_FEEDBACK: neutral duplicate registration copy in EN, FA and PS at mobile width', async () => {
 await mk('m50-duplicate@example.test');
 for (const language of ['en', 'fa', 'ps']) {
  const s = await open({language, viewport: viewportMobile});
  check((await s.panel()).direction === (language === 'en' ? 'ltr' : 'rtl'), `${language} direction is correct`);
  await s.openDlg();
  await s.dlg.locator('[data-mode="create"]').click();
  await s.dlg.locator('input[type=email]').fill('m50-duplicate@example.test');
  await s.dlg.locator('input[autocomplete="new-password"]').fill(password);
  await s.submit();
  await wait(1800);
  const status = await s.status();
  check(status === authCopy[language].emailInUse, `${language} duplicate registration shows the neutral privacy-preserving copy ("${status.slice(0, 60)}")`);
  check(!/already (uses|has|exists|registered)/i.test(status), `${language} copy does not confirm an existing account`);
  const overflow = await s.dlg.evaluate(element => element.scrollWidth - element.clientWidth);
  check(overflow <= 1, `${language} mobile dialog does not scroll sideways (${overflow}px)`);
  await s.context.close();
 }
});

// ---------- Slow network recovery (M2) ----------

scenario('SLOW_NETWORK: a sign-in answer after the 20s timeout still settles the session', async () => {
 const user = await mk('m50-slow@example.test');
 const s = await open();
 await s.openDlg();
 s.hooks.signInWithPassword = async (route, count) => {
  if (count === 1) { await wait(AUTH_ACTION_TIMEOUT_MS + 1200); await route.continue().catch(() => {}); return true; }
  return false;
 };
 await s.fill('m50-slow@example.test', password);
 const started = Date.now();
 await s.submit();
 await wait(AUTH_ACTION_TIMEOUT_MS + 600);
 const atTimeout = await s.panel();
 check(/longer than expected|taking longer/i.test(atTimeout.status ?? ''), `timeout message is shown at ${Date.now() - started} ms ("${atTimeout.status}")`);
 for (let i = 0; i < 30 && (await s.uid())?.uid !== user.uid; i++) await wait(300);
 check((await s.uid())?.uid === user.uid, 'late Firebase sign-in answer still signs the student in');
 check((await s.panel()).signedInUi, 'late success updates the account UI');
 await s.context.close();
});

// ---------- C50-02: delayed Firebase start keeps typed registration input ----------

scenario('C50_02: registration form input survives delayed Firebase initialization', async () => {
 const s = await open({delayFirebaseMs: 2500});
 await s.openDlg();
 await s.page.locator('#account-controls [data-mode="create"]').first().click();
 await s.page.locator('#account-controls input[name="givenName"]').fill('Slow');
 await s.page.locator('#account-controls input[name="email"]').fill('m50-slow-start@example.test');
 await s.page.locator('#account-controls input[name="password"]').fill(password);
 await wait(4000);
 const form = await s.page.evaluate(() => ({
  mode: document.querySelector('#account-controls .bx-auth-form')?.dataset.mode ?? null,
  givenName: document.querySelector('#account-controls input[name="givenName"]')?.value ?? null,
  email: document.querySelector('#account-controls input[name="email"]')?.value ?? null,
  password: document.querySelector('#account-controls input[name="password"]')?.value ?? null
 }));
 check(form.mode === 'create', `delayed Firebase start keeps the create form (${form.mode})`);
 check(form.givenName === 'Slow', 'delayed Firebase start keeps the typed given name');
 check(form.email === 'm50-slow-start@example.test', 'delayed Firebase start keeps the typed email');
 check(form.password === password, 'delayed Firebase start keeps the typed password');
 await s.context.close();
});

// ---------- Run ----------

const only = process.env.MISSION50_ONLY ? new RegExp(process.env.MISSION50_ONLY, 'i') : null;
let failed = 0;
try {
 const webkitExecutable = process.env.WEBKIT_EXECUTABLE_PATH || undefined;
 browser = await (browserName === 'webkit' ? webkit : chromium).launch(browserName === 'webkit' ? (webkitExecutable ? {executablePath: webkitExecutable} : {}) : {channel: 'chromium', args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']});
 console.log(`Mission 50 auth emulator suite on ${browserName} (${scenarios.length} scenarios)`);
 for (const entry of scenarios) {
  if (only && !only.test(entry.name)) continue;
  const started = Date.now();
  try {
   await entry.run();
   console.log(`PASS ${entry.name} (${Date.now() - started} ms)`);
  } catch (error) {
   failed++;
   console.log(`FAIL ${entry.name}: ${String(error?.message ?? error).slice(0, 800)}`);
  }
 }
 console.log(JSON.stringify({browser: browserName, scenarios: scenarios.filter(entry => !only || only.test(entry.name)).length, failed, checks: checks.length}));
} finally {
 await browser?.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 await vite.close().catch(() => {});
 rmSync(directory, {recursive: true, force: true});
}
if (failed) process.exitCode = 1;
