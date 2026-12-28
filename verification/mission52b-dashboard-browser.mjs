// Mission 52B dashboard and application-plan browser verification.
// Covers M52-11 (deadline wrapping), M52-12 (English titles in RTL), M52-13
// (date-only deadline in a western time zone), M52-15/M52-17 (text and touch
// floors), M52-18 (plain wording), M52-22 (distinct evidence headings) and
// M52-23 (long email isolation).
//
// Mocked: Firebase sign-in only (fixed synthetic accounts). Real: the Vite app,
// the reviewed catalogue, the local plan store, the plan API and the dashboard.
// Run with the Playwright/Chromium environment available, e.g.:
//   source /tmp/pw-env.sh && node verification/mission52b-dashboard-browser.mjs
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
import {formatLocalizedDate} from '../src/localized-date.js';
import {researchScholarships} from '../src/research-catalog.js';

const outDir = process.env.MISSION52B_DASHBOARD_EVIDENCE || 'verification/artifacts/mission52b-dashboard';
mkdirSync(outDir, {recursive: true});
const server = await createServer({server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'bursyar-mission52b-dashboard-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const api = createInferenceServer({
  projectId: 'demo-bursyar', origin: url, documents,
  catalog: createScholarshipCatalog(defaultCatalog, {now: () => Date.now()}),
  quota: {reserve() { throw Error('Inference forbidden in Mission 52B dashboard verification'); }},
  infer: async () => { throw Error('Inference forbidden in Mission 52B dashboard verification'); },
  verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});

