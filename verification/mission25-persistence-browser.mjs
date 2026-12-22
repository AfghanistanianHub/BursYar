// Mission 25 browser-process close/reopen persistence test. Uses the real
// Firebase Auth emulator, real BursYar frontend/API and a persistent SQLite
// DocumentStore. A persistent Chromium profile signs in with "Keep me signed
// in", saves reviewed document facts, profile, a saved scholarship, a plan and
// a completed task, then closes the whole browser process and restarts the API
// process on the same database before reopening the profile.
// Run inside the Auth emulator:
//   npm run test:mission25-persistence
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {createSourceFetcher} from '../engine/source-fetch.js';
import {localProgram} from './fixtures/local-program.mjs';
import {dashboardCopy} from '../src/dashboard-copy.js';

const projectId = 'demo-bursyar';
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, 'run inside the Auth emulator (npm run test:mission25-persistence)');
const apiKey = 'demo-api-key';
Object.assign(process.env, {VITE_FIREBASE_API_KEY: apiKey, VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: authHost, VITE_FIREBASE_AUTH_EMULATOR: `http://${authHost}`});
const adminAuth = getAuth(initializeApp({projectId}, 'bursyar-mission25-persistence'));
const reportPath = process.env.MISSION25_PERSISTENCE_REPORT ?? 'verification/artifacts/m25-persistence.json';
mkdirSync(join(reportPath, '..'), {recursive: true});

const directory = mkdtempSync(join(tmpdir(), 'bursyar-m25-persistence-'));
const dbPath = join(directory, 'documents.db');
const profileDir = join(directory, 'browser-profile');
let documents = new DocumentStore(dbPath);
const vite = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const sources = createSourceFetcher({
  resolve: async () => [{address: '93.184.216.34', family: 4}],
  transport: async () => ({body: '<main><h1>SYNTHETIC PERSISTENCE FIXTURE</h1></main>'})
});
const startApi = async () => {
  const server = createInferenceServer({
    projectId, origin: url, documents, sources,
    catalog: createScholarshipCatalog([localProgram]),
    quota: {reserve() { throw Error('Inference forbidden in Mission 25 persistence'); }},
    infer: async () => { throw Error('Inference forbidden in Mission 25 persistence'); },
    verify: token => adminAuth.verifyIdToken(token, true),
    diagnose() {}
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {server, url: `http://127.0.0.1:${server.address().port}`};
};
let apiState = await startApi();
let apiUrl = apiState.url;
const steps = [];
const consoleErrors = [];
const record = (step, status, detail) => steps.push({step, status, detail});
const ok = async (step, fn) => {
  try {
    const detail = await fn();
    record(step, 'pass', detail ?? '');
    console.log(`PASS ${step}${detail ? ` — ${String(detail).slice(0, 150)}` : ''}`);
  } catch (error) {
    record(step, 'fail', String(error?.message ?? error).slice(0, 600));
    console.error(`FAIL ${step} — ${error?.message ?? error}`);
    throw error;
  }
};
const openDialog = async page => {
  const dialog = page.locator('.site details.account .account-dialog');
  if (!(await dialog.isVisible())) await page.locator('.site details.account > summary').click();
  await expect(dialog).toBeVisible({timeout: 15000});
  return dialog;
};
const authFetch = async (page, path, options = {}) => page.evaluate(async ({path, options}) => {
  const {getInferenceToken} = await import('/src/auth.js');
  const token = await getInferenceToken();
  const response = await fetch(path, {...options, headers: {authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(options.headers ?? {})}});
  const text = await response.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = text; }
  return {status: response.status, body};
}, {path, options});
const wirePage = async page => {
  page.on('pageerror', error => consoleErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) consoleErrors.push(message.text()); });
  await page.route('**/api/**', async route => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/analyze') throw Error('inference forbidden');
    const headers = {authorization: request.headers().authorization ?? '', origin: url, 'content-type': request.headers()['content-type'] ?? 'application/json'};
    const response = await fetch(apiUrl + pathname, {method: request.method(), headers, ...(['POST', 'PUT', 'DELETE'].includes(request.method()) ? {body: request.postData()} : {})});
    await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()});
  });
  return page;
};

