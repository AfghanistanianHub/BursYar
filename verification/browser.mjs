import {localProgram} from './fixtures/local-program.mjs';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {createSourceFetcher,SourceFailure} from '../engine/source-fetch.js';
import {normalizeEvidence} from '../engine/evidence.js';
import {chromium,expect,webkit} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
const browserEngine=process.env.BROWSER_ENGINE??'chromium';
const browserType={chromium,webkit}[browserEngine];
if(browserType!==chromium&&browserType!==webkit)throw new Error('Unsupported BROWSER_ENGINE: '+browserEngine);
const useWebKit=browserType===webkit;
const vite=await createServer({root:process.cwd(),server:{host:'127.0.0.1',port:0}});await vite.listen();
const baseUrl=`http://127.0.0.1:${vite.httpServer.address().port}`;
const documentDir=mkdtempSync(join(tmpdir(),'bursyar-browser-docs-'));
const documents=new DocumentStore(join(documentDir,'docs.db'));
const sources=createSourceFetcher({resolve:async()=>[{address:'93.184.216.34',family:4}],transport:async url=>{if(url.pathname.endsWith('/blocked'))throw new SourceFailure('challenge');return {body:'<main><h1>SYNTHETIC OFFLINE SOURCE FIXTURE</h1><p>Applicants must provide academic transcripts.</p><p>Tuition fees are covered.</p><a href="/course">Course conditions require confirmation.</a></main>'};}});
const api=createInferenceServer({catalog:createScholarshipCatalog([localProgram]),loadFamilyGrant:async(uid,subjectId)=>({guardianUid:uid,subjectId,authorityVerified:true,consentActive:true,subjectAgeBand:'under_18',expiresAt:Date.now()+60000}),sources,projectId:'demo-bursyar',origin:baseUrl,documents,quota:{reserve(){}},infer:async()=>{throw Error('Browser model must remain mocked');},verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true})});
await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
const apiUrl=`http://127.0.0.1:${api.address().port}`;
let browser;
// Teardown is bounded. An HTTP server close waits for every live connection, so a
// single keep-alive socket or a frozen Chromium used to leave the child running
// forever; the parallel runner then waited on a process that would never exit.
const closeWithin=async(label,fn)=>{let timer;try{await Promise.race([fn(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(`${label} teardown timed out`)),15000);})]);}catch(error){console.error(JSON.stringify({event:'teardown_failed',stage:label,message:error.message}));}finally{clearTimeout(timer);}};
try{browser=await browserType.launch({headless:true,...(useWebKit?{}:{args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']})});}catch(error){await vite.close();await new Promise(resolve=>api.close(resolve));documents.close();rmSync(documentDir,{recursive:true,force:true});throw error;}
const evidence=normalizeEvidence(JSON.stringify({criteria:[{kind:'transcripts',required:true,excerpt:'Applicants must provide academic transcripts.',en:'Provide transcripts.',fa:'اسناد تحصیلی ارائه کنید.',ps:'تحصیلي اسناد وړاندې کړئ.'}],funding:['Tuition fees are covered.'],deadline:null}),{text:'Applicants must provide academic transcripts. Tuition fees are covered.',sourceUrl:'https://university.example/award'});
// The parallel runner starts one process per language; each one keeps the whole
// width matrix, so nothing is skipped from the coverage.
const reportPath=process.env.BROWSER_REPORT??'verification/artifacts/browser-report.json';
const report={mode:'BROWSER_WITH_MOCK_AUTH_AND_API',liveMetaVerified:false,liveGoogleSignInVerified:false,browserEngine,cases:[]};
mkdirSync('verification/artifacts',{recursive:true});
try {
 const caseTimings=[];
 // BROWSER_CASE=en:320 restricts a run to one case, and BROWSER_TIMING=1 prints a
 // phase breakdown. Both are diagnostics: the default run still covers every case.
 const onlyCase=process.env.BROWSER_CASE;
 const onlyLanguage=process.env.BROWSER_LANGUAGE;
 const timing=!!process.env.BROWSER_TIMING;
 for(const language of ['en','fa','ps'])for(const width of [320,390,768,1280,1440]){
  if(onlyCase&&onlyCase!==`${language}:${width}`)continue;
  if(onlyLanguage&&onlyLanguage!==language)continue;
  console.log(`case ${language} ${width}px`);
  const caseStarted=Date.now();
  let phaseAt=caseStarted;
  const phase=label=>{if(timing)console.log(`  [${language} ${width}] ${label}: ${Date.now()-phaseAt}ms`);phaseAt=Date.now();};
  const mobileWebKit=useWebKit&&width<=390;
  const activate=locator=>mobileWebKit?locator.tap():locator.click();
  const grantProfileConsent=async(profile,{exercise=false}={})=>{
   const checkbox=profile.locator('#profile-consent');
   const label=profile.locator('label[for="profile-consent"]');
   if (exercise && mobileWebKit) {
    await expect(checkbox).not.toBeChecked();
    for (const toggle of [()=>label.tap(),()=>label.click(),()=>checkbox.press('Space')]) {
     await toggle();
     await expect(checkbox).toBeChecked();
     await toggle();
     await expect(checkbox).not.toBeChecked();
    }
   }
   if (!await checkbox.isChecked()) await activate(label);
   await expect(checkbox).toBeChecked();
  };
  const context=await browser.newContext({viewport:{width,height:mobileWebKit?844:900},...(mobileWebKit?{isMobile:true,hasTouch:true}:{})});const page=await context.newPage();
  // Playwright's library default is no timeout at all, so one element that never
  // becomes actionable used to hang the whole suite instead of failing its case.
  context.setDefaultTimeout(45000);let unexpectedSourceRequests=0;page.on('request',request=>{if(new URL(request.url()).hostname==='malicious.invalid')unexpectedSourceRequests++;});
  await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const note=document.createElement('p');note.textContent='OFFLINE REHEARSAL — mocked identity and Meta; synthetic applicant data';note.setAttribute('role','note');note.style.cssText='padding:12px;background:#fff;color:#111;border:2px solid #111';document.body.prepend(note);},{once:true}));
  // Test-only network interception, not a runtime bypass or simulated live verification.
  const browserToken=`browser-test-${language}-${width}`;
  await page.route('**/src/auth.js',route=>route.fulfill({contentType:'text/javascript',body:'export function keepSignedIn(){return false;} export function setKeepSignedIn(){} export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{};} export async function getInferenceToken(){return "'+browserToken+'";} export async function getAccountCapability(){return {authenticated:true,uid:"'+browserToken+'"};}'}));
  let importGate=null;
  await page.route(/\/api\/(documents|profile|source|scholarships|evaluate|family)/,async route=>{const request=route.request();if(new URL(request.url()).pathname.endsWith('/source/import')&&importGate)await importGate;const response=await fetch(apiUrl+new URL(request.url()).pathname,{method:request.method(),headers:{authorization:request.headers().authorization,origin:baseUrl,'content-type':'application/json'},...(['POST','PUT'].includes(request.method())?{body:request.postData()}:{} )});await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});});
  let responseEvidence=evidence;let responseStatus=200;let sawRequest=false;let calls=0;let analyzeGate=null;
  await page.route('**/api/analyze',async route=>{const body=route.request().postDataJSON();expect(body.language).toBe(language);expect(body).not.toHaveProperty('transcripts');expect(route.request().headers().authorization).toBe(`Bearer ${browserToken}`);sawRequest=true;calls++;if(analyzeGate)await analyzeGate;await new Promise(resolve=>setTimeout(resolve,80));await route.fulfill({status:responseStatus,contentType:'application/json',body:JSON.stringify(responseStatus===200?{...normalizeEvidence(JSON.stringify({criteria:responseEvidence.criteria.map(({kind,required,excerpt,en,fa,ps})=>({kind,required,excerpt,en,fa,ps})),deadline:responseEvidence.deadline,funding:responseEvidence.funding}),{text:body.text,sourceUrl:body.sourceUrl}),sourceProvenance:body.receipt??{kind:'user_pasted_text'}}:{error:'test-error'})});});
  await page.goto(baseUrl);await page.locator('#language').selectOption(language);phase('load+language');
  const hero = page.locator('.hero');
  // The approved v0 hero uses the readiness illustration; the working sample
  // opens from the walkthrough below it.
  const art = hero.locator('.v0-story-visual');
  const disclosure = page.locator('.bx-sample-demo');
  const motion = disclosure.locator('.bx-motion');
  const instrument = disclosure.locator('#bx-instrument');
  const backHome = async () => { await page.locator('.bx-tools-back').click(); await expect(page.locator('html')).toHaveAttribute('data-view','home'); };
  await expect(hero.getByRole('heading', {level:1})).toBeVisible();
  await expect(art).toBeVisible();
  await expect(hero.locator('.v0-card')).toBeVisible();
  await expect(hero.locator('.v0-status-list')).toBeVisible();
  expect(await art.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1;})).toBe(true);
  await expect(disclosure).not.toHaveAttribute('open','');
  // Both actions open the tools view in place of the homepage; the back link returns.
  await hero.locator('a[href="#documents-mount"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-view','tools');
  await expect(page.locator('details.workspace')).toHaveAttribute('open', '');
  await expect(hero).toBeHidden();
  await page.locator('details.workspace').evaluate(el => { el.open = false; });
  await backHome();
  await hero.locator('a[href="#research-explorer-mount"]').click();
  await expect(page.locator('#research-explorer')).toBeVisible();
  await page.locator('details.resources').evaluate(el => { el.open = false; });
  await backHome();
  await page.evaluate(() => window.scrollTo({top:0, behavior:'instant'}));
  if (width === 390 || width === 1280) {
    await disclosure.locator('summary').click();
    await activate(motion);
    await expect(instrument).toHaveClass(/is-paused/);
    await expect(motion).toHaveAttribute('aria-pressed','true');
    expect(await instrument.locator('.bx-scan').evaluate(el=>getComputedStyle(el).animationPlayState)).toBe('paused');
    await activate(motion);
    await expect(motion).toHaveAttribute('aria-pressed','false');
    expect(await instrument.locator('.bx-scan').evaluate(el=>getComputedStyle(el).animationPlayState)).toBe('running');
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(motion).toBeHidden();
    await expect(instrument.locator('.bx-scan')).toBeHidden();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await expect(motion).toBeVisible();
  }
  if (width === 390) {
    await motion.focus();
    await page.keyboard.press('Space');
    await expect(motion).toHaveAttribute('aria-pressed','true');
    const otherLanguage = language === 'en' ? 'fa' : 'en';
    await page.locator('#language').selectOption(otherLanguage);
    await expect(disclosure).toHaveAttribute('open','');
    await expect(motion).toHaveAttribute('aria-pressed','true');
    await page.locator('#language').selectOption(language);
    await expect(motion).toHaveAttribute('aria-pressed','true');
    await activate(motion);
  }
  if(await disclosure.evaluate(el=>el.open))await disclosure.locator('summary').click();
  if (width === 1280) {
    // PathFinder is a collapsed panel in the tools view; a link to it opens both.
    await page.evaluate(() => { location.hash = '#pathfinder'; });
    await expect(page.locator('html')).toHaveAttribute('data-view','tools');
    await expect(page.locator('#pathfinder')).toHaveAttribute('open','');
    const pathfinder = page.locator('.pathfinder-timeline');
    await pathfinder.locator('a[href="#eligibility-mount"]').click();
    await expect(page.locator('#eligibility-form')).toBeVisible();
    // Live evidence can replace the fictional example asynchronously; assert the stable user-facing form.
    await expect(page.locator('#eligibility-demo')).toBeVisible();
    await page.locator('details.resources > summary').click();
    const search = page.locator('#search');
    const sampleErrors = [];
    const recordError = error => sampleErrors.push(error.message);
    page.on('pageerror', recordError);
    const searchControl = await search.elementHandle();
    await search.pressSequentially(language === 'en' ? 'Canada' : 'demo-01');
    await expect(page.locator('#explore .scholarship')).toHaveCount(1);
    await expect(search).toBeFocused();
    expect(await searchControl.evaluate(input => input === document.activeElement)).toBe(true);
    await page.locator('#country').selectOption('Japan');
    await expect(page.locator('#explore .scholarship')).toHaveCount(0);
    await page.locator('#country').selectOption('all');
    await page.locator('#sample-results .detail-button').click();
    await expect(page.locator('#detail .detail')).toBeFocused();
    await page.locator('#close-detail').click();
    await expect(page.locator('#sample-results .detail-button')).toBeFocused();
    expect(await searchControl.evaluate(input => input === document.querySelector('#search'))).toBe(true);
    await searchControl.dispose();
    await search.fill('');
    await expect(page.locator('#explore .scholarship')).toHaveCount(3);
    expect(sampleErrors).toEqual([]);
    page.off('pageerror', recordError);
    await page.locator('details.resources > summary').click();
    await backHome();
  }
  phase('hero+research');
  // No second row of start choices under the hero.
  await expect(page.locator('.guided-option')).toHaveCount(0);
  await expect(page.locator('#trust-explainer')).not.toHaveAttribute('open','');
  await page.locator('#trust-explainer > summary').click();
  await expect(page.locator('#trust-explainer')).toHaveAttribute('open','');
  await expect(page.locator('.trust-pill')).toHaveCount(3);
  await expect(page.locator('.trust-verdict')).toHaveCount(3);
  await expect(page.locator('.trust-verdict[data-status=unknown]')).toBeVisible();
  await page.locator('#trust-explainer > summary').click();
  await expect(page.locator('#trust-explainer')).not.toHaveAttribute('open','');
  // The task routes open the tools view: "Browse scholarships" in the
  // discovery section, and the footer's sign-in link for the profile.
  const browseAll = page.locator('.editorial-browse-all');
  const signIn = page.locator('.bx-footer a[href="#/prepare"]');
  await expect(browseAll).toHaveAttribute('href','#/find');
  await activate(browseAll);
  await expect(page).toHaveURL(/#\/find$/);
  await expect(page.locator('html')).toHaveAttribute('data-view','tools');
  await expect(page.locator('.resources')).toHaveAttribute('open','');
  await expect(browseAll).toHaveAttribute('aria-current','page');
  await activate(signIn);
  await expect(page).toHaveURL(/#\/prepare$/);
  await expect(page.locator('.workspace')).toHaveAttribute('open','');
  await expect(page.locator('.editorial-nav a[data-task-route="prepare"]')).toHaveAttribute('aria-current','page');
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
      pathfinderStrip:!!document.querySelector('.editorial-pathfinder-image'),
      stageCount:document.querySelectorAll('.aw-stage').length
    }));
    expect(printFacts.skip).toBe('none');
    expect(printFacts.workflowOverflow).toBe(false);
    expect(printFacts.pathfinderStrip).toBe(false);
    expect(printFacts.stageCount).toBe(5);
    await page.pdf({path:'verification/artifacts/editorial-print-en.pdf',format:'A4',printBackground:true});
    await page.emulateMedia({media:'screen'});
    await page.locator('#guided-demo > summary').click();
    await expect(page.locator('#guided-demo')).not.toHaveAttribute('open','');
  }
  // Editorial regression gate: all top-level landing sections must follow
  // the preceding section, not overlap the legacy sidebar grid.
  await expect(page.locator('.editorial-opportunity')).toHaveCount(3);
  await expect(page.locator('.editorial-opportunity a').first()).toHaveAttribute('href',/^https:\/\//);
  await expect(page.locator('.editorial-opportunity a').first()).toHaveAttribute('rel','noopener noreferrer');
  await expect(page.locator('.editorial-nav a')).toHaveCount(4);
  await backHome();
  await disclosure.locator('summary').click();
  const heroDemo=instrument;
  await expect(heroDemo).toBeVisible();
  await expect(heroDemo.locator('#bx-degree')).toBeDisabled();
  await expect(heroDemo.locator('#bx-degree-status')).toHaveAttribute('data-status','unknown');
  await activate(heroDemo.locator('[data-bx-read]'));
  await expect(heroDemo.locator('#bx-degree')).toHaveValue('bachelor');
  await expect(heroDemo.locator('#bx-degree-status')).toHaveAttribute('data-status','met');
  await heroDemo.locator('#bx-degree').selectOption('associate');
  await expect(heroDemo.locator('#bx-degree-status')).toHaveAttribute('data-status','not_met');
  await disclosure.locator('summary').click();
  const editorialGeometry=await page.evaluate(()=>{
    // Measure layout geometry, not painted boxes: the entry and selection bands
    // use view-timeline transforms that translate them while entering, which
    // would make a rendered-rect order check see a false overlap.
    const box=selector=>{const el=document.querySelector(selector);return {top:el.offsetTop,bottom:el.offsetTop+el.offsetHeight,width:el.offsetWidth}};
    // The old editorial-pillars and how-it-works bands were removed; the
    // story and discovery scenes now sit between entry, selection and guidance.
    // Narrative scenes first, then the featured scholarships, the full list, and the desk.
    // One walkthrough, one discovery section with the explorer, then the workspace.
    const order=['.hero','.guided-entry','.editorial-selected','.bx-workspace'].map(box);
    const selected=box('.editorial-selected');
    // The tools view is hidden on the homepage, so it has no width here.
    const network=document.querySelector('.bx-hero .v0-story-visual');
    return {order,selected,imageLoaded:!!network&&network.getBoundingClientRect().width>0};
  });
  expect(editorialGeometry.imageLoaded).toBe(true);
  // Sections must follow one another in source order; hidden bands have zero
  // width on small screens and are skipped rather than compared at 0.
  const visibleSections=editorialGeometry.order.filter(section=>section.width>0);
  expect(visibleSections.length).toBeGreaterThanOrEqual(3);
  for(let i=1;i<visibleSections.length;i++)expect(visibleSections[i].top).toBeGreaterThanOrEqual(visibleSections[i-1].bottom-2);
  if(editorialGeometry.selected.width)expect(editorialGeometry.selected.width).toBeGreaterThan(width*0.8);

  expect(editorialGeometry.order[3].width).toBe(0);
  // Mission 04: secondary help is opt-in, but remains accessible in the tools view.
  await page.evaluate(() => { location.hash = '#tools'; });
  await expect(page.locator('html')).toHaveAttribute('data-view','tools');
  await expect(page.locator('.journey-more')).not.toHaveAttribute('open','');
  await page.locator('.journey-more > summary').click();
  await expect(page.locator('.journey-more')).toHaveAttribute('open','');
  const steps=page.locator('.journey-nav ol a');
  await expect(steps).toHaveCount(4);
  // The shortcut must itself trigger the lazy workspace mount, even when
  // the local assessment has not been loaded by viewport observation.
  const offlineErrors=[];
  const recordOfflineError=error=>offlineErrors.push(error.message);
  const recordOfflineConsole=message=>{if(message.type()==='error')offlineErrors.push('console: '+message.text());};
  const recordOfflineRequest=request=>offlineErrors.push('request: '+request.url()+' '+request.failure()?.errorText);
  page.on('pageerror',recordOfflineError);
  page.on('console',recordOfflineConsole);
  page.on('requestfailed',recordOfflineRequest);
  phase('guided+editorial');
  await page.locator('.journey-offline').click();
  try {
    await expect(page.locator('.local-workflow')).toBeAttached({timeout:10000});
  } catch(error) {
    const diagnostics=await page.evaluate(()=>({
      mountRoot:!!document.querySelector('#local-workflow-mount'),
      mountChildren:document.querySelector('#local-workflow-mount')?.childElementCount,
      workspaceOpen:document.querySelector('details.workspace')?.open,
      offlineButtonDisabled:document.querySelector('.journey-offline')?.disabled,
      clientErrors:document.querySelectorAll('[role="alert"]').length,
      language:document.documentElement.lang
    }));
    throw new Error('Offline workflow failed to mount: '+JSON.stringify({diagnostics,offlineErrors})+'; '+error.message);
  } finally {page.off('pageerror',recordOfflineError);page.off('console',recordOfflineConsole);page.off('requestfailed',recordOfflineRequest);}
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
  // The analysis form is intentionally a disclosure. Follow the real journey link.
  await steps.nth(1).click();
  await expect(page.locator('#assistant')).toHaveAttribute('open','');
  await expect(page.locator('#fetch-source')).toBeVisible();
  await expect(page.locator('#requirements')).toBeHidden();
  await expect(page.locator('#analysis-consent')).toBeHidden();await expect(page.locator('#analyze-form button.primary-link:visible')).toHaveCount(1);
  phase('offline-workflow');
  await page.screenshot({path:`verification/artifacts/${language}-entry-${width}.png`,fullPage:true});
  phase('screenshot-entry');
  const zoomStyle=await page.addStyleTag({content:'html{font-size:200%}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await page.screenshot({path:`verification/artifacts/${language}-text200-${width}.png`,fullPage:true});
  await zoomStyle.evaluate(el=>el.remove());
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
   // The form no longer pre-fills fabricated scores; enter a consistent 6.0 report.
   for(const name of ['overall','listening','reading','writing','speaking'])await page.locator(`#eligibility-form [name=${name}]`).fill('6');
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');
   await page.locator('.scenarios summary').click();await page.locator('#eligibility-simulate').click();
   await expect(page.locator('#eligibility-future')).toHaveAttribute('data-status','met');
   await expect(page.locator('#eligibility-future-score')).toHaveValue('7');
   await page.locator('#language').selectOption(language==='en'?'fa':'en');
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status','not_met');
   await expect(page.locator('#eligibility-future')).toHaveAttribute('data-status','met');
   await page.locator('#language').selectOption(language);
  }
  // Deep-link restoration may legitimately open this disclosure before the assertion.
  // Assert that the assessment is accessible, independent of its initial open state.
  if(width!==390){
   const example=page.locator('#eligibility-example');
   if(await example.count() && !(await example.evaluate(el=>el.open)))await example.locator(':scope > summary').click();
   await expect(page.locator('#eligibility-form')).toBeVisible();
  }
  await page.locator('#manual-source').click();await page.locator('#requirements').fill('Applicants must provide academic transcripts. Tuition fees are covered.');
  await page.locator('[name=sourceUrl]').fill('https://university.example/award');
  phase('zoom+keyboard+recovery');
  const submit=page.locator('#analyze-form button[type=submit]');await expect(submit).toBeDisabled();await page.locator('#source-approved').check();
 let releaseAnalyze;
 analyzeGate=new Promise(resolve=>{releaseAnalyze=resolve;});
 try {
   await submit.click();
   await expect(page.locator('#analyze-form')).toHaveAttribute('aria-busy','true');
 } finally {
   releaseAnalyze();
   analyzeGate=null;
 }
  await expect(page.locator('.criterion')).toBeVisible();expect(sawRequest).toBe(true);
  await expect(page.locator('.criterion [lang=en]')).toBeVisible();
  if(language!=='en')await expect(page.locator(`.criterion [lang=${language}]`)).toBeVisible();
  await page.locator('[name=transcripts]').selectOption('unavailable');
  await expect(page.locator('#barrier-guidance')).toContainText({en:'Potential mismatch',fa:'ناسازگاری احتمالی',ps:'احتمالي نه سمون'}[language]);
  await page.locator('#language').selectOption(language==='en'?'fa':'en');await expect(page.locator('.criterion')).toBeVisible();await page.locator('#language').selectOption(language);await expect(page.locator('.criterion')).toBeVisible();await expect(page.locator('[name=transcripts]')).toHaveValue('unavailable');expect(calls).toBe(1);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);if(overflow)console.log(JSON.stringify({language,width,scrollMetrics:await page.evaluate(()=>({viewport:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth,internal:[...document.querySelectorAll('body *')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>({id:el.id,class:String(el.className),client:el.clientWidth,scroll:el.scrollWidth,overflow:getComputedStyle(el).overflowX})).slice(0,30)})),overflowElements:await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1||el.getBoundingClientRect().left< -1).map(el=>({tag:el.tagName,id:el.id,class:el.className,width:el.getBoundingClientRect().width})).slice(0,20))}));expect(overflow).toBe(false);
  phase('analyze-flow');
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  phase('axe-main');
  report.cases.push({language,width,overflow,accessibilityViolations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))});
  expect(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
  if(width===390){
   await page.locator('.workspace').evaluate(el=>el.open=true);const profile=page.locator('#profile-form');await profile.locator('[name=academicHistory]').fill('SYNTHETIC EDUCATION ONLY');await profile.locator('[name=languages]').fill('English (self-declared)');await page.locator('#profile-oxford').evaluate(el=>el.open=true);await profile.locator('[name=continuingSameDegree]').selectOption('false');await grantProfileConsent(profile,{exercise:true});await profile.locator('button[type=submit]').click();await expect(page.locator('#profile [role=status]')).toContainText({en:'Profile saved.',fa:'پروفایل ذخیره شد.',ps:'پروفایل وساتل شو.'}[language]);await expect(page.locator('#profile-form [name=academicHistory]')).toHaveValue('SYNTHETIC EDUCATION ONLY');
   // Exercise the real local document API with synthetic text and mocked identity.
   const upload=page.locator('#documents form').first();
   await upload.locator('input[type=file]').setInputFiles({name:'synthetic-education.txt',mimeType:'text/plain',buffer:Buffer.from('SYNTHETIC TEST ONLY\nDegree: bachelor\nIELTS Academic: overall=7; listening=7; reading=7; writing=6; speaking=7')});
   await upload.locator('input[type=checkbox]').check();await upload.locator('button[type=submit]').click();
   await expect(page.locator('#documents .document-claim')).toHaveCount(2);
   const decisions=page.locator('#documents .document-claim select');
   await expect(decisions.nth(0)).toHaveValue('');await expect(decisions.nth(1)).toHaveValue('');
   await activate(page.locator('#documents form').nth(1).locator('button[type=submit]'));
   await expect(page.locator('#documents .document-claim')).toHaveCount(2); // No implicit acceptance.
   await decisions.nth(0).selectOption('accept');await decisions.nth(1).selectOption('accept');
   await activate(page.locator('#documents form').nth(1).locator('button[type=submit]'));
   await expect(page.locator('#eligibility-form [name=degree]')).toHaveValue('bachelor');
   await expect(page.locator('#eligibility-form [name=hasTest]')).toBeChecked();
   const canonical=await page.locator('#eligibility-result').getAttribute('data-status');
   await page.locator('#language').selectOption(language==='en'?'fa':'en');
   await expect(page.locator('#eligibility-result')).toHaveAttribute('data-status',canonical);
   await expect(page.locator('#eligibility-form [name=degree]')).toHaveValue('bachelor');
   await page.locator('#language').selectOption(language);
   await expect(page.locator('#documents .document-claim')).toHaveCount(0);
   await page.locator('#documents [data-action="refresh-library"]').click();await page.locator('#documents [data-action="open-document"]').click();await expect(page.locator('#documents .document-claim')).toHaveCount(0);
   // Deleting a document takes two taps: the first asks for confirmation.
   await page.locator('#documents button').last().click();
   await expect(page.locator('#documents .document-source')).toHaveCount(1);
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
   await page.locator('.workspace').evaluate(el=>el.open=true);await page.locator('#profile-oxford').evaluate(el=>el.open=true);const profile=page.locator('#profile-form');await profile.locator('[name=deferredOffer]').selectOption('true');await profile.locator('[name=continuingSameDegree]').selectOption('false');await grantProfileConsent(profile);await profile.locator('button[type=submit]').click();await expect(page.locator('#profile [role=status]')).toContainText({en:'Profile saved.',fa:'پروفایل ذخیره شد.',ps:'پروفایل وساتل شو.'}[language]);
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
   if(timing){
    const contrast=recoveryAxe.passes.find(rule=>rule.id==='color-contrast');
    const sourceButtons=contrast?.nodes.filter(node=>node.target.some(target=>['#fetch-source','#manual-source'].includes(target)));
    console.log('source recovery contrast',JSON.stringify(sourceButtons?.map(node=>({target:node.target,checks:node.any.map(check=>check.data)}))));
   }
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
   await page.locator('.local-guardian').evaluate(node=>{node.open=true;});await page.locator('#local-scope').fill(scope);
   await page.locator('#local-assessment button').filter({hasText:{en:'Load reviewed scholarships',fa:'بارگذاری بورسیه‌های بازبینی‌شده',ps:'بیاکتل شوي بورسونه راوړئ'}[language]}).click();
   await expect(page.locator('#local-program')).toHaveValue('synthetic-local-test');
   await expect(page.locator('#local-source-info a')).toHaveAttribute('href',/^https:\/\//);
   await expect(page.locator('#local-source-info')).toContainText({en:'Source was reviewed',fa:'بازبینی شده',ps:'بیاکتل شوې'}[language]);
   await page.locator('#local-degree').selectOption('bachelor');await page.locator('#local-consent').check();
   await page.locator('#local-assessment button').filter({hasText:{en:'Save degree',fa:'ذخیرهٔ مدرک',ps:'سند وساتئ'}[language]}).click();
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
  if (width === 390) {
    await page.goto(baseUrl + '/#documents-mount');
    await expect(page.locator('#documents-mount')).toBeInViewport();
    await page.goto(baseUrl + '/#research-explorer');
    await expect(page.locator('#research-title')).toBeInViewport();
    await page.goto(baseUrl + '/#eligibility-mount');
    await page.reload();
    const eligibility = page.locator('#eligibility-example');
    await expect(eligibility).toHaveAttribute('open', '');
    // Capture useful evidence if the initial deep-link scroll regresses again.
    const heading = page.locator('#eligibility-heading');
    if (!(await heading.isVisible()) || !(await heading.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    }))) {
      const geometry = await page.evaluate(() => {
        const ids = ['eligibility-mount', 'eligibility-example', 'eligibility-heading'];
        return {hash:location.hash,scrollY,innerHeight,items:ids.map(id => {
          const el=document.getElementById(id),r=el?.getBoundingClientRect();
          return {id,exists:!!el,open:el?.open,top:r?.top,bottom:r?.bottom,height:r?.height};
        })};
      });
      console.error('Eligibility deep-link viewport diagnostics:',JSON.stringify(geometry));
      await page.screenshot({path:`verification/artifacts/${language}-eligibility-deeplink-${width}.png`,fullPage:true});
    }
    await expect(heading).toBeInViewport();
    await page.locator('#eligibility-example > summary').click();
    await page.evaluate(() => { location.hash = 'top'; });
    await expect(page).toHaveURL(/#top$/);
    await page.goBack();
    await expect(eligibility).toHaveAttribute('open', '');
    await expect(page.locator('#eligibility-heading')).toBeInViewport();
  }
  phase('tail');
  await context.close();
  // Per-case timing makes the slow cases visible in CI instead of only the total.
  caseTimings.push({language,width,ms:Date.now()-caseStarted});
 }
 if(!caseTimings.length)throw new Error("Browser filters matched no cases");
 report.caseTimings=caseTimings;
 console.log(JSON.stringify({mode:report.mode,cases:report.cases.length,passed:true,liveMetaVerified:false,liveGoogleSignInVerified:false,slowest:[...caseTimings].sort((a,b)=>b.ms-a.ms).slice(0,3)}));
}finally{
 writeFileSync(reportPath,JSON.stringify(report,null,2));
 await closeWithin('browser',()=>browser.close());
 await closeWithin('vite',()=>vite.close());
 try{api.closeAllConnections();}catch{/* Not exposed on older runtimes; closeWithin still bounds the wait. */}
 await closeWithin('api',()=>new Promise(resolve=>api.close(resolve)));
 try{documents.close();rmSync(documentDir,{recursive:true,force:true});}catch(error){console.error(JSON.stringify({event:'teardown_failed',stage:'documents',message:error.message}));}
}
