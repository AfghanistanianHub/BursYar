// Mission 52B final reconciliation matrix.
//
// Runs the real Vite app with mocked Firebase sign-in (synthetic accounts),
// the local plan API and the local dashboard in Chromium, Firefox or WebKit.
// For each target language (en, fa, ps) and viewport width (320, 360, 390, 430,
// 768, 1024, 1440, 1920) it checks the authentication dialog (sign-in, create,
// reset, focus, Escape, touch targets, text floor) and the authenticated
// dashboard (deadline wrap/date, English title isolation, long email, text
// floor, touch targets, skip link, focus, reflow at 1440->1152/960/720 and
// 390->312/280, overflow).
//
// M52_BROWSER=chromium|firefox|webkit selects the engine (default chromium).
// Optional debug filters: M52_MATRIX_LANGS=en,fa M52_MATRIX_WIDTHS=320,390
// Output: docs/mission52b/evidence/after/mission52b-final-matrix-<browser>.json
import {chromium, firefox, webkit} from '@playwright/test';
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

const browserName = ['chromium', 'firefox', 'webkit'].includes(process.env.M52_BROWSER) ? process.env.M52_BROWSER : 'chromium';
const ALL_LANGS = ['en', 'fa', 'ps'];
const ALL_WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];
const LANGS = process.env.M52_MATRIX_LANGS ? process.env.M52_MATRIX_LANGS.split(',').filter(value => ALL_LANGS.includes(value)) : ALL_LANGS;
const WIDTHS = process.env.M52_MATRIX_WIDTHS ? process.env.M52_MATRIX_WIDTHS.split(',').map(Number).filter(value => ALL_WIDTHS.includes(value)) : ALL_WIDTHS;
const SHOT_WIDTHS = new Set([320, 390, 1440]);
const LONG_EMAIL = 'a.very.long.student.address.for.rtl.overflow.testing.0123456789abcdefghijklmnopqrstuvwxyz@example-university-domain.example';
const SAVED_ID = researchScholarships[0].id;
const outDir = 'docs/mission52b/evidence/after';
const shotDir = join(outDir, 'final-matrix');
mkdirSync(shotDir, {recursive: true});

const checks = [];
function check(tag, item, ok, detail = '') {
 checks.push({lang: tag.lang, width: tag.width, item, ok: !!ok, detail: String(detail).slice(0, 400)});
 if (!ok) console.log(`FAIL ${tag.lang}/${tag.width} ${item}: ${String(detail).slice(0, 300)}`);
}

