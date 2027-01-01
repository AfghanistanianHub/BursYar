import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {researchScholarships} from '../src/research-catalog.js';

const server = await createServer({server:{host:'127.0.0.1',port:0}});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}`;
const directory = mkdtempSync(join(tmpdir(),'bursyar-dashboard-'));
const documents = new DocumentStore(join(directory,'documents.db'));
const student = 'dashboard-test-student';
let catalogNow;
const api = createInferenceServer({
  projectId:'demo-bursyar', origin:url, documents,
  // The reviewed catalog is the only source of rules; no inference is involved.
  catalog:createScholarshipCatalog(defaultCatalog,{now:()=>catalogNow ?? Date.now()}),
  quota:{reserve(){throw Error('Inference forbidden in dashboard verification');}},
  infer:async()=>{throw Error('Inference forbidden in dashboard verification');},
  verify:async token=>({uid:token,aud:'demo-bursyar',
    iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}})
});
let browser;
try {
  await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
  const apiUrl = `http://127.0.0.1:${api.address().port}`;
  const upload = await fetch(apiUrl+'/api/documents',{
    method:'POST',
    headers:{authorization:'Bearer '+student,origin:url,'content-type':'application/json'},
    body:JSON.stringify({text:'SYNTHETIC DASHBOARD DOCUMENT\nGPA: 3.4/4',mime:'text/plain',consent:true})
  });
  assert.equal(upload.status,201);
  const transcript = await upload.json();
  // A stated degree is a user declaration, not a verified credential. It exists
  // so the home view can be checked against the real research catalog.
  documents.updateProfile(student,{consent:true,values:{degree:'master'}});
  browser = await chromium.launch({args:['--no-sandbox'],
    executablePath:process.env.CHROMIUM_PATH || undefined});
  // A context rather than a bare page: the accessibility scanner runs its own
  // page in the same context and refuses a context-less browser page.
  const context = await browser.newContext({viewport:{width:1280,height:900}});
  const page = await context.newPage();
  const errors = [];
  const unexpectedResponses = [];
  let unavailable = false;
  let deniedDocuments = 0;
  let deniedDocumentsInConsole = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if(message.type()!=='error')return;
    // The deliberate outage below really is a 503 and Chromium logs the resource
    // failure itself. Ignore only that exact line while `unavailable` is set, so
    // every other console error still fails this run.
    if (/\/api\/documents(?:\?|$)/.test(message.location().url) &&
        message.text().startsWith('Failed to load resource: the server responded with a status of 403')) {
      deniedDocumentsInConsole++;
      return;
    }
    if(unavailable && message.text().startsWith('Failed to load resource: the server responded with a status of 503'))return;
    errors.push(message.text()+' @ '+message.location().url);
  });
  page.on('response', response => {
    if(response.status()<500)return;
    const path = new URL(response.url()).pathname;
    if(unavailable && path==='/api/documents')return;
    unexpectedResponses.push(response.status()+' '+path);
  });
  const authMock = `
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
  `;
  await page.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript', body:authMock}));
  const proxy = async route=>{
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path==='/api/analyze') throw Error('Inference forbidden');
    if (unavailable && path==='/api/documents') {
      return route.fulfill({status:503,json:{error:'unavailable'}});
    }
    const authorization=request.headers().authorization;
    const response = await fetch(apiUrl+path,{
      method:request.method(),
      headers:{...(authorization?{authorization}:{}),origin:url,'content-type':'application/json'},
      body:request.postData() ?? undefined
    });
    await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
  };
  await page.route('**/api/**', proxy);
  const denyPilotDocuments = async route => {
    if (route.request().method() !== 'GET') return route.fallback();
    deniedDocuments++;
    await route.fulfill({status:403, json:{code:'account_not_enrolled'}});
  };
  await page.route('**/api/documents', denyPilotDocuments);
  await page.goto(url+'/#dashboard/documents');
  await expect(page.locator('#top')).toBeVisible();
  await expect(page.locator('#documents-mount')).toBeHidden();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  const dashboard = page.locator('#student-dashboard');
  try {
    await expect(dashboard.getByRole('heading',{name:'Documents & profile',exact:true})).toBeVisible();
  } catch(error) {
    const state = await page.evaluate(()=>({
      hash:location.hash,
      dashboardPresent:!!document.querySelector('#student-dashboard'),
      dashboardText:document.querySelector('#student-dashboard')?.textContent?.slice(0,500),
      accountControls:document.querySelector('#account-controls')?.textContent,
      alerts:[...document.querySelectorAll('[role=alert]')].map(el=>el.textContent?.slice(0,250))
    }));
    throw new Error('Dashboard did not open after mock sign-in: '+JSON.stringify({state,errors})+'; '+error.message);
  }
  await expect(dashboard.locator('#documents-mount')).toBeVisible();
  const uploadControl = dashboard.locator('#documents-mount form button[type="submit"]');
  await expect.poll(() => deniedDocuments).toBeGreaterThan(0);
  await expect(uploadControl).toBeDisabled();
  await page.unroute('**/api/documents', denyPilotDocuments);
  await dashboard.getByRole('button',{name:'Refresh list'}).click();
  await expect(uploadControl).toBeEnabled();

  // The dashboard route loads the saved profile itself; a returning student
  // must not have to find a secondary "Load" button to see their own data.
  await expect(dashboard.locator('#profile-degree')).toHaveValue('master');
  const scaleMapping = await page.evaluate(async () => {
   const {renderGuidedMapping} = await import('/src/documents.js');
   const container = document.createElement('div');
   document.body.append(container);
   let saved = null;
   renderGuidedMapping(container, {text:'Synthetic GPA: 3.4 out of 5', pending:[]}, 'en', fields => {saved = fields;});
   const scale = container.querySelector('#map-scale');
   const initial = scale.value;
   container.querySelector('#map-gpa').value = '3.4';
   container.querySelector('#map-line-gpa').value = 'Synthetic GPA: 3.4 out of 5';
   container.querySelector('form').requestSubmit();
   const missingScaleRejected = saved === null;
   scale.value = '5';
   container.querySelector('form').requestSubmit();
  await Promise.resolve();
   const result = {initial, missingScaleRejected, saved};
   container.remove();
   return result;
  });
  assert.equal(scaleMapping.initial, '');
  assert.equal(scaleMapping.missingScaleRejected, true);
  assert.deepEqual(scaleMapping.saved[0].value, {gpa:3.4,scale:5});

  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(dashboard.getByRole('heading',{name:'My dashboard'})).toBeVisible();
  await expect(dashboard.getByText('1 document to review',{exact:true})).toBeVisible();
  // The home summary must come from saved data: four readiness steps, and leads
  // matched by the declared degree once the private profile answers.
  await expect(dashboard.getByRole('heading',{name:'Application readiness'})).toBeVisible();
  await expect(dashboard.locator('.dashboard-step')).toHaveCount(4);
  await expect(dashboard.getByText('not an eligibility decision',{exact:false})).toBeVisible();
  await expect.poll(()=>dashboard.locator('.dashboard-lead').count()).toBeGreaterThan(0);
  assert.ok(await dashboard.locator('.dashboard-lead a[href^="https://"]').count() > 0, 'each lead keeps its official source link');
  const firstLead = dashboard.locator('.dashboard-lead').first();
  const leadUrl = await firstLead.locator('.dashboard-lead-source').getAttribute('href');
  await firstLead.getByRole('link', {name:'Review this opportunity'}).click();
  await expect(dashboard.locator('#source-url')).toHaveValue(leadUrl);
  await expect(dashboard.locator('#source-url')).toBeFocused();
  await page.goto(url + '/#dashboard');
  await expect(dashboard.locator('.dashboard-lead').first()).toBeVisible();
  await expect(dashboard.getByText('1 saved fact',{exact:true})).toBeVisible();
  await dashboard.getByRole('link',{name:'Review extracted details'}).click();
  await expect(dashboard.locator('.document-source')).toContainText('GPA: 3.4/4');
  await dashboard.getByRole('combobox',{name:'Approve reviewed claims'}).selectOption('accept');
  await dashboard.getByRole('button',{name:'Approve reviewed claims',exact:true}).click();
  await expect.poll(()=>documents.list(student)[0]?.reviewed).toBe(true);
  assert.deepEqual(documents.profile(student).gpa?.value,{gpa:3.4,scale:4});
  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(dashboard.getByText('1 saved document',{exact:true})).toBeVisible();
  await expect(dashboard.getByRole('link',{name:'Open assessments'})).toBeVisible();

  // The saved list belongs to the account, not to the browser: a guest list in
  // the same storage must not appear in the signed-in Saved scholarships view.
  const guestSaved = [researchScholarships[1].id];
  await page.evaluate(ids => localStorage.setItem('bursyar:research-saved:v1', JSON.stringify(ids)), guestSaved);
  await dashboard.getByRole('link',{name:'Saved scholarships',exact:true}).click();
  await expect(dashboard.getByText('No saved scholarships yet',{exact:true})).toBeVisible();
  await dashboard.getByRole('link',{name:'Browse scholarships'}).click();
  await expect(page.locator('#research-explorer')).toBeVisible();
  const saveControl = page.locator('[data-research-save]').first();
  const savedId = await saveControl.getAttribute('data-research-save');
  await saveControl.click();
  await page.locator('#dashboard-entry').click();
  await expect(dashboard.getByText('1 saved scholarship',{exact:true})).toBeVisible();
  await dashboard.getByRole('link',{name:'Saved scholarships',exact:true}).click();
  await expect(dashboard.locator('.dashboard-saved-list li')).toHaveCount(1);
  const savedState = await page.evaluate(uid => ({
    account: JSON.parse(localStorage.getItem('bursyar:research-saved:v1:account:' + encodeURIComponent(uid)) ?? '[]'),
    guest: JSON.parse(localStorage.getItem('bursyar:research-saved:v1') ?? '[]')
  }), student);
  assert.deepEqual(savedState.account, [savedId], 'the signed-in save is persisted under the account');
  assert.deepEqual(savedState.guest, guestSaved, 'the guest list must not leak into the account list');
  await page.reload();
  await expect(page.locator('#top')).toBeVisible();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(dashboard.locator('.dashboard-saved-list li')).toHaveCount(1);

  await dashboard.getByRole('link',{name:'Assessments',exact:true}).click();
  await expect(dashboard.locator('#local-assessment')).toBeVisible();
  await page.goBack();
  await expect(dashboard.locator('.dashboard-saved-list li')).toHaveCount(1);
  await dashboard.locator('[data-saved-clear]').click();
  await expect(dashboard.getByText('No saved scholarships yet',{exact:true})).toBeVisible();
  await expect(dashboard.locator('.dashboard-saved-empty a')).toBeFocused();
  const clearedState = await page.evaluate(uid => ({
    account: JSON.parse(localStorage.getItem('bursyar:research-saved:v1:account:' + encodeURIComponent(uid)) ?? '[]'),
    guest: JSON.parse(localStorage.getItem('bursyar:research-saved:v1') ?? '[]')
  }), student);
  assert.deepEqual(clearedState.account, [], 'deleting the saved list clears the account copy');
  assert.deepEqual(clearedState.guest, guestSaved, 'deleting the account list leaves the guest list unchanged');

  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  assert.equal(await dashboard.locator('h1').evaluate(el=>getComputedStyle(el).fontWeight),'400');
  const accessibility = async label => {
    const axe = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    assert.deepEqual(axe.violations.map(v=>({id:v.id,nodes:v.nodes.length})),[],`dashboard ${label}`);
  };
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await accessibility(`${width}px`);
  }
  for (const language of ['fa','ps','en']) {
    await dashboard.locator('select').selectOption(language);
    await expect(page.locator('html')).toHaveAttribute('dir',language==='en'?'ltr':'rtl');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await accessibility(`${language} at 1280px`);
  }

  // Application plan: one reviewed assessment becomes a durable record of the
  // requirement-by-requirement position, with the evidence each gap needs.
  await dashboard.getByRole('link',{name:'Assessments',exact:true}).click();
  await expect(dashboard.getByRole('heading',{name:'Application plan'})).toBeVisible();
  await expect(dashboard.getByText('No plan yet. Assess a reviewed scholarship below to start one.',{exact:true})).toBeVisible();
  await dashboard.getByRole('button',{name:'Load reviewed scholarships'}).click();
  await dashboard.locator('#local-program').selectOption('oxford-clarendon-exclusions');
  await dashboard.getByRole('button',{name:'Assess saved profile'}).click();
  const plan = dashboard.locator('.dashboard-plan-card');
  await expect(plan).toHaveCount(1);
  await expect(plan.getByRole('heading',{name:'Clarendon Fund scholarships (Oxford, graduate)'})).toBeVisible();
  // Both reviewed exclusions are unknown: the profile never stated them, and an
  // unstated exclusion is missing evidence, never an ineligibility finding.
  await expect(plan.locator('.dashboard-plan-barriers > li')).toHaveCount(2);
  // Language guidance is a separate preparation list, never a requirement barrier.
  await expect(plan.locator('.dashboard-plan-guidance-list > li')).toHaveCount(1);
  await expect(plan.locator('.dashboard-plan-guidance')).toContainText('Qualification and language actions');
  await expect(plan.locator('.dashboard-plan-barriers > li').first().locator('blockquote')).toContainText('deferred graduate offer');
  await expect(plan.getByText('Evidence needed: offer or enrolment document',{exact:false}).first()).toBeVisible();
  // The card and every barrier behind it point at the same official page.
  await expect(plan.locator('.dashboard-plan-source[href="https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants"]').first()).toBeVisible();
  const planSteps = plan.locator('.dashboard-plan-barriers > li');
  await expect(planSteps.first().getByText('Your next step', {exact:true})).toBeVisible();
  await expect(planSteps.last().getByText('Your next step', {exact:true})).toBeHidden();
  await planSteps.first().locator('details summary').click();
  await expect(planSteps.first().locator('blockquote')).toBeVisible();
  await plan.getByText('Evidence Support · Assessment scope and progress', {exact:true}).click();
  await expect(plan.getByText('The counts cover the requirements reviewed', {exact:false})).toBeVisible();
  await expect(plan.locator('.dashboard-plan-scope')).toContainText('Needs Review');
  // Recording a preparation step is a device note; it must survive a reload.
  await plan.locator('.dashboard-plan-barriers .dashboard-plan-step input').first().check();
  await expect(dashboard.locator('.dashboard-plan-progress')).toContainText('1 / 3');
  await expect(planSteps.first().getByText('Your next step', {exact:true})).toBeVisible();
  await expect(planSteps.last().getByText('Your next step', {exact:true})).toBeHidden();
  // Only the recorded step may read as done; the other barrier stays open.
  assert.deepEqual(await plan.locator('.dashboard-plan-barriers > li').evaluateAll(nodes => nodes.map(node => node.dataset.done)), ['false', 'true']);
  // The visual state follows the control, not the other way round.
  assert.deepEqual(await plan.locator('.dashboard-plan-action').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).textDecorationLine)), ['none', 'line-through']);
  await page.reload();
  await expect(page.locator('#top')).toBeVisible();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(1);
  await expect(dashboard.locator('.dashboard-plan-barriers .dashboard-plan-step input').last()).toBeChecked();
  await expect(dashboard.locator('.dashboard-plan-barriers > li').first().getByText('Your next step', {exact:true})).toBeVisible();
  // The record is an application tracker, not only an evaluation: a recorded
  // deadline, a self-reported status and the student's own notes are persisted
  // with it, and none of them is inferred.
  await dashboard.locator('.dashboard-plan-deadline input[type=date]').fill('2026-12-05');
  await dashboard.getByRole('button',{name:'Record deadline'}).click();
  await expect(dashboard.locator('.dashboard-plan-deadline-value')).toContainText('recorded by you');
  await dashboard.locator('.dashboard-plan-field select').selectOption('submitted');
  await expect(dashboard.locator('.dashboard-plan-field select')).toHaveValue('submitted');
  // The chosen status never claims BursYar submitted anything.
  await expect(dashboard.getByText('Your own record. BursYar does not submit applications or confirm admission.',{exact:true})).toBeVisible();
  await dashboard.locator('.dashboard-plan-note-form textarea').fill('Ask admissions about the transcript scale');
  await dashboard.getByRole('button',{name:'Add note'}).click();
  await expect(dashboard.locator('.dashboard-plan-note-list')).toContainText('Ask admissions about the transcript scale');
  await page.reload();
  await expect(page.locator('#top')).toBeVisible();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(dashboard.locator('.dashboard-plan-field select')).toHaveValue('submitted');
  await expect(dashboard.locator('.dashboard-plan-deadline-value')).toContainText('2026');
  await expect(dashboard.locator('.dashboard-plan-note-list')).toContainText('Ask admissions about the transcript scale');
  // Push this device's record to the account before opening the other device.
  await dashboard.getByRole('button',{name:'Save to account now'}).click();
  await expect(dashboard.locator('.dashboard-plan-status')).toHaveText('Saved in your account.');
  await expect(dashboard.locator('.dashboard-plan-sync')).toHaveText('Saved in your account');

  // A second device: separate browser context, same account, its own storage.
  // Everything above must arrive from the account, including the notes.
  // A desktop-width second device so the full navigation labels are exposed to
  // assistive technology; the narrow layout is exercised on the first device.
  const deviceB = await browser.newContext({viewport:{width:1024,height:800}});
  const pageB = await deviceB.newPage();
  const errorsB = [];
  pageB.on('pageerror', error => errorsB.push(error.message));
  pageB.on('console', message => { if(message.type()==='error')errorsB.push(message.text()); });
  await pageB.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript', body:authMock}));
  await pageB.route('**/api/**', proxy);
  await pageB.goto(url+'/#dashboard/documents');
  await expect(pageB.locator('#top')).toBeVisible();
  if (!(await pageB.locator('.site details.account').evaluate(el => el.open))) await pageB.locator('.site .account summary').click();
  await pageB.locator('#account-controls button.bx-auth-primary').first().click();
  const dashboardB = pageB.locator('#student-dashboard');
  try {
   await expect(dashboardB.getByRole('heading',{name:'Documents & profile',exact:true})).toBeVisible();
  } catch (error) {
   const state = await pageB.evaluate(()=>({hash:location.hash,text:document.body.textContent?.slice(0,400),controls:document.querySelector('#account-controls')?.textContent}));
   throw new Error('Second device did not open the dashboard: '+JSON.stringify({state,errorsB})+' '+error.message);
  }
  await dashboardB.getByRole('link',{name:'Assessments',exact:true}).click();
  await expect(dashboardB.locator('.dashboard-plan-card')).toHaveCount(1);
  await expect(dashboardB.locator('.dashboard-plan-field select')).toHaveValue('submitted');
  await expect(dashboardB.locator('.dashboard-plan-deadline-value')).toContainText('2026');
  await expect(dashboardB.locator('.dashboard-plan-note-list')).toContainText('Ask admissions about the transcript scale');
  // The other device records the second step; the account must keep both.
  await dashboardB.locator('.dashboard-plan-barriers .dashboard-plan-step input').first().check();
  await dashboardB.getByRole('button',{name:'Save to account now'}).click();
  await expect(dashboardB.locator('.dashboard-plan-status')).toHaveText('Saved in your account.');
  await dashboard.getByRole('button',{name:'Save to account now'}).click();
  await expect(dashboard.locator('.dashboard-plan-progress')).toContainText('2 / 3');
  assert.deepEqual(await dashboard.locator('.dashboard-plan-barriers .dashboard-plan-step input').evaluateAll(nodes => nodes.map(node => node.checked)), [true,true]);
  await expect(dashboard.locator('.dashboard-plan-note-list')).toContainText('Ask admissions about the transcript scale');
  // The home ledger counts the durable plan, not only this session's analysis.
  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(dashboard.getByText('1 saved plan',{exact:true})).toBeVisible();
  await dashboard.getByRole('link',{name:'Assessments',exact:true}).click();
  // Rechecking reads the current reviewed source and the current private
  // profile server-side, so new evidence changes the answer without re-entry.
  await dashboard.getByRole('button',{name:'Recheck saved plans'}).click();
  await expect(dashboard.locator('.dashboard-plan-status')).toHaveText('Saved plans rechecked against the current reviewed source.');
  await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(1);
  for (const width of [320,390,768,1440]) {
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`plan overflow at ${width}px`);
   await accessibility(`plan at ${width}px`);
    if (process.env.BURSYAR_SCREENSHOT_DIR) await plan.screenshot({path:join(process.env.BURSYAR_SCREENSHOT_DIR,`plan-${width}.png`)});
  }
  await dashboard.getByRole('button',{name:'Remove plan'}).click();
  await expect(dashboard.locator('.dashboard-plan-status')).toHaveText('Plan removed from this device.');
  await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(0);
  // The deletion is committed to the account as a tombstone, and the other
  // device observes it rather than keeping a plan the student removed.
  await expect.poll(async () => {
    const response = await fetch(apiUrl+'/api/plans',{headers:{authorization:'Bearer '+student,origin:url}});
    const body = await response.json();
    return body.plans.length===1 && body.plans.every(row => row.deleted===true);
  },{timeout:10000}).toBe(true);
  const pulled = pageB.waitForResponse(response => new URL(response.url()).pathname==='/api/plans',{timeout:15000});
  await pageB.reload();
  await expect(pageB.locator('#top')).toBeVisible();
  if (!(await pageB.locator('.site details.account').evaluate(el => el.open))) await pageB.locator('.site .account summary').click();
  await pageB.locator('#account-controls button.bx-auth-primary').first().click();
  await pulled;
  await expect.poll(async () => {
   if (await dashboardB.locator('.dashboard-plan-card').count() === 0) return 0;
   return await pageB.evaluate(() => ({
    outbox: localStorage.getItem('bursyar:plan-outbox:v1:dashboard-test-student'),
    plans: localStorage.getItem('bursyar:application-plans:v2:dashboard-test-student')?.slice(0, 300),
    chip: document.querySelector('.dashboard-plan-sync')?.textContent
   }));
  },{timeout:10000}).toBe(0);
  await expect(dashboardB.locator('.dashboard-plan-card')).toHaveCount(0);
  await expect(dashboardB.getByText('No plan yet. Assess a reviewed scholarship below to start one.',{exact:true})).toBeVisible();
  assert.deepEqual(errorsB,[]);
  await deviceB.close();
  await page.setViewportSize({width:1280,height:900});

  await dashboard.getByRole('link',{name:'Documents & profile',exact:true}).click();
  const deletion = await fetch(apiUrl+'/api/documents/'+transcript.id,{
    method:'DELETE',headers:{authorization:'Bearer '+student,origin:url}
  });
  assert.equal(deletion.status,200);
  await dashboard.getByRole('button',{name:'Refresh list'}).click();
  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(dashboard.getByRole('link',{name:'Add a document'})).toBeVisible();
  await dashboard.getByRole('link',{name:'Add a document'}).click();
  unavailable = true;
  await dashboard.getByRole('button',{name:'Refresh list'}).click();
  await dashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  await expect(dashboard.getByText('Document status unavailable',{exact:true})).toBeVisible();

  // Enter a source under the current account, then sign out through the dashboard.
  await page.evaluate(()=>{location.hash='assistant';});
  const sourceUrl = page.locator('#source-url');
  await sourceUrl.fill('https://university.example/private-application');
  await page.locator('#dashboard-entry').click();
  await dashboard.locator('.account summary').click();
  await dashboard.locator('#account-controls button').last().click();
  await expect(dashboard).toBeHidden();
  await expect(page.locator('#top')).toBeVisible();
  await expect(sourceUrl).toHaveValue('');
  await expect(page.locator('#open-source')).not.toHaveAttribute('href', /.+/);
  unavailable = false;
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(dashboard).toBeVisible();
  const reviewedUrl = 'https://example.edu/graduate/award';
  await dashboard.getByRole('link',{name:'Assessments',exact:true}).click();
  const eligibility = dashboard.locator('#eligibility-mount');
  await expect(dashboard.locator('#analyze-form')).toBeAttached();
  await expect(eligibility.getByRole('button', {name:'Save this action plan'})).toHaveCount(0);
  await page.evaluate(sourceUrl => {
    const compilation = { rules: [{
      id: 'degree', type: 'minimum_degree', minimum: 'bachelor', ambiguous: false,
      sourceUrl, sourceExcerpt: 'A bachelor’s degree is required for this synthetic award.',
    }] };
    document.querySelector('#analyze-form').analysis = {url: sourceUrl, data: {compilation}};
    document.dispatchEvent(new CustomEvent('bursyar:compilation', {detail: compilation}));
  }, reviewedUrl);
  await eligibility.locator('#eligibility-degree').selectOption('bachelor');
  await expect(eligibility.locator('#eligibility-result')).toHaveAttribute('data-status', 'met');
  await eligibility.getByRole('button', {name:'Save this action plan'}).click();
  await expect(eligibility.getByText('Action plan saved on this device.')).toBeVisible();
  const sourcePlan = dashboard.locator('.dashboard-plan-card').filter({has:page.locator('a[href="'+reviewedUrl+'"]')});
  await expect(sourcePlan).toHaveCount(1);
  await expect(sourcePlan).toHaveAttribute('data-summary', 'unknown');
  await page.reload();
  await expect(page.locator('#top')).toBeVisible();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(sourcePlan).toHaveCount(1);
  catalogNow = Date.parse('2026-12-11T12:00:00Z');
  await dashboard.getByRole('button',{name:'Load reviewed scholarships'}).click();
  await dashboard.locator('#local-program').selectOption('sfu-communication-phd-2027');
  await dashboard.getByRole('button',{name:'Assess saved profile'}).click();
  const sfuPlan = dashboard.locator('.dashboard-plan-card').filter({hasText:'Simon Fraser University'});
  await expect(sfuPlan).toHaveAttribute('data-summary','unknown');
  await expect(sfuPlan.locator('.dashboard-plan-barriers > li')).toHaveCount(3);
  await expect(sfuPlan.locator('.dashboard-plan-scope')).toContainText('Evidence Support');
  await dashboard.getByRole('button',{name:'Save to account now'}).click();
  await expect(dashboard.locator('.dashboard-plan-status')).toHaveText('Saved in your account.');
  await page.reload();
  await expect(page.locator('#top')).toBeVisible();
  if (!(await page.locator('.site details.account').evaluate(el => el.open))) await page.locator('.site .account summary').click();
  await page.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(sfuPlan.locator('.dashboard-plan-barriers > li')).toHaveCount(3);

  const noDocumentStudent = 'dashboard-no-document-student';
  const noDocumentContext = await browser.newContext({viewport:{width:1280,height:900}});
  const noDocumentPage = await noDocumentContext.newPage();
  await noDocumentPage.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript',body:authMock.replaceAll(student,noDocumentStudent)}));
  await noDocumentPage.route('**/api/**', proxy);
  await noDocumentPage.goto(url+'/#dashboard/documents');
  if (!(await noDocumentPage.locator('.site details.account').evaluate(el => el.open))) await noDocumentPage.locator('.site .account summary').click();
  await noDocumentPage.locator('#account-controls button.bx-auth-primary').first().click();
  const noDocumentDashboard = noDocumentPage.locator('#student-dashboard');
  await expect(noDocumentDashboard.getByRole('heading',{name:'Documents & profile',exact:true})).toBeVisible();
  await noDocumentDashboard.locator('#profile-degree').selectOption('master');
  await noDocumentDashboard.locator('#profile-targetDegree').selectOption('doctorate');
  await noDocumentDashboard.locator('#profile-consent').check();
  await noDocumentDashboard.locator('#profile-form button[type=submit]').click();
  await expect(noDocumentDashboard.locator('#profile [role=status]')).toContainText('Profile saved.');
  assert.equal(documents.list(noDocumentStudent).length,0);
  await noDocumentDashboard.getByRole('link',{name:'Dashboard',exact:true}).click();
  const sfuLead = noDocumentDashboard.locator('.dashboard-lead').filter({hasText:'Simon Fraser University'});
  await expect(sfuLead).toHaveCount(1);
  const sfuSource = await sfuLead.locator('.dashboard-lead-source').getAttribute('href');
  await sfuLead.getByRole('link',{name:'Review this opportunity'}).focus();
  await noDocumentPage.keyboard.press('Enter');
  await expect(noDocumentDashboard.locator('#source-url')).toHaveValue(sfuSource);
  await expect(noDocumentDashboard.locator('#source-url')).toBeFocused();
  await noDocumentDashboard.getByRole('button',{name:'Load reviewed scholarships'}).click();
  await noDocumentDashboard.locator('#local-program').selectOption('sfu-communication-phd-2027');
  await noDocumentDashboard.getByRole('button',{name:'Assess saved profile'}).click();
  const noDocumentPlan = noDocumentDashboard.locator('.dashboard-plan-card').filter({hasText:'Simon Fraser University'});
  await expect(noDocumentPlan.locator('.dashboard-plan-barriers > li')).toHaveCount(3);
  const firstStep = noDocumentPlan.locator('.dashboard-plan-step input').first();
  await firstStep.focus();
  await noDocumentPage.keyboard.press('Space');
  await expect(noDocumentPlan.locator('.dashboard-plan-step input:checked')).toBeFocused();
  await expect(noDocumentPlan.locator('.dashboard-plan-progress')).toContainText('1 / 3');
  await noDocumentDashboard.getByRole('button',{name:'Save to account now'}).click();
  await expect(noDocumentDashboard.locator('.dashboard-plan-status')).toHaveText('Saved in your account.');
  await noDocumentPage.reload();
  if (!(await noDocumentPage.locator('.site details.account').evaluate(el => el.open))) await noDocumentPage.locator('.site .account summary').click();
  await noDocumentPage.locator('#account-controls button.bx-auth-primary').first().click();
  await expect(noDocumentPlan.locator('.dashboard-plan-progress')).toContainText('1 / 3');
  await expect(noDocumentPlan.locator('.dashboard-plan-step input:checked')).toHaveCount(1);
  assert.equal(documents.list(noDocumentStudent).length,0);

  const freshDevice = await browser.newContext({viewport:{width:1024,height:800}});
  const freshPage = await freshDevice.newPage();
  await freshPage.route('**/src/auth.js', route => route.fulfill({contentType:'text/javascript',body:authMock.replaceAll(student,noDocumentStudent)}));
  await freshPage.route('**/api/**', proxy);
  await freshPage.goto(url+'/#dashboard/assessments');
  if (!(await freshPage.locator('.site details.account').evaluate(el => el.open))) await freshPage.locator('.site .account summary').click();
  await freshPage.locator('#account-controls button.bx-auth-primary').first().click();
  const freshPlan = freshPage.locator('.dashboard-plan-card').filter({hasText:'Simon Fraser University'});
  await expect(freshPlan.locator('.dashboard-plan-progress')).toContainText('1 / 3');
  await expect(freshPlan.locator('.dashboard-plan-step input:checked')).toHaveCount(1);
  await freshDevice.close();
  await noDocumentContext.close();
  assert.equal(deniedDocumentsInConsole,deniedDocuments);
  assert.deepEqual(unexpectedResponses,[]);
  assert.deepEqual(errors,[]);
  console.log('Dashboard browser checks passed');
} finally {
  await browser?.close();
  await server.close();
  if(api.listening)await new Promise(resolve=>api.close(resolve));
  documents.close();
  rmSync(directory,{recursive:true,force:true});
}