// A deliberately long address without spaces: it must wrap, never leave the viewport.
const LONG_EMAIL = 'a.very.long.student.address.for.rtl.overflow.testing.0123456789abcdefghijklmnopqrstuvwxyz@example-university-domain.example';
const SAVED_ID = researchScholarships[0].id;
const COMBOS = [
  {language: 'en', width: 320, height: 800},
  {language: 'fa', width: 320, height: 800},
  {language: 'ps', width: 320, height: 800},
  {language: 'fa', width: 1280, height: 900}
];
const report = [];
const errors = [];
let browser;
try {
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const apiUrl = `http://127.0.0.1:${api.address().port}`;
  browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_PATH || undefined});

  for (const combo of COMBOS) {
    const tag = `${combo.language}-${combo.width}`;
    const student = `m52b-dashboard-${tag}`;
    const t = dashboardCopy[combo.language];
    documents.updateProfile(student, {consent: true, values: {degree: 'master'}});
    const authMock = `
      let user = null; const observers = new Set();
      function update(next){user = next;for(const observer of observers)observer(user);}
      export async function onAuthChange(observer){observers.add(observer);observer(user);return ()=>observers.delete(observer);}
      export async function signIn(){update({uid:${JSON.stringify(student)},email:${JSON.stringify(LONG_EMAIL)},emailVerified:true,displayName:'',providerData:[{providerId:'google.com'}]});}
      export async function signOut(){update(null);}
      export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
      export async function accountAction(){throw Error();}
      export async function currentAccount(){return user?{uid:user.uid,email:user.email,emailVerified:true,displayName:'',providers:['google.com'],usesPassword:false,usesGoogle:true}:null;}
      export async function recheckIdentity(){return user?{uid:user.uid,email:user.email,emailVerified:true,displayName:'',providers:['google.com'],usesPassword:false,usesGoogle:true}:null;}
      export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
      export function keepSignedIn(){return false;}
      export function setKeepSignedIn(){}
      export function identityEndsSession(){return true;}
    `;
    const proxy = async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/analyze') throw Error('Inference forbidden');
      const response = await fetch(apiUrl + path, {
        method: request.method(),
        headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'},
        body: request.postData() ?? undefined
      });
      await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
    };
    const context = await browser.newContext({viewport: {width: combo.width, height: combo.height}, timezoneId: 'America/Los_Angeles'});
    await context.addInitScript(({key, value}) => {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }, {key: `bursyar:research-saved:v1:account:${encodeURIComponent(student)}`, value: [SAVED_ID]});
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${tag}: ${error.message}`));
    await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
    await page.route('**/api/**', proxy);
    // Development-only workaround for a parallel Mission 52B edit outside this
    // module's ownership (src/stale-build.js). Never set in final verification.
    if (process.env.MISSION52B_PATCH_STALE === '1') {
      await page.route('**/src/stale-build.js', async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace(/storage\?\.\(\)/g, "(typeof storage==='function'?storage():storage)");
        await route.fulfill({response, body});
      });
    }

    // Sign in with the synthetic account. The reviewed Oxford exclusions stay
    // unknown until the profile states them.
    await page.goto(url + '/#dashboard/assessments');
    await expect(page.locator('#top')).toBeVisible();
    // Development-only workaround for the parallel M52-19 boot splash while its
    // removal hook is not yet wired in main.js. Never set in final verification.
    if (process.env.MISSION52B_DEV_REMOVE_SPLASH === '1') await page.locator('#boot-splash').evaluate(element => element.remove()).catch(() => {});
    if (!(await page.locator('.site details.account').evaluate(element => element.open))) await page.locator('.site .account summary').click();
    await page.locator('#account-controls button.bx-auth-primary').first().click();
    const dashboard = page.locator('#student-dashboard');
    await expect(dashboard.locator('#dashboard-plan-title')).toBeVisible();
    // Integration note: main.js imports src/mission52b-dashboard.css in the final
    // build. During parallel development only, set MISSION52B_INJECT_CSS=1 to
    // verify this file before that import lands.
    if (process.env.MISSION52B_INJECT_CSS === '1') await page.addStyleTag({path: join(process.cwd(), 'src/mission52b-dashboard.css')});

    // Build the plan in English, then switch to the target language.
    await dashboard.getByRole('button', {name: 'Load reviewed scholarships'}).click();
    await dashboard.locator('#local-program').selectOption('oxford-clarendon-exclusions');
    await dashboard.getByRole('button', {name: 'Assess saved profile'}).click();
    const card = dashboard.locator('.dashboard-plan-card');
    await expect(card).toHaveCount(1);
    if (combo.language !== 'en') {
      await dashboard.locator('#dashboard-language').selectOption(combo.language);
      await expect(page.locator('html')).toHaveAttribute('lang', combo.language);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    }

    // M52-22: each barrier task has its own evidence-specific heading.
    const barriers = card.locator('.dashboard-plan-barriers > li');
    await expect(barriers).toHaveCount(2);
    const headings = await barriers.locator('.dashboard-plan-task-heading').evaluateAll(nodes => nodes.map(node => ({tag: node.tagName, text: node.textContent.trim()})));
    assert.equal(headings.length, 2);
    assert.ok(headings.every(heading => heading.tag === 'H4' && heading.text.includes(t.planTaskHeadings.status_document)), `evidence heading: ${JSON.stringify(headings)}`);
    assert.equal(new Set(headings.map(heading => heading.text)).size, 2, 'task headings are distinct');
    assert.ok(await card.getByText(t.planEvidence.status_document, {exact: false}).count() >= 1, 'underlying requirement evidence is unchanged');
    const axe = await new AxeBuilder({page}).include('.dashboard-plan-card').analyze();
    assert.deepEqual(axe.violations.map(violation => violation.id), [], `${tag}: plan card accessibility`);

    // M52-11 + M52-13: a recorded deadline formats as the same calendar day in
    // a western time zone and wraps without clipping at 320px.
    const expectedDate = formatLocalizedDate('2027-01-31', combo.language);
    const deadlineValue = card.locator('.dashboard-plan-deadline-value');
    await card.locator('.dashboard-plan-deadline input[type=date]').fill('2027-01-31');
    await card.getByRole('button', {name: t.planDeadlineSave}).click();
    await expect(deadlineValue).toContainText(t.planDeadlineStudent);
    const shownDate = await deadlineValue.locator('time').textContent();
    assert.equal(shownDate.trim(), expectedDate, `${tag}: date-only deadline must not shift by time zone`);
    const wrapInfo = await deadlineValue.evaluate(element => {
      const style = getComputedStyle(element);
      const kind = element.querySelector('.dashboard-plan-deadline-kind');
      const cardBox = element.closest('.dashboard-plan-card').getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return {
        wraps: style.flexWrap,
        kindWhiteSpace: kind ? getComputedStyle(kind).whiteSpace : '',
        overflow: element.scrollWidth - element.clientWidth,
        insideCard: box.left >= cardBox.left - 1 && box.right <= cardBox.right + 1
      };
    });
    assert.equal(wrapInfo.wraps, 'wrap');
    assert.equal(wrapInfo.kindWhiteSpace, 'normal');
    assert.ok(wrapInfo.overflow <= 1 && wrapInfo.insideCard, `${tag}: deadline value overflow ${JSON.stringify(wrapInfo)}`);

    // M52-12: English scholarship title stays an isolated LTR heading with one alignment.
    const title = card.locator('h3.dashboard-scholarship-title');
    const titleInfo = await title.evaluate(element => ({lang: element.lang, dir: element.dir, cssDir: getComputedStyle(element).direction, bidi: getComputedStyle(element).unicodeBidi, align: getComputedStyle(element).textAlign}));
    assert.equal(titleInfo.lang, 'en');
    assert.equal(titleInfo.dir, 'ltr');
    assert.equal(titleInfo.cssDir, 'ltr');
    assert.equal(titleInfo.bidi, 'isolate');
    assert.ok(['start', 'left', '46px'].includes(titleInfo.align) || titleInfo.align === 'start', `title alignment ${titleInfo.align}`);

    // M52-18: the visible plan avoids unexplained sync/storage jargon.
    const planText = await card.innerText();
    assert.doesNotMatch(planText, /\b(sync|synced|syncing|erasure|local storage|storage is full)\b/i, `${tag}: plain wording`);

    // M52-15: visible interface text meets 12px (13px for Persian/Pashto sentences).
    const smallText = await dashboard.evaluate((element, {language}) => {
      const minimum = 12;
      const sentenceMinimum = language === 'en' ? 12 : 13;
      const offenders = [];
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.textContent.replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const element = node.parentElement;
        if (!element || !element.getClientRects().length) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        const size = Number.parseFloat(style.fontSize);
        const needs = text.length >= 20 ? sentenceMinimum : minimum;
        if (size < needs - 0.25) offenders.push({text: text.slice(0, 40), size, needs, tag: element.tagName, cls: element.className});
      }
      return offenders;
    }, {language: combo.language});
    assert.deepEqual(smallText, [], `${tag}: small text ${JSON.stringify(smallText.slice(0, 5))}`);

    // M52-17: standalone controls reach the 44px target at mobile widths.
    if (combo.width <= 760) {
      const smallTargets = await dashboard.evaluate(() => {
        const selector = 'button, select, input:not([type="checkbox"]):not([type="radio"]), textarea, summary, .dashboard-nav-link, .dashboard-action, .dashboard-plan-step';
        const offenders = [];
        for (const element of document.querySelectorAll('#student-dashboard ' + selector)) {
          const rect = element.getBoundingClientRect();
          if (rect.width < 1 || rect.height < 1) continue;
          const style = getComputedStyle(element);
          if (style.visibility === 'hidden' || style.display === 'none') continue;
          if (rect.height < 43.5) offenders.push({tag: element.tagName, cls: element.className, height: Math.round(rect.height * 10) / 10, text: (element.innerText || element.getAttribute('aria-label') || '').slice(0, 30)});
        }
        return offenders;
      });
      assert.deepEqual(smallTargets, [], `${tag}: touch targets ${JSON.stringify(smallTargets.slice(0, 5))}`);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, `${tag}: horizontal overflow ${overflow}`);
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({path: join(outDir, `${tag}-plan.png`)});

    // M52-23: long email is isolated LTR and wraps inside the viewport on account.
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/account"]').click();
    const email = dashboard.locator('.account-email bdi');
    await expect(email).toBeVisible();
    assert.equal(await email.textContent(), LONG_EMAIL);
    const emailInfo = await email.evaluate(element => ({dir: element.dir, direction: getComputedStyle(element).direction, bidi: getComputedStyle(element).unicodeBidi, overflowWrap: getComputedStyle(element.parentElement).overflowWrap, rectRight: element.getBoundingClientRect().right, width: innerWidth}));
    assert.equal(emailInfo.dir, 'ltr');
    assert.equal(emailInfo.direction, 'ltr');
    assert.equal(emailInfo.bidi, 'isolate');
    assert.equal(emailInfo.overflowWrap, 'anywhere');
    assert.ok(emailInfo.rectRight <= emailInfo.width + 1, `${tag}: email stays inside viewport`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${tag}: account overflow`);
    const accountOverflow = await dashboard.evaluate(() => {
      const card = document.querySelector('.account-email')?.closest('section, div');
      if (!card) return 0;
      return card.scrollWidth - card.clientWidth;
    });
    assert.ok(accountOverflow <= 1, `${tag}: account card overflow ${accountOverflow}`);
    await page.screenshot({path: join(outDir, `${tag}-account.png`)});

    // M52-12 saved list: the same English title isolation on the Saved view.
    await dashboard.locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
    const savedTitle = dashboard.locator('.dashboard-saved-list .dashboard-scholarship-title');
    await expect(savedTitle).toHaveCount(1);
    // Saved-list automatic sync may re-render once; wait for the visible row.
    await expect.poll(() => savedTitle.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(0);
    const savedInfo = await savedTitle.evaluate(element => ({lang: element.lang, dir: element.dir, cssDir: getComputedStyle(element).direction, right: element.getBoundingClientRect().right, width: innerWidth}));
    assert.equal(savedInfo.lang, 'en');
    assert.equal(savedInfo.dir, 'ltr');
    assert.equal(savedInfo.cssDir, 'ltr', `${tag}: saved title ${JSON.stringify(savedInfo)}`);
    assert.ok(savedInfo.right <= savedInfo.width + 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${tag}: saved overflow`);
    await page.screenshot({path: join(outDir, `${tag}-saved.png`)});

    report.push({...combo, headings: headings.map(heading => heading.text), expectedDeadline: expectedDate, longEmailWraps: true, smallTextOffenders: 0, touchTargetOffenders: 0, savedTitleIsolated: true});
    console.log('PASS', tag);
    await context.close();
  }
  assert.deepEqual(errors, [], 'no uncaught page errors');
  writeFileSync(join(outDir, 'report.json'), JSON.stringify({mission: '52B', date: new Date().toISOString(), browser: 'chromium', checks: 8, pass: true, report, errors}, null, 2));
  console.log(`MISSION 52B DASHBOARD BROWSER: ${report.length}/${COMBOS.length} combinations passed`);
} catch (error) {
  writeFileSync(join(outDir, 'report.json'), JSON.stringify({mission: '52B', pass: false, error: String(error?.stack ?? error), errors}, null, 2));
  throw error;
} finally {
  await browser?.close();
  await new Promise(resolve => api.close(resolve));
  documents.close();
  rmSync(directory, {recursive: true, force: true});
  await server.close();
}
