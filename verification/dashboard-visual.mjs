// Visual matrix for the authenticated dashboard: every route at six widths in
// English, Persian and Pashto. Authentication is mocked exactly as in
// dashboard-browser.mjs; documents, profile and research data are real.
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {dashboardCopy} from '../src/dashboard-copy.js';
import {dashboardRoutes} from '../src/dashboard-route.js';
import {researchScholarships} from '../src/research-catalog.js';

const outDir = resolve('verification/artifacts/dashboard-matrix');
mkdirSync(outDir, {recursive: true});
const server = await createServer({server: {host: '127.0.0.1', port: 0}});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'bursyar-dashboard-matrix-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const student = 'dashboard-visual-student';
const api = createInferenceServer({
 projectId: 'demo-bursyar', origin: url, documents,
 catalog: createScholarshipCatalog(defaultCatalog),
 quota: {reserve() { throw Error('Inference forbidden in visual verification'); }},
 infer: async () => { throw Error('Inference forbidden in visual verification'); },
 verify: async token => ({uid: token, aud: 'demo-bursyar',
  iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true, email_verified: true, firebase: {sign_in_provider: 'google.com'}})
});

const widths = [320, 390, 768, 1024, 1280, 1440];
const languages = ['en', 'fa', 'ps'];
const routes = Object.entries(dashboardRoutes);
const report = {widths, languages, shots: [], failures: []};
let browser;
try {
 await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
 const apiUrl = `http://127.0.0.1:${api.address().port}`;
 documents.updateProfile(student, {consent: true, values: {
  degree: 'master', targetDegree: 'master', academicHistory: 'BSc Computer Science, Kabul University',
  languages: 'Dari (native), English (IELTS 6.5)'
 }});
 documents.updateProfile(student, {consent: true, values: {gpa: {gpa: 3.4, scale: 4}}});
 for (const text of [
  'SYNTHETIC TRANSCRIPT\nGPA: 3.4/4\nDegree: Bachelor of Science',
  'SYNTHETIC LANGUAGE CERTIFICATE\nIELTS Academic: 6.5'
 ]) {
  const response = await fetch(apiUrl + '/api/documents', {
   method: 'POST',
   headers: {authorization: 'Bearer ' + student, origin: url, 'content-type': 'application/json'},
   body: JSON.stringify({text, mime: 'text/plain', consent: true})
  });
  assert.equal(response.status, 201);
 }

 browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.CHROMIUM_PATH || undefined});
 const context = await browser.newContext({viewport: {width: 1440, height: 900}});
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: `
  let user = null;
  const observers = new Set();
  function update(next){user = next;for(const observer of observers)observer(user);}
  export async function onAuthChange(observer){observers.add(observer);observer(user);return ()=>observers.delete(observer);}
  export async function signIn(){update({uid:${JSON.stringify(student)}});}
  export async function signOut(){update(null);}
  export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
  export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
  export function keepSignedIn(){return false;}
  export function setKeepSignedIn(){}
 `}));
 await page.route('**/api/**', async route => {
  const request = route.request();
  if (new URL(request.url()).pathname === '/api/analyze') throw Error('Inference forbidden');
  const response = await fetch(apiUrl + new URL(request.url()).pathname, {
   method: request.method(),
   headers: {authorization: request.headers().authorization, origin: url, 'content-type': 'application/json'},
   body: request.postData() ?? undefined
  });
  await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
 });
 // Save two real catalog rows in this browser before the app boots.
 const savedIds = researchScholarships.slice(0, 2).map(row => row.id);
 assert.equal(savedIds.length, 2);
 await page.addInitScript(({uid, ids}) => {
  // The signed-in library is intentionally account-scoped, not the guest list.
  localStorage.setItem('bursyar:research-saved:v1:account:' + encodeURIComponent(uid), JSON.stringify(ids));
 }, {uid: student, ids: savedIds});

 // Sign in once, then keep the dashboard across reloads.
 await page.goto(url + '/#dashboard');
 await expect(page.locator('#top')).toBeVisible();
 if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
 await page.locator('#account-controls button.bx-auth-primary').first().click();
 await expect(page.locator('#student-dashboard')).toBeVisible();

 // Produce one real plan from the reviewed catalog so the matrix photographs
 // the populated state, not only the empty one.
 await page.goto(url + '/#dashboard/assessments');
 await expect(page.locator('#student-dashboard')).toBeVisible();
 await page.getByRole('button', {name: 'Load reviewed scholarships'}).click();
 await page.locator('#local-program').selectOption('oxford-clarendon-exclusions');
 await page.getByRole('button', {name: 'Assess saved profile'}).click();
 await expect(page.locator('.dashboard-plan-card')).toHaveCount(1);
 await page.locator('.dashboard-plan-step input').first().check();

 for (const language of languages) {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto(url + '/#dashboard');
  await expect(page.locator('#student-dashboard')).toBeVisible();
  if (language !== 'en') {
   await page.locator('#dashboard-language').selectOption(language);
  }
  await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
  for (const width of widths) {
   await page.setViewportSize({width, height: 900});
   for (const [key, hash] of routes) {
    await page.evaluate(next => { location.hash = next.slice(1); }, hash);
    const heading = page.locator('#student-dashboard h1');
    await expect(heading).toHaveText(dashboardCopy[language][key === 'home' ? 'title' : key]);
    await expect(page.locator('.dashboard-panel')).toBeVisible();
    await page.waitForTimeout(120);
    const geometry = await page.evaluate(() => {
     const nav = document.querySelector('.dashboard-nav');
     const navRect = nav.getBoundingClientRect();
     const picker = document.querySelector('#dashboard-language');
     const style = getComputedStyle(picker);
     const links = [...nav.querySelectorAll('.dashboard-nav-link')].map(el => {
      const r = el.getBoundingClientRect();
      return {width:r.width, height:r.height, bottom:r.bottom};
     });
     const checks = [...document.querySelectorAll('#student-dashboard input[type=checkbox]')].filter(el=>el.getBoundingClientRect().width>0).map(el=>el.getBoundingClientRect().width);
     return {navHeight:navRect.height, links, selectArrow:style.backgroundImage!=='none', selectPadding:parseFloat(style.paddingInlineEnd), checks};
    });
    expect(geometry.selectArrow, `${key}/${language}/${width} select affordance`).toBe(true);
    expect(geometry.selectPadding).toBeGreaterThanOrEqual(24);
    expect(geometry.links).toHaveLength(6);
    for (const link of geometry.links) {
     expect(link.width).toBeGreaterThanOrEqual(44);
     expect(link.height).toBeGreaterThanOrEqual(44);
     if (width<=760) expect(link.bottom).toBeLessThanOrEqual(901);
    }
    if (width<=760) expect(geometry.navHeight).toBeLessThanOrEqual(126);
    for (const size of geometry.checks) expect(size).toBeGreaterThanOrEqual(23.5);
    if (key==='saved') await expect(page.locator('.dashboard-saved-list li')).toHaveCount(savedIds.length);
    if (key==='account') {
     // Security, identity, personal details and account data share one width.
     const measures=await page.locator('.dashboard-privacy').evaluateAll(sections=>sections.map(el=>el.getBoundingClientRect().width));
     expect(measures).toHaveLength(4);
     expect(Math.max(...measures)-Math.min(...measures)).toBeLessThanOrEqual(2);
    }
    const state = await page.evaluate(() => ({
     overflow: document.documentElement.scrollWidth - innerWidth,
     panelHeight: document.querySelector('.dashboard-panel')?.getBoundingClientRect().height ?? 0,
     title: document.querySelector('#student-dashboard h1')?.textContent ?? ''
    }));
    if (state.overflow > 1) report.failures.push({language, width, route: key, overflow: state.overflow});
    if (state.panelHeight < 40) report.failures.push({language, width, route: key, reason: 'empty panel'});
    const file = `${key}-${language}-${width}.png`;
    await page.screenshot({path: join(outDir, file), fullPage: true});
    report.shots.push({file, language, width, route: key, ...state});
   }
  }
 }
 // Also cover the true empty state, without touching anyone's real account.
 // Clearing the account-scoped list ends the matrix; clearing it inside the
 // language loop left the later languages with no saved rows to photograph.
 await page.setViewportSize({width:390,height:900});
 await page.evaluate(() => { location.hash='dashboard/saved'; });
 await expect(page.locator('.dashboard-saved-list li')).toHaveCount(savedIds.length);
 await page.locator('[data-saved-clear]').click();
 await expect(page.locator('.dashboard-saved-empty')).toBeVisible();
 await expect(page.locator('.dashboard-saved-empty a')).toBeFocused();
 await page.screenshot({path:join(outDir,'saved-empty-390.png'),fullPage:true});
 report.errors = errors;
 writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));

 // Contact sheets: one per language for the home across all six widths, and one
 // per language for the other routes at 1440.
 for (const language of languages) {
  for (const sheet of ['home', 'routes']) {
   const list = sheet === 'home'
    ? widths.map(width => `${'home'}-${language}-${width}.png`)
    : routes.filter(([key]) => key !== 'home').map(([key]) => `${key}-${language}-1440.png`);
   const columns = sheet === 'home' ? 3 : 2;
   const html = `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:#e9e4dc;font:13px system-ui;display:grid;gap:14px}
    h1{font-size:15px;margin:0}
    section{display:grid;grid-template-columns:repeat(${columns},1fr);gap:12px}
    figure{margin:0;background:#fff;padding:6px;border-radius:6px}
    img{display:block;width:100%;height:auto}
    figcaption{margin-top:4px;color:#444}
   </style><h1>${language.toUpperCase()} · ${sheet}</h1><section>${list.map(file =>
    `<figure><img src="${file}"><figcaption>${file.replace(/\.png$/, '')}</figcaption></figure>`).join('')}</section>`;
   const sheetPath = join(outDir, `sheet-${sheet}-${language}.html`);
   writeFileSync(sheetPath, html);
   await page.setViewportSize({width: 1500, height: 900});
   await page.goto('file://' + sheetPath);
   await page.waitForFunction(() => [...document.images].every(image => image.complete));
   await page.screenshot({path: join(outDir, `sheet-${sheet}-${language}.png`), fullPage: true});
  }
 }
 console.log(JSON.stringify({event: 'dashboard_visual_matrix', shots: report.shots.length,
  failures: report.failures, errors, files: readdirSync(outDir).length}));
 assert.deepEqual(report.failures, []);
 assert.deepEqual(errors, []);
} finally {
 await browser?.close();
 await server.close();
 if (api.listening) await new Promise(resolve => api.close(resolve));
 documents.close();
 rmSync(directory, {recursive: true, force: true});
}
