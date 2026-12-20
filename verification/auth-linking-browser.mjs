// The Google ↔ password linking screen, with simulated Firebase outcomes. The
// real Firebase behaviour (refused second account, link keeps one UID) is
// proven against the Auth emulator in verification/auth-email-emulator.mjs;
// this checks what the student sees and does, in English and Dari (RTL).
//   node verification/auth-linking-browser.mjs
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync} from 'node:fs';
import {authCopy} from '../src/auth-copy.js';

const outDir = 'verification/artifacts/auth';
mkdirSync(outDir, {recursive: true});
const server = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
let browser, checks = 0;
try {
 await server.listen();
 browser = await chromium.launch();
 for (const language of ['en', 'fa']) {
  const t = authCopy[language];
  const context = await browser.newContext({viewport: {width: 390, height: 844}});
  await context.addInitScript(value => { localStorage.setItem('bursyar-language', value); }, language);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', route => route.fulfill({status: 403, contentType: 'application/json', body: '{"code":"account_not_enrolled"}'}));
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: `
   let listener = () => {}, pending = null, user = null;
   const summary = () => user && {uid: user.uid, email: user.email, emailVerified: true, displayName: '', providers: ['password', 'google.com'], usesPassword: true, usesGoogle: true};
   export async function onAuthChange(callback) { listener = callback; callback(null); return () => {}; }
   export async function signOut() { user = null; listener(null); }
   export async function getInferenceToken() { throw Object.assign(Error('no'), {code: 'signInRequired'}); }
   export function keepSignedIn() { return false; }
   export function setKeepSignedIn() {}
   export async function getAccountCapability() { return {authenticated: !!user, enrolled: false, enrollment: 'closed_pilot'}; }
   export async function currentAccount() { return summary(); }
   export async function signIn() {
    pending = {email: 'linked.student@example.test'};
    throw Object.assign(Error('sensitive-diagnostic-marker'), {code: 'auth/account-exists-with-different-credential', linkEmail: pending.email});
   }
   export async function accountAction(action, input) {
    if (action === 'pendingLink') return pending && {email: pending.email};
    if (action === 'cancelLink') { pending = null; return null; }
    if (action === 'signIn') {
     if (input.password !== 'the right pass phrase') throw Object.assign(Error('x'), {code: 'auth/invalid-credential'});
     const linked = !!pending; pending = null;
     user = {uid: 'linked-uid', email: input.email, displayName: '', emailVerified: true, providerData: [{providerId: 'password'}, {providerId: 'google.com'}]};
     window.__linkedCalls = (window.__linkedCalls ?? 0) + (linked ? 1 : 0);
     setTimeout(() => listener(user));
     return {linked, account: summary()};
    }
    throw Error('unexpected action ' + action);
   }`}));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/#top`);
  const account = page.locator('.site details.account');
  await account.locator('summary').click();
  const dialog = account.locator('.account-dialog');
  await dialog.locator('button.bx-auth-primary').click();
  const note = dialog.locator('.bx-auth-link-note');
  await expect(note).toBeVisible();
  await expect(note.locator('strong')).toHaveText(t.linkTitle);
  await expect(note.locator('p')).toHaveText(t.linkBody('linked.student@example.test'));
  await expect(dialog.locator('input[type="email"]')).toHaveValue('linked.student@example.test');
  await expect(dialog.locator('input[autocomplete="current-password"]')).toBeFocused();
  await expect(dialog.getByRole('status')).not.toContainText(/sensitive-diagnostic-marker|auth\//);
  checks += 6;
  await page.screenshot({path: `${outDir}/${language}-phone-11-link-google.png`});
  await dialog.locator('input[autocomplete="current-password"]').fill('a wrong pass phrase');
  await dialog.locator('.bx-auth-submit').click();
  await expect(dialog.getByRole('status')).toHaveText(t.wrongCredentials);
  await expect(note).toBeVisible();
  await dialog.locator('input[autocomplete="current-password"]').fill('the right pass phrase');
  await dialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  await expect(page.locator('#account-controls').getByRole('status')).toHaveText(t.linked);
  await page.screenshot({path: `${outDir}/${language}-phone-12-linked.png`});
  await expect.poll(() => page.evaluate(() => window.__linkedCalls)).toBe(1);
  checks += 4;
  if (errors.length) throw Error('page errors: ' + errors.join(' | '));
  await context.close();
 }

 // Google redirect fallback collision: the page reloads, the redirect issue is
 // consumed once, and the account dialog opens itself on the password field.
 for (const language of ['en', 'fa']) {
  const t = authCopy[language];
  const context = await browser.newContext({viewport: {width: 390, height: 844}});
  await context.addInitScript(value => { localStorage.setItem('bursyar-language', value); }, language);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', route => route.fulfill({status: 403, contentType: 'application/json', body: '{"code":"account_not_enrolled"}'}));
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: `
   const pending = {email: 'redirect.student@example.test'};
   let issue = 'link';
   export async function onAuthChange(callback) { callback(null); return () => {}; }
   export async function signOut() {}
   export async function getInferenceToken() { throw Object.assign(Error('no'), {code: 'signInRequired'}); }
   export function keepSignedIn() { return false; }
   export function setKeepSignedIn() {}
   export async function getAccountCapability() { return {authenticated: false, enrolled: false, enrollment: 'closed_pilot'}; }
   export async function currentAccount() { return null; }
   export async function signIn() { throw Error('not used'); }
   export async function accountAction(action) {
    if (action === 'peekRedirectIssue') return issue;
    if (action === 'takeRedirectIssue') { const current = issue; issue = null; if (current) window.__taken = (window.__taken ?? 0) + 1; return current; }
    if (action === 'pendingLink') return pending;
    if (action === 'cancelLink') return null;
    throw Error('unexpected action ' + action);
   }`}));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/#top`);
  const account = page.locator('.site details.account');
  await expect(account).toHaveAttribute('open', '', {timeout: 10000});
  const note = account.locator('.bx-auth-link-note');
  await expect(note).toBeVisible();
  await expect(note.locator('p')).toHaveText(t.linkBody('redirect.student@example.test'));
  await expect(account.locator('input[type="email"]')).toHaveValue('redirect.student@example.test');
  await expect(account.locator('input[autocomplete="current-password"]')).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.__taken)).toBe(1);
  checks += 5;
  await page.screenshot({path: `${outDir}/${language}-phone-13-redirect-link.png`});
  if (errors.length) throw Error('page errors: ' + errors.join(' | '));
  await context.close();
 }

 // Private-panel sign-in button: the same collision must open the dialog's
 // linking prompt rather than ending with a generic failure.
 {
  const t = authCopy.en;
  const context = await browser.newContext({viewport: {width: 390, height: 844}});
  await context.addInitScript(() => { localStorage.setItem('bursyar-language', 'en'); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/**', route => route.fulfill({status: 403, contentType: 'application/json', body: '{"code":"account_not_enrolled"}'}));
  await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: `
   let pending = null;
   export async function onAuthChange(callback) { callback(null); return () => {}; }
   export async function signOut() {}
   export async function getInferenceToken() { throw Object.assign(Error('no'), {code: 'signInRequired'}); }
   export function keepSignedIn() { return false; }
   export function setKeepSignedIn() {}
   export async function getAccountCapability() { return {authenticated: false, enrolled: false, enrollment: 'closed_pilot'}; }
   export async function currentAccount() { return null; }
   export async function signIn() {
    pending = {email: 'panel.student@example.test'};
    throw Object.assign(Error('sensitive-diagnostic-marker'), {code: 'auth/account-exists-with-different-credential', linkEmail: pending.email});
   }
   export async function accountAction(action) {
    if (action === 'peekRedirectIssue' || action === 'takeRedirectIssue') return null;
    if (action === 'pendingLink') return pending;
    if (action === 'cancelLink') { pending = null; return null; }
    throw Error('unexpected action ' + action);
   }`}));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/#/prepare`);
  const signIn = page.locator('[data-action="sign-in"]').first();
  await expect(signIn).toBeVisible({timeout: 15000});
  await signIn.click();
  const account = page.locator('.site details.account');
  await expect(account).toHaveAttribute('open', '', {timeout: 10000});
  const note = account.locator('.bx-auth-link-note');
  await expect(note).toBeVisible();
  await expect(note.locator('p')).toHaveText(t.linkBody('panel.student@example.test'));
  await expect(account.locator('input[type="email"]')).toHaveValue('panel.student@example.test');
  await expect(account.locator('input[autocomplete="current-password"]')).toBeFocused();
  await expect(account.locator('[role="status"]').first()).not.toContainText(/sensitive-diagnostic-marker|auth\//);
  checks += 6;
  await page.screenshot({path: `${outDir}/en-phone-14-private-link.png`});
  if (errors.length) throw Error('page errors: ' + errors.join(' | '));
  await context.close();
 }
 console.log(`${checks} linking and collision recovery checks passed in English and Dari with simulated Firebase outcomes.`);
} finally {
 await browser?.close();
 await server.close();
}
