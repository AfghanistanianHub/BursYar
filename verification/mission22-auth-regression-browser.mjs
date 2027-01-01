// Mission 22 regression: hosted-authentication failure reproduced against the
// real Firebase Auth SDK on the Auth emulator, in every language, with no
// module of src/ mocked. The checks cover:
//   - registration and sign-in produce a visible outcome on the dashboard
//     without opening the closed account menu (the hosted release blocker);
//   - loading states for delayed auth responses;
//   - the outcome survives a full shell/account-panel remount and language
//     switch (EN -> FA -> PS -> EN) in the new language;
//   - verification-email delivery failure offers a resend action, shows the
//     retry, and succeeds on the second attempt;
//   - checking verification too early stays visibly unverified;
//   - verifying the address shows "Account verified" but never claims pilot
//     enrolment: the server's /api/me answer is authoritative;
//   - a delayed /api/me never shows an enrolled claim before it answers;
//   - backend errors show a retry action, and retrying recovers;
//   - sign-in, wrong credentials, password reset and sign-out outcomes;
//   - a preview-style host hides Google with an inline note (not a global
//     status) while email sign-in still works and reports its outcome.
// Synthetic accounts only. Screenshots land in verification/artifacts/auth-mission22.
//   npm run test:auth-mission22-browser
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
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

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Auth emulator');
const emulatorUrl = `http://${authHost}`;
const apiKey = 'demo-api-key';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: emulatorUrl});
const outDir = 'verification/artifacts/auth-mission22';
mkdirSync(outDir, {recursive: true});
const adminAuth = getAuth(initializeApp({projectId}, 'bursyar-mission22-browser'));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const oob = async (email, type) => (((await (await fetch(`${emulatorUrl}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes) ?? []).filter(code => code.email === email && code.requestType === type).at(-1)?.oobCode;
const applyCode = async oobCode => {
 const response = await fetch(`${emulatorUrl}/identitytoolkit.googleapis.com/v1/accounts:update?key=${apiKey}`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({oobCode})});
 assert.equal(response.status, 200);
};
const makeUser = async (email, password, {enrolled = true} = {}) => {
 const user = await adminAuth.createUser({email, password, emailVerified: true});
 if (enrolled) await adminAuth.setCustomUserClaims(user.uid, {bursyarDemo: true});
 return user;
};

const directory = mkdtempSync(join(tmpdir(), 'bursyar-m22-browser-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({server: {host: '127.0.0.1', port: 0, allowedHosts: ['preview.m22.test']}, logLevel: 'error'});
await vite.listen();
const port = vite.httpServer.address().port;
const url = `http://127.0.0.1:${port}`;
const api = createInferenceServer({projectId, origin: url, documents, quota: {reserve() { throw Error('no inference'); }}, infer: async () => { throw Error('no model'); }, verify: token => adminAuth.verifyIdToken(token, true), diagnose() {}});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;
const phone = {width: 390, height: 844};
let browser, checks = 0, shots = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks++; };

async function proxyApi(route) {
 const request = route.request();
 const path = new URL(request.url()).pathname;
 if (path === '/api/analyze') throw Error('inference forbidden');
 const headers = {authorization: request.headers().authorization ?? '', origin: url, 'content-type': request.headers()['content-type'] ?? 'application/json'};
 const response = await fetch(apiUrl + path, {method: request.method(), headers, body: request.postData() ?? undefined});
 await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
}

async function newPage(language, {base = url, resolver = false} = {}) {
 const context = await browser.newContext({viewport: phone, deviceScaleFactor: 1});
 await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch {} }, language);
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/api/**', proxyApi);
 await page.goto(base + '/#top');
 await expect(page.locator('html')).toHaveAttribute('lang', language);
 return {page, context, errors};
}

// Control the server-authoritative /api/me probe without mocking src/auth.js.
async function controlMe(page) {
 const control = {delay: 0, failStatus: null, calls: 0};
 await page.route('**/api/me**', async route => {
  const request = route.request();
  if (new URL(request.url()).pathname !== '/api/me') { await route.fallback(); return; }
  control.calls++;
  const delayMs = typeof control.delay === 'function' ? control.delay(control.calls) : control.delay;
  if (delayMs > 0) await wait(delayMs);
  const fail = typeof control.failStatus === 'function' ? control.failStatus(control.calls) : control.failStatus;
  if (fail) { await route.fulfill({status: fail, contentType: 'application/json', body: JSON.stringify({code: fail === 401 ? 'unauthorized' : 'unavailable'})}); return; }
  try {
   const response = await fetch(apiUrl + '/api/me', {headers: {authorization: request.headers().authorization ?? '', origin: url}});
   await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
  } catch { /* the page closed while the probe was in flight */ }
 });
 return control;
}

