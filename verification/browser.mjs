import {localProgram} from './fixtures/local-program.mjs';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {createSourceFetcher,SourceFailure} from '../engine/source-fetch.js';
import {normalizeEvidence} from '../engine/evidence.js';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
const vite=await createServer({root:process.cwd(),server:{host:'127.0.0.1',port:0}});await vite.listen();
const baseUrl=`http://127.0.0.1:${vite.httpServer.address().port}`;
const documentDir=mkdtempSync(join(tmpdir(),'bursyar-browser-docs-'));
const documents=new DocumentStore(join(documentDir,'docs.db'));
const sources=createSourceFetcher({resolve:async()=>[{address:'93.184.216.34',family:4}],transport:async url=>{if(url.pathname.endsWith('/blocked'))throw new SourceFailure('challenge');return {body:'<main><h1>SYNTHETIC OFFLINE SOURCE FIXTURE</h1><p>Applicants must provide academic transcripts.</p><p>Tuition fees are covered.</p><a href="/course">Course conditions require confirmation.</a></main>'};}});
const api=createInferenceServer({catalog:createScholarshipCatalog([localProgram]),loadFamilyGrant:async(uid,subjectId)=>({guardianUid:uid,subjectId,authorityVerified:true,consentActive:true,subjectAgeBand:'under_18',expiresAt:Date.now()+60000}),sources,projectId:'demo-bursyar',origin:baseUrl,documents,quota:{reserve(){}},infer:async()=>{throw Error('Browser model must remain mocked');},verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true})});
await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
const apiUrl=`http://127.0.0.1:${api.address().port}`;
let browser;
try{browser=await chromium.launch({headless:true,args:['--no-sandbox']});}catch(error){await vite.close();await new Promise(resolve=>api.close(resolve));documents.close();rmSync(documentDir,{recursive:true,force:true});throw error;}
const evidence=normalizeEvidence(JSON.stringify({criteria:[{kind:'transcripts',required:true,excerpt:'Applicants must provide academic transcripts.',en:'Provide transcripts.',fa:'اسناد تحصیلی ارائه کنید.',ps:'تحصیلي اسناد وړاندې کړئ.'}],funding:['Tuition fees are covered.'],deadline:null}),{text:'Applicants must provide academic transcripts. Tuition fees are covered.',sourceUrl:'https://university.example/award'});
const report={mode:'BROWSER_WITH_MOCK_AUTH_AND_API',liveMetaVerified:false,liveGoogleSignInVerified:false,cases:[]};
mkdirSync('verification/artifacts',{recursive:true});
try {
 for(const language of ['en','fa','ps'])for(const width of [320,390,768,1280,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();let unexpectedSourceRequests=0;page.on('request',request=>{if(new URL(request.url()).hostname==='malicious.invalid')unexpectedSourceRequests++;});
  await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const note=document.createElement('p');note.textContent='OFFLINE REHEARSAL — mocked identity and Meta; synthetic applicant data';note.setAttribute('role','note');note.style.cssText='padding:12px;background:#fff;color:#111;border:2px solid #111';document.body.prepend(note);},{once:true}));
  // Test-only network interception, not a runtime bypass or simulated live verification.
  const browserToken=`browser-test-${language}-${width}`;
  await page.route('**/src/auth.js',route=>route.fulfill({contentType:'text/javascript',body:'export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return "'+browserToken+'";}'}));
  let importGate=null;
  await page.route(/\/api\/(documents|profile|source|scholarships|evaluate|family)/,async route=>{const request=route.request();if(new URL(request.url()).pathname.endsWith('/source/import')&&importGate)await importGate;const response=await fetch(apiUrl+new URL(request.url()).pathname,{method:request.method(),headers:{authorization:request.headers().authorization,origin:baseUrl,'content-type':'application/json'},...(['POST','PUT'].includes(request.method())?{body:request.postData()}:{} )});await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});});
  let responseEvidence=evidence;let responseStatus=200;let sawRequest=false;let calls=0;
  await page.route('**/api/analyze',async route=>{const body=route.request().postDataJSON();expect(body.language).toBe(language);expect(body).not.toHaveProperty('transcripts');expect(route.request().headers().authorization).toBe(`Bearer ${browserToken}`);sawRequest=true;calls++;await new Promise(resolve=>setTimeout(resolve,80));await route.fulfill({status:responseStatus,contentType:'application/json',body:JSON.stringify(responseStatus===200?{...normalizeEvidence(JSON.stringify({criteria:responseEvidence.criteria.map(({kind,required,excerpt,en,fa,ps})=>({kind,required,excerpt,en,fa,ps})),deadline:responseEvidence.deadline,funding:responseEvidence.funding}),{text:body.text,sourceUrl:body.sourceUrl}),sourceProvenance:body.receipt??{kind:'user_pasted_text'}}:{error:'test-error'})});});
  await page.goto(baseUrl);await page.locator('#language').selectOption(language);
  await expect(page.locator('.guided-option')).toHaveCount(3);
  await expect(page.locator('#trust-explainer')).not.toHaveAttribute('open','');
  await page.locator('#trust-explainer > summary').click();
  await expect(page.locator('#trust-explainer')).toHaveAttribute('open','');
  await expect(page.locator('.trust-pill')).toHaveCount(3);
  await expect(page.locator('.trust-verdict')).toHaveCount(3);
  await expect(page.locator('.trust-verdict[data-status=unknown]')).toBeVisible();
  await page.locator('#trust-explainer > summary').click();
  await expect(page.locator('#trust-explainer')).not.toHaveAttribute('open','');
  await expect(page.locator('.guided-option[href="#research-explorer"]')).toHaveAttribute('data-open','.resources');
  await expect(page.locator('.guided-option[href="#profile-mount"]')).toHaveAttribute('data-open','.workspace');
  await expect(page.locator('#guided-demo')).not.toHaveAttribute('open','');
  if(language==='en'&&width===1280){
    await page.locator('#guided-demo > summary').click();
    await expect(page.locator('#guided-demo')).toHaveAttribute('open','');
    const analysisFlow=page.locator('#analysis-workspace .aw-flow');
    await expect(analysisFlow).toBeVisible();
    const flowGeometry=await analysisFlow.evaluate(el=>({
      width:el.clientWidth,scroll:el.scrollWidth,
      grid:getComputedStyle(el).gridTemplateColumns,
      stages:el.querySelectorAll('.aw-stage').length
    }));
    expect(flowGeometry.stages).toBe(5);
    expect(flowGeometry.scroll).toBeLessThanOrEqual(flowGeometry.width+2);
    await page.emulateMedia({media:'print'});
    const printFacts=await page.evaluate(()=>({
      skip:getComputedStyle(document.querySelector('.skip-link')).display,
      workflowOverflow:(()=>{const e=document.querySelector('.aw-flow');return e.scrollWidth>e.clientWidth+2;})(),
      stageCount:document.querySelectorAll('.aw-stage').length
    }));
    expect(printFacts.skip).toBe('none');
    expect(printFacts.workflowOverflow).toBe(false);
    expect(printFacts.stageCount).toBe(5);
    await page.pdf({path:'verification/artifacts/editorial-print-en.pdf',format:'A4',printBackground:true});
    await page.emulateMedia({media:'screen'});
    await page.locator('#guided-demo > summary').click();
    await expect(page.locator('#guided-demo')).not.toHaveAttribute('open','');
  }
  // Editorial regression gate: all top-level landing sections must follow
  // the preceding section, not overlap the legacy sidebar grid.
  expect(await page.locator('.editorial-opportunity').count()).toBeGreaterThanOrEqual(10);
  await expect(page.locator('.editorial-opportunity a').first()).toHaveAttribute('href',/^https:\/\//);
  await expect(page.locator('.editorial-opportunity a').first()).toHaveAttribute('rel','noopener noreferrer');
  await expect(page.locator('.editorial-nav a')).toHaveCount(4);
  const heroDemo=page.locator('.document-demo');
  await expect(heroDemo).toBeVisible();
  await expect(heroDemo.locator('select')).toBeDisabled();
  await page.locator('.hero-copy [data-demo-read]').click();
  await expect(heroDemo.locator('select')).toHaveValue('bachelor');
  await expect(heroDemo.locator('[data-demo-result]')).toHaveAttribute('data-status','met');
  await heroDemo.locator('select').selectOption('associate');
  await expect(heroDemo.locator('[data-demo-result]')).toHaveAttribute('data-status','not_met');
  const editorialGeometry=await page.evaluate(()=>{
    const rect=selector=>{const b=document.querySelector(selector).getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,width:b.width}};
    const hero=rect('.hero'),guided=rect('.guided-entry'),how=rect('.how-it-works');
    const nav=rect('.journey-more'),assistant=rect('.assistant'),selected=rect('.editorial-selected'),panel=rect('.next-steps-panel');
    const network=document.querySelector('.document-demo');
    return {hero,guided,how,nav,assistant,selected,panel,imageLoaded:!!network&&network.getBoundingClientRect().width>0};
  });
  expect(editorialGeometry.imageLoaded).toBe(true);
  expect(editorialGeometry.guided.top).toBeGreaterThanOrEqual(editorialGeometry.hero.bottom-2);
  expect(editorialGeometry.how.top).toBeGreaterThanOrEqual(editorialGeometry.guided.bottom-2);
  expect(editorialGeometry.nav.top).toBeGreaterThanOrEqual(editorialGeometry.how.bottom-2);
  expect(editorialGeometry.assistant.top).toBeGreaterThanOrEqual(editorialGeometry.nav.bottom-2);
  expect(editorialGeometry.selected.top).toBeGreaterThanOrEqual(editorialGeometry.assistant.bottom-2);
  expect(editorialGeometry.selected.width).toBeGreaterThan(width*0.8);
  expect(editorialGeometry.panel.top).toBeGreaterThanOrEqual(editorialGeometry.selected.bottom-2);

  // Mission 04: secondary help is opt-in, but remains accessible.
  await expect(page.locator('.journey-more')).not.toHaveAttribute('open','');
  await page.locator('.journey-more > summary').click();
  await expect(page.locator('.journey-more')).toHaveAttribute('open','');
  const steps=page.locator('.journey-nav ol a');
  await expect(steps).toHaveCount(4);
  await page.locator('.journey-offline').click();
  await expect(page.locator('.local-workflow')).toHaveAttribute('open','');
  await expect(page.locator('#local-assessment')).toBeVisible();
  await expect(steps.nth(0)).toHaveAttribute('href','#profile-mount');
  await expect(page.locator('html')).toHaveAttribute('dir',language==='en'?'ltr':'rtl');
  await steps.nth(0).click();
  await expect(page.locator('details.workspace')).toHaveAttribute('open','');
  await expect(page.locator('#profile-form')).toBeVisible();
  await expect(steps.nth(1)).toHaveAttribute('href','#assistant');
  await expect(steps.nth(2)).toHaveAttribute('href','#eligibility-mount');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await expect(page.locator('html')).toHaveAttribute('dir',language==='en'?'ltr':'rtl');
  await expect(page.locator('#fetch-source')).toBeVisible();
  await expect(page.locator('#requirements')).toBeHidden();
  await expect(page.locator('#analysis-consent')).toBeHidden();await expect(page.locator('#analyze-form button.primary-link:visible')).toHaveCount(1);
  await page.screenshot({path:`verification/artifacts/${language}-entry-${width}.png`,fullPage:true});
  // 200% text: an inline root size beats the :root{font-size:16px} rule, so it
  // actually applies. An added html{font-size:200%} tag lost on specificity and
  // silently left this check at 100%.
  const textZoom=await page.evaluate(()=>{
    document.documentElement.style.fontSize='200%';
    const card=document.querySelector('.hero-demo-card');const bounds=card.getBoundingClientRect();
    const select=card.querySelector('select').getBoundingClientRect();
    return {rootFontSize:getComputedStyle(document.documentElement).fontSize,
      documentOverflow:document.documentElement.scrollWidth>innerWidth+1,cardOverflow:card.scrollWidth>card.clientWidth+1,
      clipped:[...card.querySelectorAll('*')].filter(el=>{const box=el.getBoundingClientRect();return box.width>0&&(box.right>bounds.right+1||box.left<bounds.left-1);}).map(el=>`${el.tagName}.${String(el.className)}`),
      select:{width:select.width,height:select.height}};
  });
  expect({language,width,rootFontSize:textZoom.rootFontSize,documentOverflow:textZoom.documentOverflow,cardOverflow:textZoom.cardOverflow,clipped:textZoom.clipped,usableSelect:textZoom.select.width>=44&&textZoom.select.height>=44}).toEqual({language,width,rootFontSize:'32px',documentOverflow:false,cardOverflow:false,clipped:[],usableSelect:true});
  await page.screenshot({path:`verification/artifacts/${language}-text200-${width}.png`,fullPage:true});
  await page.evaluate(()=>{document.documentElement.style.fontSize='';});
  if(width===1280){/* Simulate actual browser page zoom by halving the layout viewport, rather than CSS body zoom which does not update media queries. */ await page.setViewportSize({width:640,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);await page.screenshot({path:`verification/artifacts/${language}-layout200-1280.png`,fullPage:true});await page.setViewportSize({width,height:900});}
  await page.locator('#source-url').focus();await page.keyboard.press('Tab');await expect(page.locator('#fetch-source')).toBeFocused();
  await page.locator('#source-url').fill('https://university.example/blocked');await page.locator('#fetch-source').click();
  await expect(page.locator('#source-status')).toContainText({en:'does not let BursYar',fa:'اجازهٔ خواندن',ps:'لوستلو اجازه'}[language]);
  await expect(page.locator('#requirements')).toBeHidden();await expect(page.locator('#analyze-form button.primary-link:visible')).toHaveCount(1);
  if(width===390)await page.screenshot({path:`verification/artifacts/${language}-minimal-recovery-390.png`,fullPage:true});

  if(width===390){
   await page.locator('#eligibility-example > summary').click();
   await page.locator('#eligibility-form [name=degree]').selectOption('bachelor');
   await page.locator('#eligibility-form [name=hasTest]').check();
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');
   await page.locator('.scenarios summary').click();await page.locator('#eligibility-simulate').click();
   await expect(page.locator('#eligibility-future')).toHaveAttribute('data-status','met');
   await expect(page.locator('#eligibility-form [name=overall]')).toHaveValue('6');
   await page.locator('#language').selectOption(language==='en'?'fa':'en');
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');
   await expect(page.locator('#eligibility-future')).toHaveAttribute('data-status','met');
   await page.locator('#language').selectOption(language);
  }
  if(width!==390)await expect(page.locator('#eligibility-example')).not.toHaveAttribute('open','');
  await page.locator('#manual-source').click();await page.locator('#requirements').fill('Applicants must provide academic transcripts. Tuition fees are covered.');
  await page.locator('[name=sourceUrl]').fill('https://university.example/award');
  const submit=page.locator('#analyze-form button[type=submit]');await expect(submit).toBeDisabled();await page.locator('#source-approved').check();await submit.click();
  await expect(page.locator('#analyze-form')).toHaveAttribute('aria-busy','true');
  await expect(page.locator('.criterion')).toBeVisible();expect(sawRequest).toBe(true);
  await expect(page.locator('.criterion [lang=en]')).toBeVisible();
  if(language!=='en')await expect(page.locator(`.criterion [lang=${language}]`)).toBeVisible();
  await page.locator('[name=transcripts]').selectOption('unavailable');
  await expect(page.locator('#barrier-guidance')).toContainText({en:'Potential mismatch',fa:'ناسازگاری احتمالی',ps:'احتمالي نه سمون'}[language]);
  await page.locator('#language').selectOption(language==='en'?'fa':'en');await expect(page.locator('.criterion')).toBeVisible();await page.locator('#language').selectOption(language);await expect(page.locator('.criterion')).toBeVisible();await expect(page.locator('[name=transcripts]')).toHaveValue('unavailable');expect(calls).toBe(1);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);if(overflow)console.log(JSON.stringify({language,width,overflowElements:await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1||el.getBoundingClientRect().left< -1).map(el=>({tag:el.tagName,id:el.id,class:el.className,width:el.getBoundingClientRect().width})).slice(0,20))}));expect(overflow).toBe(false);
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  report.cases.push({language,width,overflow,accessibilityViolations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))});
  expect(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
  if(width===390){
   await page.locator('.workspace').evaluate(el=>el.open=true);const profile=page.locator('#profile-form');await profile.locator('[name=academicHistory]').fill('SYNTHETIC EDUCATION ONLY');await profile.locator('[name=languages]').fill('English (self-declared)');await page.locator('#profile-oxford').evaluate(el=>el.open=true);await profile.locator('[name=continuingSameDegree]').selectOption('false');await profile.locator('[name=consent]').check();await profile.locator('button[type=submit]').click();await expect(page.locator('#profile [role=status]')).toContainText({en:'Profile saved.',fa:'پروفایل ذخیره شد.',ps:'پروفایل وساتل شو.'}[language]);await expect(page.locator('#profile-form [name=academicHistory]')).toHaveValue('SYNTHETIC EDUCATION ONLY');
   // Exercise the real local document API with synthetic text and mocked identity.
   const upload=page.locator('#documents form').first();
   await upload.locator('input[type=file]').setInputFiles({name:'synthetic-education.txt',mimeType:'text/plain',buffer:Buffer.from('SYNTHETIC TEST ONLY\nDegree: bachelor\nIELTS Academic: overall=7; listening=7; reading=7; writing=6; speaking=7')});
   await upload.locator('input[type=checkbox]').check();await upload.locator('button[type=submit]').click();
   await expect(page.locator('#documents .document-claim')).toHaveCount(2);
   const decisions=page.locator('#documents .document-claim select');
   await expect(decisions.nth(0)).toHaveValue('');await expect(decisions.nth(1)).toHaveValue('');
   await page.locator('#documents form').nth(1).locator('button[type=submit]').click();
   await expect(page.locator('#documents .document-claim')).toHaveCount(2); // No implicit acceptance.
   await decisions.nth(0).selectOption('accept');await decisions.nth(1).selectOption('accept');
   await page.locator('#documents form').nth(1).locator('button[type=submit]').click();
   await expect(page.locator('#eligibility-form [name=degree]')).toHaveValue('bachelor');
   await expect(page.locator('#eligibility-form [name=hasTest]')).toBeChecked();
   const canonical=await page.locator('#eligibility-result').getAttribute('data-status');
   await page.locator('#language').selectOption(language==='en'?'fa':'en');
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status',canonical);
   await expect(page.locator('#eligibility-form [name=degree]')).toHaveValue('bachelor');
   await page.locator('#language').selectOption(language);
   await expect(page.locator('#documents .document-claim')).toHaveCount(0);
   await page.locator('#documents fieldset > button').first().click();await page.locator('#documents fieldset > button').nth(1).click();await expect(page.locator('#documents .document-claim')).toHaveCount(0);
   await page.locator('#documents button').last().click();
   await expect(page.locator('#documents .document-source')).toHaveCount(0);
   await expect(page.locator('#eligibility-form [name=degree]')).toHaveValue('');
  }
  if(width===390)await page.screenshot({path:`verification/artifacts/${language}-390.png`,fullPage:true});
  // Re-rendering via unrelated search must retain ephemeral source input.
  await page.locator('.resources').evaluate(el=>el.open=true);await page.locator('#search').fill('test');await expect(page.locator('#requirements')).toHaveValue('Applicants must provide academic transcripts. Tuition fees are covered.');
  responseStatus=429;await page.locator('#analyze-form button[type=submit]').click();await expect(page.locator('#analysis-result')).toContainText({en:'Quota',fa:'محدودیت',ps:'حد'}[language]);
  await expect(page.locator('#deterministic-fallback')).toBeVisible();
  await page.locator('#deterministic-fallback').click();
  await expect(page.locator('.local-workflow')).toHaveAttribute('open','');
  await expect(page.locator('#local-assessment')).toBeVisible();
  for(const status of [502,503,504]){
   responseStatus=status;await page.locator('#analyze-form button[type=submit]').click();
   await expect(page.locator('#analyze-form')).not.toHaveAttribute('aria-busy','true');
   await expect(page.locator('#analyze-form button[type=submit]')).toBeEnabled();
   await expect(page.locator('.criterion')).toHaveCount(0);
   await expect(page.locator('#analysis-result')).not.toContainText('test-error');
  }
  await page.locator('#source-url').focus();await page.keyboard.press('Tab');await expect(page.locator('#fetch-source')).toBeFocused();
  if(width===390){
   const {readFileSync}=await import('node:fs');
   const continuing=JSON.parse(readFileSync('verification/fixtures/scholarship-evaluation.json','utf8')).cases[0].text;
   const deferred='Applicants who hold a deferred graduate offer are not eligible to be considered for this scholarship.';
   const source=`SYNTHETIC BROWSER FIXTURE ONLY\n${deferred}\n${continuing}\nCourse-specific deadlines require confirmation.`;
   responseEvidence=normalizeEvidence(JSON.stringify({criteria:[{kind:'other',required:true,excerpt:deferred,en:'Deferred offers are excluded.',fa:'پذیرش به‌تعویق‌افتاده مشمول نیست.',ps:'ځنډول شوی وړاندیز نه منل کېږي.'}],deadline:null,funding:[]}),{text:source,sourceUrl:'https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants'});
   await page.locator('.workspace').evaluate(el=>el.open=true);await page.locator('#profile-oxford').evaluate(el=>el.open=true);const profile=page.locator('#profile-form');await profile.locator('[name=deferredOffer]').selectOption('true');await profile.locator('[name=continuingSameDegree]').selectOption('false');await profile.locator('[name=consent]').check();await profile.locator('button[type=submit]').click();await expect(page.locator('#profile [role=status]')).toContainText({en:'Profile saved.',fa:'پروفایل ذخیره شد.',ps:'پروفایل وساتل شو.'}[language]);
   responseStatus=200;await page.locator('#requirements').fill(source);await page.locator('[name=sourceUrl]').fill(responseEvidence.sourceUrl);await page.locator('#source-approved').check();await page.locator('#analyze-form button[type=submit]').click();
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');
   await page.locator('.source-inventory summary').click();await expect(page.locator('.source-inventory')).toContainText(continuing);
   await page.locator('.scenarios summary').click();await page.locator('#exclusion-simulate').click();await expect(page.locator('#exclusion-future')).toHaveAttribute('data-status','unknown');await expect(page.locator('#profile-form [name=deferredOffer]')).toHaveValue('true');
   await page.locator('#language').selectOption(language==='en'?'fa':'en');await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');await expect(page.locator('#exclusion-future')).toHaveAttribute('data-status','unknown');await page.locator('#language').selectOption(language);
   const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(axe.violations).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
   await page.screenshot({path:`verification/artifacts/${language}-oxford-profile-390.png`,fullPage:true});
  }
  // URL-only retrieval uses the real gateway/extractor with an offline transport fixture.
  responseStatus=200;responseEvidence=evidence;
  await page.locator('#source-url').fill('https://university.example/award');
  const beforeFetch=calls;await page.locator('#fetch-source').click();
  await expect(page.locator('#requirements')).toHaveValue(/SYNTHETIC OFFLINE SOURCE FIXTURE/);
  await expect(page.locator('#requirements')).toHaveAttribute('readonly','');
  expect(calls).toBe(beforeFetch);await expect(page.locator('#analyze-form button[type=submit]')).toBeDisabled();
  await page.locator('#source-approved').check();
  await page.locator('#language').selectOption(language==='en'?'fa':'en');
  await expect(page.locator('#source-approved')).toBeChecked();
  await expect(page.locator('.source-preview')).toBeVisible();
  await page.locator('#language').selectOption(language);
  await page.locator('#analyze-form button[type=submit]').click();await expect(page.locator('.criterion')).toBeVisible();expect(calls).toBe(beforeFetch+1);
  await page.locator('#manual-source').click();await page.locator('#requirements').fill('Manual replacement: Applicants must provide academic transcripts.');
  await expect(page.locator('#source-approved')).not.toBeChecked();await expect(page.locator('#analyze-form button[type=submit]')).toBeDisabled();
  await page.locator('#fetch-source').click();await expect(page.locator('#requirements')).toHaveAttribute('readonly','');
  await page.locator('#source-url').fill('https://other.example/scholarship');await expect(page.locator('#requirements')).toHaveValue('');await expect(page.locator('#requirements')).not.toHaveAttribute('readonly','');
  // Challenge recovery exercises the real import/extraction API with offline source/provider fixtures.
  await page.locator('#source-url').fill('https://university.example/blocked');const callsBeforeRecovery=calls;
  await page.locator('#fetch-source').click();
  await expect(page.locator('#source-status')).toContainText({en:'does not let BursYar',fa:'اجازهٔ خواندن',ps:'لوستلو اجازه'}[language]);
  await expect(page.locator('#source-url')).toHaveValue('https://university.example/blocked');
  await expect(page.locator('#source-status')).not.toContainText(/403|HTTP|Cloudflare/);
  const recoveryAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(recoveryAxe.violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  if(width===390)await page.screenshot({path:`verification/artifacts/${language}-recovery-390.png`,fullPage:true});
  await page.locator('#source-options > summary').click();await expect(page.locator('#open-source')).toHaveAttribute('href','https://university.example/blocked');
  await page.locator('#language').selectOption(language==='en'?'fa':'en');await expect(page.locator('#manual-source')).toBeVisible();await page.locator('#language').selectOption(language);
  await page.locator('#manual-source').click();await page.locator('#requirements').fill('Applicants must provide academic transcripts. Tuition fees are covered.');
  await expect(submit).toBeDisabled();expect(calls).toBe(callsBeforeRecovery);await page.locator('#source-approved').check();await submit.click();await expect(page.locator('.criterion')).toBeVisible();
  await expect(page.locator('#analysis-result > .source-origin')).toContainText({en:'Provided by you',fa:'شما ارائه',ps:'تاسې ورکړی'}[language]);
  await expect(page.locator('#eligibility-result')).toBeVisible();await expect(page.locator('#next-steps')).toBeVisible();
  for(const [extension,content] of [['html','<main><p>Applicants must provide academic transcripts.</p><p>Tuition fees are covered.</p><script>window.fakeExecution=true</script><img src="https://malicious.invalid/secret"></main>'],['txt','Applicants must provide academic transcripts. Tuition fees are covered.']]){
   if(!await page.locator('#source-options').evaluate(el=>el.open))await page.locator('#source-options > summary').click();
   let releaseImport;importGate=new Promise(resolve=>releaseImport=resolve);
   await page.locator('#source-file').setInputFiles({name:`public-page.${extension}`,mimeType:extension==='html'?'text/html':'text/plain',buffer:Buffer.from(content)});
   await expect(page.locator('#source-approved')).toBeDisabled();await expect(submit).toBeDisabled();releaseImport();importGate=null;
   await expect(page.locator('.source-preview')).toBeVisible();await expect(page.locator('#requirements')).toHaveAttribute('readonly','');await expect(page.locator('#requirements')).toHaveValue(/Applicants must provide academic transcripts/);
   await expect(page.locator('#source-origin')).toContainText({en:'Provided by you',fa:'شما ارائه',ps:'تاسې ورکړی'}[language]);await expect(submit).toBeDisabled();
   expect(await page.evaluate(()=>window.fakeExecution)).toBeUndefined();expect(unexpectedSourceRequests).toBe(0);
   await page.locator('#language').selectOption(language==='en'?'fa':'en');await expect(page.locator('#requirements')).toHaveAttribute('readonly','');await expect(page.locator('#source-approved')).not.toBeChecked();await page.locator('#language').selectOption(language);
   await page.locator('#source-approved').check();await submit.click();await expect(page.locator('.criterion')).toBeVisible();await expect(page.locator('#eligibility-result')).toBeVisible();
  }
  const importedAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(importedAxe.violations).toEqual([]);
  if(width===390)await page.screenshot({path:`verification/artifacts/${language}-supplied-source-390.png`,fullPage:true});
  report.recoveryCases=(report.recoveryCases??0)+1;
  report.sourcePreviewCases=(report.sourcePreviewCases??0)+1;
  await page.locator('.local-workflow > summary').click();
  for(const scope of ['', 'student']){
   await page.locator('#local-scope').fill(scope);
   await page.locator('#local-assessment button').filter({hasText:{en:'Load reviewed scholarships',fa:'بارگذاری بورسیه‌های بازبینی‌شده',ps:'بیاکتل شوي بورسونه راوړئ'}[language]}).click();
   await expect(page.locator('#local-program')).toHaveValue('synthetic-local-test');
   await expect(page.locator('#local-source-info a')).toHaveAttribute('href',/^https:\/\//);
   await expect(page.locator('#local-source-info')).toContainText({en:'Source was reviewed',fa:'بازبینی شده',ps:'بیاکتل شوې'}[language]);
   await page.locator('#local-degree').selectOption('bachelor');await page.locator('#local-consent').check();
   await page.locator('#local-assessment button').filter({hasText:{en:'Save degree in this scope',fa:'ذخیرهٔ مدرک در این پروفایل',ps:'په دې پروفایل کې سند وساتئ'}[language]}).click();
   await expect(page.locator('#local-status')).toContainText({en:'Degree saved',fa:'مدرک در پروفایل',ps:'سند په ټاکلي'}[language]);
   await page.locator('#local-assessment button[type=submit]').click();
   await expect(page.locator('#local-status')).toContainText({en:'Meets reviewed requirements only',fa:'فقط شرایط بازبینی‌شده',ps:'یوازې بیاکتل شوي'}[language]);
   await expect(page.locator('.local-workflow [role=note]')).toContainText({en:'Next: verify current policy',fa:'گام بعدی:',ps:'بل ګام:'}[language]);
   await expect(page.locator('#next-steps')).toBeVisible();
   await expect(page.locator('#next-actions')).toContainText({en:'Next: verify current policy',fa:'گام بعدی:',ps:'بل ګام:'}[language]);
   await page.locator('#local-degree').selectOption('master');
   await expect(page.locator('.local-workflow [role=note]')).toHaveCount(0);
   await expect(page.locator('#next-actions')).not.toContainText({en:'Next: verify current policy',fa:'گام بعدی:',ps:'بل ګام:'}[language]);
   await page.locator('#local-degree').selectOption('bachelor');
   // Re-fetching a catalog must invalidate the old result, not display it under a different program.
   await page.locator('#local-assessment button').filter({hasText:{en:'Load reviewed scholarships',fa:'بارگذاری بورسیه‌های بازبینی‌شده',ps:'بیاکتل شوي بورسونه راوړئ'}[language]}).click();
   await expect(page.locator('.local-workflow [role=note]')).toHaveCount(0);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
  report.localCases=(report.localCases??0)+1;
  await page.screenshot({path:`verification/artifacts/${language}-local-${width}.png`,fullPage:true});
  await context.close();
 }
 // Tablet header boundaries: the English nav is the widest language and used to
 // clip just above the 760px phone layout (761-793) and again just above the
 // 980px tablet spacing (981-990). Check both edges and that the tighter rule
 // stays scoped to English.
 const boundary=await browser.newContext({viewport:{width:1000,height:900}});
 const boundaryPage=await boundary.newPage();
 await boundaryPage.route('**/src/auth.js',route=>route.fulfill({contentType:'text/javascript',body:'export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return "boundary-test";}'}));
 await boundaryPage.goto(baseUrl);await expect(boundaryPage.locator('.editorial-nav a')).toHaveCount(4);
 for(const [language,tabletPadding] of [['en','0px'],['fa','4px'],['ps','4px']]){
  await boundaryPage.locator('#language').selectOption(language);await expect(boundaryPage.locator('html')).toHaveAttribute('lang',language);
  for(const width of [761,768,793,980,981,990,1000,1001]){
   await boundaryPage.setViewportSize({width,height:900});
   const headerFacts=await boundaryPage.evaluate(()=>{
    const nav=document.querySelector('.editorial-nav');const navBox=nav.getBoundingClientRect();const header=document.querySelector('.site .header');
    const siblings=[...nav.parentElement.children].filter(el=>el!==nav).map(el=>el.getBoundingClientRect());
    return {clip:nav.scrollWidth-nav.clientWidth,
     linkOutside:Math.max(0,...[...nav.querySelectorAll('a')].map(link=>{const box=link.getBoundingClientRect();return Math.max(box.right-navBox.right,navBox.left-box.left);})),
     overlaps:siblings.some(box=>box.width>0&&navBox.left<box.right-1&&navBox.right>box.left+1),
     headerClip:header.scrollWidth-header.clientWidth,
     documentOverflow:document.documentElement.scrollWidth>innerWidth+1};
   });
   expect({language,width,navFits:headerFacts.clip<=1,linksInside:headerFacts.linkOutside<=1,noOverlap:!headerFacts.overlaps,headerFits:headerFacts.headerClip<=1,pageFits:!headerFacts.documentOverflow}).toEqual({language,width,navFits:true,linksInside:true,noOverlap:true,headerFits:true,pageFits:true});
  }
  for(const width of [800,990]){
   await boundaryPage.setViewportSize({width,height:900});
   const padding=await boundaryPage.evaluate(()=>getComputedStyle(document.querySelector('.editorial-nav a')).paddingInlineStart);
   expect({language,width,padding}).toEqual({language,width,padding:width===990?(language==='en'?'4px':'6px'):tabletPadding});
  }
 }
 await boundary.close();
 console.log(JSON.stringify({mode:report.mode,cases:report.cases.length,tabletBoundaries:true,textZoom:true,passed:true,liveMetaVerified:false,liveGoogleSignInVerified:false}));
}finally{writeFileSync('verification/artifacts/browser-report.json',JSON.stringify(report,null,2));await browser.close();await vite.close();await new Promise(resolve=>api.close(resolve));documents.close();rmSync(documentDir,{recursive:true,force:true});}
