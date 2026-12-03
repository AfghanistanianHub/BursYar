// Browser rendering of the seven personas, with screenshots as evidence.
//
// The API and plan-sync chain is verified by persona-journeys.mjs; this script
// checks what a student actually sees for each persona in the academic record,
// the language record and the saved-plan guidance, and captures the rendered
// matrix for English, Dari and Pashto at six widths.
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, mkdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {createPlanRecord} from '../src/plan-record.js';

const OUT = 'verification/artifacts/personas';
const SCHOLARSHIP = 'ubc-international-scholars-2027';
// The panel localizes the server's classification code; it never invents one.
const CLASS_LABELS = {technical_vocational: 'Technical and vocational', university_first_degree: 'University first degree', university_postgraduate_degree: 'University postgraduate degree'};
mkdirSync(OUT, {recursive: true});

const server = await createServer({server: {host: '127.0.0.1', port: 0}});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'bursyar-persona-browser-'));
const documents = new DocumentStore(join(directory, 'documents.db'));
const api = createInferenceServer({
 projectId: 'demo-bursyar', origin: url, documents,
 catalog: createScholarshipCatalog(defaultCatalog),
 quota: {reserve() { throw Error('Inference forbidden in persona verification'); }},
 infer: async () => { throw Error('Inference forbidden in persona verification'); },
 verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true})
});

const ielts = (overall, takenOn = '2026-06-01') => ({
 kind: 'ielts_academic', overall,
 sections: Object.fromEntries(['reading', 'listening', 'writing', 'speaking'].map(name => [name, overall])),
 takenOn
});