const dialogOf = page => page.locator('.site details.account .account-dialog');
async function openDialog(page) {
 const dialog = dialogOf(page);
 if (!(await dialog.isVisible())) await page.locator('.site details.account > summary').click();
 await expect(dialog).toBeVisible();
 return dialog;
}
async function shot(page, name) {
 await page.waitForTimeout(120);
 await page.screenshot({path: `${outDir}/${name}.png`});
 shots++;
}
async function fillCredentials(dialog, email, password) {
 await dialog.locator('input[type="email"]').fill(email);
 await dialog.locator('input[autocomplete="current-password"]').fill(password);
}
async function submitSignIn(page, dialog, email, password) {
 await fillCredentials(dialog, email, password);
 await dialog.locator('.bx-auth-submit').click();
}
async function openDashboardAccount(page) {
 const menu = page.locator('#student-dashboard .dashboard-account');
 if (!(await menu.evaluate(el => el.open))) await menu.locator('summary').click();
 await expect(page.locator('#account-controls')).toBeVisible();
 return menu;
}
async function closeDashboardAccount(page) {
 const menu = page.locator('#student-dashboard .dashboard-account');
 if (await menu.evaluate(el => el.open)) await menu.locator('summary').click();
}
const bannerOf = page => page.locator('#student-dashboard #auth-banner');

