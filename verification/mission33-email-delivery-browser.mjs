// Mission 33 — M28-D01 email delivery recovery regression against the real
// Firebase Auth emulator, real Vite app and real src/auth.js (no auth module is
// mocked). Identity Toolkit account creation is real; only accounts:sendOobCode
// responses are scripted to reproduce live Firebase UNAUTHORIZED_DOMAIN and
// TOO_MANY_ATTEMPTS_TRY_LATER without touching any production project.
//   npm run test:mission33-email   (inside firebase emulators:exec)
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {authCopy} from '../src/auth-copy.js';
import {authStatusCopy} from '../src/auth-status.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Auth emulator');
const emulatorUrl = `http://${authHost}`;
const apiKey = 'demo-api-key';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: emulatorUrl});
const reportPath = process.env.MISSION33_EMAIL_REPORT ?? 'verification/artifacts/mission33-email-delivery.json';
const shotDir = process.env.MISSION33_EMAIL_SCREENSHOTS ?? 'verification/artifacts/mission33-email-shots';
mkdirSync(join(reportPath, '..'), {recursive: true});
mkdirSync(shotDir, {recursive: true});

const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
const runId = Date.now().toString(36);
const languages = ['en', 'fa', 'ps'];
const checks = [];
let failures = 0;
const shots = [];
const check = (id, condition, detail = '') => {
 const pass = !!condition;
 checks.push({id, pass, detail});
 console.log(`${pass ? 'PASS' : 'FAIL'} ${id}${detail ? ' — ' + detail : ''}`);
 if (!pass) failures++;
};

const dialogOf = page => page.locator('.site details.account .account-dialog');
async function openDialog(page) {
 const dialog = dialogOf(page);
 if (!(await dialog.isVisible())) await page.locator('.site details.account > summary').click();
 await expect(dialog).toBeVisible({timeout: 10000});
 return dialog;
}
const shot = async (page, name) => {
 const file = join(shotDir, `${name}.png`);
 await page.screenshot({path: file});
 shots.push(file);
};

