// The signed-in "No plan yet" action and the journeys that start from it.
//
// Regression: "Assess a scholarship" used to land on the homepage storytelling
// section, because the dashboard held the form while the shell looked for it in
// the public tools page.
//
// Mocked: Firebase sign-in only (synthetic uid and display name). Real: the
// interface, the reviewed catalog, the device plan store and the /api routes
// backed by a DocumentStore. No inference or paid service.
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
import {localWorkflowCopy} from '../src/local-workflow.js';
import {planActionCopy} from '../src/plan-action.js';

const outDir = process.env.EMPTY_PLAN_EVIDENCE || 'verification/artifacts/empty-plan';
mkdirSync(outDir, {recursive: true});
const server = await createServer({server: {host: '127.0.0.1', port: 0, hmr: false}, logLevel: 'error'});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'bursyar-empty-plan-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
// A fixed clock keeps this journey independent of the catalog's review expiry.
let catalogNow = Date.parse('2026-12-13T12:00:00Z');
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin: url, documents,
  catalog: createScholarshipCatalog(defaultCatalog, {now: () => catalogNow}),
  quota: {reserve() { throw Error('Inference forbidden'); }},
  infer: async () => { throw Error('Inference forbidden'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
const PROGRAM = 'oxford-clarendon-exclusions';
const report = [];
let browser;
try {
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const apiUrl = `http://127.0.0.1:${api.address().port}`;
  browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.CHROMIUM_PATH || undefined});

  // Identity answers after the first paint, as a restored Firebase session does.
  const authMock = (uid, name, signedIn) => `
    const account = ${JSON.stringify({uid, displayName: name})};
    let user = null; const observers = new Set();
    const ready = new Promise(done => setTimeout(() => { if (${signedIn}) user = account; done(); }, 250));
    function update(next){user = next;for(const observer of observers)observer(user);}
    export async function onAuthChange(observer){await ready;observers.add(observer);observer(user);return ()=>observers.delete(observer);}
    export async function signIn(){await ready;update(account);return 'popup';}
    export async function signOut(){update(null);}
    export async function getInferenceToken(){await ready;if(!user)throw Error('Sign in required');return user.uid;}
    export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
    export function keepSignedIn(){return false;}
    export function setKeepSignedIn(){}
  `;
  const open = async ({uid, name = null, signedIn = true, language = 'en', width = 1440, height = 900, hash = ''}) => {
    const context = await browser.newContext({viewport: {width, height}});
    await context.addInitScript(value => localStorage.setItem('bursyar-language', value), language);
    const page = await context.newPage();
    page.problems = [];
    page.on('pageerror', error => page.problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) page.problems.push(message.text()); });
    await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock(uid, name, signedIn)}));
    page.failCatalog = false;
    page.holdPlans = null;
    await page.route('**/api/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/analyze') throw Error('Inference forbidden');
      if (page.failCatalog && path === '/api/scholarships') return route.fulfill({status: 503, json: {error: 'unavailable'}});
      if (page.holdPlans && path.startsWith('/api/plans')) await page.holdPlans;
      const response = await fetch(apiUrl + path, {
        method: request.method(),
        headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'},
        body: request.postData() ?? undefined
      });
      await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
    });
    await page.goto(url + '/' + hash);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    return page;
  };
  const dashboardOf = page => page.locator('#student-dashboard');
  const focused = page => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  // The usable form: visible, in the viewport, focused, and not the story.
  const expectAssessment = async (page, label) => {
    const form = page.locator('#local-assessment');
    await expect(form, label).toBeVisible();
    await expect(form, label).toBeInViewport();
    await expect.poll(() => focused(page), {message: label + ' focus'}).toBe('local-assessment');
    await expect(page.locator('#local-program'), label).toHaveValue(PROGRAM);
    await expect(page.locator('#local-assessment button[type=submit]'), label).toBeEnabled();
    assert.equal(await page.locator('#getting-started').isVisible(), false, label + ': not the storytelling section');
    assert.equal(await page.evaluate(() => {
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return !!hit?.closest('.v0-approved-story, .bx-hero');
    }), false, label + ': no homepage section is under the reader');
  };
  const overflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  const axe = async (page, label) => {
    const result = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    assert.deepEqual(result.violations.map(v => `${v.id} ${v.nodes[0].target}`), [], label + ' axe');
  };
  const finish = async (page, label) => {
    assert.deepEqual(page.problems, [], label + ': no page or console errors');
    await page.context().close();
  };

  for (const language of ['en', 'fa', 'ps']) for (const [width, height] of [[1440, 900], [390, 844], [320, 720]]) {
    const label = `${language} ${width}`;
    const uid = `empty-plan-${language}-${width}`;
    const t = dashboardCopy[language];
    const w = localWorkflowCopy[language];
    documents.updateProfile(uid, {consent: true, values: {degree: 'master'}});
    const page = await open({uid, name: 'Synthetic Student', language, width, height, hash: '#dashboard'});
    const dashboard = dashboardOf(page);

    // From the real empty state, by keyboard on one size and pointer on the others.
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
    await expect(dashboard.locator('#dashboard-plan')).toContainText(t.planEmpty);
    const cta = dashboard.getByRole('link', {name: t.planAssess, exact: true});
    if (width === 1440) { await cta.focus(); await page.keyboard.press('Enter'); } else await cta.click();
    await expectAssessment(page, label + ' empty-plan action');
    assert.equal(new URL(page.url()).hash, '#dashboard/assessments', 'the action stays in the dashboard');
    await expect(dashboard).toBeVisible();
    assert.equal(await overflow(page), true, label + ' form overflow');
    await axe(page, label + ' form');
    await page.screenshot({path: join(outDir, `assessment-${language}-${width}.png`)});

    // Back and forward keep working around the in-page action.
    await page.goBack();
    await expect(dashboard.locator('.dashboard-next')).toBeVisible();
    await page.goForward();
    await expect(dashboard.locator('#local-assessment')).toBeVisible();

    // Complete it: the result is a requirement answer, and the plan is stated
    // as a device copy until the account confirms it.
    await expect(dashboard.locator('#local-program')).toHaveValue(PROGRAM);
    await dashboard.locator('#local-assessment button[type=submit]').click();
    await expect(dashboard.locator('#local-status')).toHaveText(w.unknownResult);
    await expect(dashboard.locator('.local-plan-note')).toContainText(w.planSaved);
    const card = dashboard.locator('.dashboard-plan-card');
    await expect(card).toHaveCount(1);
    await expect(dashboard.locator('.dashboard-plan-sync')).toHaveText(t.planSyncLocal);

    // PathFinder: put the step into the plan once.
    const step = dashboard.locator('#next-actions');
    await step.getByRole('button', {name: planActionCopy[language].add}).click();
    await expect(step.getByRole('status')).toHaveText(planActionCopy[language].added);
    await step.getByRole('button', {name: planActionCopy[language].add}).click();
    await expect(step.getByRole('status')).toHaveText(planActionCopy[language].exists);
    await expect(card.locator('.dashboard-plan-task')).toHaveCount(1);
    await expect(card.locator('.dashboard-plan-task-title')).toHaveText(planActionCopy[language].tasks.unknown);
    await expect(card.locator('.dashboard-plan-task')).toHaveAttribute('data-state', 'open');

    // From the result to the plan.
    await dashboard.locator('.local-plan-note a').click();
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.dashboard-plan-card'))).toBe(true);
    await expect(card.locator('h3').first()).toBeInViewport();

    // Plan -> evidence -> the same plan; a recheck keeps the student's task.
    await card.getByRole('link', {name: t.planSupply}).first().click();
    await expect(dashboard.locator('#profile-mount')).toBeVisible();
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#profile-mount'))).toBe(true);
    await expect(dashboard.locator('.dashboard-return')).toContainText('Clarendon');
    assert.equal(await overflow(page), true, label + ' documents overflow');
    documents.updateProfile(uid, {consent: true, values: {deferredOffer: false, continuingSameDegree: false}});
    await dashboard.locator('.dashboard-return a').click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('.dashboard-plan-card')?.dataset.scholarship)).toBe(PROGRAM);
    await dashboard.getByRole('button', {name: t.planRecheck}).click();
    await expect(dashboard.locator('.dashboard-plan-status')).toHaveText(t.planRecheckDone);
    await expect(card.locator('.dashboard-plan-barriers > li')).toHaveCount(0);
    await expect(card.locator('.dashboard-plan-task')).toHaveCount(1);
    await expect(card.locator('.dashboard-plan-task')).toHaveAttribute('data-state', 'open');

    // Sync, then read the same plan on a device that has never seen it.
    await dashboard.getByRole('button', {name: t.planSyncNow}).click();
    await expect(dashboard.locator('.dashboard-plan-sync')).toHaveText(t.planSyncSynced);
    assert.equal(documents.listPlans(uid)[0].record.tasks.length, 1);
    assert.equal(await overflow(page), true, label + ' plan overflow');
    await axe(page, label + ' plan');
    await page.screenshot({path: join(outDir, `plan-${language}-${width}.png`), fullPage: true});
    await finish(page, label);
    const second = await open({uid, name: 'Synthetic Student', language, width, height, hash: '#dashboard/assessments'});
    await expect(dashboardOf(second).locator('.dashboard-plan-task-title')).toHaveText(planActionCopy[language].tasks.unknown);
    // Browser back from the plan returns to the previous dashboard page.
    await dashboardOf(second).locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
    await dashboardOf(second).locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
    await expect(dashboardOf(second).locator('.dashboard-plan-card')).toHaveCount(1);
    await second.goBack();
    await expect(dashboardOf(second).locator('#dashboard-title')).toHaveText(t.saved);
    await finish(second, label + ' second device');
    report.push({language, width, height, checks: 'empty action, focus, back/forward, result, plan, PathFinder task, evidence return, recheck, sync, second device, axe, overflow'});
    console.log('PASS', label);
  }

  // Direct link, a new tab, and a refresh open the same form on the public page.
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const uid = `empty-plan-direct-${width}`;
    const page = await open({uid, width, height, hash: '#local-assessment'});
    await expectAssessment(page, `direct link ${width}`);
    await page.reload();
    await expectAssessment(page, `refresh ${width}`);
    await page.locator('#local-assessment button[type=submit]').click();
    await page.locator('.local-plan-note a').click();
    await expect(dashboardOf(page).locator('.dashboard-plan-card')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.dashboard-plan-card'))).toBe(true);
    await page.goBack();
    await expect(page.locator('.site #local-assessment')).toBeVisible();
    // Leaving the dashboard for a public tool shows that tool, not the homepage.
    for (const [hash, target] of [['#assistant', '#source-url'], ['#local-assessment', '#local-assessment'], ['#research-explorer-mount', '#research-explorer']]) {
      await page.goto(url + '/#dashboard/assessments');
      await expect(dashboardOf(page)).toBeVisible();
      await page.evaluate(value => { location.hash = value; }, hash);
      await expect(page.locator('.site ' + target), hash).toBeVisible();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.view), 'tools', hash);
    }
    await finish(page, `direct ${width}`);
  }

  // A sync that finishes while the student is typing keeps their text and focus.
  {
    const uid = 'empty-plan-typing';
    const page = await open({uid, hash: '#local-assessment'});
    await expectAssessment(page, 'typing');
    let release;
    page.holdPlans = new Promise(resolve => { release = resolve; });
    await page.locator('#local-assessment button[type=submit]').click();
    await page.locator('.local-plan-note a').click();
    const card = dashboardOf(page).locator('.dashboard-plan-card');
    const name = card.locator('.dashboard-plan-task-form input').first();
    const note = card.locator('.dashboard-plan-note-form textarea');
    await note.fill('Ask about the fee waiver');
    await name.click();
    await page.keyboard.type('Draft personal st');
    const stale = await name.elementHandle();
    release();
    page.holdPlans = null;
    await expect.poll(() => stale.evaluate(node => node.isConnected), 'the sync redrew the plan').toBe(false);
    await expect(name).toBeFocused();
    await page.keyboard.type('atement');
    await expect(name).toHaveValue('Draft personal statement');
    await card.getByRole('button', {name: dashboardCopy.en.planTaskAdd, exact: true}).click();
    await expect(card.locator('.dashboard-plan-task-title')).toHaveText('Draft personal statement');
    await expect(name).toHaveValue('');
    await expect(note).toHaveValue('Ask about the fee waiver');
    await finish(page, 'typing during sync');
    console.log('PASS typing during sync');
  }

  // Signed out, the same link explains sign-in next to the form, then loads it.
  {
    const page = await open({uid: 'empty-plan-guest', signedIn: false, hash: '#local-assessment'});
    await expect(page.locator('.local-workflow [data-action=sign-in]')).toBeVisible();
    await page.locator('.local-workflow [data-action=sign-in]').click();
    await expect(page.locator('#local-program')).toHaveValue(PROGRAM);
    await expect(page.locator('#local-assessment')).toBeVisible();
    await finish(page, 'signed-out link');
  }

  // An expired catalog and an unreachable one are different, truthful states.
  for (const language of ['en', 'fa', 'ps']) {
    const w = localWorkflowCopy[language];
    const page = await open({uid: 'empty-plan-catalog-' + language, language, hash: '#dashboard/assessments'});
    const dashboard = dashboardOf(page);
    await expect(dashboard.locator('#local-program')).toHaveValue(PROGRAM);
    const before = catalogNow;
    catalogNow = Date.parse('2030-01-01T00:00:00Z');
    await dashboard.getByRole('button', {name: w.refresh}).click();
    await expect(dashboard.locator('#local-status')).toHaveText(w.empty);
    await expect(dashboard.locator('.local-empty')).toContainText(w.emptyNext);
    await expect(dashboard.locator('#local-assessment button[type=submit]')).toBeDisabled();
    page.failCatalog = true;
    await dashboard.getByRole('button', {name: w.retry}).click();
    await expect(dashboard.locator('.local-empty')).toContainText(w.loadFailed);
    page.failCatalog = false;
    catalogNow = before;
    await dashboard.getByRole('button', {name: w.retry}).click();
    await expect(dashboard.locator('#local-program')).toHaveValue(PROGRAM);
    await expect(dashboard.locator('.local-empty')).toBeHidden();
    catalogNow = Date.parse('2030-01-01T00:00:00Z');
    await dashboard.getByRole('button', {name: w.refresh}).click();
    await dashboard.getByRole('link', {name: w.browse}).click();
    await expect(page.locator('.site #research-explorer')).toBeVisible();
    catalogNow = before;
    await finish(page, 'catalog states ' + language);
  }

  // Account: the provider name and the saved name are shown as what they are.
  {
    const uid = 'empty-plan-account';
    const page = await open({uid, name: 'Google Synthetic', hash: '#dashboard/account'});
    // The private page is not drawn before the session is restored.
    const dashboard = dashboardOf(page);
    await expect(dashboard.locator('[data-account-google]')).toHaveText('Google Synthetic');
    await expect(dashboard.locator('[data-account-name]')).toHaveText('No name saved yet.');
    await dashboard.locator('[data-account-add-name]').click();
    const given = dashboard.locator('input[name=givenName]');
    await expect(given).toBeFocused();
    await expect(given).toHaveValue('');
    await given.fill('Synthetic');
    await dashboard.locator('input[name=familyName]').fill('Learner');
    await dashboard.locator('.personal-details-consent input').check();
    await dashboard.locator('.dashboard-personal-details button[type=submit]').click();
    await expect(dashboard.locator('[data-account-name]')).toHaveText('Synthetic Learner');
    await expect(dashboard.locator('[data-account-add-name]')).toBeHidden();
    await page.reload();
    await expect(dashboard.locator('[data-account-name]')).toHaveText('Synthetic Learner');
    await expect(given).toHaveValue('Synthetic');
    await axe(page, 'account');
    await finish(page, 'account');
    const unnamed = await open({uid: uid + '-unnamed', hash: '#dashboard/account'});
    await expect(dashboardOf(unnamed).locator('[data-account-google]')).toHaveText('Your Google account did not share a name.');
    await finish(unnamed, 'account without a provider name');
  }
  console.log('Empty plan browser checks passed');
} finally {
  writeFileSync(join(outDir, 'report.json'), JSON.stringify({mode: 'BROWSER_WITH_MOCK_IDENTITY_AND_REAL_LOCAL_API', liveGoogleSignIn: false, liveAccountSync: false, generatedAt: new Date().toISOString(), cases: report}, null, 2));
  await browser?.close();
  await new Promise(resolve => { api.close(resolve); api.closeAllConnections?.(); });
  documents.close();
  rmSync(directory, {recursive: true, force: true});
  await server.close();
}