let context;
let exitError = null;
try {
  const email = 'student.persistence@example.test';
  const password = 'long pass phrase persistence 2027';
  const account = await adminAuth.createUser({email, password, emailVerified: true});
  await adminAuth.setCustomUserClaims(account.uid, {bursyarDemo: true});

  context = await chromium.launchPersistentContext(profileDir, {headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'], viewport: {width: 1280, height: 900}});
  let page = await wirePage(context.pages()[0] ?? await context.newPage());

  let documentId;
  let savedScholarshipId;
  let taskId;

  await ok('01-sign-in-with-keep-signed-in', async () => {
    await page.goto(url + '/#top');
    await expect(page.locator('.site')).toBeVisible({timeout: 15000});
    const dialog = await openDialog(page);
    await expect(dialog.locator('input[type="email"]')).toBeVisible({timeout: 15000});
    const keep = dialog.locator('input[type="checkbox"]');
    if (!(await keep.isChecked())) await keep.check();
    await dialog.locator('input[type="email"]').fill(email);
    await dialog.locator('input[autocomplete="current-password"]').fill(password);
    await dialog.locator('.bx-auth-submit').click();
    await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 25000});
    assert.equal(await page.evaluate(() => localStorage.getItem('bursyar:keep-signed-in')), 'true');
    return `signed in as verified synthetic account (uid=${account.uid.slice(0, 8)}…); keep-signed-in opt-in stored`;
  });

  await ok('02-review-and-accept-document-facts', async () => {
    await page.evaluate(() => { location.hash = '#top'; });
    await page.waitForSelector('.site', {state: 'visible', timeout: 15000});
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form = page.locator('#documents > form');
    await expect(form).toBeVisible({timeout: 15000});
    await expect(form.locator('button[type=submit]')).toBeEnabled({timeout: 20000});
    await page.locator('.document-paste summary').click();
    await page.locator('.document-paste textarea').fill('SYNTHETIC PERSISTENCE ONLY\nDegree: bachelor\nGPA: 3.4/4');
    if (!(await page.locator('#document-consent').isChecked())) await page.locator('#document-consent').check();
    await page.locator('#documents > form button[type=submit]').click();
    await expect(page.locator('#documents .document-claim')).toHaveCount(2, {timeout: 20000});
    for (const select of await page.locator('#documents .document-claim select').all()) await select.selectOption('accept');
    await page.locator('#documents form:has(.document-claim) button[type=submit]').click();
    await expect(page.locator('#documents .document-claim')).toHaveCount(0, {timeout: 20000});
    const list = await authFetch(page, '/api/documents');
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    documentId = list.body[0].id;
    const doc = await authFetch(page, `/api/documents/${documentId}`);
    assert.equal(doc.status, 200);
    assert.match(doc.body.text, /SYNTHETIC PERSISTENCE ONLY/);
    const profile = await authFetch(page, '/api/profile');
    assert.equal(profile.body.degree?.value, 'bachelor');
    assert.equal(profile.body.gpa?.value?.gpa, 3.4);
    return `TXT document ${documentId.slice(0, 8)}… reviewed; degree and GPA accepted as unverified document facts`;
  });

  await ok('03-save-student-profile', async () => {
    await expect(page.locator('#profile-form')).toBeVisible({timeout: 15000});
    await page.locator('#profile-targetDegree').selectOption('master');
    if (!(await page.locator('#profile-form input[type=checkbox]').isChecked())) await page.locator('#profile-form input[type=checkbox]').check();
    await page.locator('#profile-form button[type=submit]').click();
    await expect(page.locator('#profile [role=status]')).toHaveText(/saved/i, {timeout: 15000});
    const profile = await authFetch(page, '/api/profile');
    assert.equal(profile.body.targetDegree?.value ?? profile.body.targetDegree, 'master');
    return 'profile targetDegree=master saved with review consent';
  });

  await ok('04-save-scholarship-sync-plan-and-task', async () => {
    await page.evaluate(() => { location.hash = '#resources'; });
    await page.waitForSelector('#tools', {state: 'visible', timeout: 15000});
    if (!(await page.locator('details.resources').evaluate(element => element.open))) await page.locator('details.resources > summary').click();
    const saveButton = page.locator('[data-research-save]').first();
    await saveButton.waitFor({state: 'visible', timeout: 15000});
    if ((await saveButton.getAttribute('aria-pressed')) !== 'true') await saveButton.click();
    await expect(saveButton).toHaveAttribute('aria-pressed', 'true', {timeout: 10000});
    savedScholarshipId = await saveButton.getAttribute('data-research-save');
    assert.ok(savedScholarshipId);
    await page.locator('#dashboard-entry').click();
    const dashboard = page.locator('#student-dashboard');
    await expect(dashboard).toBeVisible({timeout: 15000});
    // Visit assessments first: this mounts the plan section, which resolves the
    // shared account identity before the saved view renders its sync control.
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
    await expect(dashboard.locator('#local-program')).toBeAttached({timeout: 15000});
    if ((await dashboard.locator('.dashboard-plan-card').count()) === 0) {
      const load = dashboard.getByRole('button', {name: 'Load reviewed scholarships'});
      if (await load.isVisible()) await load.click();
      await expect.poll(async () => dashboard.locator('#local-program option').count(), {timeout: 15000}).toBeGreaterThan(0);
      const values = await dashboard.locator('#local-program option').evaluateAll(options => options.map(option => option.value));
      const chosen = values.includes('synthetic-local-test') ? 'synthetic-local-test' : values.find(value => value);
      assert.ok(chosen, `no reviewed program option: ${JSON.stringify(values)}`);
      await dashboard.locator('#local-program').selectOption(chosen);
      await dashboard.getByRole('button', {name: 'Assess saved profile'}).click();
      await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(1, {timeout: 20000});
    }
    const card = dashboard.locator('.dashboard-plan-card').first();
    await expect(card).toBeVisible({timeout: 15000});
    const nameField = card.locator('.dashboard-plan-task-form input[type=text]').first();
    await nameField.fill('Persistent task');
    await card.locator('.dashboard-plan-task-form .dashboard-plan-recheck').click();
    const task = card.locator('.dashboard-plan-task').filter({hasText: 'Persistent task'});
    await expect(task).toHaveCount(1, {timeout: 15000});
    taskId = await task.getAttribute('data-task-id');
    assert.ok(taskId);
    if ((await task.getAttribute('data-state')) !== 'done') await task.locator('.dashboard-plan-task-toggle').click();
    await expect(task.locator('.dashboard-plan-task-state')).toHaveText(dashboardCopy.en.planTaskStateDone, {timeout: 10000});
    await expect(task).toHaveAttribute('data-state', 'done');
    await dashboard.getByRole('button', {name: dashboardCopy.en.planSyncNow}).click();
    await expect(dashboard.locator('.dashboard-plan-status')).toHaveText(dashboardCopy.en.planSyncDone, {timeout: 15000});
    const plans = documents.listPlans(account.uid);
    const savedTask = plans.flatMap(plan => plan.record?.tasks ?? []).find(entry => entry.id === taskId);
    assert.equal(savedTask?.state, 'done');

    await dashboard.locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
    await expect(dashboard.locator('.dashboard-saved-list li').first()).toBeVisible({timeout: 15000});
    const syncSaved = dashboard.locator('[data-saved-sync]');
    await expect(syncSaved).toBeVisible({timeout: 15000});
    await syncSaved.click();
    await expect.poll(async () => {
      const saved = await authFetch(page, '/api/saved-scholarships');
      return saved.status === 200 && saved.body.ids?.includes(savedScholarshipId);
    }, {timeout: 15000}).toBe(true);
    const synced = await authFetch(page, '/api/saved-scholarships');
    assert.ok(synced.body.ids.includes(savedScholarshipId));
    return `saved scholarship ${savedScholarshipId} synced; plan task "${savedTask.title}" completed (${savedTask.state}) and persisted`;
  });

  await ok('05-confirm-pre-close-account-state', async () => {
    const profile = await authFetch(page, '/api/profile');
    assert.equal(profile.body.targetDegree?.value ?? profile.body.targetDegree, 'master');
    assert.equal(profile.body.gpa?.value?.gpa, 3.4);
    const docs = await authFetch(page, '/api/documents');
    assert.ok(docs.body.some(doc => doc.id === documentId));
    const saved = await authFetch(page, '/api/saved-scholarships');
    assert.ok(saved.body.ids.includes(savedScholarshipId));
    return 'profile, document, saved scholarship and plan task visible through the authenticated API';
  });

  // Close the complete browser process; keep the profile directory on disk.
  await context.close();
  context = null;
  await new Promise(resolve => setTimeout(resolve, 500));

  // Restart the backend process from the same on-disk review database.
  await new Promise(resolve => apiState.server.close(resolve));
  documents.close();
  documents = new DocumentStore(dbPath);
  apiState = await startApi();
  apiUrl = apiState.url;

  context = await chromium.launchPersistentContext(profileDir, {headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'], viewport: {width: 1280, height: 900}});
  page = await wirePage(context.pages()[0] ?? await context.newPage());

  await ok('06-reopen-browser-process-restores-session', async () => {
    await page.goto(url + '/#top');
    await expect(page.locator('.site')).toBeVisible({timeout: 15000});
    await expect(page.locator('#student-dashboard')).toBeVisible({timeout: 30000});
    return 'browser process reopened with the same profile; keep-signed-in session restored without typing credentials';
  });

  await ok('07-restarted-backend-preserves-account-data', async () => {
    const profile = await authFetch(page, '/api/profile');
    assert.equal(profile.body.targetDegree?.value ?? profile.body.targetDegree, 'master');
    assert.equal(profile.body.gpa?.value?.gpa, 3.4);
    const docs = await authFetch(page, '/api/documents');
    assert.ok(docs.body.some(doc => doc.id === documentId));
    const doc = await authFetch(page, `/api/documents/${documentId}`);
    assert.equal(doc.status, 200);
    assert.match(doc.body.text, /SYNTHETIC PERSISTENCE ONLY/);
    const saved = await authFetch(page, '/api/saved-scholarships');
    assert.ok(saved.body.ids.includes(savedScholarshipId));
    const plans = documents.listPlans(account.uid);
    const savedTask = plans.flatMap(plan => plan.record?.tasks ?? []).find(entry => entry.id === taskId);
    assert.equal(savedTask?.state, 'done');
    return 'new API process + new DocumentStore opened from the same SQLite file; profile, document text, saved scholarship and completed task preserved';
  });

  await ok('08-reopened-ui-shows-persisted-dashboard-data', async () => {
    const dashboard = page.locator('#student-dashboard');
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
    await expect(dashboard.locator('.dashboard-plan-card').first()).toBeVisible({timeout: 20000});
    const task = dashboard.locator('.dashboard-plan-task').filter({hasText: 'Persistent task'});
    await expect(task).toHaveAttribute('data-state', 'done', {timeout: 20000});
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
    await expect(dashboard.locator('.dashboard-saved-list li').first()).toBeVisible({timeout: 15000});
    const savedItems = await dashboard.locator('.dashboard-saved-list li').count();
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/documents"]').click();
    await expect(dashboard.locator('#documents')).toBeVisible({timeout: 15000});
    await expect.poll(async () => dashboard.locator(`#documents > fieldset select option[value="${documentId}"]`).count(), {timeout: 20000}).toBeGreaterThan(0);
    await dashboard.locator('#documents > fieldset select').selectOption(documentId);
    await dashboard.locator('#documents [data-action="open-document"]').click();
    await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy', 'true', {timeout: 20000});
    await expect(dashboard.locator('#documents .document-source')).toContainText('SYNTHETIC PERSISTENCE ONLY', {timeout: 15000});
    return `dashboard shows completed task \"Persistent task\", ${savedItems} saved scholarship item(s) and the reviewed document text after browser-process reopen`;
  });

  await ok('09-no-console-errors', async () => {
    assert.deepEqual(consoleErrors, []);
    return '0 page/console errors across close and reopen';
  });
} catch (error) {
  exitError = error;
  if (!steps.some(step => step.status === 'fail')) record('result', 'fail', String(error?.stack ?? error).slice(0, 1500));
} finally {
  writeFileSync(reportPath, JSON.stringify({
    mode: 'LOCAL_REAL_AUTH_EMULATOR_REAL_ENGINE_PERSISTENT_SQLITE_PERSISTENT_BROWSER_PROFILE_SYNTHETIC_DATA',
    hostedPreviewTested: false,
    generatedAt: new Date().toISOString(),
    checks: steps,
    consoleErrors,
    passed: !exitError && steps.every(step => step.status === 'pass')
  }, null, 2));
  await context?.close().catch(() => {});
  await new Promise(resolve => apiState.server.close(resolve)).catch(() => {});
  documents.close();
  await vite.close().catch(() => {});
  rmSync(directory, {recursive: true, force: true});
}
if (exitError) process.exit(1);
console.log('MISSION 25 BROWSER-PROCESS PERSISTENCE PASSED');