let browser;
try {
 browser = await chromium.launch({headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
 for (const language of languages) {
  const t = authCopy[language];
  const statusCopy = authStatusCopy[language];

  // ---------- Verification: account creation, unauthorized domain, cooldown, resend ----------
  {
   const email = `m33.create.${language}.${runId}@example.test`;
   const context = await browser.newContext({viewport: {width: 1280, height: 900}});
   await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch {} }, language);
   const page = await context.newPage();
   const errors = [];
   page.on('pageerror', error => errors.push(error.message));
   page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
   const oob = {requests: [], plan: [{mode: 'unauthorized'}]};
   await page.route('**/accounts:sendOobCode**', async route => {
    const request = route.request();
    let body = {};
    try { body = JSON.parse(request.postData() ?? '{}'); } catch {}
    oob.requests.push({requestType: body.requestType ?? null, continueUrl: body.continueUrl ?? null, email: body.email ?? null});
    const step = oob.plan.shift() ?? {mode: 'success'};
    if (step.delayMs) await new Promise(resolve => setTimeout(resolve, step.delayMs));
    if (step.mode === 'unauthorized') {
     await route.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: {code: 400, message: 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project', errors: [{message: 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project', domain: 'global', reason: 'invalid'}]}})});
    } else if (step.mode === 'throttle') {
     await route.fulfill({status: 429, contentType: 'application/json', body: JSON.stringify({error: {code: 429, message: 'TOO_MANY_ATTEMPTS_TRY_LATER', errors: [{message: 'TOO_MANY_ATTEMPTS_TRY_LATER', domain: 'global', reason: 'tooManyRequests'}]}})});
    } else {
     await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({email: body.email ?? email, requestType: body.requestType ?? 'VERIFY_EMAIL'})});
    }
   });
   await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/me') return route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({authenticated: true, enrolled: false, enrollment: 'email_unverified'})});
    return route.fulfill({status: 404, contentType: 'application/json', body: JSON.stringify({code: 'not_found'})});
   });
   await page.clock.install();
   try {
    await page.goto(origin + '/#top');
    await expect(page.locator('html')).toHaveAttribute('lang', language, {timeout: 15000});
    const dialog = await openDialog(page);
    await dialog.locator('[data-mode="create"]').click();
    await dialog.locator('input[type="email"]').fill(email);
    await dialog.locator('input[autocomplete="new-password"]').fill(`long pass phrase ${language} 2027`);
    await dialog.locator('.bx-auth-submit').click();
    await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 15000});
    const banner = page.locator('#auth-banner');
    await expect(banner).toBeVisible({timeout: 15000});
    // The first request carried a loopback continue URL in emulator mode. It was
    // rejected once; the immediate fallback must NOT become a second request.
    check(`M33-D01-${language}-create-single-request`, oob.requests.length === 1, JSON.stringify(oob.requests));
    check(`M33-D01-${language}-create-request-had-continue-url`, oob.requests[0]?.requestType === 'VERIFY_EMAIL' && typeof oob.requests[0]?.continueUrl === 'string' && oob.requests[0].continueUrl.startsWith(origin), JSON.stringify(oob.requests[0]));
    // Origin/domain rejection is a configuration fault with its own copy; it is
    // not reported as a rate limit, while the resend action stays withheld.
    await expect(banner.locator('.auth-banner-title')).toHaveText(statusCopy.verificationOriginTitle, {timeout: 10000});
    await expect(banner.locator('.auth-banner-body')).toHaveText(statusCopy.verificationOriginBody(email));
    const bannerTitle = await banner.locator('.auth-banner-title').innerText();
    const bannerBody = await banner.locator('.auth-banner-body').innerText();
    const bannerText = await banner.innerText();
    check(`M33-D01-${language}-create-origin-rejected-localized`, bannerText.includes(statusCopy.verificationOriginTitle) && bannerText.includes(statusCopy.verificationOriginBody(email)) && !/\bFirebase\b|UNAUTHORIZED_DOMAIN|TOO_MANY/.test(bannerText), bannerText.slice(0, 180));
    check(`M33-D01-${language}-create-never-claims-sent`, bannerTitle === statusCopy.verificationOriginTitle && bannerBody === statusCopy.verificationOriginBody(email) && bannerTitle !== statusCopy.createdSentTitle && bannerBody !== statusCopy.createdSentBody(email), `${bannerTitle} | ${bannerBody}`.slice(0, 180));
    await expect(banner.locator('[data-auth-action="resendVerification"]')).toHaveCount(0);
    const dashboardAccount = page.locator('#student-dashboard .dashboard-account');
    if (!(await dashboardAccount.evaluate(el => el.open))) await dashboardAccount.locator('summary').click();
    const controls = page.locator('#account-controls');
    await expect(controls.getByRole('status')).toHaveText(t.emailOriginNotAuthorized, {timeout: 10000});
    await expect(controls.locator('[data-action="resend-verification"]')).toBeDisabled();
    if (language !== 'en') check(`M33-D01-${language}-origin-rejection-is-localized`, (await controls.getByRole('status').innerText()) !== authCopy.en.emailOriginNotAuthorized, await controls.getByRole('status').innerText());
    await shot(page, `m33-${language}-verification-unauthorized-cooldown`);

    // Immediate duplicate must not reach the network.
    await page.evaluate(async () => { await import('/src/auth.js').then(m => m.accountAction('sendVerification')).catch(() => {}); });
    check(`M33-D01-${language}-duplicate-during-cooldown-blocked`, oob.requests.length === 1, `requests=${oob.requests.length}`);

    // After the cooldown the timer restores the resend action. The retry must
    // omit the origin Firebase already rejected, and an in-flight duplicate joins it.
    await page.clock.fastForward(61_000);
    await expect(banner.locator('[data-auth-action="resendVerification"]')).toBeVisible({timeout: 5000});
    await expect(controls.locator('[data-action="resend-verification"]')).toBeEnabled({timeout: 5000});
    await expect(banner.locator('.auth-banner-title')).toHaveText(statusCopy.verificationOriginTitle);
    await expect(banner.locator('.auth-banner-body')).toHaveText(statusCopy.verificationOriginBody(email));
    oob.plan.push({mode: 'success', delayMs: 450});
    await banner.locator('[data-auth-action="resendVerification"]').click();
    await page.waitForTimeout(120);
    const duplicate = page.evaluate(async () => {
     const {accountAction} = await import('/src/auth.js');
     return Promise.all([accountAction('sendVerification'), accountAction('sendVerification')]);
    });
    await duplicate;
    await expect(banner.locator('.auth-banner-title')).toHaveText(statusCopy.verificationSentTitle, {timeout: 15000});
    await expect(banner.locator('.auth-banner-body')).toHaveText(statusCopy.verificationSentBody(email));
    await expect(controls.getByRole('status')).toHaveText(t.verifySent);
    check(`M33-D01-${language}-resend-after-cooldown-omits-unsupported-continue-url`, oob.requests.length === 2 && oob.requests[1]?.requestType === 'VERIFY_EMAIL' && oob.requests[1]?.continueUrl === null, JSON.stringify(oob.requests));
    check(`M33-D01-${language}-resend-inflight-duplicate-coalesced`, oob.requests.length === 2, `requests=${oob.requests.length}`);
    check(`M33-D01-${language}-verification-success-localized`, (await banner.innerText()).includes(statusCopy.verificationSentTitle), await banner.innerText());
    check(`M33-D01-${language}-verification-no-errors`, errors.length === 0, errors.join(' | '));
    await shot(page, `m33-${language}-verification-resend-sent`);
   } finally {
    await context.close().catch(() => {});
   }
  }

  // ---------- Password reset: throttling, cooldown, unauthorized domain, safe retry ----------
  {
   const firstEmail = `m33.reset1.${language}.${runId}@example.test`;
   const secondEmail = `m33.reset2.${language}.${runId}@example.test`;
   const context = await browser.newContext({viewport: {width: 1280, height: 900}});
   await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch {} }, language);
   const page = await context.newPage();
   const errors = [];
   page.on('pageerror', error => errors.push(error.message));
   page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
   const oob = {requests: [], plan: [{mode: 'throttle'}, {mode: 'success'}, {mode: 'unauthorized'}, {mode: 'success'}]};
   await page.route('**/accounts:sendOobCode**', async route => {
    const request = route.request();
    let body = {};
    try { body = JSON.parse(request.postData() ?? '{}'); } catch {}
    oob.requests.push({requestType: body.requestType ?? null, continueUrl: body.continueUrl ?? null, email: body.email ?? null});
    const step = oob.plan.shift() ?? {mode: 'success'};
    if (step.mode === 'unauthorized') {
     await route.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: {code: 400, message: 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project', errors: [{message: 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project', domain: 'global', reason: 'invalid'}]}})});
    } else if (step.mode === 'throttle') {
     await route.fulfill({status: 429, contentType: 'application/json', body: JSON.stringify({error: {code: 429, message: 'TOO_MANY_ATTEMPTS_TRY_LATER', errors: [{message: 'TOO_MANY_ATTEMPTS_TRY_LATER', domain: 'global', reason: 'tooManyRequests'}]}})});
    } else {
     await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({email: body.email ?? firstEmail})});
    }
   });
   await page.route('**/api/**', route => route.fulfill({status: 404, contentType: 'application/json', body: JSON.stringify({code: 'not_found'})}));
   await page.clock.install();
   try {
    await page.goto(origin + '/#top');
    await expect(page.locator('html')).toHaveAttribute('lang', language, {timeout: 15000});
    const dialog = await openDialog(page);
    await dialog.locator('[data-action="forgot"]').click();
    await expect(dialog.locator('h3')).toHaveText(t.resetTitle);
    const submit = async email => {
     await dialog.locator('input[type="email"]').fill(email);
     await dialog.locator('.bx-auth-submit').click();
    };
    // 1. Firebase throttling -> explicit localized message, no false "sent".
    await submit(firstEmail);
    await expect(dialog.getByRole('status')).toHaveText(t.tooMany, {timeout: 10000});
    const throttleText = await dialog.getByRole('status').innerText();
    check(`M33-D01-${language}-reset-throttle-localized`, throttleText === t.tooMany && !throttleText.includes(t.resetSent) && !/\bFirebase\b|TOO_MANY/.test(throttleText), throttleText);
    if (language !== 'en') check(`M33-D01-${language}-reset-throttle-not-english`, throttleText !== authCopy.en.tooMany, throttleText);
    check(`M33-D01-${language}-reset-single-request`, oob.requests.length === 1 && oob.requests[0]?.requestType === 'PASSWORD_RESET', JSON.stringify(oob.requests));
    // Immediate resubmit during cooldown must not reach the network.
    await submit(firstEmail);
    await page.waitForTimeout(120);
    check(`M33-D01-${language}-reset-duplicate-during-cooldown-blocked`, oob.requests.length === 1 && (await dialog.getByRole('status').innerText()) === t.tooMany, `requests=${oob.requests.length}`);
    // Safe retry after cooldown succeeds.
    await page.clock.fastForward(61_000);
    await submit(firstEmail);
    await expect(dialog.getByRole('status')).toHaveText(t.resetSent, {timeout: 10000});
    check(`M33-D01-${language}-reset-success-after-cooldown`, oob.requests.length === 2 && oob.requests[1]?.requestType === 'PASSWORD_RESET', JSON.stringify(oob.requests));
    // 2. Unauthorized continue domain -> one request, distinct origin guidance,
    // cached origin and a safe retry without the continue URL after cooldown.
    await submit(secondEmail);
    await expect(dialog.getByRole('status')).toHaveText(t.emailOriginNotAuthorized, {timeout: 10000});
    const unauthorizedText = await dialog.getByRole('status').innerText();
    check(`M33-D01-${language}-reset-unauthorized-localized`, unauthorizedText === t.emailOriginNotAuthorized && !unauthorizedText.includes(t.resetSent) && unauthorizedText !== t.tooMany, unauthorizedText);
    check(`M33-D01-${language}-reset-unauthorized-single-request`, oob.requests.length === 3 && oob.requests[2]?.requestType === 'PASSWORD_RESET' && typeof oob.requests[2]?.continueUrl === 'string', JSON.stringify(oob.requests));
    await submit(secondEmail);
    await page.waitForTimeout(120);
    check(`M33-D01-${language}-reset-unauthorized-duplicate-blocked`, oob.requests.length === 3, `requests=${oob.requests.length}`);
    await page.clock.fastForward(61_000);
    await submit(secondEmail);
    await expect(dialog.getByRole('status')).toHaveText(t.resetSent, {timeout: 10000});
    check(`M33-D01-${language}-reset-unauthorized-retry-omits-continue-url`, oob.requests.length === 4 && oob.requests[3]?.requestType === 'PASSWORD_RESET' && oob.requests[3]?.continueUrl === null, JSON.stringify(oob.requests));
    check(`M33-D01-${language}-reset-no-errors`, errors.length === 0, errors.join(' | '));
    await shot(page, `m33-${language}-reset-after-cooldown`);
   } finally {
    await context.close().catch(() => {});
   }
  }
 }
 const passed = failures === 0;
 writeFileSync(reportPath, JSON.stringify({mode: 'LOCAL_AUTH_EMULATOR_BROWSER_REAL_AUTH_MODULE_SYNTHETIC_ACCOUNTS', languages, checks, failures, shots, passed}, null, 2));
 console.log(passed ? `\nMISSION 33 EMAIL DELIVERY REGRESSION PASSED (${checks.length} checks)` : `\n${failures} failing checks — see ${reportPath}`);
 process.exitCode = passed ? 0 : 1;
} catch (error) {
 writeFileSync(reportPath, JSON.stringify({mode: 'LOCAL_AUTH_EMULATOR_BROWSER_REAL_AUTH_MODULE_SYNTHETIC_ACCOUNTS', languages, checks, failures, passed: false, error: String(error?.stack ?? error)}, null, 2));
 console.error(error);
 process.exitCode = 1;
} finally {
 await browser?.close().catch(() => {});
 await vite.close().catch(() => {});
}
