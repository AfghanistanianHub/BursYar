// Mission 24 real student journey against the real Firebase Auth emulator,
// the real BursYar frontend/API and a persistent SQLite DocumentStore.
// Synthetic accounts and synthetic documents only. No paid inference.
// Run inside the Auth emulator:
//   npm run test:mission24-journey
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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

const projectId='demo-bursyar';
const authHost=process.env.FIREBASE_AUTH_EMULATOR_HOST??'127.0.0.1:9099';
assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST,'run inside the Auth emulator (npm run test:mission24-journey)');
const emulatorUrl=`http://${authHost}`;
const apiKey='demo-api-key';
Object.assign(process.env,{VITE_FIREBASE_API_KEY:apiKey,VITE_FIREBASE_PROJECT_ID:projectId,VITE_FIREBASE_AUTH_DOMAIN:authHost,VITE_FIREBASE_AUTH_EMULATOR:emulatorUrl});
const adminAuth=getAuth(initializeApp({projectId},'bursyar-mission24-journey'));
const screenshotDir=process.env.MISSION24_SCREENSHOT_DIR??'docs/mission24/evidence/screenshots';
const reportPath=process.env.MISSION24_REPORT??'docs/mission24/evidence/raw/mission24-student-journey.json';
mkdirSync(screenshotDir,{recursive:true});
mkdirSync(join(reportPath,'..'),{recursive:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const oob=async(email,type)=>(((await (await fetch(`${emulatorUrl}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes)??[]).filter(code=>code.email===email&&code.requestType===type).at(-1)?.oobCode;
const applyCode=async code=>{const response=await fetch(`${emulatorUrl}/identitytoolkit.googleapis.com/v1/accounts:update?key=${apiKey}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({oobCode:code})});assert.equal(response.status,200);};

function textPdf(linesPerPage){
 const offsets=[];let body='%PDF-1.4\n';
 const push=s=>{offsets.push(body.length);body+=s;};
 const n=linesPerPage.length,fontId=3+n*2;
 push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 push('2 0 obj\n<< /Type /Pages /Kids ['+linesPerPage.map((_,i)=>`${3+i*2} 0 R`).join(' ')+`] /Count ${n} >>\nendobj\n`);
 const esc=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
 for(let i=0;i<n;i++){
  const content=linesPerPage[i].map((t,j)=>`BT /F1 14 Tf 72 ${720-j*24} Td (${esc(t)}) Tj ET`).join('\n');
  push(`${3+i*2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4+i*2} 0 R >>\nendobj\n`);
  push(`${4+i*2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
 }
 push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
 const xref=body.length;
 body+=`xref\n0 ${fontId+1}\n0000000000 65535 f \n`;
 for(let i=1;i<=fontId;i++)body+=`${String(offsets[i-1]).padStart(10,'0')} 00000 n \n`;
 body+=`trailer\n<< /Size ${fontId+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return Buffer.from(body,'latin1');
}

const directory=mkdtempSync(join(tmpdir(),'bursyar-mission24-journey-'));
const dbPath=join(directory,'documents.db');
let documents=new DocumentStore(dbPath);
const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await vite.listen();
const url=`http://127.0.0.1:${vite.httpServer.address().port}`;
const sources=createSourceFetcher({
 resolve:async()=>[{address:'93.184.216.34',family:4}],
 transport:async()=>({body:'<main><h1>SYNTHETIC PUBLIC CHECK FIXTURE</h1><p>Issuer: Example University. Applicants must hold a bachelor degree.</p></main>'})
});
const startApi=async()=>{
 const server=createInferenceServer({
  projectId,origin:url,documents,sources,
  catalog:createScholarshipCatalog([localProgram]),
  quota:{reserve(){throw Error('Inference forbidden in Mission 24 journey');}},
  infer:async()=>{throw Error('Inference forbidden in Mission 24 journey');},
  verify:token=>adminAuth.verifyIdToken(token,true),
  diagnose(){}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {server,url:`http://127.0.0.1:${server.address().port}`};
};
let apiState=await startApi();
let apiUrl=apiState.url;
const steps=[],consoleErrors=[];
const record=(step,status,detail)=>steps.push({step,status,detail});
const ok=async(step,fn)=>{
 try{const detail=await fn();record(step,'pass',detail??'');console.log(`PASS ${step}${detail?` — ${String(detail).slice(0,140)}`:''}`);}
 catch(error){record(step,'fail',String(error?.message??error).slice(0,500));console.error(`FAIL ${step} — ${error?.message??error}`);throw error;}
};
let browser;
const contexts=[];
async function newPage(){
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 contexts.push(context);
 const page=await context.newPage();
 page.on('pageerror',error=>consoleErrors.push(error.message));
 page.on('console',message=>{if(message.type()==='error'&&!/Failed to load resource/.test(message.text()))consoleErrors.push(message.text());});
 await page.route('**/api/**',async route=>{
  const request=route.request();
  const pathname=new URL(request.url()).pathname;
  if(pathname==='/api/analyze')throw Error('inference forbidden');
  const headers={authorization:request.headers().authorization??'',origin:url,'content-type':request.headers()['content-type']??'application/json'};
  const response=await fetch(apiUrl+pathname,{method:request.method(),headers,body:request.postData()??undefined});
  await route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'application/json',body:await response.text()});
 });
 return {context,page};
}
const shot=async(page,name,fullPage=false)=>{
 await page.waitForTimeout(150);
 await page.screenshot({path:join(screenshotDir,`${name}.png`),fullPage});
};
const openDialog=async page=>{
 const dialog=page.locator('.site details.account .account-dialog');
 if(!(await dialog.isVisible()))await page.locator('.site details.account > summary').click();
 await expect(dialog).toBeVisible();
 return dialog;
};
const authFetch=async(page,path,options={})=>page.evaluate(async({path,options})=>{
 const {getInferenceToken}=await import('/src/auth.js');
 const token=await getInferenceToken();
 const response=await fetch(path,{...options,headers:{authorization:`Bearer ${token}`,'content-type':'application/json',...(options.headers??{})}});
 const text=await response.text();
 let body=null;try{body=JSON.parse(text);}catch{body=text;}
 return {status:response.status,body};
},{path,options});

try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let context,page;
 ({context,page}=await newPage());
 const primaryEmail='student.journey@example.test',primaryPassword='long pass phrase journey 2027';

 await ok('01-open-protected-preview',async()=>{
  await page.goto(url+'/#top');
  await expect(page.locator('.site')).toBeVisible({timeout:15000});
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await shot(page,'m24-journey-01-open');
  return 'public student entry rendered';
 });

 let primaryUid;
 await ok('02-register-email-account',async()=>{
  const dialog=await openDialog(page);
  await dialog.locator('[data-mode="create"]').click();
  await dialog.locator('input[autocomplete="given-name"]').fill('Mariam');
  await dialog.locator('input[autocomplete="family-name"]').fill('Ahmadi');
  await dialog.locator('input[type="email"]').fill(primaryEmail);
  await dialog.locator('input[autocomplete="new-password"]').fill(primaryPassword);
  await shot(page,'m24-journey-02-register');
  await dialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout:20000});
  const user=await adminAuth.getUserByEmail(primaryEmail);
  primaryUid=user.uid;
  assert.equal(user.emailVerified,false,'new account starts unverified');
  await shot(page,'m24-journey-02-registered-unverified');
  return `Firebase synthetic account created; uid=${primaryUid.slice(0,8)}…; emailVerified=false`;
 });

 await ok('03-verify-email-and-enable-synthetic-pilot-access',async()=>{
  // Synthetic test harness acts as the owner-controlled pilot enrolment step:
  // this custom claim is only for the local emulator synthetic account.
  await adminAuth.setCustomUserClaims(primaryUid,{bursyarDemo:true});
  await applyCode(await oob(primaryEmail,'VERIFY_EMAIL'));
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  const controls=page.locator('#account-controls');
  await expect(controls.locator('.bx-auth-verify')).toBeVisible({timeout:15000});
  await controls.locator('[data-action="check-verification"]').click();
  await expect.poll(()=>page.evaluate(async()=>{try{return (await (await import('/src/auth.js')).getAccountCapability()).enrolled===true;}catch{return false;}}),{timeout:20000}).toBe(true);
  const user=await adminAuth.getUserByEmail(primaryEmail);
  assert.equal(user.emailVerified,true);
  const me=await authFetch(page,'/api/me');
  assert.equal(me.status,200);assert.equal(me.body.authenticated,true);assert.equal(me.body.enrolled,true);
  await shot(page,'m24-journey-03-verified-enrolled');
  return 'verification email applied via emulator OOB link; /api/me confirms verified synthetic enrolled account';
 });

 const pdfPages=[
  ['SYNTHETIC ACADEMIC RECORD — NOT A CERTIFICATE','Issuer: Example University','Degree: bachelor'],
  ['SYNTHETIC TRANSCRIPT PAGE 2','Course: Mathematics'],
  ['SYNTHETIC TRANSCRIPT PAGE 3','Course: Physics'],
  ['SYNTHETIC TRANSCRIPT PAGE 4','GPA: 3.1/4'],
  ['SYNTHETIC TRANSCRIPT PAGE 5','Course: Literature'],
  ['SYNTHETIC TRANSCRIPT PAGE 6','SYNTHETIC END OF RECORD']
 ];
 let documentId;
 await ok('05-upload-six-page-academic-pdf',async()=>{
  await page.goto(url+'/#top');
  await expect(page.locator('.site')).toBeVisible({timeout:15000});
  await page.waitForTimeout(700);
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  const form=page.locator('#documents > form');
  await expect(form).toBeVisible({timeout:15000});
  await expect(form.locator('button[type=submit]')).toBeEnabled({timeout:20000});
  assert.equal(await page.locator('#document-consent').isChecked(),false);
  await page.locator('#document-consent').check();
  await form.locator('input[type=file]').setInputFiles({name:'synthetic-six-page-transcript.pdf',mimeType:'application/pdf',buffer:textPdf(pdfPages)});
  await shot(page,'m24-journey-05-select-pdf');
  await form.locator('button[type=submit]').click();
  const preview=page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout:60000});
  const extracted=await preview.locator('textarea').inputValue();
  assert.match(extracted,/Degree: bachelor/);assert.match(extracted,/GPA: 3\.1\/4/);
  const provenanceText=await page.locator('#documents .document-preview-provenance').textContent();
  assert.match(provenanceText??'',/Extracted 6 of 6 pages/);
  assert.match(provenanceText??'',/6 text layer/);
  await expect(form.locator('progress')).toBeHidden();
  await shot(page,'m24-journey-06-pdf-preview');
  return `6-page PDF extracted locally (not 1–5 limited); preview provenance="${provenanceText.trim().slice(0,100)}"`;
 });

 await ok('06-extract-and-review-document-information',async()=>{
  const preview=page.locator('.document-extraction-preview');
  await preview.locator('button').first().click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(2,{timeout:20000});
  const pageProvenance=await page.locator('#documents .document-page-provenance').textContent();
  assert.match(pageProvenance??'',/PDF: 6 pages/);
  const claims=await page.locator('#documents .document-claim').evaluateAll(nodes=>nodes.map(node=>({text:node.textContent,legend:node.querySelector('legend')?.textContent,provenance:node.querySelector('.document-provenance')?.textContent})));
  assert.ok(claims.some(claim=>/Degree/.test(claim.legend)&&/Page 1/.test(claim.provenance)),JSON.stringify(claims));
  assert.ok(claims.some(claim=>/GPA/.test(claim.legend)&&/Page 4/.test(claim.provenance)),JSON.stringify(claims));
  const options=await page.locator('#documents > fieldset select option').allTextContents();
  assert.ok(options.length>=1);
  documentId=await page.locator('#documents > fieldset select option').first().getAttribute('value');
  assert.ok(documentId);
  await shot(page,'m24-journey-06-review-claims',true);
  return `2 claims with page-level provenance: ${claims.map(claim=>`${claim.legend}@${claim.provenance.split('·')[0].trim()}`).join(', ')}`;
 });

 await ok('07-correct-uncertain-extracted-field',async()=>{
  const gpaClaim=page.locator('#documents .document-claim').filter({has:page.locator('legend',{hasText:'GPA'})});
  await gpaClaim.locator('select').selectOption('correct');
  await gpaClaim.locator('input').nth(0).fill('3.6');
  await gpaClaim.locator('input').nth(1).fill('4');
  const degreeClaim=page.locator('#documents .document-claim').filter({has:page.locator('legend',{hasText:'Degree'})});
  await degreeClaim.locator('select').selectOption('accept');
  await shot(page,'m24-journey-07-correct-field');
  await page.locator('#documents form:has(.document-claim) button[type=submit]').click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(0,{timeout:20000});
  const profile=await authFetch(page,'/api/profile');
  assert.equal(profile.body.gpa?.value?.gpa,3.6);
  assert.equal(profile.body.gpa?.value?.scale,4);
  assert.equal(profile.body.gpa?.origin,'user_declared','a student-corrected value is recorded as user-declared, never as extracted fact');
  assert.equal(profile.body.gpa?.verificationStatus,'not_verified');
  assert.equal(profile.body.degree?.value,'bachelor');
  const doc=await authFetch(page,`/api/documents/${documentId}`);
  assert.equal(doc.status,200);
  assert.deepEqual(doc.body.reviewHistory.map(entry=>entry.sourcePage),[1,4]);
  assert.deepEqual(doc.body.pageProvenance.selectedPages,[1,2,3,4,5,6]);
  await shot(page,'m24-journey-07-corrected-saved');
  return 'GPA corrected 3.1→3.6 before save; server fact gpa=3.6/4 user_declared/not_verified; review history source pages 1 and 4';
 });

 await ok('08-save-student-profile',async()=>{
  await expect(page.locator('#profile-form')).toBeVisible({timeout:15000});
  await page.locator('#profile-targetDegree').selectOption('master');
  if(!(await page.locator('#profile-form input[type=checkbox]').isChecked()))await page.locator('#profile-form input[type=checkbox]').check();
  await page.locator('#profile-form button[type=submit]').click();
  await expect(page.locator('#profile [role=status]')).toHaveText(/saved/i,{timeout:15000});
  const profile=await authFetch(page,'/api/profile');
  assert.equal(profile.body.targetDegree?.value??profile.body.targetDegree,'master');
  assert.equal(profile.body.gpa?.value?.gpa,3.6);
  await shot(page,'m24-journey-08-profile-saved',true);
  return `profile saved; server targetDegree=${JSON.stringify(profile.body.targetDegree)}; document GPA retained`;
 });

 await ok('09-find-scholarship',async()=>{
  await page.evaluate(()=>{location.hash='#resources';});
  await page.waitForSelector('#tools',{state:'visible',timeout:15000});
  if(!(await page.locator('details.resources').evaluate(el=>el.open)))await page.locator('details.resources > summary').click();
  await expect(page.locator('[data-research-save]').first()).toBeVisible({timeout:15000});
  const count=await page.locator('[data-research-save]').count();
  assert.ok(count>=1);
  const sourceLinks=await page.locator('details.resources a[href^="https://"][target="_blank"]').count();
  await shot(page,'m24-journey-09-find-scholarship',true);
  return `${count} scholarship reference(s) rendered; ${sourceLinks} official source link(s) available`;
 });

 await ok('10-evaluate-eligibility',async()=>{
  await page.evaluate(()=>{location.hash='#local-workflow-mount';});
  await page.waitForSelector('.local-workflow',{state:'visible',timeout:15000});
  const panel=page.locator('.local-workflow');
  if(!(await panel.evaluate(el=>el.open)))await panel.locator('> summary').click();
  await page.locator('#local-degree').selectOption('bachelor');
  if(!(await page.locator('#local-consent').isChecked()))await page.locator('#local-consent').check();
  await page.locator('#local-save').click();
  await expect(page.locator('#local-status')).toHaveText(/saved/i,{timeout:15000});
  await page.locator('#local-refresh').click();
  await expect.poll(async()=>page.locator('#local-program option').count(),{timeout:15000}).toBeGreaterThan(0);
  await page.locator('#local-program').selectOption({index:0});
  await page.locator('#local-assessment button[type=submit]').click();
  await expect(page.locator('#local-status')).toHaveText(/requirement|met|Met/i,{timeout:20000});
  const result=await page.locator('#local-assessment').textContent();
  const next=await page.locator('#next-actions').textContent();
  assert.ok((next??'').trim().length>0);
  await shot(page,'m24-journey-10-eligibility',true);
  return `deterministic eligibility result shown: "${result.replace(/\s+/g,' ').trim().slice(0,120)}"; next step="${next.trim().slice(0,90)}"`;
 });

 await ok('11-inspect-official-sources-and-evidence',async()=>{
  await page.evaluate(()=>{location.hash='#top';});
  await page.waitForSelector('.site',{state:'visible',timeout:10000});
  await page.locator('.bx-hero a[href="#documents-mount"]').click();
  await expect(page.locator('#documents > form')).toBeVisible({timeout:15000});
  await expect.poll(async()=>page.locator('#documents > fieldset select option').count(),{timeout:15000}).toBeGreaterThan(0);
  const chooser=page.locator('#documents > fieldset select');
  const optionValues=await chooser.locator('option').evaluateAll(options=>options.map(option=>option.value));
  assert.ok(optionValues.includes(documentId),'saved document appears in library');
  await chooser.selectOption(documentId);
  await page.locator('#documents [data-action="open-document"]').click();
  // The previous reader stays on screen until the selected document GET ends.
  // Wait for the shared busy lock to release before typing in the reader, or
  // the new reader can replace an input that was just filled (CI flake M25-03).
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy','true',{timeout:15000});
  await expect(page.locator('#documents .document-source')).toBeVisible({timeout:15000});
  assert.match(await page.locator('#documents .document-page-provenance').textContent(),/PDF: 6 pages/);
  const publicCheck=page.locator('.document-public-check');
  await publicCheck.locator('input[type="url"]').fill('https://example.edu/award');
  await expect(publicCheck.locator('input[type="url"]')).toHaveValue('https://example.edu/award');
  await publicCheck.locator('button[type="submit"]').click();
  // Assert the expected evidence outcome, not merely any non-empty status.
  await expect(publicCheck.locator('[role="status"]')).toContainText(/appears on this public page/i,{timeout:15000});
  const evidence=await publicCheck.locator('[role="status"]').textContent();
  assert.match(evidence??'',/example\.edu\/award/);
  assert.match(evidence??'',/appears on this public page/i);
  assert.match(evidence??'',/does not authenticate your individual document/i);
  const sourceLinks=await page.locator('details.resources a[href^="https://"][target="_blank"]').count();
  await shot(page,'m24-journey-11-sources-evidence',true);
  return `document reader shows 6-page evidence provenance; public reference cross-check="${evidence.trim().slice(0,120)}"; ${sourceLinks} official source link(s)`;
 });

 await ok('12-save-scholarship',async()=>{
  await page.evaluate(()=>{location.hash='#resources';});
  await page.waitForSelector('#tools',{state:'visible',timeout:10000});
  if(!(await page.locator('details.resources').evaluate(el=>el.open)))await page.locator('details.resources > summary').click();
  const saveButton=page.locator('[data-research-save]').first();
  await saveButton.waitFor({state:'visible',timeout:15000});
  if((await saveButton.getAttribute('aria-pressed'))!=='true')await saveButton.click();
  await expect(saveButton).toHaveAttribute('aria-pressed','true',{timeout:10000});
  const savedId=await saveButton.getAttribute('data-research-save');
  const localSaved=await page.evaluate(async()=>{const {getSavedResearchIds}=await import('/src/research-explorer.js');return getSavedResearchIds();});
  assert.ok(localSaved.includes(savedId),`local saved list ${JSON.stringify(localSaved)}`);
  await shot(page,'m24-journey-12-save-scholarship');
  return `saved scholarship reference "${savedId}" with aria-pressed=true; queued for account sync`;
 });

 await ok('13-generate-preparation-plan',async()=>{
  await page.locator('#dashboard-entry').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout:15000});
  const dashboard=page.locator('#student-dashboard');
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
  await expect(dashboard.locator('.dashboard-saved-list li').first()).toBeVisible({timeout:15000});
  const syncSaved=dashboard.locator('[data-saved-sync]');
  if(await syncSaved.isVisible())await syncSaved.click();
  await expect.poll(async()=>{const saved=await authFetch(page,'/api/saved-scholarships');return saved.status===200&&saved.body.ids?.length>=1;},{timeout:15000}).toBe(true);
  const synced=await authFetch(page,'/api/saved-scholarships');
  assert.ok(synced.body.ids.length>=1);
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
  await expect(dashboard.locator('#local-program')).toBeAttached({timeout:15000});
  if((await dashboard.locator('.dashboard-plan-card').count())===0){
   const load=dashboard.getByRole('button',{name:'Load reviewed scholarships'});
   if(await load.isVisible())await load.click();
   await expect.poll(async()=>dashboard.locator('#local-program option').count(),{timeout:15000}).toBeGreaterThan(0);
   const values=await dashboard.locator('#local-program option').evaluateAll(options=>options.map(option=>option.value));
   const chosen=values.includes('synthetic-local-test')?'synthetic-local-test':values.find(value=>value);
   assert.ok(chosen,`no reviewed program option: ${JSON.stringify(values)}`);
   await dashboard.locator('#local-program').selectOption(chosen);
   await dashboard.getByRole('button',{name:'Assess saved profile'}).click();
   await expect(dashboard.locator('.dashboard-plan-card')).toHaveCount(1,{timeout:20000});
  }
  const card=dashboard.locator('.dashboard-plan-card').first();
  await expect(card).toBeVisible({timeout:15000});
  await expect(card.locator('.dashboard-plan-tasks')).toBeVisible({timeout:10000});
  await shot(page,'m24-journey-13-plan',true);
  return `saved scholarship synced to account (${synced.body.ids.length} id); preparation plan card rendered for ${await card.getAttribute('data-scholarship')}; ${await card.locator('.dashboard-plan-barriers > li').count()} generated barrier step(s)`;
 });

 let taskId;
 await ok('14-add-and-complete-personal-task',async()=>{
  const dashboard=page.locator('#student-dashboard');
  const card=dashboard.locator('.dashboard-plan-card').first();
  const nameField=card.locator('.dashboard-plan-task-form input[type=text]').first();
  await nameField.fill('Portfolio PDF');
  await card.locator('.dashboard-plan-task-form .dashboard-plan-recheck').click();
  const task=card.locator('.dashboard-plan-task').filter({hasText:'Portfolio PDF'});
  await expect(task).toHaveCount(1,{timeout:15000});
  taskId=await task.getAttribute('data-task-id');
  assert.ok(taskId);
  if((await task.getAttribute('data-state'))!=='done')await task.locator('.dashboard-plan-task-toggle').click();
  await expect(task.locator('.dashboard-plan-task-state')).toHaveText(dashboardCopy.en.planTaskStateDone,{timeout:10000});
  await expect(task).toHaveAttribute('data-state','done');
  await dashboard.getByRole('button',{name:dashboardCopy.en.planSyncNow}).click();
  await expect(dashboard.locator('.dashboard-plan-status')).toHaveText(dashboardCopy.en.planSyncDone,{timeout:15000});
  const stored=documents.listPlans(primaryUid);
  assert.ok(stored.length>=1);
  const savedTask=stored.flatMap(plan=>plan.record?.tasks??[]).find(entry=>entry.id===taskId);
  assert.equal(savedTask?.state,'done');
  await shot(page,'m24-journey-14-task-done',true);
  return `personal task "${savedTask.title}" completed (${savedTask.state}) and synced to the account; taskId=${taskId}`;
 });

 await ok('15-reload-browser',async()=>{
  await page.reload();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout:20000});
  await expect(page.locator('.dashboard-plan-card .dashboard-plan-task').filter({hasText:'Portfolio PDF'})).toHaveAttribute('data-state','done',{timeout:20000});
  await shot(page,'m24-journey-15-reload',true);
  return 'full browser reload restored the signed-in session, preparation plan and completed task';
 });

 await ok('16-sign-out-restart-backend-and-sign-in-again',async()=>{
  await page.locator('#student-dashboard .dashboard-account > summary').click();
  const controls=page.locator('#account-controls');
  await expect(controls).toBeVisible({timeout:10000});
  await controls.locator('button.bx-auth-primary').click();
  await expect(page.locator('#student-dashboard')).toBeHidden({timeout:15000});
  await expect(page.locator('.site')).toBeVisible({timeout:10000});
  record('16a-signed-out','pass','dashboard hidden, public site restored');
  await context.close();
  // Restart the API process/store from the same on-disk review database.
  await new Promise(resolve=>apiState.server.close(resolve));
  documents.close();
  documents=new DocumentStore(dbPath);
  apiState=await startApi();
  apiUrl=apiState.url;
  record('16b-backend-restarted','pass','new API process and DocumentStore opened from the same SQLite file');
  const next=await newPage();
  context=next.context;page=next.page;
  await page.goto(url+'/#top');
  await expect(page.locator('.site')).toBeVisible({timeout:15000});
  const dialog=await openDialog(page);
  await dialog.locator('input[type="email"]').fill(primaryEmail);
  await dialog.locator('input[autocomplete="current-password"]').fill(primaryPassword);
  await dialog.locator('.bx-auth-submit').click();
  await expect(page.locator('#student-dashboard')).toBeVisible({timeout:25000});
  await shot(page,'m24-journey-16-signed-in-again',true);
  return 'signed out through the UI; backend restarted on the same database; signed in again with email/password in a fresh browser context';
 });

 await ok('17-confirm-authorized-data-preserved',async()=>{
  const profile=await authFetch(page,'/api/profile');
  assert.equal(profile.body.targetDegree?.value??profile.body.targetDegree,'master');
  assert.equal(profile.body.gpa?.value?.gpa,3.6);
  const saved=await authFetch(page,'/api/saved-scholarships');
  assert.ok(saved.body.ids.length>=1);
  const docs=await authFetch(page,'/api/documents');
  assert.ok(docs.body.some(doc=>doc.id===documentId));
  const dashboard=page.locator('#student-dashboard');
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/assessments"]').click();
  await expect(dashboard.locator('.dashboard-plan-card').first()).toBeVisible({timeout:20000});
  const task=dashboard.locator('.dashboard-plan-task').filter({hasText:'Portfolio PDF'});
  await expect(task).toHaveAttribute('data-state','done',{timeout:20000});
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/saved"]').click();
  await expect(dashboard.locator('.dashboard-saved-list li').first()).toBeVisible({timeout:10000});
  const savedItems=await dashboard.locator('.dashboard-saved-list li').count();
  await dashboard.locator('.dashboard-nav-link[href="#dashboard/documents"]').click();
  await expect(dashboard.locator('#documents')).toBeVisible({timeout:15000});
  await expect.poll(async()=>dashboard.locator('#documents > fieldset select option').count(),{timeout:15000}).toBeGreaterThan(0);
  await shot(page,'m24-journey-17-data-preserved',true);
  return `after fresh-context sign-in + backend restart: profile targetDegree=master, GPA=3.6/4; ${docs.body.length} document(s); ${savedItems} saved scholarship(s); plan task Portfolio PDF=done`;
 });

 await ok('18-delete-synthetic-document',async()=>{
  const dashboard=page.locator('#student-dashboard');
  await dashboard.locator('#documents > fieldset select').selectOption(documentId);
  await dashboard.locator('#documents [data-action="open-document"]').click();
  await expect(dashboard.locator('#documents .document-source')).toBeVisible({timeout:15000});
  const remove=dashboard.locator('#documents [data-action="delete-document"]');
  await remove.click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await shot(page,'m24-journey-18-delete-confirm');
  await page.getByRole('alertdialog').locator('[data-action="confirm-delete-document"]').click();
  await expect(dashboard.locator('#documents > [role="status"]')).toHaveText(/deleted/i,{timeout:15000});
  await expect.poll(async()=>dashboard.locator(`#documents > fieldset select option[value="${documentId}"]`).count(),{timeout:15000}).toBe(0);
  const deleted=await authFetch(page,`/api/documents/${documentId}`);
  assert.equal(deleted.status,404);
  const profile=await authFetch(page,'/api/profile');
  assert.equal(profile.body.gpa,undefined,'document-derived GPA removed with the deleted document');
  assert.equal(profile.body.targetDegree?.value??profile.body.targetDegree,'master','student-owned profile field retained');
  await shot(page,'m24-journey-18-deleted');
  return 'synthetic document deleted after explicit second confirmation; GET returns 404; derived GPA removed; user-owned target degree retained';
 });

 await ok('19-verify-deletion-and-account-isolation',async()=>{
  const remaining=await authFetch(page,'/api/documents');
  assert.equal(remaining.status,200);assert.deepEqual(remaining.body,[]);
  const otherEmail='student.journey.other@example.test';
  const other=await adminAuth.createUser({email:otherEmail,password:'other long pass phrase 2027',emailVerified:true});
  await adminAuth.setCustomUserClaims(other.uid,{bursyarDemo:true});
  const {page:otherPage}=await newPage();
  await otherPage.goto(url+'/#top');
  await expect(otherPage.locator('.site')).toBeVisible({timeout:15000});
  const dialog=await openDialog(otherPage);
  await dialog.locator('input[type="email"]').fill(otherEmail);
  await dialog.locator('input[autocomplete="current-password"]').fill('other long pass phrase 2027');
  await dialog.locator('.bx-auth-submit').click();
  await expect(otherPage.locator('#student-dashboard')).toBeVisible({timeout:25000});
  const otherDocs=await authFetch(otherPage,'/api/documents');
  const otherProfile=await authFetch(otherPage,'/api/profile');
  const otherSaved=await authFetch(otherPage,'/api/saved-scholarships');
  const otherFetch=await authFetch(otherPage,`/api/documents/${documentId}`);
  assert.equal(otherFetch.status,404);
  assert.deepEqual(otherDocs.body,[]);
  assert.deepEqual(otherProfile.body,{});
  assert.deepEqual(otherSaved.body.ids,[]);
  await otherPage.locator('#student-dashboard .dashboard-nav-link[href="#dashboard/documents"]').click();
  await expect(otherPage.locator('#student-dashboard #documents')).toBeVisible({timeout:15000});
  await expect.poll(async()=>otherPage.locator('#student-dashboard #documents > fieldset select option:not([value=""])').count(),{timeout:15000}).toBe(0);
  await shot(otherPage,'m24-journey-19-isolation',true);
  return `second synthetic account (${other.email}) sees no documents, empty profile and no saved scholarships; direct fetch of first account's document returns 404`;
 });

 await ok('20-accessibility-and-no-console-errors',async()=>{
  const axe=await new AxeBuilder({page}).include('#student-dashboard').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  assert.deepEqual(axe.violations.map(violation=>`${violation.id}:${violation.nodes.length}`),[]);
  assert.deepEqual(consoleErrors,[]);
  return `0 axe WCAG A/AA violations on final dashboard view; 0 page/console errors across journey`;
 });

 record('result','pass',`${steps.filter(step=>step.status==='pass').length} journey checks completed`);
}catch(error){
 record('result','fail',String(error?.stack??error).slice(0,2000));
 process.exitCode=1;
}finally{
 writeFileSync(reportPath,JSON.stringify({
  mode:'LOCAL_REAL_AUTH_EMULATOR_REAL_ENGINE_PERSISTENT_SQLITE_SYNTHETIC_DATA',
  hostedPreviewTested:false,liveGoogleSignInVerified:false,
  generatedAt:new Date().toISOString(),reportPath,screenshotDir,steps,consoleErrors
 },null,2));
 for(const context of contexts)await context.close().catch(()=>{});
 await browser?.close().catch(()=>{});
 await new Promise(resolve=>apiState.server.close(resolve));
 documents.close();
 await vite.close();
 rmSync(directory,{recursive:true,force:true});
}
if(process.exitCode)process.exit(process.exitCode);
console.log('MISSION 24 STUDENT JOURNEY PASSED');
