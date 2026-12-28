// Student-owned plan tasks in the real saved-plan interface (BY-JOURNEY-004).
//
// Mocked: Firebase sign-in only (a fixed synthetic uid). Real: the dashboard UI,
// the reviewed catalog, the local plan store and outbox, and the actual
// /api/plans routes backed by a DocumentStore. No inference or paid service.
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {dashboardCopy} from '../src/dashboard-copy.js';

const outDir = process.env.PLAN_TASKS_EVIDENCE || 'verification/artifacts/claude-checkpoint/plan-tasks';
mkdirSync(outDir, {recursive: true});
const server = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'bursyar-plan-tasks-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin: url, documents,
  catalog: createScholarshipCatalog(defaultCatalog, {now: () => Date.now()}),
  quota: {reserve() { throw Error('Inference forbidden in plan task verification'); }},
  infer: async () => { throw Error('Inference forbidden in plan task verification'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});

const COMBOS = [];
for (const language of ['en', 'fa', 'ps']) for (const [name, width, height] of [['desktop', 1280, 900], ['mobile', 390, 844]]) COMBOS.push({language, name, width, height});
const report = [];
let browser;
try {
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const apiUrl = `http://127.0.0.1:${api.address().port}`;
  browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.CHROMIUM_PATH || undefined});
  for (const combo of COMBOS) {
    const student = `plan-tasks-${combo.language}-${combo.name}`;
    // The reviewed Oxford exclusions stay unknown until the profile states them.
    documents.updateProfile(student, {consent: true, values: {degree: 'master'}});
    const t = dashboardCopy[combo.language];
    const authMock = `
      let user = null; const observers = new Set();
      function update(next){user = next;for(const observer of observers)observer(user);}
      export async function onAuthChange(observer){observers.add(observer);observer(user);return ()=>observers.delete(observer);}
      export async function signIn(){update({uid:${JSON.stringify(student)}});}
      export async function signOut(){update(null);}
      export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
      export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
      export function keepSignedIn(){return false;}
      export function setKeepSignedIn(){}
    `;
    const proxy = async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/analyze') throw Error('Inference forbidden');
      const response = await fetch(apiUrl + path, {
        method: request.method(),
        headers: {authorization: request.headers().authorization, origin: url, 'content-type': 'application/json'},
        body: request.postData() ?? undefined
      });
      await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
    };
    const errors = [];
    const open = async (context) => {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
      await page.route('**/api/**', proxy);
      return page;
    };
    const signIn = async page => {
      await page.goto(url + '/#dashboard/assessments');
      await expect(page.locator('#top')).toBeVisible();
      if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
      await page.locator('#account-controls button.bx-auth-primary').first().click();
      await expect(page.locator('#student-dashboard #dashboard-plan-title')).toBeVisible();
    };
    const setLanguage = async (page, language) => {
      await page.locator('#student-dashboard #dashboard-language').selectOption(language);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
    };

    const context = await browser.newContext({viewport: {width: combo.width, height: combo.height}});
    const page = await open(context);
    await signIn(page);
    const dashboard = page.locator('#student-dashboard');

    // Create the plan with the English interface, then work in the target language.
    await dashboard.getByRole('button', {name: 'Load reviewed scholarships'}).click();
    await dashboard.locator('#local-program').selectOption('oxford-clarendon-exclusions');
    await dashboard.getByRole('button', {name: 'Assess saved profile'}).click();
    await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(1);
    if (combo.language !== 'en') await setLanguage(page, combo.language);
    const card = dashboard.locator('.dashboard-plan-card');
    const tags = () => card.locator('.dashboard-plan-tags .dashboard-tag').allInnerTexts();
    const generatedActions = () => card.locator('.dashboard-plan-barriers > li').count();
    const statusesBefore = await tags();
    const actionsBefore = await generatedActions();
    await expect(card.locator('.dashboard-plan-tasks')).toBeVisible();
    await expect(card.locator('.dashboard-plan-tasks')).toContainText(t.planTaskEmpty);

    // Error state, keyboard only: an empty name is refused and focus stays on the field.
    const nameField = card.locator('.dashboard-plan-task-form input[type=text]').first();
    const noteField = card.locator('.dashboard-plan-task-form input[type=text]').nth(1);
    await nameField.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'dashboard-plan-recheck');
    await page.keyboard.press('Enter');
    await expect(card.locator('.dashboard-plan-task-form [role=alert]')).toHaveText(t.planTaskNameRequired);
    assert.equal(await page.evaluate(() => document.activeElement?.id), await nameField.getAttribute('id'));

    // Add "Portfolio PDF" with its progress note using only the keyboard.
    await page.keyboard.type('Portfolio PDF');
    await page.keyboard.press('Tab');
    await page.keyboard.type('8 of 12 pages drafted');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const portfolio = card.locator('.dashboard-plan-task').filter({hasText: 'Portfolio PDF'});
    await expect(portfolio).toHaveCount(1);
    await expect(portfolio.locator('.dashboard-plan-task-note')).toHaveText('8 of 12 pages drafted');
    await expect(portfolio.locator('.dashboard-plan-task-state')).toHaveText(t.planTaskStateOpen);
    assert.equal(await page.evaluate(() => document.activeElement?.id.startsWith('plan-task-new-')), true, 'focus returns to the add form');

    // Mark it in progress through the edit disclosure, by keyboard.
    await portfolio.locator('summary').focus();
    await page.keyboard.press('Enter');
    await portfolio.locator('select').selectOption('in_progress');
    await portfolio.getByRole('button', {name: t.planTaskSave}).focus();
    await page.keyboard.press('Enter');
    await expect(portfolio.locator('.dashboard-plan-task-state')).toHaveText(t.planTaskStateProgress);
    await expect(portfolio.locator('.dashboard-plan-task-note')).toHaveText('8 of 12 pages drafted');
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.taskKey?.endsWith(':toggle')), true, 'focus returns to the task');

    // "Housing research", then done with the quick control.
    await nameField.fill('Housing research');
    await card.locator('.dashboard-plan-task-form .dashboard-plan-recheck').click();
    const housing = card.locator('.dashboard-plan-task').filter({hasText: 'Housing research'});
    await expect(housing).toHaveCount(1);
    await housing.locator('.dashboard-plan-task-toggle').click();
    await expect(housing.locator('.dashboard-plan-task-state')).toHaveText(t.planTaskStateDone);
    await expect(housing.locator('.dashboard-plan-task-toggle')).toHaveText(t.planTaskMarkOpen);
    const ids = await card.locator('.dashboard-plan-task').evaluateAll(nodes => nodes.map(node => node.dataset.taskId));
    assert.equal(ids.length, 2);
    assert.ok(ids.every(id => /^task-/.test(id) && !id.includes(':')), 'stable task ids, distinct from generated steps');

    // Editing or completing a task changes no assessment status or generated action.
    assert.deepEqual(await tags(), statusesBefore);
    assert.equal(await generatedActions(), actionsBefore);

    // Reassess a separate requirement: stating the exclusions turns generated actions into matches.
    documents.updateProfile(student, {consent: true, values: {deferredOffer: false, continuingSameDegree: false}});
    await dashboard.getByRole('button', {name: t.planRecheck}).click();
    await expect(dashboard.locator('.dashboard-plan-status')).toHaveText(t.planRecheckDone);
    await expect.poll(generatedActions).not.toBe(actionsBefore);
    assert.notDeepEqual(await tags(), statusesBefore, 'the reassessment changed the assessment');
    const afterReassess = card.locator('.dashboard-plan-task');
    assert.deepEqual(await afterReassess.evaluateAll(nodes => nodes.map(node => [node.dataset.taskId, node.dataset.state])), [
      [ids[0], 'in_progress'], [ids[1], 'done']
    ]);
    await expect(card.locator('.dashboard-plan-task').first().locator('.dashboard-plan-task-note')).toHaveText('8 of 12 pages drafted');
    const assessmentAfter = await tags();

    // Progress edits alone leave the freshly reassessed statuses unchanged.
    const first = card.locator('.dashboard-plan-task').first();
    await first.locator('summary').click();
    await first.locator('input[type=text]').nth(1).fill('10 of 12 pages drafted');
    await first.getByRole('button', {name: t.planTaskSave}).click();
    await expect(card.locator('.dashboard-plan-task').first().locator('.dashboard-plan-task-note')).toHaveText('10 of 12 pages drafted');
    assert.deepEqual(await tags(), assessmentAfter);
    const restore = card.locator('.dashboard-plan-task').first();
    await restore.locator('summary').click();
    await restore.locator('input[type=text]').nth(1).fill('8 of 12 pages drafted');
    await restore.getByRole('button', {name: t.planTaskSave}).click();
    await expect(card.locator('.dashboard-plan-task').first().locator('.dashboard-plan-task-note')).toHaveText('8 of 12 pages drafted');

    // Layout, direction and accessibility of the changed saved-plan surface.
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'no horizontal overflow');
    const targets = await card.locator('.dashboard-plan-task-toggle, .dashboard-plan-task summary, .dashboard-plan-task-form button').evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().height)));
    assert.ok(targets.every(height => height >= 32), 'tap targets: ' + targets.join(','));
    const direction = await card.locator('.dashboard-plan-task-title').first().evaluate(node => getComputedStyle(node).direction);
    assert.equal(direction, 'ltr', 'Latin task text keeps its own direction under dir=auto');
    const axe = await new AxeBuilder({page}).include('.dashboard-plan-tasks').analyze();
    assert.deepEqual(axe.violations.map(violation => violation.id), [], `${combo.language} ${combo.name} axe`);
    await card.locator('.dashboard-plan-tasks').scrollIntoViewIfNeeded();
    await card.locator('.dashboard-plan-tasks').screenshot({path: join(outDir, `tasks-${combo.language}-${combo.name}.png`)});

    // Leave the plan and reopen it: everything comes back from the device store.
    await page.evaluate(() => { location.hash = '#top'; });
    await page.reload();
    await signIn(page);
    if (combo.language !== 'en') await setLanguage(page, combo.language);
    const reopened = dashboard.locator('.dashboard-plan-card .dashboard-plan-task');
    await expect(reopened).toHaveCount(2);
    assert.deepEqual(await reopened.evaluateAll(nodes => nodes.map(node => [node.dataset.taskId, node.dataset.state, node.querySelector('.dashboard-plan-task-note')?.textContent ?? ''])), [
      [ids[0], 'in_progress', '8 of 12 pages drafted'], [ids[1], 'done', '']
    ]);

    // Save to the account (real route), then read it back from a second device.
    await dashboard.getByRole('button', {name: t.planSyncNow}).click();
    await expect(dashboard.locator('.dashboard-plan-status')).toHaveText(t.planSyncDone);
    const stored = documents.listPlans(student)[0].record;
    assert.deepEqual(stored.tasks.map(task => [task.id, task.state, task.note]), [[ids[0], 'in_progress', '8 of 12 pages drafted'], [ids[1], 'done', '']]);
    const deviceB = await browser.newContext({viewport: {width: 1024, height: 800}});
    const pageB = await open(deviceB);
    await signIn(pageB);
    await expect(pageB.locator('#student-dashboard .dashboard-plan-task')).toHaveCount(2);
    // The same two tasks arrive with their progress, not just a matching count.
    assert.deepEqual(await pageB.locator('#student-dashboard .dashboard-plan-task').evaluateAll(nodes => nodes.map(node => [node.dataset.taskId, node.dataset.state, node.querySelector('.dashboard-plan-task-title').textContent, node.querySelector('.dashboard-plan-task-note')?.textContent ?? ''])), [
      [ids[0], 'in_progress', 'Portfolio PDF', '8 of 12 pages drafted'], [ids[1], 'done', 'Housing research', '']
    ]);
    await deviceB.close();
    assert.deepEqual(errors.filter(text => !/Failed to load resource/.test(text)), [], 'no page or console errors');
    report.push({...combo, tasks: ids.length, axeViolations: 0, tapTargetMin: Math.min(...targets), checks: 'add/edit/progress/done, keyboard+focus, error state, reassess, leave+reopen, sync, second device'});
    console.log('PASS', combo.language, combo.name);
    await context.close();
  }
  console.log('Plan task browser checks passed');
} finally {
  writeFileSync(join(outDir, 'report.json'), JSON.stringify({mode: 'BROWSER_WITH_MOCK_IDENTITY_AND_REAL_LOCAL_API', liveGoogleSignIn: false, liveAccountSync: false, generatedAt: new Date().toISOString(), cases: report}, null, 2));
  await browser?.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(directory, {recursive: true, force: true});
  await server.close();
}
