// Public beta end to end, only on this machine: the real screens and the real
// server against the Firebase Auth emulator, with synthetic example.test
// accounts. The policy approval used here is synthetic and is passed in by this
// script; the build itself still carries none.
//   npm run test:mission34-public-beta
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
import {createRequestLimits} from '../engine/request-limits.js';
import {createEnrollmentPolicy, describeEnrollment} from '../engine/enrollment-policy.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {authCopy} from '../src/auth-copy.js';
import {publicBetaCopy} from '../src/public-beta-copy.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {rateLimitCopy} from '../src/rate-limit-copy.js';
import {legalCopy} from '../src/legal-copy.js';
import {legalLinkCopy} from '../src/legal-routes.js';
import {researchStatusCopy} from '../src/research-status.js';

const projectId = 'demo-bursyar', apiKey = 'demo-api-key';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
assert.ok(authHost, 'run inside the Auth emulator');
const emulatorUrl = `http://${authHost}`;
Object.assign(process.env, {VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: emulatorUrl});
const outDir = 'verification/artifacts/mission34';
mkdirSync(outDir, {recursive: true});
const adminAuth = getAuth(initializeApp({projectId}, 'bursyar-mission34'));
const post = async (path, body) => { const response = await fetch(`${emulatorUrl}/identitytoolkit.googleapis.com/v1/${path}?key=${apiKey}`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}); return {status: response.status, body: await response.json()}; };
const oob = async (email, type) => (((await (await fetch(`${emulatorUrl}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes) ?? []).filter(code => code.email === email && code.requestType === type).at(-1)?.oobCode;
const applyCode = async oobCode => assert.equal((await post('accounts:update', {oobCode})).status, 200);

const directory = mkdtempSync(join(tmpdir(), 'bursyar-m34-browser-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const legal = {approved: true, version: 'synthetic-1.0', approvedBy: 'Synthetic Test Approver', approvedAt: '2026-01-01'};
const beta = createEnrollmentPolicy({BURSYAR_ENROLLMENT_MODE: 'public_beta', BURSYAR_PUBLIC_BETA_POLICY_VERSION: legal.version}, {legal});
const closed = createEnrollmentPolicy({});
assert.equal(beta.mode, 'public_beta'); assert.equal(closed.mode, 'closed_pilot');
const catalog = createScholarshipCatalog(defaultCatalog, {now: () => Date.parse('2026-12-24T12:00:00Z')});
const servers = [];
async function start(pilotEnrollment, limits = createRequestLimits()) {
 const server = createInferenceServer({projectId, origin: url, documents, pilotEnrollment, catalog, limits, capabilities: {enrollment: describeEnrollment(pilotEnrollment)}, quota: {reserve() { throw Error('no inference'); }}, infer: async () => { throw Error('no model'); }, verify: token => adminAuth.verifyIdToken(token, true), diagnose() {}});
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 servers.push(server);
 return `http://127.0.0.1:${server.address().port}`;
}
const betaUrl = await start(beta), closedUrl = await start(closed);
let apiUrl = betaUrl, browser, checks = 0, axeScans = 0, requests = [];
const ok = (condition, message) => { assert.ok(condition, message); checks++; };
const is = (actual, expected, message) => { assert.deepEqual(actual, expected, message); checks++; };
const call = (base, token, path, method = 'GET', body) => fetch(base + path, {method, headers: {...(token ? {authorization: `Bearer ${token}`} : {}), 'content-type': 'application/json'}, ...(body ? {body: JSON.stringify(body)} : {})});

async function newPage(language, viewport) {
 const context = await browser.newContext({viewport, deviceScaleFactor: 1});
 await context.addInitScript(value => { try { if (!localStorage.getItem('bursyar-language')) localStorage.setItem('bursyar-language', value); } catch {} }, language);
 const page = await context.newPage(), errors = []; page.setDefaultTimeout(15000);
 page.on('pageerror', error => errors.push(error.message));
 const forward = async route => {
  const request = route.request(), path = new URL(request.url()).pathname;
  if (path === '/api/analyze') throw Error('inference forbidden');
  requests.push(`${request.method()} ${path}`);
  const response = await fetch(apiUrl + path, {method: request.method(), headers: {...(request.headers().authorization ? {authorization: request.headers().authorization} : {}), origin: url, 'content-type': 'application/json'}, body: request.postData() ?? undefined});
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', headers: response.headers.get('retry-after') ? {'retry-after': response.headers.get('retry-after')} : {}, body: await response.text()});
 };
 await page.route('**/api/**', forward);
 await page.route('**/health', forward);
 return {page, context, errors};
}
const viewports = {narrow: {width: 320, height: 640}, phone: {width: 390, height: 844}, desktop: {width: 1280, height: 900}};
const shot = (page, name) => page.screenshot({path: `${outDir}/${name}.png`});
async function axe(page, label, include) {
 const result = await new AxeBuilder({page}).include(include).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
 assert.deepEqual(result.violations.map(v => `${v.id}:${v.nodes.map(n => n.target).join(',')}`), [], `axe ${label}`);
 axeScans++;
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
 browser = await chromium.launch({args: ['--no-sandbox']});

 // ---------- The server, without a browser ----------
 const signUp = async (email, verified = true) => { const made = await post('accounts:signUp', {email, password: 'synthetic long phrase 34', returnSecureToken: true}); assert.equal(made.status, 200); if (verified) await adminAuth.updateUser(made.body.localId, {emailVerified: true}); return {uid: made.body.localId, token: async () => (await post('accounts:signInWithPassword', {email, password: 'synthetic long phrase 34', returnSecureToken: true})).body.idToken}; };
 const first = await signUp('first@example.test'), second = await signUp('second@example.test'), raw = await signUp('raw@example.test', false);
 const [a, b, u] = [await first.token(), await second.token(), await raw.token()];
 is((await (await call(betaUrl, null, '/health')).json()).capabilities.enrollment, {mode: 'public_beta', reason: 'configured', configurationValid: true}, 'health names the mode');
 is((await (await call(betaUrl, a, '/api/me')).json()).enrolled, true, 'a verified account without a claim is let in');
 is((await adminAuth.getUser(first.uid)).customClaims ?? {}, {}, 'no custom claim was granted');
 is((await call(betaUrl, u, '/api/profile')).status, 403, 'an unverified account is refused');
 for (const token of [null, 'not-a-token', a.split('.')[0]]) is((await call(betaUrl, token, '/api/profile')).status, 401, 'a missing or malformed token is refused');
 is((await call(closedUrl, a, '/api/profile')).status, 403, 'the closed pilot refuses the same account');
 const made = await (await call(betaUrl, a, '/api/documents', 'POST', {mime: 'text/plain', consent: true, text: 'SYNTHETIC ONLY\nDegree: bachelor'})).json();
 is((await call(betaUrl, b, `/api/documents/${made.id}`)).status, 404, 'another account cannot read the record');
 is((await call(betaUrl, b, `/api/documents/${made.id}`, 'DELETE')).status, 404, 'another account cannot delete the record');
 is((await (await call(betaUrl, b, '/api/documents')).json()).length, 0, 'another account does not see the record');
 is((await call(betaUrl, b, '/api/erase', 'DELETE')).status, 200, 'deletion works');
 is((await call(betaUrl, a, `/api/documents/${made.id}`)).status, 200, 'deleting one account leaves the other alone');
 await adminAuth.updateUser(second.uid, {disabled: true});
 is((await call(betaUrl, b, '/api/profile')).status, 401, 'a disabled account is refused at once');
 await adminAuth.updateUser(second.uid, {disabled: false}); await adminAuth.revokeRefreshTokens(second.uid);
 // Back to the pilot: refused, nothing lost, and the data is there on return.
 is((await call(closedUrl, a, `/api/documents/${made.id}`)).status, 403, 'closing the beta closes private records');
 is((await call(betaUrl, a, `/api/documents/${made.id}`)).status, 200, 'the record survived the closure');
 const strict = await start(beta, createRequestLimits({BURSYAR_LIMIT_USER_PER_MINUTE: '30', BURSYAR_LIMIT_WRITES_PER_MINUTE: '10', BURSYAR_LIMIT_ASSESSMENTS_PER_MINUTE: '10', BURSYAR_LIMIT_HEAVY_PER_MINUTE: '5'}));
 const burst = []; for (let i = 0; i < 60; i++) burst.push(await call(strict, a, '/api/profile'));
 const refused = burst.find(response => response.status === 429);
 ok(refused && burst[0].status === 200, 'a burst is limited after normal use');
 const reply = await refused.json(); is([reply.code, Number(refused.headers.get('retry-after')) >= 1], ['rate_limited', true], 'the refusal says when to retry');
 is((await call(strict, await second.token(), '/api/profile')).status, 200, 'one account being limited does not affect another');

 // MISSION34_LANGUAGES=en runs one language while working on this script.
 for (const language of (process.env.MISSION34_LANGUAGES ?? 'en,fa,ps').split(',')) {
  apiUrl = betaUrl;
  const t = authCopy[language], bt = publicBetaCopy[language], email = `beta.${language}@example.test`;
  // ---------- Policy pages ----------
  for (const [name, viewport] of Object.entries(viewports)) {
   const {page, context, errors} = await newPage(language, viewport);
   for (const which of ['privacy', 'terms']) {
    await page.goto(`${url}/#/${which}`);
    const root = page.locator('#legal');
    await expect(root.locator('h1')).toHaveText(legalCopy[language][which].title);
    await expect(root.locator('.legal-draft')).toContainText(legalCopy[language].draftTitle);
    is(await page.evaluate(() => document.documentElement.dir), language === 'en' ? 'ltr' : 'rtl', `${language} direction`);
    ok(await overflow(page) <= 0, `${language}/${name} ${which} does not scroll sideways`);
    await axe(page, `${language}/${name} ${which}`, '#legal');
    if (which === 'privacy') await shot(page, `${language}-${name}-privacy`);
   }
   await page.goto(`${url}/#top`);
   const footer = page.locator('footer a[href="#/privacy"]');
   await expect(footer).toHaveText(`${legalLinkCopy[language].privacy} (${legalLinkCopy[language].draft})`);
   await footer.focus(); await page.keyboard.press('Enter');
   await expect(page.locator('#legal h1')).toBeFocused();
   ok(await overflow(page) <= 0, `${language}/${name} footer route`);
   is(errors, [], `${language}/${name} no page errors`);
   await context.close();
  }

  // ---------- Register, verify, use, without any claim ----------
  const {page, context, errors} = await newPage(language, viewports.phone);
  await page.goto(`${url}/#top`);
  await page.locator('.site details.account > summary').click();
  const dialog = page.locator('.site details.account .account-dialog');
  await dialog.locator('[data-mode="create"]').click();
  await expect(dialog.locator('.bx-auth-hint', {hasText: bt.registration})).toBeVisible({timeout: 15000});
  await expect(dialog.locator('.bx-auth-legal a')).toHaveCount(2);
  await axe(page, `${language} registration`, '.site .account-dialog');
  await dialog.locator('.bx-auth-legal').scrollIntoViewIfNeeded();
  await shot(page, `${language}-phone-registration`);
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[autocomplete="new-password"]').fill(`long pass phrase ${language} 2027`);
  await dialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard .dashboard-access[data-access-state="unverified"]')).toContainText(bt.dashboard.accessUnverifiedBody, {timeout: 20000});
  await shot(page, `${language}-phone-unverified`);
  await applyCode(await oob(email, 'VERIFY_EMAIL'));
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  await page.locator('#account-controls [data-action="check-verification"]').click();
  await expect(page.locator('#student-dashboard .dashboard-steps')).toBeVisible({timeout: 20000});
  const user = await adminAuth.getUserByEmail(email);
  is(user.customClaims ?? {}, {}, `${language}: private tools opened without a claim`);
  await shot(page, `${language}-phone-beta-dashboard`);

  // How many requests one full page load makes, against the default limits.
  requests = []; await page.reload();
  await expect(page.locator('#student-dashboard .dashboard-steps')).toBeVisible({timeout: 20000});
  await page.waitForLoadState('networkidle');
  if (language === 'en') console.log(`requests in one dashboard load: ${requests.length} (${[...new Set(requests)].join(', ')})`);
  ok(requests.length < createRequestLimits().userPerMinute / 8, `${language}: a page load stays far below the limit (${requests.length})`);

  // Account settings carry the policy links, and the keyboard reaches them.
  await page.goto(`${url}/#dashboard/account`);
  const links = page.locator('#student-dashboard .dashboard-legal');
  await expect(links.locator('a')).toHaveCount(2, {timeout: 15000});
  await axe(page, `${language} settings links`, '#student-dashboard .dashboard-legal');
  await links.locator('a').first().focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#legal h1')).toBeVisible();
  await expect(page.locator('#legal h1')).toBeFocused();
  await expect(page.locator('#student-dashboard')).toBeHidden();
  await page.goBack();
  await expect(page.locator('#student-dashboard')).toBeVisible();

  // Rate-limit wording is the student's own language and keeps the page usable.
  await page.route('**/api/export', route => route.fulfill({status: 429, contentType: 'application/json', headers: {'retry-after': '3'}, body: JSON.stringify({error: 'Too many requests; retry later', code: 'rate_limited', retryAfterSeconds: 3})}));
  await page.locator('#student-dashboard .privacy-block button').first().click();
  await expect(page.locator('#student-dashboard .dashboard-panel')).toContainText(rateLimitCopy[language], {timeout: 15000});

  // Closed listings are shown as history in the assessment and the library.
  await page.goto(`${url}/#dashboard/assessments`);
  await page.locator('.local-workflow').evaluate(el => { el.open = true; });
  await expect(page.locator('#local-history')).toBeVisible({timeout: 15000});
  await page.locator('#local-history > summary').click();
  await expect(page.locator('#local-history li[data-reason="opportunity_closed"]').first()).toContainText(researchStatusCopy[language].opportunityClosed);
  await expect(page.locator('#local-history li[data-reason="evidence_review_due"]').first()).toContainText(researchStatusCopy[language].evidenceDue);
  await axe(page, `${language} history`, '#local-history');
  await page.locator('#local-history').scrollIntoViewIfNeeded();
  await shot(page, `${language}-phone-history`);
  await page.goto(`${url}/#/find`);
  await page.locator('#resources').evaluate(el => { el.open = true; el.scrollIntoView(); });
  await expect(page.locator('.research-round-closed').first()).toHaveText(researchStatusCopy[language].roundClosed, {timeout: 15000});
  const order = await page.locator('.research-card').evaluateAll(cards => cards.map(card => !!card.querySelector('.research-round-closed')));
  ok(order.indexOf(true) > order.lastIndexOf(false), `${language}: closed rounds come last`);
  await axe(page, `${language} library`, '#research-explorer-mount');
  await page.locator('.research-round-closed').first().scrollIntoViewIfNeeded();
  await shot(page, `${language}-phone-closed-round`);

  // The owner closes the beta: same browser, same session, pilot wording again.
  apiUrl = closedUrl;
  await page.goto(`${url}/#dashboard`); await page.reload();
  await expect(page.locator('#student-dashboard .dashboard-access')).toContainText(dashboardCopy[language].accessNotEnrolledBody, {timeout: 20000});
  await shot(page, `${language}-phone-closed-again`);
  is(errors, [], `${language}: no page errors`);
  await context.close();
  is((await adminAuth.getUserByEmail(email)).customClaims ?? {}, {}, `${language}: still no claim`);
 }
 console.log(`Mission 34 public beta: ${checks} checks, ${axeScans} axe scans, 0 violations`);
} finally {
 await browser?.close();
 for (const server of servers) { server.close(); server.closeAllConnections(); }
 await vite.close(); documents.close(); rmSync(directory, {recursive: true, force: true});
}
process.exit(0);