const personas = [
 {
  id: 'grade-12', classification: 'secondary', missing: 0, status: 'unknown', guidance: 1,
  profile: {educationCountry: 'AF', credentialType: 'grade_12_general', completion: 'awarded', started: {calendar: 'solar_hijri', year: 1400}, ended: {calendar: 'solar_hijri', year: 1402}, transcriptAvailable: true, graduationCertificateAvailable: true, qualificationInstitution: 'Ghazi High School', academicScore: {score: 85, scale: 100}},
  document: 'SYNTHETIC PERSONA RECORD\nDegree: secondary\nGPA: 3.6/4'
 },
 {
  id: 'class-14', classification: 'technical_vocational', missing: 1, status: 'not_met', guidance: 3,
  profile: {educationCountry: 'AF', credentialType: 'class_14_vocational', completion: 'awarded', started: {calendar: 'solar_hijri', year: 1398}, ended: {calendar: 'solar_hijri', year: 1401}, transcriptAvailable: false, graduationCertificateAvailable: true, qualificationInstitution: 'Kabul Technical Institute', qualificationProgramme: 'Electrical technology', academicScore: {score: 78, scale: 100}},
  certificate: ielts(6), document: 'SYNTHETIC PERSONA RECORD\nDegree: secondary'
 },
 {
  id: 'interrupted', classification: 'university_first_degree', missing: 1, status: 'not_met', guidance: 3,
  profile: {educationCountry: 'AF', credentialType: 'bachelor', completion: 'interrupted', started: {calendar: 'gregorian', year: 2021}, ended: {calendar: 'gregorian', year: 2023}, transcriptAvailable: true, graduationCertificateAvailable: false, qualificationInstitution: 'Kabul University', qualificationProgramme: 'Computer science'},
  certificate: ielts(7, '2024-12-01'), document: 'SYNTHETIC PERSONA RECORD\nDegree: bachelor'
 },
 {
  id: 'no-transcripts', classification: 'university_first_degree', missing: 1, status: 'met', guidance: 2,
  profile: {educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded', started: {calendar: 'gregorian', year: 2017}, ended: {calendar: 'gregorian', year: 2021}, transcriptAvailable: false, graduationCertificateAvailable: true, qualificationInstitution: 'Herat University', qualificationProgramme: 'Economics'},
  certificate: ielts(7), document: 'SYNTHETIC PERSONA RECORD\nDegree: bachelor\nGPA: 3.2/4'
 },
 {
  id: 'contradictory', classification: 'university_first_degree', missing: 0, status: 'unknown', guidance: 2, conflicts: true,
  profile: {educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded', started: {calendar: 'solar_hijri', year: 1405}, ended: {calendar: 'solar_hijri', year: 1400}, transcriptAvailable: true, graduationCertificateAvailable: true, qualificationInstitution: 'Balkh University'},
  document: 'SYNTHETIC PERSONA RECORD\nDegree: master'
 },
 {
  id: 'disputed', classification: 'university_first_degree', missing: 0, status: 'met', guidance: 2, conflicts: true, languageConflict: true,
  profile: {educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded', started: {calendar: 'gregorian', year: 2018}, ended: {calendar: 'gregorian', year: 2022}, transcriptAvailable: true, graduationCertificateAvailable: true, qualificationInstitution: 'Nangarhar University'},
  certificate: ielts(7),
  document: 'SYNTHETIC PERSONA RECORD\nIELTS Academic: overall=7.5; listening=7.5; reading=7.5; writing=7.5; speaking=7.5',
  extra: ['SYNTHETIC PERSONA RECORD\nDegree: master', 'SYNTHETIC PERSONA RECORD\nDegree: bachelor'],
  dispute: true
 },
 {
  id: 'unknown-equivalency', classification: 'university_postgraduate_degree', missing: 0, status: 'met', guidance: 1,
  profile: {educationCountry: 'AF', credentialType: 'master', completion: 'awarded', started: {calendar: 'gregorian', year: 2019}, ended: {calendar: 'gregorian', year: 2021}, transcriptAvailable: true, graduationCertificateAvailable: true, qualificationInstitution: 'American University of Afghanistan', qualificationProgramme: 'Public policy', academicScore: {score: 3.7, scale: 4}},
  certificate: {kind: 'cambridge_c1_advanced', overall: 180, sections: null, takenOn: '2026-03-01'},
  document: 'SYNTHETIC PERSONA RECORD\nDegree: master\nGPA: 3.7/4'
 }
];

let base;
let browser;
let currentUid = '';
const call = async (uid, path, {method = 'GET', body} = {}) => {
 const response = await fetch(base + path, {
  method, headers: {authorization: 'Bearer ' + uid, origin: url, 'content-type': 'application/json'},
  body: body === undefined ? undefined : JSON.stringify(body)
 });
 assert.ok(response.ok, `${method} ${path} → ${response.status}`);
 return response.json();
};

async function seed(persona) {
 const uid = 'browser-' + persona.id;
 const values = {...persona.profile};
 if (persona.certificate) values.languageCertificate = persona.certificate;
 await call(uid, '/api/profile', {method: 'PUT', body: {consent: true, values}});
 for (const text of [persona.document, ...(persona.extra ?? [])]) {
  const doc = await call(uid, '/api/documents', {method: 'POST', body: {consent: true, mime: 'text/plain', text, extractionMethod: 'utf8_text', requestId: randomUUID()}});
  const opened = await call(uid, '/api/documents/' + doc.id);
  if (opened.pending.length) {
   await call(uid, `/api/documents/${doc.id}/review`, {method: 'POST', body: {decisions: Object.fromEntries(opened.pending.map(claim => [claim.id, {action: 'accept'}]))}});
  }
 }
 if (persona.dispute) {
  const owner = documents.owner(uid);
  const row = documents.db.prepare('SELECT data FROM profiles WHERE owner=?').get(owner);
  const profile = JSON.parse(row.data);
  if (profile.qualificationInstitution) profile.qualificationInstitution.reviewStatus = 'disputed';
  documents.db.prepare('UPDATE profiles SET data=? WHERE owner=?').run(JSON.stringify(profile), owner);
 }
 return uid;
}

try {
 await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
 base = `http://127.0.0.1:${api.address().port}`;
 for (const persona of personas) persona.uid = await seed(persona);

 browser = await chromium.launch({args: ['--no-sandbox'], executablePath: process.env.CHROMIUM_PATH || undefined});
 const context = await browser.newContext({viewport: {width: 1440, height: 900}});
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
 const authMock = `
    let user = null;
    const observers = new Set();
    function update(next){user = next;for(const observer of observers)observer(user);}
    export async function onAuthChange(observer){observers.add(observer);observer(user);return ()=>observers.delete(observer);}
    export async function signIn(){update({uid:'browser-'+new URLSearchParams(location.search).get('persona')});}
    export async function signOut(){update(null);}
    export async function getInferenceToken(){if(!user)throw Error('Sign in required');return user.uid;}
    export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'pilot':'closed_pilot'};}
    export function keepSignedIn(){return false;}
    export function setKeepSignedIn(){}
  `;
 await page.route('**/src/auth.js', route => route.fulfill({contentType: 'text/javascript', body: authMock}));
 await page.route('**/api/**', async route => {
  const request = route.request();
  const target = new URL(request.url());
  const path = target.pathname + target.search;
  const response = await fetch(base + path, {
   method: request.method(),
   headers: {authorization: 'Bearer ' + currentUid, origin: url, 'content-type': 'application/json'},
   body: request.postData() ?? undefined
  });
  await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()});
 });

 async function openPersona(persona) {
  currentUid = persona.uid;
  await page.goto(url + '/?persona=' + persona.id + '#dashboard/documents');
  await expect(page.locator('#top')).toBeVisible();
  await page.locator('.site .account summary').click();
  await page.locator('#account-controls button').first().click();
  const dashboard = page.locator('#student-dashboard');
  await expect(dashboard.getByRole('heading', {name: 'Documents & profile', exact: true})).toBeVisible();
  const record = dashboard.locator('.academic-profile');
  await expect(record.getByRole('heading', {name: 'Academic record', exact: true})).toBeVisible();
  await expect(record.getByText(CLASS_LABELS[persona.classification] ?? persona.classification, {exact: false}).first()).toBeVisible();
  await expect(record.locator('.academic-fact .academic-badge[data-state=missing]')).toHaveCount(persona.missing);
  const guidance = record.locator('.academic-guidance-list li');
  await expect(guidance.first()).toBeVisible();
  assert.ok(await guidance.count() >= persona.guidance, `[${persona.id}] guidance count ${await guidance.count()} < ${persona.guidance}`);
  const language = dashboard.locator('.language-profile');
  if (!(await language.count())) {
   const mount = dashboard.locator('#language-profile-mount');
   throw Error(`[${persona.id}] language panel missing: ${(await mount.innerHTML()).slice(0, 1200)} errors=${JSON.stringify(errors.slice(0, 3))}`);
  }
  await expect(language.getByRole('heading', {name: 'Language evidence', exact: true})).toBeVisible();
  // The merged intelligence workstream reviews three policies. The panel must
  // offer each one and recompute the verdict on selection, not just label UBC.
  const policy = language.locator('#language-policy');
  await expect(policy).toHaveCount(1);
  assert.equal(await policy.locator('option').count(), 3, `[${persona.id}] policy options`);
  if (persona.id === 'grade-12') {
   await policy.selectOption('oxford-graduate');
   await expect(language.locator('.language-policy')).toContainText('University of Oxford');
   await policy.selectOption('ubc-undergraduate');
   await expect(language.locator('.language-policy')).toContainText('Reviewed source');
  }
  if (persona.certificate) await expect(language.locator('.academic-statusbar .academic-badge[data-state=' + persona.status + ']')).toBeVisible();
  else await expect(language.locator('.academic-empty')).toBeVisible();
  if (persona.conflicts) await expect(record.locator('.academic-conflicts')).toBeVisible();
  if (persona.languageConflict) await expect(language.locator('.academic-conflicts')).toBeVisible();
  return dashboard;
 }

 // A plan for the persona is written through the account API, exactly as a
// device push would, so the rendered card is the real synchronized record.
async function seedPlan(persona) {
 const headers = {authorization: 'Bearer ' + persona.uid, origin: url, 'content-type': 'application/json'};
 const response = await fetch(base + '/api/evaluate', {method: 'POST', headers, body: JSON.stringify({scholarshipId: SCHOLARSHIP})});
 if (!response.ok) throw Error(`[${persona.id}] evaluate → ${response.status}`);
 const evaluation = await response.json();
 const plan = buildAssessmentPlan({
  scholarshipId: SCHOLARSHIP,
  title: 'UBC International Scholars Program (2027 undergraduate entry)',
  sourceUrl: evaluation.results?.[0]?.source?.url ?? null,
  sourceDigest: evaluation.results?.[0]?.source?.digest ?? null,
  results: evaluation.results,
  summary: evaluation.summary,
  coverage: evaluation.coverage,
  evaluatedAt: new Date().toISOString(),
  qualificationActions: evaluation.qualificationActions,
  languageGuidance: evaluation.languageGuidance
 });
 const saved = await fetch(base + '/api/plans/' + plan.scholarshipId, {method: 'PUT', headers, body: JSON.stringify({version: 0, requestId: randomUUID(), record: createPlanRecord(plan)})});
 if (!saved.ok) throw Error(`[${persona.id}] seed plan → ${saved.status} ${await saved.text()}`);
 assert.ok(plan.steps.filter(step => step.kind).length > 0, `[${persona.id}] the plan carries guidance steps`);
 return plan;
}

// Called with a signed-in page: a hash change keeps the session and the plans
// route pulls the account copy seeded above.
async function openPlans(locale, width, tag) {
 await page.evaluate(() => { location.hash = '#dashboard/assessments'; });
 await page.locator('#dashboard-language').selectOption(locale);
 await page.setViewportSize({width, height: 900});
 const plan = page.locator('#dashboard-plan');
 await expect(plan.locator('.dashboard-plan-guidance li').first()).toBeVisible({timeout: 20000});
 // A source link in a barrier header must never paint over the quoted excerpt.
 assert.deepEqual(await page.evaluate(() => {
  const problems = [];
  for (const link of document.querySelectorAll('#dashboard-plan .dashboard-plan-barriers li .dashboard-plan-source')) {
   const item = link.closest('li');
   const quote = item?.querySelector('blockquote');
   const a = link.getBoundingClientRect(), b = item.getBoundingClientRect();
   if (a.bottom > b.bottom + 1 || a.top < b.top - 1 || a.right > b.right + 1 || a.left < b.left - 1) problems.push('source link leaves its step');
   if (quote) {
    const q = quote.getBoundingClientRect();
    if (a.bottom > q.top + 1 && a.top < q.bottom - 1 && a.right > q.left + 1 && a.left < q.right - 1) problems.push('source link overlaps excerpt');
   }
  }
  return problems;
 }), [], tag + ' barrier layout');
 await page.screenshot({path: join(OUT, tag + '.png'), fullPage: true});
}

const summary = [];
 for (const persona of personas) {
  await seedPlan(persona);
  const dashboard = await openPersona(persona);
  summary.push({id: persona.id, classification: persona.classification, language: persona.status});
  if (persona.id === 'class-14') {
   // Accessibility of the new panels, once, on a populated persona.
   const axe = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
   assert.deepEqual(axe.violations.map(v => ({id: v.id, nodes: v.nodes.length})), [], 'academic and language panels');
   // The reader shows the stored document, its source text and the correction
   // record once a claim has been reviewed.
   const chooser = dashboard.getByLabel('Document', {exact: true});
   await chooser.selectOption({index: 0});
   await dashboard.getByRole('button', {name: 'Open selected document'}).click();
   await expect(dashboard.locator('.document-source')).toContainText('SYNTHETIC PERSONA RECORD');
   await expect(dashboard.locator('.document-reader-history')).toContainText('Accepted');
  }
  await page.screenshot({path: join(OUT, `${persona.id}-en-1440.png`), fullPage: true});
 }

 // The rendered matrix: one populated persona, six widths, three languages.
 const matrixPersona = personas[1];
 await openPersona(matrixPersona);
 for (const locale of ['en', 'fa', 'ps']) {
  await page.locator('#dashboard-language').selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('dir', locale === 'en' ? 'ltr' : 'rtl');
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
   await page.setViewportSize({width, height: 900});
   await expect(page.locator('.academic-profile')).toBeVisible();
   await expect(page.locator('.language-profile')).toBeVisible();
   const offenders = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1; }).slice(0, 8).map(el => el.tagName + '.' + String(el.className) + ' right=' + Math.round(el.getBoundingClientRect().right) + ' text=' + (el.textContent || '').trim().slice(0, 30)));
   assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${locale} ${width}px has no horizontal overflow: ${offenders.join(' | ')}`);
   await page.screenshot({path: join(OUT, `${matrixPersona.id}-${locale}-${width}.png`), fullPage: true});
  }
 }
 await openPlans('en', 1440, 'plans-en-1440');
 await openPlans('fa', 390, 'plans-fa-390');
 await page.evaluate(() => { location.hash = '#dashboard/documents'; });
 await page.locator('#dashboard-language').selectOption('en');
 await page.setViewportSize({width: 1440, height: 900});
 await expect(page.locator('.academic-profile')).toBeVisible();

 assert.deepEqual(errors, [], 'no page or console errors');
 assert.equal(summary.length, 7);
 console.log(JSON.stringify({ok: true, personas: summary, screenshots: 27}, null, 2));
} catch (error) {
 console.error(error);
 process.exitCode = 1;
} finally {
 await browser?.close().catch(() => {});
 await new Promise(resolve => api.close(resolve));
 documents.close();
 await server.close().catch(() => {});
 rmSync(directory, {recursive: true, force: true});
}