try {
 browser = await chromium.launch({args: ['--no-sandbox', '--host-resolver-rules=MAP preview.m22.test 127.0.0.1']});
 let pageRef;

 // ---------- A. EN: the reported failure, delayed sign-up, remounts, verification, sign-in ----------
 {
  const {page, context, errors} = await newPage('en');
  pageRef = page;
  const t = authCopy.en, copy = authStatusCopy.en;
  const email = 'mission22.en@example.test', password = 'mission22 long pass phrase 2027';
  await page.route('**/accounts:signUp**', async route => { await wait(1400); const response = await route.fetch(); await route.fulfill({response}); });
  const dialog = await openDialog(page);
  await dialog.locator('[data-mode="create"]').click();
  await dialog.locator('input[autocomplete="given-name"]').fill('Mariam');
  await dialog.locator('input[autocomplete="family-name"]').fill('Ahmadi');
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[autocomplete="new-password"]').fill(password);
  await dialog.locator('.bx-auth-submit').click();
  // Loading state is visible while Firebase is slow to answer.
  await expect(dialog.getByRole('status')).toHaveText(t.creating);
  await expect(dialog.locator('.bx-auth-form')).toHaveAttribute('aria-busy', 'true');
  await expect(dialog.locator('.bx-auth-submit')).toBeDisabled();
  const dashboard = page.locator('#student-dashboard');
  await expect(dashboard).toBeVisible({timeout: 15000});
  // The original bug: the dashboard opened and the account menu was closed, so
  // no confirmation was visible. The banner must be visible without any click.
  const menu = page.locator('#student-dashboard .dashboard-account');
  ok(!(await menu.evaluate(el => el.open)), 'dashboard account menu starts closed');
  const banner = bannerOf(page);
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.createdSentTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toHaveText(copy.createdSentBody(email));
  // A49-14: the successful verification send starts a 60s cooldown, so the
  // resend action is withheld while the sent state stays visible.
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveCount(0);
  await expect(banner.locator('[data-auth-action="checkVerification"]')).toHaveText(copy.actions.checkVerification);
  ok((await banner.evaluate(el => el.scrollWidth - el.clientWidth)) <= 1, 'EN: auth banner does not scroll sideways');
  ok(await banner.getByText(copy.createdSentBody(email)).isVisible(), 'registration confirmation is visible without opening the menu');
  ok(!(await dialogOf(page).isVisible()), 'the modal account dialog closed on the way to the dashboard');
  await shot(page, 'en-01-registration-visible-banner');

  // Remounting the dashboard and account panel with a language switch keeps
  // the outcome and localizes it.
  await page.selectOption('#dashboard-language', 'fa');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(authStatusCopy.fa.createdSentTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toHaveText(authStatusCopy.fa.createdSentBody(email));
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveCount(0);
  await shot(page, 'fa-02-registration-after-remount');
  await page.selectOption('#dashboard-language', 'ps');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ps');
  await expect(banner.locator('.auth-banner-title')).toHaveText(authStatusCopy.ps.createdSentTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toHaveText(authStatusCopy.ps.createdSentBody(email));
  await shot(page, 'ps-03-registration-after-remount');
  await page.selectOption('#dashboard-language', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.createdSentTitle, {timeout: 15000});

  // The menu still carries the same status for keyboard users who open it.
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.created);
  const verifyBox = page.locator('#account-controls .bx-auth-verify');
  await expect(verifyBox).toBeVisible();
  await closeDashboardAccount(page);

  // Verify the synthetic email and check verification.
  const verifyCode = await oob(email, 'VERIFY_EMAIL');
  ok(Boolean(verifyCode), 'Firebase emulator issued a verification code');
  await applyCode(verifyCode);
  await banner.locator('[data-auth-action="checkVerification"]').click();
  await expect(banner).toHaveAttribute('data-kind', 'not_enrolled', {timeout: 15000});
  const afterVerifyTitle = await banner.locator('.auth-banner-title').textContent();
  const afterVerifyBody = await banner.locator('.auth-banner-body').textContent();
  ok(afterVerifyTitle === copy.emailVerifiedTitle, 'verification shows the Account verified title');
  ok(afterVerifyBody.includes(copy.emailVerifiedBody(email)), 'verification names the verified address');
  ok(afterVerifyBody.includes(copy.notEnrolledBody), 'verified-but-not-enrolled is stated plainly');
  ok(!afterVerifyBody.includes(copy.enrolledBody), 'verification does not imply pilot enrolment');
  ok(!afterVerifyBody.includes(copy.notEnrolledTitle), 'the banner title stays Account verified');
  ok((await banner.locator('[data-auth-action="checkEnrollment"]').textContent()) === copy.actions.checkEnrollment, 'not-enrolled state offers Check pilot access');
  ok((await banner.locator('[data-auth-action="signOut"]').textContent()) === copy.actions.signOut, 'not-enrolled state offers Sign out');
  await shot(page, 'en-04-account-verified-not-enrolled');
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls .bx-auth-badge')).toHaveText(t.verified);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.nowVerified);
  await expect(page.locator('#account-controls .bx-auth-outcome')).toContainText(copy.emailVerifiedTitle);
  await expect(page.locator('#account-controls .bx-auth-outcome')).toContainText(copy.notEnrolledBody);
  ok(await banner.isVisible(), 'the dashboard banner remains visible with the account menu open');
  await closeDashboardAccount(page);

  // Sign out from the banner.
  await banner.locator('[data-auth-action="signOut"]').click();
  await expect(dashboard).toBeHidden({timeout: 15000});
  ok(!(await bannerOf(page).isVisible().catch(() => false)), 'banner is hidden with the dashboard after sign-out');

  // Delayed sign-in with wrong credentials: loading state, then visible error.
  await page.route('**/accounts:signInWithPassword**', async route => { await wait(1400); const response = await route.fetch(); await route.fulfill({response}); });
  let signInDialog = await openDialog(page);
  await submitSignIn(page, signInDialog, email, 'definitely the wrong password');
  await expect(signInDialog.getByRole('status')).toHaveText(t.signingIn);
  await expect(signInDialog.locator('.bx-auth-submit')).toBeDisabled();
  await expect(signInDialog.locator('.bx-auth-form')).toHaveAttribute('aria-busy', 'true');
  await expect(signInDialog.getByRole('status')).toHaveText(t.wrongCredentials, {timeout: 15000});
  await expect(signInDialog.locator('input[autocomplete="current-password"]')).toHaveValue('');
  await expect(signInDialog.locator('input[autocomplete="current-password"]')).toBeFocused();
  await expect(signInDialog.locator('.bx-auth-submit')).toBeEnabled();
  await shot(page, 'en-05-wrong-credentials-visible');

  // Successful sign-in: loading, dashboard entry, then visible outcome.
  await fillCredentials(signInDialog, email, password);
  await signInDialog.locator('.bx-auth-submit').click();
  await expect(signInDialog.getByRole('status')).toHaveText(t.signingIn);
  await expect(dashboard).toBeVisible({timeout: 15000});
  ok(!(await menu.evaluate(el => el.open)), 'dashboard account menu is still closed after sign-in');
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner).toHaveAttribute('data-kind', 'not_enrolled', {timeout: 15000});
  ok((await banner.locator('.auth-banner-title').textContent()) === copy.signedInTitle, 'sign-in success is visible');
  const signInBody = await banner.locator('.auth-banner-body').textContent();
  ok(signInBody.includes(copy.signedInBody), 'sign-in confirmation explains the server check');
  ok(signInBody.includes(copy.notEnrolledBody), 'server refusal is shown after sign-in');
  ok(!signInBody.includes(copy.enrolledBody), 'sign-in success never implies pilot enrolment');
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.signedIn);
  await closeDashboardAccount(page);
  await shot(page, 'en-06-sign-in-successful-not-enrolled');

  // Password reset requested.
  await banner.locator('[data-auth-action="signOut"]').click();
  await expect(dashboard).toBeHidden({timeout: 15000});
  signInDialog = await openDialog(page);
  await signInDialog.locator('[data-action="forgot"]').click();
  await signInDialog.locator('input[type="email"]').fill(email);
  await signInDialog.locator('.bx-auth-submit').click();
  await expect(signInDialog.getByRole('status')).toHaveText(t.resetSent, {timeout: 15000});
  await shot(page, 'en-07-password-reset-requested');
  await signInDialog.getByRole('button', {name: t.back}).click();
  await expect(signInDialog.locator('h3')).toHaveText(t.signInTitle);
  ok(errors.length === 0, `EN flow page errors: ${errors.join(' | ')}`);
  await context.close();
 }

 // ---------- B. PS: failed verification-email delivery, resend, still-unverified, verify ----------
 {
  const {page, context, errors} = await newPage('ps');
  pageRef = page;
  const t = authCopy.ps, copy = authStatusCopy.ps;
  const email = 'mission22.ps@example.test', password = 'mission22 long pass phrase ps 2027';
  const sendState = {fail: true, delay: 0, verifyCalls: 0};
  await page.route('**/accounts:sendOobCode**', async route => {
   let data = {};
   try { data = route.request().postDataJSON() ?? {}; } catch { data = {}; }
   if (data.requestType === 'VERIFY_EMAIL') {
    sendState.verifyCalls++;
    if (sendState.delay > 0) await wait(sendState.delay);
    if (sendState.fail) {
     await route.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: {code: 500, message: 'EMAIL_SEND_FAILED', status: 'INTERNAL'}})});
     return;
    }
   }
   await route.continue();
  });
  const dialog = await openDialog(page);
  await dialog.locator('[data-mode="create"]').click();
  await dialog.locator('input[autocomplete="given-name"]').fill('Synthetic');
  await dialog.locator('input[autocomplete="family-name"]').fill('Pashto');
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[autocomplete="new-password"]').fill(password);
  await dialog.locator('.bx-auth-submit').click();
  const dashboard = page.locator('#student-dashboard');
  await expect(dashboard).toBeVisible({timeout: 15000});
  const banner = bannerOf(page);
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.createdEmailFailedTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toHaveText(copy.createdEmailFailedBody(email));
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveText(copy.actions.resendVerification);
  await expect(banner.locator('[data-auth-action="checkVerification"]')).toBeVisible();
  ok(!(await oob(email, 'VERIFY_EMAIL')), 'failed delivery created no verification code');
  await shot(page, 'ps-08-verification-email-failed');
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.createdEmailFailed);
  await closeDashboardAccount(page);

  // Retry: visible loading state, then success and a real code.
  sendState.fail = false;
  sendState.delay = 1000;
  sendState.verifyCalls = 0;
  await banner.locator('[data-auth-action="resendVerification"]').click();
  await expect(banner).toHaveAttribute('aria-busy', 'true');
  await expect(banner.locator('[data-auth-action="resendVerification"]')).toBeDisabled();
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.sendingVerificationTitle);
  await expect(banner.locator('.auth-banner-body')).toHaveText(copy.sendingVerification);
  await shot(page, 'ps-09-resend-loading');
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.verificationSentTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toHaveText(copy.verificationSentBody(email));
  await expect(banner).toHaveAttribute('aria-busy', 'false');
  ok(sendState.verifyCalls === 1, 'resend made one verification-email request');
  ok(Boolean(await oob(email, 'VERIFY_EMAIL')), 'the retry delivered a verification code');
  await shot(page, 'ps-10-resend-succeeded');

  // Checking before opening the link says it is still unverified.
  await banner.locator('[data-auth-action="checkVerification"]').click();
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.verificationRequiredTitle, {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toContainText(t.stillUnverified);
  await expect(banner.locator('.auth-banner-body')).toContainText(copy.verificationRequiredBody(email));
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.stillUnverified);
  await closeDashboardAccount(page);
  await shot(page, 'ps-11-still-unverified');

  // Apply the code and check again.
  await applyCode(await oob(email, 'VERIFY_EMAIL'));
  await banner.locator('[data-auth-action="checkVerification"]').click();
  await expect(banner).toHaveAttribute('data-kind', 'not_enrolled', {timeout: 15000});
  ok((await banner.locator('.auth-banner-title').textContent()) === copy.emailVerifiedTitle, 'PS account verified title');
  const body = await banner.locator('.auth-banner-body').textContent();
  ok(body.includes(copy.emailVerifiedBody(email)) && body.includes(copy.notEnrolledBody), 'PS verified-not-enrolled body');
  ok(!body.includes(copy.enrolledBody), 'PS verified account is not claimed as enrolled');
  await shot(page, 'ps-12-verified-not-enrolled');
  await openDashboardAccount(page);
  await expect(page.locator('#account-controls .bx-auth-badge')).toHaveText(t.verified);
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.nowVerified);
  await closeDashboardAccount(page);
  await banner.locator('[data-auth-action="signOut"]').click();
  await expect(dashboard).toBeHidden({timeout: 15000});
  ok(errors.length === 0, `PS flow page errors: ${errors.join(' | ')}`);
  await context.close();
 }

 // ---------- C. Server-authoritative pilot access: delayed /api/me, outage + retry ----------
 {
  const enPassword = 'mission22 enrolled pass phrase en 2027';
  await makeUser('mission22.enrolled.en@example.test', enPassword);
  await makeUser('mission22.enrolled.fa@example.test', 'mission22 enrolled pass phrase fa 2027');
  await makeUser('mission22.enrolled.ps@example.test', 'mission22 enrolled pass phrase ps 2027');
  const {page, context, errors} = await newPage('en');
  const t = authCopy.en, copy = authStatusCopy.en;
  const me = await controlMe(page);
  me.delay = 1800;
  let dialog = await openDialog(page);
  await submitSignIn(page, dialog, 'mission22.enrolled.en@example.test', enPassword);
  const dashboard = page.locator('#student-dashboard');
  const banner = bannerOf(page);
  await expect(dashboard).toBeVisible({timeout: 15000});
  // While /api/me is pending, the UI must not imply pilot authorization.
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.signedInTitle);
  await expect(banner.locator('.auth-banner-body')).toContainText(copy.checkingPilot);
  await expect(banner).toHaveAttribute('aria-busy', 'true');
  ok(!(await banner.locator('.auth-banner-body').textContent()).includes(copy.enrolledBody), 'delayed /api/me: no enrolled claim while checking');
  ok(!(await banner.locator('.auth-banner-body').textContent()).includes(copy.notEnrolledBody), 'delayed /api/me: no closed-pilot claim while checking');
  await shot(page, 'en-13-signin-checking-pilot');
  await expect(banner).toHaveAttribute('data-kind', 'enrolled', {timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.signedInTitle);
  await expect(banner.locator('.auth-banner-body')).toHaveText(`${copy.signedInBody} ${copy.enrolledBody}`);
  await expect(banner.locator('[data-auth-action="dismiss"]')).toHaveText(copy.actions.dismiss);
  await shot(page, 'en-14-server-confirmed-enrolled');
  await banner.locator('[data-auth-action="dismiss"]').click();
  await expect(banner).toBeHidden();
  await openDashboardAccount(page);
  await page.locator('#account-controls button.bx-auth-primary').click();
  await expect(dashboard).toBeHidden({timeout: 15000});

  // Backend outage is an error with a retry, not a closed pilot account.
  me.calls = 0; me.delay = 0; me.failStatus = 503;
  dialog = await openDialog(page);
  await submitSignIn(page, dialog, 'mission22.enrolled.en@example.test', enPassword);
  await expect(dashboard).toBeVisible({timeout: 15000});
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner).toHaveAttribute('data-kind', 'error', {timeout: 15000});
  await expect(banner.locator('.auth-banner-title')).toHaveText(copy.signedInTitle);
  await expect(banner.locator('.auth-banner-body')).toContainText(copy.backendErrorBody);
  await expect(banner).toHaveAttribute('data-tone', 'error');
  const errorBody = await banner.locator('.auth-banner-body').textContent();
  ok(!errorBody.includes(copy.notEnrolledBody), 'backend outage is not reported as not enrolled');
  ok(!errorBody.includes(copy.enrolledBody), 'backend outage is not reported as enrolled');
  await expect(banner.locator('[data-auth-action="retryCapability"]')).toHaveText(copy.actions.retryCapability);
  await expect(banner.locator('[data-auth-action="signOut"]')).toBeVisible();
  await shot(page, 'en-15-backend-error-retry');
  me.failStatus = null;
  await banner.locator('[data-auth-action="retryCapability"]').click();
  await expect(banner).toHaveAttribute('data-kind', 'enrolled', {timeout: 15000});
  await expect(banner.locator('.auth-banner-body')).toContainText(copy.enrolledBody);
  await expect(banner.locator('[data-auth-action="dismiss"]')).toHaveText(copy.actions.dismiss);
  await shot(page, 'en-16-retry-recovered');
  await banner.locator('[data-auth-action="dismiss"]').click();
  await expect(banner).toBeHidden();
  await openDashboardAccount(page);
  await page.locator('#account-controls button.bx-auth-primary').click();
  await expect(dashboard).toBeHidden({timeout: 15000});
  ok(errors.length === 0, `EN capability flow page errors: ${errors.join(' | ')}`);
  await context.close();

  // Localized sign-in success in FA and PS, with server-confirmed enrolment.
  for (const language of ['fa', 'ps']) {
   const {page: p, context: c, errors: e} = await newPage(language);
   const copyL = authStatusCopy[language];
   const d = await openDialog(p);
   await submitSignIn(p, d, `mission22.enrolled.${language}@example.test`, `mission22 enrolled pass phrase ${language} 2027`);
   const dash = p.locator('#student-dashboard');
   await expect(dash).toBeVisible({timeout: 15000});
   const b = bannerOf(p);
   await expect(b).toBeVisible({timeout: 15000});
   await expect(b.locator('.auth-banner-title')).toHaveText(copyL.signedInTitle, {timeout: 15000});
   await expect(b).toHaveAttribute('data-kind', 'enrolled', {timeout: 15000});
   await expect(b.locator('.auth-banner-body')).toHaveText(`${copyL.signedInBody} ${copyL.enrolledBody}`);
   await expect(b.locator('[data-auth-action="dismiss"]')).toHaveText(copyL.actions.dismiss);
   await shot(p, `${language}-17-signin-enrolled-localized`);
   await b.locator('[data-auth-action="dismiss"]').click();
   await expect(b).toBeHidden();
   await openDashboardAccount(p);
   await p.locator('#account-controls button.bx-auth-primary').click();
   await expect(dash).toBeHidden({timeout: 15000});
   ok(e.length === 0, `${language} localized flow page errors: ${e.join(' | ')}`);
   await c.close();
  }
 }

 // ---------- D. Preview-style host: inline Google note, email sign-in still delivers outcomes ----------
 {
  const previewBase = `http://preview.m22.test:${port}`;
  const {page, context, errors} = await newPage('en', {base: previewBase});
  const t = authCopy.en, copy = authStatusCopy.en;
  const dialog = await openDialog(page);
  const google = dialog.locator('button.bx-auth-primary');
  await expect(google).toBeHidden();
  const hostNote = dialog.locator('.bx-auth-host-note');
  await expect(hostNote).toBeVisible();
  await expect(hostNote).toHaveText(t.hostNote);
  const quietStatus = dialog.locator('#account-controls [role="status"]');
  ok((await quietStatus.textContent()) === '', 'preview host note does not write an error into the global action status');
  await shot(page, 'en-18-preview-host-inline-note');
  await dialog.locator('input[type="email"]').fill('mission22.en@example.test');
  await dialog.locator('input[autocomplete="current-password"]').fill('mission22 long pass phrase 2027');
  await dialog.locator('.bx-auth-submit').click();
  const dashboard = page.locator('#student-dashboard');
  await expect(dashboard).toBeVisible({timeout: 15000});
  const banner = bannerOf(page);
  await expect(banner).toBeVisible({timeout: 15000});
  await expect(banner).toHaveAttribute('data-kind', 'not_enrolled', {timeout: 15000});
  ok((await banner.locator('.auth-banner-title').textContent()) === copy.signedInTitle, 'email sign-in works on preview-style host with visible outcome');
  await shot(page, 'en-19-preview-host-signin-outcome');
  await banner.locator('[data-auth-action="signOut"]').click();
  await expect(dashboard).toBeHidden({timeout: 15000});
  ok(errors.length === 0, `preview-host flow page errors: ${errors.join(' | ')}`);
  await context.close();
 }

 console.log(JSON.stringify({mode: 'MISSION22_AUTH_REGRESSION_BROWSER', languages: ['en', 'fa', 'ps'], scenarios: ['registration-banner-remount-verification-signin', 'failed-verification-email-resend', 'server-authoritative-pilot-access', 'preview-host-inline-note'], checks, screenshots: shots, passed: true}));
} finally {
 await browser?.close();
 await vite.close();
 await new Promise(resolve => api.close(resolve));
 rmSync(directory, {recursive: true, force: true});
}