const directory = mkdtempSync(join(tmpdir(), 'bursyar-mission52b-matrix-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const vite = await createServer({cacheDir: join(tmpdir(), `vite-m52b-matrix-${process.pid}`), server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}`;
const api = createInferenceServer({
 projectId: 'demo-bursyar', origin: url, documents,
 catalog: createScholarshipCatalog(defaultCatalog, {now: () => Date.now()}),
 quota: {reserve() { throw Error('Inference forbidden in Mission 52B matrix verification'); }},
 infer: async () => { throw Error('Inference forbidden in Mission 52B matrix verification'); },
 verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});
await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;

const launch = browserName === 'webkit'
 ? () => webkit.launch(process.env.WEBKIT_EXECUTABLE_PATH ? {executablePath: process.env.WEBKIT_EXECUTABLE_PATH} : {})
 : browserName === 'firefox'
  ? () => firefox.launch()
  : () => chromium.launch({args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']});
const browser = await launch();

function authMockFor(student) {
 return `
  let user = null; const observers = new Set();
  function update(next){user = next; for (const observer of observers) observer(user);}
  export async function onAuthChange(observer){observers.add(observer); observer(user); return () => observers.delete(observer);}
  export async function signIn(){update({uid:${JSON.stringify(student)},email:${JSON.stringify(LONG_EMAIL)},emailVerified:true,displayName:'',providerData:[{providerId:'google.com'}]});}
  export async function signOut(){update(null);}
  export async function getInferenceToken(){if(!user) throw Error('Sign in required'); return user.uid;}
  export async function accountAction(){throw Error('not available in matrix mock');}
  export async function currentAccount(){return user ? {uid:user.uid,email:user.email,emailVerified:true,displayName:'',providers:['google.com'],usesPassword:false,usesGoogle:true} : null;}
  export async function recheckIdentity(){return user ? {uid:user.uid,email:user.email,emailVerified:true,displayName:'',providers:['google.com'],usesPassword:false,usesGoogle:true} : null;}
  export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
  export function keepSignedIn(){return false;}
  export function setKeepSignedIn(){}
  export function identityEndsSession(){return true;}
 `;
}

async function visibleTextAndTargets(page, rootSelector, language, isAuthDialog = false) {
 return page.evaluate(({rootSelector, language, isAuthDialog}) => {
  const root = document.querySelector(rootSelector);
  if (!root) return {missing: true, small: [], touch44: [], touch24: []};
  const small = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
   const node = walker.currentNode;
   const text = node.textContent.replace(/\s+/g, ' ').trim();
   if (!text) continue;
   const el = node.parentElement;
   if (!el || !el.getClientRects().length) continue;
   const style = getComputedStyle(el);
   if (style.visibility === 'hidden' || style.display === 'none' || el.closest('[hidden]')) continue;
   const size = Number.parseFloat(style.fontSize);
   const needs = text.length >= 20 ? (language === 'en' ? 12 : 13) : 12;
   if (size < needs - 0.25) small.push({text: text.slice(0, 36), size, needs, tag: el.tagName, cls: String(el.className).slice(0, 40)});
  }
  const touch44 = [], touch24 = [];
  const selector = isAuthDialog
   ? 'button, select, input:not([type="checkbox"]):not([type="radio"]), textarea, summary'
   : 'button, select, input:not([type="checkbox"]):not([type="radio"]), textarea, summary, .dashboard-nav-link, .dashboard-action, .dashboard-plan-step';
  for (const el of root.querySelectorAll(selector)) {
   const rect = el.getBoundingClientRect();
   if (rect.width < 1 || rect.height < 1) continue;
   const style = getComputedStyle(el);
   if (style.visibility === 'hidden' || style.display === 'none' || el.closest('[hidden]')) continue;
   const needsWidth = el.matches('button, summary, select') && !isAuthDialog;
   const item = {tag: el.tagName, cls: String(el.className).slice(0, 40), w: Math.round(rect.width * 10) / 10, h: Math.round(rect.height * 10) / 10, text: (el.innerText || el.getAttribute('aria-label') || '').slice(0, 24)};
   if (rect.height < 43.5 || (needsWidth && rect.width < 43.5)) touch44.push(item);
   if (rect.height < 23.5 || (needsWidth && rect.width < 23.5)) touch24.push(item);
  }
  return {small, touch44, touch24};
 }, {rootSelector, language, isAuthDialog});
}

function checkTouch(tag, name, audit, width) {
 if (width <= 760) check(tag, `${name} reach 44px`, audit.touch44.length === 0, JSON.stringify(audit.touch44.slice(0, 6)));
 else check(tag, `${name} reach 24px minimum`, audit.touch24.length === 0, JSON.stringify(audit.touch24.slice(0, 6)));
}

async function dialogGeometry(page) {
 return page.evaluate(() => {
  const d = document.querySelector('.site .account-dialog');
  if (!d) return {missing: true};
  const r = d.getBoundingClientRect();
  const style = getComputedStyle(d);
  return {
   open: d.open, display: style.display,
   rect: {left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height},
   vw: innerWidth, vh: innerHeight,
   overflow: d.scrollWidth - d.clientWidth,
   pageOverflow: document.documentElement.scrollWidth - innerWidth,
   fitsWidth: r.left >= -1 && r.right <= innerWidth + 1,
   fitsHeight: r.top >= -1 && r.bottom <= innerHeight + 1
  };
 });
}

async function runCombo(lang, width) {
 const tag = {lang, width};
 const started = Date.now();
 const student = `m52b-matrix-${lang}-${width}`;
 const t = dashboardCopy[lang];
 documents.updateProfile(student, {consent: true, values: {degree: 'master'}});
 const context = await browser.newContext({viewport: {width, height: 900}, timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce'});
 await context.addInitScript(({key, value}) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }, {key: `bursyar:research-saved:v1:account:${encodeURIComponent(student)}`, value: [SAVED_ID]});
 const page = await context.newPage();
 page.setDefaultTimeout(12000);
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 page.on('console', message => { if (message.type() === 'error' && /client_error/.test(message.text())) errors.push(message.text()); });
 await context.addInitScript(l => { try { localStorage.setItem('bursyar-language', l); } catch {} }, lang);
 await page.route('**/src/auth.js*', route => route.fulfill({contentType: 'text/javascript', body: authMockFor(student)}));
 await page.route('**/api/**', async route => {
  const request = route.request();
  const target = new URL(request.url());
  const response = await fetch(apiUrl + target.pathname + target.search, {
   method: request.method(),
   headers: {authorization: request.headers().authorization ?? '', origin: url, 'content-type': 'application/json'},
   body: request.postData() ?? undefined
  });
  await route.fulfill({status: response.status, contentType: response.headers.get('content-type') ?? 'application/json', body: await response.text()}).catch(() => {});
 });
 const comboChecksStart = checks.length;
 let failures = 0;
 try {
  const dashboard = page.locator('#student-dashboard');
  const account = page.locator('.site details.account');
  const summary = account.locator('> summary');
  const dialog = page.locator('.site .account-dialog');

  // ---------- Open the authentication dialog ----------
  await page.goto(url + '/#dashboard/assessments', {waitUntil: 'domcontentloaded'});
  await page.waitForSelector('.site details.account');
  if (!(await account.evaluate(el => el.open))) {
   await summary.focus();
   await page.keyboard.press('Enter');
  }
  await page.waitForSelector('.site .account-dialog[open]', {timeout: 20000});
  await dialog.locator('.bx-auth-form[data-mode="signIn"]').waitFor();
  await page.waitForTimeout(180);
  const initialActive = await page.evaluate(() => {
   const d = document.querySelector('.site .account-dialog');
   const a = document.activeElement;
   return {inDialog: !!d && !!a && d.contains(a), tag: a?.tagName, cls: String(a?.className ?? '').slice(0, 40)};
  });
  check(tag, 'auth dialog receives focus inside the modal', initialActive.inDialog, JSON.stringify(initialActive));
  const authGeom = await dialogGeometry(page);
  check(tag, 'auth dialog fits width', !authGeom.missing && authGeom.open && authGeom.fitsWidth && authGeom.overflow <= 1, JSON.stringify({...authGeom, rect: authGeom.rect}));
  check(tag, 'auth dialog fits viewport height', !authGeom.missing && authGeom.fitsHeight, JSON.stringify(authGeom.rect));
  check(tag, 'no page overflow with auth dialog open', !authGeom.missing && authGeom.pageOverflow <= 1, `overflow=${authGeom.pageOverflow}`);

  const signInInfo = await page.evaluate(() => {
   const form = document.querySelector('.site .account-dialog .bx-auth-form[data-mode="signIn"]');
   const tabs = document.querySelector('.site .account-dialog .bx-auth-tabs')?.getBoundingClientRect();
   const title = document.querySelector('.site .account-dialog .bx-auth-body h3')?.getBoundingClientRect();
   return {
    email: !!form?.querySelector('input[type="email"]'),
    password: !!form?.querySelector('input[name="password"]'),
    submit: !!form?.querySelector('.bx-auth-submit'),
    headingGap: tabs && title ? +(title.top - tabs.bottom).toFixed(1) : null
   };
  });
  check(tag, 'sign-in form shows email, password and submit', signInInfo.email && signInInfo.password && signInInfo.submit, JSON.stringify(signInInfo));
  check(tag, 'account heading has visible spacing below tabs', signInInfo.headingGap !== null && signInInfo.headingGap >= 8, `gap=${signInInfo.headingGap}`);

  const signInAudit = await visibleTextAndTargets(page, '.site .account-dialog', lang, true);
  if (width <= 768) check(tag, 'sign-in dialog text floor satisfied', signInAudit.small.length === 0, JSON.stringify(signInAudit.small.slice(0, 5)));
  checkTouch(tag, 'sign-in dialog touch targets', signInAudit, width);

  // ---------- Create-account mode ----------
  await dialog.locator('[data-mode="create"]').click();
  await dialog.locator('.bx-auth-form[data-mode="create"]').waitFor();
  const createInfo = await page.evaluate(() => {
   const form = document.querySelector('.site .account-dialog .bx-auth-form[data-mode="create"]');
   const y = selector => form?.querySelector(selector)?.getBoundingClientRect().top ?? null;
   const d = document.querySelector('.site .account-dialog');
   const r = d.getBoundingClientRect();
   return {email: y('input[type="email"]'), password: y('input[autocomplete="new-password"]'), names: y('.bx-auth-optional'),
    fitsWidth: r.left >= -1 && r.right <= innerWidth + 1, fitsHeight: r.top >= -1 && r.bottom <= innerHeight + 1,
    overflow: d.scrollWidth - d.clientWidth, pageOverflow: document.documentElement.scrollWidth - innerWidth};
  });
  check(tag, 'create form keeps email and password before optional names', createInfo.email !== null && createInfo.email < createInfo.password && createInfo.password < createInfo.names, JSON.stringify(createInfo));
  check(tag, 'create form fits viewport without overflow', createInfo.fitsWidth && createInfo.fitsHeight && createInfo.overflow <= 1 && createInfo.pageOverflow <= 1, JSON.stringify(createInfo));
  const createAudit = await visibleTextAndTargets(page, '.site .account-dialog', lang, true);
  if (width <= 768) check(tag, 'create dialog text floor satisfied', createAudit.small.length === 0, JSON.stringify(createAudit.small.slice(0, 5)));
  checkTouch(tag, 'create dialog touch targets', createAudit, width);

  // ---------- Password-recovery mode ----------
  await dialog.locator('[data-mode="signIn"]').click();
  await dialog.locator('.bx-auth-form[data-mode="signIn"]').waitFor();
  await dialog.locator('[data-action="forgot"]').click();
  await dialog.locator('.bx-auth-form[data-mode="reset"]').waitFor();
  const resetInfo = await dialogGeometry(page);
  const resetFields = await page.evaluate(() => {
   const dialog = document.querySelector('.site .account-dialog');
   const form = dialog?.querySelector('.bx-auth-form[data-mode="reset"]');
   return {email: !!form?.querySelector('input[type="email"]'), tabsHidden: dialog?.querySelector('.bx-auth-tabs')?.hidden === true,
    overflow: dialog ? dialog.scrollWidth - dialog.clientWidth : 99, pageOverflow: document.documentElement.scrollWidth - innerWidth};
  });
  check(tag, 'recovery form shows email field and hides tabs', resetFields.email && resetFields.tabsHidden, JSON.stringify(resetFields));
  check(tag, 'recovery dialog fits viewport without overflow', !resetInfo.missing && resetInfo.fitsWidth && resetInfo.fitsHeight && resetFields.overflow <= 1 && resetFields.pageOverflow <= 1, JSON.stringify({...resetInfo, ...resetFields}));
  const resetAudit = await visibleTextAndTargets(page, '.site .account-dialog', lang, true);
  if (width <= 768) check(tag, 'recovery dialog text floor satisfied', resetAudit.small.length === 0, JSON.stringify(resetAudit.small.slice(0, 5)));
  checkTouch(tag, 'recovery dialog touch targets', resetAudit, width);
  await dialog.locator('button.bx-auth-text').click();
  await dialog.locator('.bx-auth-form[data-mode="signIn"]').waitFor();

  if (browserName === 'chromium' && SHOT_WIDTHS.has(width)) {
   await page.screenshot({path: join(shotDir, `${lang}-${width}-auth.png`)});
  }

  // ---------- Keyboard tab cycle inside the modal ----------
  await dialog.locator('.bx-auth-tabs button').first().focus();
  const tabTrace = [];
  for (let i = 0; i < 12; i++) {
   await page.keyboard.press('Tab');
   tabTrace.push(await page.evaluate(() => {
    const d = document.querySelector('.site .account-dialog');
    const a = document.activeElement;
    const s = a ? getComputedStyle(a) : null;
    return {inside: !!d && !!a && d.contains(a), tag: a?.tagName, cls: String(a?.className ?? '').slice(0, 36),
     indicator: !!s && ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none')};
   }));
  }
  check(tag, 'Tab focus stays inside the modal dialog', tabTrace.every(step => step.inside), JSON.stringify(tabTrace.filter(step => !step.inside).slice(0, 2)));
  check(tag, 'focused dialog control shows a focus indicator', tabTrace.some(step => step.indicator), JSON.stringify(tabTrace.find(step => !step.indicator)));

  // ---------- Escape closes and returns focus to the trigger ----------
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('.site .account-dialog')?.open === false && document.querySelector('.site details.account')?.open === false, null, {timeout: 15000});
  await page.waitForTimeout(80);
  const closed = await page.evaluate(() => {
   const d = document.querySelector('.site .account-dialog');
   const details = document.querySelector('.site details.account');
   const a = document.activeElement;
   return {dialogOpen: d?.open === true, detailsOpen: details?.open === true,
    focusOnSummary: a === details?.querySelector('summary'), focusInAccount: !!details && !!a && details.contains(a),
    activeTag: a?.tagName, activeCls: String(a?.className ?? '').slice(0, 40)};
  });
  check(tag, 'Escape closes the account dialog', closed.dialogOpen === false && closed.detailsOpen === false, JSON.stringify(closed));
  check(tag, 'focus returns to the account trigger after Escape', closed.focusOnSummary === true, JSON.stringify(closed));

  // Reopen with the keyboard and sign in with the synthetic account.
  await summary.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.site .account-dialog[open] .bx-auth-form[data-mode="signIn"]', {timeout: 20000});
  await dialog.locator('#account-controls button.bx-auth-primary').first().click();
  await dashboard.waitFor({state: 'visible', timeout: 25000});
  // Closing the signed-out prompt earlier replaced the dashboard deep link
  // with #top, so signing in lands on #dashboard; return to assessments.
  if (await page.evaluate(() => location.hash !== '#dashboard/assessments')) {
   await page.evaluate(() => { location.hash = '#dashboard/assessments'; });
  }
  await page.waitForFunction(() => location.hash === '#dashboard/assessments', null, {timeout: 12000});
  await page.locator('#dashboard-plan-title').waitFor({state: 'visible', timeout: 20000});

  // ---------- Authenticated dashboard ----------
  const langSelect = page.locator('#dashboard-language');
  if (lang !== 'en') {
   await langSelect.selectOption('en');
   await page.waitForFunction(() => document.documentElement.lang === 'en', null, {timeout: 15000});
  }
  await dashboard.getByRole('button', {name: 'Load reviewed scholarships'}).click();
  await dashboard.locator('#local-program').selectOption('oxford-clarendon-exclusions');
  await dashboard.getByRole('button', {name: 'Assess saved profile'}).click();
  const card = dashboard.locator('.dashboard-plan-card');
  await card.waitFor({state: 'visible', timeout: 20000});
  if (lang !== 'en') {
   await langSelect.selectOption(lang);
   await page.waitForFunction(expected => document.documentElement.lang === expected && document.documentElement.dir === 'rtl', lang, {timeout: 15000});
  }
  const htmlAttrs = await page.evaluate(() => ({lang: document.documentElement.lang, dir: document.documentElement.dir}));
  check(tag, 'document language and direction are correct', htmlAttrs.lang === lang && htmlAttrs.dir === (lang === 'en' ? 'ltr' : 'rtl'), JSON.stringify(htmlAttrs));
  const dashOverflow = await page.evaluate(() => ({page: document.documentElement.scrollWidth - innerWidth,
   dash: (() => { const d = document.querySelector('#student-dashboard'); return d ? d.scrollWidth - d.clientWidth : 0; })()}));
  check(tag, 'dashboard has no horizontal overflow', dashOverflow.page <= 1 && dashOverflow.dash <= 1, JSON.stringify(dashOverflow));

  const planText = await card.innerText();
  check(tag, 'plan text avoids unexplained sync and storage jargon', !/\b(sync|synced|syncing|erasure|local storage|storage is full)\b/i.test(planText), planText.slice(0, 120));

  const headings = await card.locator('.dashboard-plan-barriers > li .dashboard-plan-task-heading').evaluateAll(nodes => nodes.map(node => ({tag: node.tagName, text: node.textContent.trim()})));
  check(tag, 'evidence task headings are distinct H4 elements', headings.length >= 2 && headings.every(h => h.tag === 'H4' && h.text.includes(t.planTaskHeadings.status_document)) && new Set(headings.map(h => h.text)).size === headings.length, JSON.stringify(headings));

  const title = card.locator('.dashboard-scholarship-title').first();
  const titleInfo = await title.evaluate(el => {
   const r = el.getBoundingClientRect();
   const s = getComputedStyle(el);
   return {lang: el.lang, dir: el.dir, cssDir: s.direction, bidi: s.unicodeBidi, textAlign: s.textAlign, right: r.right, left: r.left, width: innerWidth};
  });
  check(tag, 'English scholarship title stays isolated LTR', titleInfo.lang === 'en' && titleInfo.dir === 'ltr' && titleInfo.cssDir === 'ltr' && titleInfo.bidi === 'isolate' && titleInfo.left >= -1 && titleInfo.right <= width + 1, JSON.stringify(titleInfo));

  const expectedDate = formatLocalizedDate('2027-01-31', lang);
  const deadlineValue = card.locator('.dashboard-plan-deadline-value');
  await card.locator('.dashboard-plan-deadline input[type="date"]').fill('2027-01-31');
  await card.getByRole('button', {name: t.planDeadlineSave}).click();
  await page.waitForFunction(expected => document.querySelector('.dashboard-plan-deadline-value')?.textContent?.includes(expected), t.planDeadlineStudent, {timeout: 15000});
  const shownDate = (await deadlineValue.locator('time').textContent()).trim();
  check(tag, 'date-only deadline keeps the same calendar day', shownDate === expectedDate, `${shownDate} vs ${expectedDate}`);
  const deadlineInfo = await deadlineValue.evaluate(el => {
   const kind = el.querySelector('.dashboard-plan-deadline-kind');
   const cardBox = el.closest('.dashboard-plan-card').getBoundingClientRect();
   const box = el.getBoundingClientRect();
   return {wrap: getComputedStyle(el).flexWrap, kindWhiteSpace: kind ? getComputedStyle(kind).whiteSpace : 'normal',
    overflow: el.scrollWidth - el.clientWidth, inside: box.left >= cardBox.left - 1 && box.right <= cardBox.right + 1};
  });
  check(tag, 'deadline label wraps inside the card', deadlineInfo.wrap === 'wrap' && deadlineInfo.kindWhiteSpace === 'normal' && deadlineInfo.overflow <= 1 && deadlineInfo.inside, JSON.stringify(deadlineInfo));

  const dashAudit = await visibleTextAndTargets(page, '#student-dashboard', lang, false);
  check(tag, 'dashboard text floor satisfied', dashAudit.small.length === 0, JSON.stringify(dashAudit.small.slice(0, 6)));
  checkTouch(tag, 'dashboard touch targets', dashAudit, width);

  if (browserName === 'chromium' && SHOT_WIDTHS.has(width)) {
   await card.scrollIntoViewIfNeeded();
   await card.screenshot({path: join(shotDir, `${lang}-${width}-plan.png`)});
  }

  // ---------- Long email on the dashboard account view ----------
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/account"]').click();
  const email = dashboard.locator('.account-email bdi');
  await email.waitFor({state: 'visible', timeout: 15000});
  const emailInfo = await email.evaluate(el => {
   const r = el.getBoundingClientRect();
   return {text: el.textContent, dir: el.dir, direction: getComputedStyle(el).direction, bidi: getComputedStyle(el).unicodeBidi,
    overflowWrap: getComputedStyle(el.parentElement).overflowWrap, rectRight: r.right, width: innerWidth};
  });
  check(tag, 'long email stays intact and isolated LTR', emailInfo.text === LONG_EMAIL && emailInfo.dir === 'ltr' && emailInfo.direction === 'ltr' && emailInfo.bidi === 'isolate' && emailInfo.overflowWrap === 'anywhere' && emailInfo.rectRight <= width + 1, JSON.stringify(emailInfo));
  const accountOverflow = await dashboard.evaluate(() => {
   const card = document.querySelector('.account-email')?.closest('section, div');
   return {card: card ? card.scrollWidth - card.clientWidth : 0, page: document.documentElement.scrollWidth - innerWidth, dash: document.querySelector('#student-dashboard').scrollWidth - document.querySelector('#student-dashboard').clientWidth};
  });
  check(tag, 'account view does not overflow with the long email', accountOverflow.card <= 1 && accountOverflow.page <= 1 && accountOverflow.dash <= 1, JSON.stringify(accountOverflow));

  // ---------- Dashboard skip link and route focus ----------
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
  await card.waitFor({state: 'visible', timeout: 20000});
  await page.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); window.scrollTo(0, 0); });
  await page.keyboard.press('Tab');
  const skipInfo = await page.evaluate(() => {
   const a = document.activeElement;
   const r = a?.getBoundingClientRect();
   const s = a ? getComputedStyle(a) : null;
   const href = a?.getAttribute?.('href') ?? '';
   return {isSkipLink: !!a?.classList?.contains('skip-link'), top: r?.top, bottom: r?.bottom, left: r?.left, right: r?.right,
    href, targetExists: href.startsWith('#') && !!document.querySelector(href),
    indicator: !!s && ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none')};
  });
  check(tag, 'first Tab stop is the skip link and it becomes visible', skipInfo.isSkipLink && skipInfo.top >= -1 && skipInfo.top < 900 && skipInfo.left >= -1 && skipInfo.right <= width + 1 && skipInfo.targetExists && skipInfo.indicator, JSON.stringify(skipInfo));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const skipResult = await page.evaluate(() => ({activeId: document.activeElement?.id, activeTag: document.activeElement?.tagName, hash: location.hash}));
  check(tag, 'skip link moves focus to the dashboard heading', skipResult.activeId === 'dashboard-title' || skipResult.hash === '#dashboard-title', JSON.stringify(skipResult));

  // ---------- Reflow / text zoom simulations ----------
  const reflowSizes = width === 1440 ? [1152, 960, 720] : width === 390 ? [312, 280] : [];
  for (const size of reflowSizes) {
   await page.setViewportSize({width: size, height: 900});
   await page.waitForTimeout(140);
   const reflow = await page.evaluate(() => {
    const card = document.querySelector('.dashboard-plan-card')?.getBoundingClientRect();
    const title = document.querySelector('#dashboard-plan-title')?.getBoundingClientRect();
    const dash = document.querySelector('#student-dashboard');
    const offenders = [];
    for (const el of document.querySelectorAll('#student-dashboard, #student-dashboard *')) {
     const r = el.getBoundingClientRect();
     if (r.width < 1 || r.height < 1) continue;
     const s = getComputedStyle(el);
     if (s.display === 'none' || s.visibility === 'hidden') continue;
     if (r.right > innerWidth + 1 || r.left < -1) {
      const chain = [];
      for (let p = el.parentElement; p && chain.length < 5; p = p.parentElement) chain.push(`${p.tagName}.${String(p.className || '').slice(0, 28)}#${p.id}`);
      const pr = el.parentElement?.getBoundingClientRect();
      offenders.push({tag: el.tagName, cls: String(el.className || '').slice(0, 36), text: (el.textContent || '').trim().slice(0, 36), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), parentW: pr ? Math.round(pr.width) : null, chain});
     }
     if (offenders.length >= 6) break;
    }
    return {overflow: document.documentElement.scrollWidth - innerWidth,
     dashOverflow: dash ? dash.scrollWidth - dash.clientWidth : 0,
     cardInside: !!card && card.left >= -1 && card.right <= innerWidth + 1 && card.width > 1,
     titleVisible: !!title && title.width > 1 && title.height > 1 && title.left >= -1 && title.right <= innerWidth + 1,
     offenders};
   });
   check(tag, `reflow ${width}->${size} has no horizontal overflow`, reflow.overflow <= 1 && reflow.dashOverflow <= 1, JSON.stringify(reflow));
   check(tag, `reflow ${width}->${size} keeps plan and title visible`, reflow.cardInside && reflow.titleVisible, JSON.stringify(reflow));
  }
 } catch (error) {
  check(tag, 'combo completed', false, String(error?.message ?? error).slice(0, 300));
  console.log(`FAIL ${lang}/${width} combo error: ${String(error?.message ?? error).slice(0, 400)}`);
 } finally {
  check(tag, 'no page errors or client errors', errors.length === 0, errors.join('; ').slice(0, 300));
  failures = checks.slice(comboChecksStart).filter(item => !item.ok).length;
  await context.close().catch(() => {});
 }
 console.log(`${failures === 0 ? 'PASS' : 'FAIL'} ${lang}-${width} (${checks.length - comboChecksStart} checks, ${failures} failed, ${Date.now() - started} ms)`);
}

try {
 const started = Date.now();
 for (const lang of LANGS) {
  for (const width of WIDTHS) await runCombo(lang, width);
 }
 const failed = checks.filter(item => !item.ok);
 const summary = {
  mission: '52B-final', browser: browserName, date: new Date().toISOString(), base: url,
  widths: WIDTHS, languages: LANGS, total: checks.length, passed: checks.length - failed.length, failed: failed.length,
  combos: LANGS.length * WIDTHS.length, durationMs: Date.now() - started, checks, failures: failed.slice(0, 80)
 };
 const outPath = process.env.M52_MATRIX_OUT || join(outDir, `mission52b-final-matrix-${browserName}.json`);
 writeFileSync(outPath, JSON.stringify(summary, null, 2));
 console.log(`MISSION52B_FINAL_MATRIX ${browserName}: ${summary.passed}/${summary.total} checks passed, ${failed.length} failed across ${summary.combos} combos (${Math.round(summary.durationMs / 1000)} s)`);
 for (const item of failed.slice(0, 30)) console.log(`FAILED ${item.lang}/${item.width} ${item.item} ${item.detail}`);
 if (failed.length) process.exitCode = 1;
} finally {
 await browser.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 documents.close();
 rmSync(directory, {recursive: true, force: true});
 await vite.close().catch(() => {});
}
