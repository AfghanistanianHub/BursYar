// The real sign-in screens against the Firebase Auth emulator, in English,
// Dari and Pashto, at phone and desktop widths. No module of src/ is mocked:
// the page runs src/auth.js with the Firebase SDK connected to the emulator
// (DEV build only), and the API verifies emulator tokens with firebase-admin.
// Synthetic accounts only (example.test). Screenshots and an axe WCAG 2.1 AA
// scan of every dialog view land in verification/artifacts/auth.
//   npm run test:auth-browser
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {authCopy} from '../src/auth-copy.js';
import {signInActionCopy} from '../src/sign-in-action.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Auth emulator');
const emulatorUrl = `http://${authHost}`;
const apiKey = 'demo-api-key';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: emulatorUrl});
const outDir = 'verification/artifacts/auth';
mkdirSync(outDir, {recursive: true});
const adminAuth = getAuth(initializeApp({projectId}, 'bursyar-auth-browser'));
const oob = async (email, type) => (((await (await fetch(`${emulatorUrl}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes) ?? []).filter(code => code.email === email && code.requestType === type).at(-1)?.oobCode;
const applyCode = async oobCode => { const response = await fetch(`${emulatorUrl}/identitytoolkit.googleapis.com/v1/accounts:update?key=${apiKey}`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({oobCode})}); assert.equal(response.status, 200); };

const directory = mkdtempSync(join(tmpdir(), 'bursyar-auth-browser-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const api = createInferenceServer({projectId, origin: url, documents, quota: {reserve() { throw Error('no inference'); }}, infer: async () => { throw Error('no model'); }, verify: token => adminAuth.verifyIdToken(token, true), diagnose() {}});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;
const viewports = {phone: {width: 390, height: 844}, desktop: {width: 1280, height: 900}};
let browser, checks = 0, shots = 0, axeScans = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks++; };

async function newPage(language, viewport) {
 const context = await browser.newContext({viewport, deviceScaleFactor: 1});
 await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch {} }, language);
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/api/**', async route => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  if (path === '/api/analyze') throw Error('inference forbidden');
  const response = await fetch(apiUrl + path, {method: request.method(), headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'}, body: request.postData() ?? undefined});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
 });
 await page.goto(url + '/#top');
 await expect(page.locator('html')).toHaveAttribute('lang', language);
 return {page, context, errors};
}
const dialogOf = page => page.locator('.site details.account .account-dialog');
async function openDialog(page) {
 const dialog = dialogOf(page);
 if (!(await dialog.isVisible())) await page.locator('.site details.account > summary').click();
 await expect(dialog).toBeVisible();
 return dialog;
}
async function shot(page, name, target) {
 await page.waitForTimeout(150);
 await (target ?? page).screenshot({path: `${outDir}/${name}.png`, ...(target ? {} : {fullPage: false})});
 shots++;
}
async function axe(page, label, include = '.site .account-dialog') {
 const result = await new AxeBuilder({page}).include(include).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
 assert.deepEqual(result.violations.map(v => `${v.id}:${v.nodes.length}`), [], `axe ${label}`);
 axeScans++;
}
async function noOverflow(dialog, label) {
 const overflow = await dialog.evaluate(el => el.scrollWidth - el.clientWidth);
 ok(overflow <= 1, `${label}: dialog does not scroll sideways (${overflow}px)`);
}

try {
 browser = await chromium.launch({args: ['--no-sandbox']});
 for (const language of ['en', 'fa', 'ps']) {
  const t = authCopy[language];
  const email = `student.${language}@example.test`, password = `long pass phrase ${language} 2027`;
  for (const [vpName, viewport] of Object.entries(viewports)) {
   const {page, context, errors} = await newPage(language, viewport);
   const dialog = await openDialog(page);
   ok(await page.evaluate(() => document.documentElement.dir) === (language === 'en' ? 'ltr' : 'rtl'), `${language}: page direction`);
   await expect(dialog.locator('h3')).toHaveText(t.signInTitle);
   await expect(dialog.locator('button.bx-auth-primary')).toHaveText(t.google);
   await expect(dialog.locator('input[autocomplete="username"]')).toHaveAttribute('type', 'email');
   await expect(dialog.locator('input[autocomplete="current-password"]')).toHaveAttribute('type', 'password');
   await noOverflow(dialog, `${language}/${vpName} sign-in`);
   await shot(page, `${language}-${vpName}-1-sign-in`);
   await axe(page, `${language}/${vpName} sign-in`);
   // Password toggle sits at the inline end of its field in both directions.
   const fieldBox = await dialog.locator('.bx-password input').boundingBox();
   const toggleBox = await dialog.locator('.bx-password-toggle').boundingBox();
   ok(language === 'en' ? toggleBox.x > fieldBox.x : toggleBox.x < fieldBox.x, `${language}: show/hide control at the inline end`);

   await dialog.locator('[data-mode="create"]').click();
   await expect(dialog.locator('h3')).toHaveText(t.createTitle);
   await expect(dialog.locator('input[autocomplete="new-password"]')).toBeVisible();
   await noOverflow(dialog, `${language}/${vpName} create`);
   await shot(page, `${language}-${vpName}-2-create-account`);
   await axe(page, `${language}/${vpName} create`);

   await dialog.locator('[data-mode="signIn"]').click();
   await dialog.locator('[data-action="forgot"]').click();
   await expect(dialog.locator('h3')).toHaveText(t.resetTitle);
   await expect(dialog.locator('input[type="email"]')).toBeFocused();
   await shot(page, `${language}-${vpName}-3-reset`);
   await axe(page, `${language}/${vpName} reset`);
   ok(errors.length === 0, `${language}/${vpName}: no page errors (${errors.join(' | ')})`);
   await context.close();
  }

  // ---------- Email flow, keyboard only where it matters ----------
  const {page, context, errors} = await newPage(language, viewports.phone);
  let dialog = await openDialog(page);
  // Keyboard: every control in the sign-in view is reachable with Tab.
  const reached = new Set();
  for (let i = 0; i < 14; i++) {
   await page.keyboard.press('Tab');
   reached.add(await page.evaluate(() => { const el = document.activeElement; return el?.dataset?.mode ?? el?.dataset?.action ?? el?.getAttribute('autocomplete') ?? el?.className ?? el?.tagName; }));
  }
  for (const expected of ['signIn', 'create', 'bx-auth-primary', 'username', 'current-password', 'bx-password-toggle', 'bx-auth-submit', 'forgot']) ok(reached.has(expected), `${language}: Tab reaches ${expected}`);
  // Validation is localized, marks the field and moves focus to it.
  await dialog.locator('[data-mode="create"]').focus();
  await page.keyboard.press('Enter');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.locator('input[type="email"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.locator('.bx-field-error').first()).toHaveText(t.emailRequired);
  await expect(dialog.locator('input[type="email"]')).toBeFocused();
  await dialog.locator('input[autocomplete="given-name"]').fill(language === 'en' ? 'Mariam' : 'مریم');
  await dialog.locator('input[autocomplete="family-name"]').fill(language === 'en' ? 'Ahmadi' : 'احمدی');
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[autocomplete="new-password"]').fill('short');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.locator('#' + await dialog.locator('input[autocomplete="new-password"]').evaluate(el => el.getAttribute('aria-describedby').split(' ').pop()))).toHaveText(t.passwordShort);
  await dialog.locator('input[autocomplete="new-password"]').fill(password);
  const toggle = dialog.locator('.bx-password-toggle');
  await toggle.focus(); await page.keyboard.press('Enter');
  await expect(dialog.locator('input[autocomplete="new-password"]')).toHaveAttribute('type', 'text');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveAttribute('aria-label', t.hideLabel);
  await shot(page, `${language}-phone-4-password-shown`);
  await page.keyboard.press('Space');
  await expect(dialog.locator('input[autocomplete="new-password"]')).toHaveAttribute('type', 'password');
  await dialog.locator('.bx-auth-submit').click();
  // Signing in from the landing page opens the dashboard; the same account
  // controls move into its header menu.
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  const controls = page.locator('#account-controls');
  await expect(controls.locator('.bx-auth-verify')).toBeVisible({timeout: 15000});
  await expect(controls.locator('.bx-account-identity')).toContainText(language === 'en' ? 'Mariam Ahmadi' : 'مریم احمدی');
  await expect(controls.getByRole('status')).toHaveText(t.created);
  await shot(page, `${language}-phone-5-signed-in-unverified`);
  await axe(page, `${language} signed in unverified`, '#account-controls');
  const user = await adminAuth.getUserByEmail(email);
  ok(user.displayName === (language === 'en' ? 'Mariam Ahmadi' : 'مریم احمدی') && user.emailVerified === false, `${language}: Firebase account created with optional name, unverified`);
  // The server still refuses private data before verification, even if enrolled.
  await adminAuth.setCustomUserClaims(user.uid, {bursyarDemo: true});
  await controls.locator('[data-action="check-verification"]').click();
  await expect(controls.getByRole('status')).toHaveText(t.stillUnverified);
  await expect(page.locator('#student-dashboard .dashboard-access[data-access-state="unverified"]')).toContainText(dashboardCopy[language].accessUnverifiedBody, {timeout: 15000});
  const meBefore = await page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
  ok(meBefore.enrolled === false && meBefore.enrollment === 'email_unverified', `${language}: server reports email_unverified`);
  await applyCode(await oob(email, 'VERIFY_EMAIL'));
  await controls.locator('[data-action="check-verification"]').click();
  await expect(controls.locator('.bx-auth-badge')).toHaveText(t.verified);
  await expect(controls.getByRole('status')).toHaveText(t.nowVerified);
  // The dashboard that was open before verification must not keep saying the
  // account is not enrolled once the address is verified.
  await expect(page.locator('#student-dashboard .dashboard-access')).toHaveCount(0, {timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-steps')).toBeVisible({timeout: 15000});
  ok(true, `${language}: dashboard reloads private data after verification`);
  const meAfter = await page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
  ok(meAfter.enrolled === true, `${language}: verified + server claim = enrolled, without signing in again`);
  await shot(page, `${language}-phone-6-signed-in-verified`);

  // Account settings: sign-in methods, separate download and delete blocks.
  await controls.locator('.bx-auth-settings').click();
  await expect(page.locator('#student-dashboard .dashboard-security')).toBeVisible({timeout: 15000});
  const security = page.locator('#student-dashboard .dashboard-security');
  await expect(security.locator('h2')).toHaveText(t.securityTitle);
  await expect(security.locator('dd').nth(0)).toHaveText(t.notConnected);
  await expect(security.locator('dd').nth(1)).toHaveText(t.connected);
  await expect(security.locator('[data-account="link-google"]')).toHaveText(t.linkGoogle);
  await expect(page.locator('#student-dashboard .privacy-block')).toHaveCount(2);
  await expect(page.locator('#account-delete-title')).toHaveText(t.deleteTitle);
  await expect(page.locator('.dashboard-personal-details input[autocomplete="given-name"]')).toBeVisible();
  await noOverflow(security, `${language}/phone account settings`);
  const accountNameLabel = await page.locator('[data-account-name-label]').textContent();
  ok(!/Google|گوگل|ګوګل/.test(accountNameLabel), `${language}: a password account is not labelled as a Google account`);
  await page.waitForTimeout(800);
  await shot(page, `${language}-phone-7-account-settings`);
  await page.setViewportSize(viewports.desktop);
  await page.waitForTimeout(300);
  await shot(page, `${language}-desktop-7-account-settings`);
  await page.setViewportSize(viewports.phone);
  const axeSettings = await new AxeBuilder({page}).include('#student-dashboard .dashboard-panel').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  assert.deepEqual(axeSettings.violations.map(v => `${v.id}:${v.nodes.length}`), [], `axe ${language} settings`); axeScans++;
  // Display name is editable in account settings. Save it, reload, and prove
  // the session and the new name are restored from Firebase.
  const editedName = language === 'en' ? 'Mariam Ahmadi Edited' : language === 'fa' ? 'مریم احمدی ویرایش' : 'مریم احمدی سمون';
  const nameInput = security.locator('[data-account="display-name"]');
  await expect(nameInput).toHaveValue(language === 'en' ? 'Mariam Ahmadi' : 'مریم احمدی');
  await nameInput.fill(editedName);
  await security.locator('[data-account="save-display-name"]').click();
  await expect(security.getByRole('status')).toHaveText(t.displayNameSaved);
  ok((await adminAuth.getUserByEmail(email)).displayName === editedName, `${language}: display name is saved on the account`);
  ok(await page.evaluate(() => localStorage.getItem('bursyar:keep-signed-in')) === null, `${language}: default session is browser-session only`);
  await expect(controls.locator('.bx-account-identity')).toContainText(editedName);
  await expect(page.locator('[data-account-google]')).toHaveText(editedName);
  await page.reload();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 20000});
  await expect(security).toBeVisible({timeout: 15000});
  await expect(security.locator('[data-account="display-name"]')).toHaveValue(editedName);
  ok(new URL(page.url()).hash === '#dashboard/account', `${language}: reload restores the private account route`);
  await expect(controls.locator('.bx-account-identity')).toContainText(editedName);
  ok(errors.length === 0, `${language}: no page errors after reload (${errors.join(' | ')})`);
  // Change-password link from settings.
  await security.locator('[data-account="change-password"]').click();
  await expect(security.getByRole('status')).toHaveText(t.passwordLinkSent(email));
  ok(Boolean(await oob(email, 'PASSWORD_RESET')), `${language}: settings sends a password change email`);
  // Sign out from settings.
  await security.locator('[data-account="sign-out"]').click();
  await expect(page.locator('#student-dashboard')).toBeHidden({timeout: 15000});

  // Duplicate address, wrong password, recovery.
  dialog = await openDialog(page);
  await dialog.locator('[data-mode="create"]').click();
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[autocomplete="new-password"]').fill('another long password');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.getByRole('status')).toHaveText(t.emailInUse);
  ok((await adminAuth.listUsers(1000)).users.filter(item => item.email === email).length === 1, `${language}: no duplicate account`);
  await shot(page, `${language}-phone-8-duplicate-address`);
  await dialog.locator('[data-action="sign-in-instead"]').click();
  await expect(dialog.locator('input[autocomplete="current-password"]')).toBeFocused();
  await expect(dialog.locator('input[type="email"]')).toHaveValue(email);
  await dialog.locator('input[autocomplete="current-password"]').fill('not my password');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.getByRole('status')).toHaveText(t.wrongCredentials);
  await expect(dialog.locator('input[autocomplete="current-password"]')).toHaveValue('');
  await dialog.locator('[data-action="forgot"]').click();
  await dialog.locator('input[type="email"]').fill('nobody@example.test');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.getByRole('status')).toHaveText(t.resetSent);
  ok(errors.length === 0, `${language}: no page errors in the email flow (${errors.join(' | ')})`);
  await context.close();
  // A fresh context avoids the per-address reset cooldown started by the
  // settings change-password email. Known and unknown addresses must show the
  // same neutral reset confirmation.
  const known = await newPage(language, viewports.phone);
  const knownDialog = await openDialog(known.page);
  await knownDialog.locator('[data-action="forgot"]').click();
  await knownDialog.locator('input[type="email"]').fill(email);
  await knownDialog.locator('.bx-auth-submit').click();
  await expect(knownDialog.getByRole('status')).toHaveText(t.resetSent);
  ok(known.errors.length === 0, `${language}: no page errors in the recovery flow (${known.errors.join(' | ')})`);
  await known.context.close();
 }

 // ---------- Google, separately ----------
 // The real Google popup loads Google's own scripts (apis.google.com), which
 // this sandbox cannot reach, so the tab signs in with a Google credential
 // through the same Firebase SDK and emulator, then reloads so the
 // application's own session restore produces the state. Popup outcomes
 // (cancel, blocked, unsupported browser, unregistered address) are covered by
 // verification/auth-feedback-browser.mjs, and Google ↔ password linking by
 // verification/auth-email-emulator.mjs and verification/auth-linking-browser.mjs.
 {
  const t = authCopy.en;
  const {page, context, errors} = await newPage('en', viewports.desktop);
  const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const googleJwt = emailAddress => `${part({alg: 'none', typ: 'JWT'})}.${part({sub: `google-${emailAddress}`, email: emailAddress, email_verified: true, name: 'Synthetic Google User', iss: 'https://accounts.google.com', aud: 'demo-client'})}.`;
  const signed = await page.evaluate(async ({config, token}) => (await import('/verification/support/emulator-session.js')).signInWithEmulator({...config, idToken: token}),
   {config: {apiKey, projectId, authDomain: authHost, emulatorUrl}, token: googleJwt('google.only@example.test')});
  ok(signed.provider === 'google.com', 'the tab signed in with a Google credential');
  await page.reload();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 20000});
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  const controls = page.locator('#account-controls');
  await expect(controls.locator('button.bx-auth-primary')).toHaveText(t.signOut, {timeout: 15000});
  await expect(controls.locator('.bx-account-identity')).toContainText('Synthetic Google User');
  await expect(controls.locator('.bx-auth-verify')).toHaveCount(0);
  const googleUser = await adminAuth.getUserByEmail('google.only@example.test');
  ok(googleUser.providerData.some(p => p.providerId === 'google.com') && !googleUser.customClaims?.bursyarDemo, 'Google account exists and is not enrolled');
  const googleMe = await page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
  ok(googleMe.authenticated && googleMe.enrolled === false && googleMe.enrollment === 'closed_pilot', 'a Firebase Google account alone is not enrolled');
  await shot(page, 'en-desktop-9-google-signed-in');
  // Denied pilot enrolment: the dashboard is reachable, but private storage
  // must explain the refusal instead of looking empty or broken.
  await page.evaluate(() => { location.hash = 'dashboard/documents'; });
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-access[data-access-state="not_enrolled"]')).toContainText(dashboardCopy.en.accessNotEnrolledBody, {timeout: 15000});
  await expect(page.locator('#student-dashboard .dashboard-access a[href="#documents-mount"], #student-dashboard .dashboard-access button')).toHaveCount(0);
  await expect(page.locator('#student-dashboard .dashboard-access a[href="#research-explorer-mount"]')).toBeVisible();
  await shot(page, 'en-desktop-9b-google-not-enrolled');
  await page.evaluate(() => { location.hash = 'dashboard/account'; });
  const security = page.locator('#student-dashboard .dashboard-security');
  await expect(security).toBeVisible({timeout: 15000});
  await expect(security.locator('dd').nth(0)).toHaveText(t.connected);
  await expect(security.locator('dd').nth(1)).toHaveText(t.notConnected);
  await expect(security.locator('p.privacy-note', {hasText: t.noPasswordNote})).toBeVisible();
  await expect(security.locator('[data-account="change-password"]')).toHaveCount(0);
  await page.waitForTimeout(600);
  await shot(page, 'en-desktop-10-google-account-settings');
  await security.locator('[data-account="sign-out"]').click();
  await expect(page.locator('#student-dashboard')).toBeHidden({timeout: 15000});
  const after = await page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
  ok(after.authenticated === false, 'signing out ends the session');
  // Switch to a different account in the same tab: the verified email account
  // from the English flow signs in without any Google state carrying over.
  const switchDialog = await openDialog(page);
  await switchDialog.locator('input[type="email"]').fill('student.en@example.test');
  await switchDialog.locator('input[autocomplete="current-password"]').fill('long pass phrase en 2027');
  await switchDialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  const switchedAccount = page.locator('#student-dashboard .dashboard-account');
  if (!(await switchedAccount.evaluate(el => el.open))) await switchedAccount.locator('summary').click();
  const switched = page.locator('#account-controls');
  await expect(switched.locator('.bx-account-identity')).toContainText('Mariam Ahmadi Edited');
  const switchedMe = await page.evaluate(async () => (await import('/src/auth.js')).getAccountCapability());
  ok(switchedMe.authenticated === true && switchedMe.enrolled === true, 'switching to the email account uses that account, not the Google one');
  await switched.locator('button.bx-auth-primary').click();
  await expect(page.locator('#student-dashboard')).toBeHidden({timeout: 15000});
  ok(errors.length === 0, `no page errors in the Google flow (${errors.join(' | ')})`);
  await context.close();
 }

 // ---------- Keep me signed in, session restore and sign-out ----------
 {
  const {page, context, errors} = await newPage('en', viewports.phone);
  const dialog = await openDialog(page);
  const keep = dialog.locator('input[type="checkbox"]');
  await expect(keep).not.toBeChecked();
  await keep.check();
  await dialog.locator('input[type="email"]').fill('student.en@example.test');
  await dialog.locator('input[autocomplete="current-password"]').fill('long pass phrase en 2027');
  await dialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  ok(await page.evaluate(() => localStorage.getItem('bursyar:keep-signed-in')) === 'true', 'the opt-in preference is stored for local persistence');
  await page.reload();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 20000});
  const keepAccount = page.locator('#student-dashboard .dashboard-account');
  if (!(await keepAccount.evaluate(el => el.open))) await keepAccount.locator('summary').click();
  const controls = page.locator('#account-controls');
  await expect(controls.locator('.bx-account-identity')).toContainText('Mariam Ahmadi Edited');
  await controls.locator('button.bx-auth-primary').click();
  await expect(page.locator('#student-dashboard')).toBeHidden({timeout: 15000});
  ok(await page.evaluate(() => localStorage.getItem('bursyar:keep-signed-in')) === null, 'sign-out clears the keep-signed-in preference');
  ok(errors.length === 0, `no page errors in the keep-signed-in flow (${errors.join(' | ')})`);
  await context.close();
 }
 console.log(JSON.stringify({mode: 'LOCAL_AUTH_EMULATOR_BROWSER', languages: ['en', 'fa', 'ps'], viewports: Object.keys(viewports), checks, screenshots: shots, axeScans, passed: true}));
} finally {
 await browser?.close();
 await vite.close();
 await new Promise(resolve => api.close(resolve));
 rmSync(directory, {recursive: true, force: true});
}
