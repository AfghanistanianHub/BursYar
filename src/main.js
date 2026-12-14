import {setCurrentAccountId} from './research-account.js';
import {onAuthChange,signIn,signOut} from './auth.js';
import {signInFeedback,signInFailureMessage} from './auth-feedback.js';
import {authHostNotice} from './auth-host.js';
import {dashboardCopy} from './dashboard-copy.js';
import {isDashboardRoute} from './dashboard-route.js';
import {resolvePath,legacyHashes,routableLink,pagePaths} from './router.js';
import {renderScholarshipDetail} from './ui/scholarship-detail.js';
import {homeCopy} from './home-copy.js';
import {ui} from './ui/copy.js';
import {researchSourceUrl as sourceUrlOf} from './research-catalog.js';
import {checkedPrograms} from './verified-programs.js';
import {analysisWorkspaceCopy} from './analysis-workspace-copy.js';
import './fonts.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './style.css';
import './journey-navigation.css';
import './workspace-theme.css';
import './analysis-workspace.css';
import './editorial-design.css';
import './documents-storyboard.css';
import './student-dashboard.css';
import './design-system.css';
import './ui/app.css';
import {homeShell} from './home-shell.js';
import {mountHeroInstrument} from './hero-instrument.js';
import {sampleScholarships,filterScholarships,localizedCountry,localizedLevel} from './catalog.js';
import {journeyCopy} from './journey-copy.js';
import {translations} from './i18n.js';
import {researchScholarships,researchLabel,researchSourceUrl} from './research-catalog.js';
const app=document.querySelector('#app');
function readLanguagePreference(){try{return localStorage.getItem('bursyar-language')||'en';}catch{return 'en';}}
const state={language:readLanguagePreference(),q:'',country:'all',level:'all'};
if(!translations[state.language])state.language='en';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let analyzerInput={};
// BY-17: the entry chunk is the shell plus the above-the-fold hero. Each workflow
// below is a separate chunk fetched when its region approaches the viewport or its
// disclosure opens, so a landing-page visit does not download every feature.
let latestCompilation, mountGeneration=0, mountObserver, cleanupResearch, eligibilityQueue=Promise.resolve();
const mountedAt=new Map();
const lazyMounts={
 async overview(gen){
  const {mountWorkspaceOverview}=await import('./workspace-overview.js');
  if(gen!==mountGeneration)return;
  mountWorkspaceOverview(document.querySelector('#workspace-overview'),state.language);
 },
 async research(gen){
  const {mountResearchExplorer}=await import('./research-explorer.js');
  if(gen!==mountGeneration)return;
  cleanupResearch?.();
  cleanupResearch=mountResearchExplorer(document.querySelector('#research-explorer-mount'),state.language,()=>ensureMount('analysis'));
 },
 async analysis(gen){
  const [{mountAnalyzer},{mountAnalysisWorkspace}]=await Promise.all([import('./analyzer.js'),import('./analysis-workspace.js')]);
  if(gen!==mountGeneration)return;
  mountAnalyzer(document.querySelector('#analyze-form'),state.language,esc,analyzerInput);
  mountAnalysisWorkspace(document.querySelector('#analysis-workspace'),state.language);
 },
 async offline(gen){
  const {mountLocalWorkflow}=await import('./local-workflow.js');
  if(gen!==mountGeneration)return;
  mountLocalWorkflow(document.querySelector('#local-workflow-mount'),state.language);
 },
 async workspace(gen){
  const [{mountProfile},{mountAcademicEvidence},{mountDocuments}]=await Promise.all([import('./profile-form.js'),import('./academic-evidence-form.js'),import('./documents.js')]);
  if(gen!==mountGeneration)return;
  mountProfile(document.querySelector('#profile-mount'),state.language);
  mountAcademicEvidence(document.querySelector('#academic-evidence-mount'),state.language);
  mountDocuments(document.querySelector('#documents-mount'),state.language);
 },
 eligibility(){return mountEligibilityNow();},
 async dashboard(gen){
  const {mountStudentDashboard}=await import('./student-dashboard.js');
  if(gen!==mountGeneration)return;
  dashboard=mountStudentDashboard(document.querySelector('#student-dashboard'),dashboardOptions());
  dashboard.sync(signedIn);
 }
};
const mountPending=new Map();
function ensureMount(name){
 const gen=mountGeneration;
 if(mountedAt.get(name)===gen)return Promise.resolve();
 const pending=mountPending.get(name);
 if(pending?.generation===gen)return pending.promise;
 const promise=Promise.resolve().then(()=>lazyMounts[name](gen)).then(()=>{
  if(gen===mountGeneration)mountedAt.set(name,gen);
 }).catch(error=>{
  recordClientError('mount_'+name,error);
 }).finally(()=>{
  if(mountPending.get(name)?.promise===promise)mountPending.delete(name);
 });
 mountPending.set(name,{generation:gen,promise});
 return promise;
}
// The assessed-eligibility view is remounted whenever a compilation arrives, so it
// queues its own updates instead of racing the first lazy mount.
function mountEligibilityNow(){
 const gen=mountGeneration;
 eligibilityQueue=eligibilityQueue.then(async()=>{
  const {mountEligibility}=await import('./eligibility-demo.js');
  if(gen!==mountGeneration)return;
  mountEligibility(document.querySelector('#eligibility-mount'),state.language,latestCompilation);
  mountedAt.set('eligibility',gen);
  // The hash may already be active before a lazy mount or subsequent evidence refresh.
  // Reveal and position the actual content after every completed render.
  if(location.hash==='#eligibility-mount'){
   document.querySelector('#eligibility-mount > #eligibility-example')?.setAttribute('open','');
   document.querySelector('#eligibility-heading')?.scrollIntoView({behavior:'instant',block:'start'});
  }
 }).catch(error=>recordClientError('mount_eligibility',error));
 return eligibilityQueue;
}
// The offline CTA lives above the fold while its workflow is lazy-loaded.
document.addEventListener('bursyar:open-offline-workflow',()=>{void ensureMount('offline');});
function wireLazyMounts(){
 mountObserver?.disconnect();
 const regions=[['#workspace-overview','overview'],['#local-workflow-mount','offline'],['#eligibility-mount','eligibility'],['#assistant','analysis']];
 if(typeof IntersectionObserver==='function'){
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    observer.unobserve(entry.target);
    ensureMount(entry.target.dataset.lazyMount);
   }
  // Mount well before a region scrolls into view: content that arrives offscreen
  // cannot shift what the reader is looking at.
  },{rootMargin:'1200px 0px'});
  mountObserver=observer;
  for(const [selector,name] of regions){
   const target=document.querySelector(selector);
   if(!target)continue;
   target.dataset.lazyMount=name;
   observer.observe(target);
  }
 }else for(const [,name] of regions)ensureMount(name);
 for(const [selector,name] of [['.workspace','workspace'],['.resources','research'],['.guided-demo','analysis'],['.account','dashboard']]){
  const details=document.querySelector(selector);
  if(!details)continue;
  if(details.open)ensureMount(name);
  details.addEventListener('toggle',()=>{if(details.open)ensureMount(name);});
 }
 // The workspace start card is the destination of the guided entry links and of
 // #workspace-overview shortcuts, and it is a small, static chunk. Mounting it with
 // the shell keeps a labelled section from sitting empty (and one pixel tall) far
 // below the fold, where it could neither be reached by a keyboard/screen-reader
 // landmark jump nor by a hash link, and it removes the layout shift that used to
 // happen when the reader finally scrolled it into view.
 ensureMount('overview');
 // A re-render rebuilds the shell, so every chunk that was already mounted must be
 // mounted again into the fresh DOM: otherwise a language switch leaves a panel the
 // reader had opened (or a loaded document list) empty until it is reopened.
 for(const name of mountedAt.keys())ensureMount(name);
 if(signedIn||isDashboardRoute(location.hash))ensureMount('dashboard');
}
function dashboardOptions(){
 const t=translations[state.language];
 return {language:state.language,brand:t.brand,languageLabel:t.language,skipLabel:t.skipToContent,
  ensure:name=>ensureMount(name),
  getStatus:()=>({
   documents:documentStatus,
   assessment:hasLocalAssessment||!!document.querySelector('#analyze-form')?.analysis?.data?.compilation?.rules?.length
  })};
}
let dashboard, signedIn=false, signedInUid, documentStatus, hasLocalAssessment=false;
let lastLocalNextAction=null;
let nextActionsRevision=0;
let cleanupHeroInstrument;
function render(){mountGeneration++;cleanupResearch?.();cleanupResearch=undefined;cleanupHeroInstrument?.();const disclosures=Object.fromEntries(['workspace','resources','scenarios','guided-demo','bx-sample-demo','pathfinder-panel','pathfinder-map','assistant','journey-more'].map(key=>[key,document.querySelector('.'+key)?.open]));const old=document.querySelector('#analyze-form');if(old)analyzerInput={text:old.querySelector('textarea').value,sourceUrl:old.querySelector('[name=sourceUrl]')?.value||'',analysis:old.analysis,receipt:old.sourceReceipt,sourceApproved:old.sourceApproved,preview:old.sourcePreview,barrierAnswers:old.barrierAnswers,manualMode:old.manualMode,sourceFailure:old.sourceFailure};latestCompilation=analyzerInput.analysis?.data?.compilation;const t=translations[state.language],rtl=state.language!=='en';document.documentElement.lang=state.language;document.documentElement.dir=rtl?'rtl':'ltr';document.title=`${t.brand} | ${t.missionTitle}`;document.querySelector('meta[name="description"]')?.setAttribute('content',t.description);const fmt=new Intl.NumberFormat(state.language);
const welcome={
en:{eyebrow:'START HERE',title:'What would you like to do today?',intro:'Choose one step. You can explore first and return to the others whenever you are ready.',browse:'Find scholarships',browseNote:'Explore research leads and check their official sources. No account needed.',understand:'Understand a scholarship',understandNote:'Bring a public scholarship link. Review the source before any analysis.',prepare:'Prepare my profile',prepareNote:'Sign in when you are ready to save or review your own information.',reassurance:'You are in control. Nothing here submits an application to a university.',demo:'See a guided example (fictional data)',demoNote:'Optional: explore how BursYar connects a source to evidence and next steps.'},
fa:{eyebrow:'از اینجا شروع کنید',title:'امروز می‌خواهید چه کاری انجام دهید؟',intro:'فقط یک مسیر را انتخاب کنید. هر زمان آماده بودید، می‌توانید سراغ بخش‌های دیگر بروید.',browse:'یافتن بورسیه‌ها',browseNote:'فرصت‌های پژوهشی و منابع رسمی آن‌ها را ببینید؛ بدون نیاز به حساب کاربری.',understand:'بررسی یک بورسیه',understandNote:'پیوند عمومی بورسیه را وارد کنید و پیش از تحلیل، منبع را بررسی کنید.',prepare:'آماده‌کردن پروفایل',prepareNote:'وقتی آمادهٔ ذخیره یا بررسی اطلاعات شخصی خود بودید، وارد حساب شوید.',reassurance:'کنترل با شماست. بورس‌یار هیچ درخواستی را مستقیماً به دانشگاه ارسال نمی‌کند.',demo:'مشاهدهٔ نمونهٔ راهنما (اطلاعات فرضی)',demoNote:'اختیاری: ببینید چگونه منبع، شواهد و گام‌های بعدی به هم وصل می‌شوند.'},
ps:{eyebrow:'له دې ځایه پیل کړئ',title:'نن څه کول غواړئ؟',intro:'یوه لاره وټاکئ. هر وخت چې چمتو وئ، نورو برخو ته تلای شئ.',browse:'بورسونه موندل',browseNote:'څېړنیز فرصتونه او رسمي سرچینې یې وګورئ؛ حساب ته اړتیا نشته.',understand:'د بورس پوهېدل',understandNote:'د بورس عامه لینک ورکړئ او تر تحلیل مخکې یې سرچینه وګورئ.',prepare:'خپل پروفایل چمتو کول',prepareNote:'کله چې خپل معلومات ساتل یا کتل غواړئ، حساب ته ننوځئ.',reassurance:'واک ستاسو په لاس کې دی. بورس‌یار پوهنتون ته ستاسو پر ځای غوښتنلیک نه لېږي.',demo:'لارښوود بېلګه وګورئ (فرضی معلومات)',demoNote:'اختیاري: وګورئ چې سرچینه، شواهد او راتلونکي ګامونه څنګه نښلي.'}
}[state.language]||null;
const trustCopy={
 en:{summary:'How can I trust these results?',intro:'BursYar separates what a source says, what a tool interprets, and what you have checked. A badge never means a university has approved an application.',source:'Official source',sourceNote:'A link or quotation from a program provider. Check the live provider page for changes.',ai:'AI interpretation',aiNote:'A suggested reading of source text. It may be wrong and needs your review.',human:'Reviewed by you',humanNote:'You confirmed this information for your own assessment. This does not authenticate a document.',met:'Met',metNote:'The reviewed evidence satisfies the stated requirement.',notMet:'Not met',notMetNote:'The reviewed evidence conflicts with the stated requirement.',unknown:'Unknown',unknownNote:'There is not enough reliable evidence to decide. It is not a rejection.',offline:'When AI is unavailable, the rule-based assessment can still work on reviewed information.'},
 fa:{summary:'چطور می‌توانم به این نتیجه‌ها اعتماد کنم؟',intro:'بورس‌یار متن منبع، تفسیر ابزار و بررسی شما را جدا نشان می‌دهد. هیچ نشانکی به معنی تأیید درخواست از طرف دانشگاه نیست.',source:'منبع رسمی',sourceNote:'پیوند یا نقل‌قول از ارائه‌دهندهٔ بورسیه؛ تغییرات را در صفحهٔ رسمی بررسی کنید.',ai:'تفسیر هوش مصنوعی',aiNote:'برداشت پیشنهادی از متن منبع که ممکن است اشتباه باشد و باید بازبینی شود.',human:'بازبینی‌شده توسط شما',humanNote:'شما اطلاعات را برای ارزیابی خود بررسی کرده‌اید؛ این به معنی تأیید اصالت سند نیست.',met:'برآورده شده',metNote:'شواهد بازبینی‌شده با شرط اعلام‌شده سازگار است.',notMet:'برآورده نشده',notMetNote:'شواهد بازبینی‌شده با شرط اعلام‌شده ناسازگار است.',unknown:'نامشخص',unknownNote:'هنوز شواهد قابل اتکای کافی وجود ندارد؛ این به معنی رد درخواست نیست.',offline:'وقتی AI در دسترس نیست، ارزیابی مبتنی بر قواعد همچنان می‌تواند با اطلاعات بازبینی‌شده کار کند.'},
 ps:{summary:'پر دغو پایلو څنګه باور وکړم؟',intro:'بورس‌یار د سرچینې متن، د وسیلې تفسیر او ستاسو بیاکتنه بېل ښيي. هېڅ نښه د پوهنتون د منلو معنا نه لري.',source:'رسمي سرچینه',sourceNote:'د بورس چمتوکوونکي لینک یا نقل‌قول؛ بدلونونه یې په رسمي پاڼه کې وګورئ.',ai:'د AI تفسیر',aiNote:'د سرچینې د متن وړاندیز شوی تعبیر دی؛ تېروتنه پکې کېدای شي او بیاکتنې ته اړتیا لري.',human:'ستاسو له خوا بیاکتل شوی',humanNote:'تاسو معلومات د خپلې ارزونې لپاره کتلي؛ د سند اصالت نه تاییدوي.',met:'پوره شوی',metNote:'کتل شوي شواهد له ټاکلي شرط سره سمون لري.',notMet:'ناپوره',notMetNote:'کتل شوي شواهد له ټاکلي شرط سره سمون نه لري.',unknown:'نامعلوم',unknownNote:'د پرېکړې لپاره کافي باوري شواهد نشته؛ دا رد نه دی.',offline:'کله چې AI نه وي، د قواعدو ارزونه لا هم په بیاکتل شوو معلوماتو کار کولای شي.'}
}[state.language]||null;
app.innerHTML=homeShell({state,translations,dashboardCopy,journeyCopy,analysisWorkspaceCopy,homeCopy,welcome,legend:{met:trustCopy.met,notMet:trustCopy.notMet,unknown:trustCopy.unknown}});
// A language switch still re-localises the shell, but it must not throw the
// reader to the top: keep the scroll offset and focus the picker in place.
document.querySelector('#language').addEventListener('change',e=>{
 const y=window.scrollY;
 state.language=e.target.value;try{localStorage.setItem('bursyar-language',state.language);}catch{/* Language switching remains available without storage. */}
 render();
 // The shell rebuild replaces the header's #account-controls, so the account
 // button has to be written into the fresh node: without this a language switch
 // left the account menu empty until the next auth state change.
 renderAccountControls();
 window.scrollTo({top:y,behavior:'instant'});
 document.querySelector('#student-dashboard:not([hidden]) #dashboard-language, .site:not([hidden]) #language')?.focus({preventScroll:true});
});
const sampleResults=document.querySelector('#sample-results');
function updateSampleResults(){
 const items=filterScholarships(sampleScholarships,state);
 sampleResults.querySelector('.count').textContent=`${t.results}: ${fmt.format(items.length)}`;
 sampleResults.querySelector('#sample-listing').innerHTML=`${items.length?'':`<p class="empty-note">${esc(t.noResults)}</p>`}<div class="ui-grid ui-grid-3 listing">${items.map(x=>`<article class="ui-card ui-scholarship" data-sample><div class="ui-scholarship-top"><p class="ui-scholarship-meta"><span>${esc(localizedCountry(x.country,state.language))}</span><span aria-hidden="true">·</span><span>${esc(localizedLevel(x.level,state.language))}</span></p><span class="ui-badge ui-badge-neutral">${esc(ui(state.language).common.fictional)}</span></div><h3 class="ui-scholarship-title">${esc(t.demoTitle)} — ${esc(localizedCountry(x.country,state.language))}</h3><p class="ui-scholarship-provider">${esc(t.sourceMissing)}</p><div class="ui-scholarship-actions"><button class="ui-button ui-button-secondary ui-button-sm detail-button" type="button" aria-expanded="false" aria-controls="detail" data-id="${esc(x.id)}">${esc(t.details)}</button></div></article>`).join('')}</div>`;
}
updateSampleResults();
const sampleDetail=document.querySelector('#detail');
document.querySelector('#search').addEventListener('input',e=>{
 state.q=e.target.value;
 sampleDetail.replaceChildren();
 updateSampleResults();
});
for(const id of ['country','level'])document.querySelector('#'+id).addEventListener('change',e=>{
 state[id]=e.target.value;
 sampleDetail.replaceChildren();
 updateSampleResults();
});
sampleResults.addEventListener('click',event=>{
 const button=event.target.closest('.detail-button');
 if(!button)return;
 const selected=sampleScholarships.find(x=>x.id===button.dataset.id);
 if(!selected)return;
 sampleDetail.innerHTML=`<section class="detail ui-callout" tabindex="-1"><h3>${esc(t.demoTitle)} · ${esc(localizedCountry(selected.country,state.language))}</h3><p>${esc(t.demo)}</p><p>${esc(t.deadline)}: ${esc(t.none)}</p><p>${esc(t.sourceMissing)}</p><button id="close-detail" class="ui-button ui-button-ghost ui-button-sm" type="button">${esc(t.close)}</button></section>`;
 sampleResults.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded','false');
 button.setAttribute('aria-expanded','true');
 const close=()=>{
  sampleDetail.replaceChildren();
  button.setAttribute('aria-expanded','false');
  button.focus();
 };
 sampleDetail.querySelector('#close-detail').addEventListener('click',close);
 sampleDetail.firstElementChild.addEventListener('keydown',event=>{
  if(event.key==='Escape')close();
 });
 sampleDetail.firstElementChild.focus();
});
document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>{const panel=document.querySelector(el.dataset.open);if(panel)panel.open=true;if(el.dataset.open==='#eligibility-example')void ensureMount('eligibility').then(()=>{document.querySelector('#eligibility-example')?.setAttribute('open','');});}));
cleanupHeroInstrument=mountHeroInstrument(document.querySelector('#getting-started'),state.language);
bindShellControls();
// Rebuild the result panel after the shell is replaced by a language switch.
// User-specific next-step text is kept verbatim, never machine-translated.
if(lastLocalNextAction){
 const actions=document.querySelector('#next-actions');
 if(actions){const p=document.createElement('p');p.textContent=lastLocalNextAction.text;p.lang=lastLocalNextAction.language;actions.replaceChildren(p);}
}
// Preserve the current assessment and document state across language rerenders.
// The lazy modules will remount into the new shell; clearing their shared state
// here incorrectly resets dashboard progress and the user's next-step status.
for(const [key,open]of Object.entries(disclosures))if(open!==undefined&&document.querySelector('.'+key))document.querySelector('.'+key).open=open;
wireLazyMounts();
// A language switch rebuilt every page hidden; show the active one again.
if(currentPage!==null)showPage(currentRoute(),{scroll:false});
// Language changes replace the entire DOM without changing location.hash.
// Re-resolve the active deep link against the new mounts and disclosures.
queueMicrotask(()=>{
 if(document.querySelector('#app')&&location.hash&&!location.hash.startsWith('#/'))revealHashTarget();
});
}
// Only a localized action message is propagated; never broadcast private profile data.
// PathFinder is a collapsed workspace panel; a real result must never be
// written into it unseen, so open the panel whenever next steps arrive.
function revealNextSteps(actions){const panel=actions.closest('details');if(panel)panel.open=true;}
function paintNextEmpty(){const actions=document.querySelector('#next-actions');if(!actions)return;const t=journeyCopy[state.language];actions.innerHTML=`<p class="empty-note">${esc(t.nextEmpty)} <a href="#assistant">${esc(t.nextEmptyCta)}</a></p>`;}
document.addEventListener('bursyar:local-next',event=>{
 hasLocalAssessment=typeof event.detail==='string'&&!!event.detail;
 nextActionsRevision++;
 lastLocalNextAction=hasLocalAssessment?{text:event.detail,language:state.language}:null;
 dashboard?.update();
 const actions=document.querySelector('#next-actions');
 if(!actions)return;
 actions.replaceChildren();
 if(typeof event.detail==='string'&&event.detail){
  const p=document.createElement('p');p.textContent=event.detail;p.lang=state.language;actions.append(p);
  revealNextSteps(actions);
 }else{
  paintNextEmpty();
 }
});
document.addEventListener('bursyar:compilation',event=>{
 dashboard?.update();
 latestCompilation=event.detail;
 const active=!!event.detail;
 // Do not allow the analyzer's previous compilation to be resurrected by
 // a later lazy eligibility mount after the current result was cleared.
 if(!active){
  analyzerInput.analysis=null;
  const form=document.querySelector('#analyze-form');
  if(form)form.analysis=null;
 }
 const revision=++nextActionsRevision;
 const generation=mountGeneration;
 // A new compilation supersedes guidance generated from the previous one.
 lastLocalNextAction=null;
 document.querySelector('#next-actions')?.replaceChildren();
 if(!active)hasLocalAssessment=false;
 void mountEligibilityNow().then(()=>{
  // An older async eligibility mount must never overwrite newer advice,
  // nor mutate a shell replaced by a language change.
  if(revision!==nextActionsRevision||generation!==mountGeneration)return;
  const requirements=document.querySelector('#requirements-step');
  const result=document.querySelector('#analysis-result');
  const actions=document.querySelector('#next-actions');
  if(!requirements||!result||!actions)return;
  requirements.hidden=!active&&result.hidden;
  if(!active){paintNextEmpty();return;}
  const fields=result.querySelector('fieldset');
  const guidance=result.querySelector('#barrier-guidance');
  if(fields){actions.replaceChildren(...[fields,guidance].filter(Boolean));revealNextSteps(actions);}
 });
});
document.addEventListener('bursyar:identity',()=>{
 documentStatus=undefined;
 dashboard?.update();
});
document.addEventListener('bursyar:document-status',event=>{
 documentStatus=event.detail;
 dashboard?.update();
});
document.addEventListener('bursyar:research-saved',()=>dashboard?.update());
// A hash may point at content inside a closed disclosure (for example the
// eligibility illustration or the profile workspace). Open it so the target the
// user asked for is actually visible instead of landing on a collapsed summary.
function revealHashTarget(){
 const id=location.hash.slice(1);
 // Legacy task hashes (#/find, #/check, #/prepare) are redirected by the router.
 if(!id||id.startsWith('dashboard')||id.startsWith('/'))return;
 const mountId=id==='research-explorer'?'research-explorer-mount':id;
 const target=document.getElementById(mountId);
 if(!target)return;
 selectTabFor(target);
 // Shortcuts may land on a currently empty lazy-mount node. Populate it
 // before scrolling so a visually hidden placeholder never becomes a dead end.
 const lazyShortcut={ 'local-workflow-mount':'offline', 'research-explorer-mount':'research', 'workspace-overview':'overview', 'profile-mount':'workspace', 'documents-mount':'workspace', 'academic-evidence-mount':'workspace' }[mountId];
 if(lazyShortcut){
  // Reveal a closed parent before mounting; otherwise its descendants cannot
  // intersect the viewport and the browser scrolls to an invisible anchor.
  const disclosure=target.closest('details');
  if(disclosure)disclosure.open=true;
  void ensureMount(lazyShortcut).then(()=>{
   if(location.hash!=='#'+id||!target.isConnected||!target.childElementCount)return;
   requestAnimationFrame(()=>{
    if(location.hash!=='#'+id)return;
    const destination=id==='research-explorer'?target.querySelector('#research-title')??target:target;
    destination.scrollIntoView({behavior:'instant',block:'start'});
    // Move keyboard focus with the view, so Tab continues from the destination
    // (the hero's two actions land here) instead of from the top of the page.
    if(!target.contains(document.activeElement)){
     if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
     target.focus({preventScroll:true});
    }
   });
  });
  return;
 }
 // Hash navigation can run before the lazy eligibility module has populated its mount.
 // Resolve the module first, then reveal the disclosure for the same hash only.
 if(id==='eligibility-mount'&&!target.querySelector('#eligibility-demo')){
  void ensureMount('eligibility').then(()=>{
   // A failed import must not recursively schedule unbounded mount attempts.
   if(location.hash!=='#eligibility-mount')return;
   const disclosure=document.querySelector('#eligibility-mount > #eligibility-example');
   if(disclosure)disclosure.open=true;
   // The browser's initial anchor scroll may have run while the mount was empty.
   // Scroll again only for the still-active destination after content is inserted.
   requestAnimationFrame(()=>{
    if(location.hash==='#eligibility-mount'){
     document.querySelector('#eligibility-heading')?.scrollIntoView({behavior:'instant',block:'start'});
    }
   });
  });
  return;
 }
 // Open an enclosing disclosure, or the single disclosure a mount point wraps
 // (for example #eligibility-mount → #eligibility-example). Never open
 // unrelated disclosures that merely sit inside a large container.
 const holders=[target.closest('details')];
 if(target.children.length===1&&target.firstElementChild.tagName==='DETAILS')holders.push(target.firstElementChild);
 const opened=holders.some(details=>details&&!details.open);
 for(const details of holders)if(details)details.open=true;
 // Native hash scrolling can run while the target is hidden inside a closed
 // disclosure. Reposition only after opening it, without overriding ordinary
 // browser anchor behavior for already-visible sections.
 if(opened||id==='eligibility-mount'){
  requestAnimationFrame(()=>{
   if(location.hash!=='#'+id||!target.isConnected)return;
   const destination=id==='eligibility-mount'
    ?document.querySelector('#eligibility-heading')||target:target;
   destination.scrollIntoView({behavior:'instant',block:'start'});
  });
 }
}
// ---------- Routing ----------
// One page is visible at a time. Tool mounts load when their page opens, and a
// hash that names an element (an old deep link, an in-module "#next-steps")
// opens the page that contains it.
const pageMounts={scholarships:['research'],check:['analysis','offline'],workspace:['eligibility'],demo:['analysis'],profile:['workspace']};
let currentPage=null;
function pageOf(element){return element?.closest?.('[data-page]')?.dataset.page??null;}
function showPage(route,{focus=false,scroll=true}={}){
 const pageName=route.page;
 for(const page of document.querySelectorAll('.site [data-page]'))page.hidden=page.dataset.page!==pageName;
 for(const link of document.querySelectorAll('.site [data-nav]')){
  const owns=link.dataset.nav===pageName||(link.dataset.nav==='scholarships'&&pageName==='scholarship');
  if(owns)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 }
 document.documentElement.dataset.view=pageName;
 const c=ui(state.language);
 let title=null;
 if(pageName==='scholarship'){
  const row=renderScholarshipDetail(document.querySelector('#scholarship-detail-mount'),route.id,state.language);
  title=row?.title??c.detail.notFound;
 }else{
  title=document.querySelector(`[data-page="${pageName}"] h1`)?.textContent??null;
 }
 const brand=translations[state.language].brand;
 document.title=pageName==='home'||!title?`${brand} | ${translations[state.language].missionTitle}`:`${title} | ${brand}`;
 for(const name of pageMounts[pageName]??[])void ensureMount(name);
 currentPage=pageName;
 document.querySelector('.ui-drawer')?.removeAttribute('open');
 if(scroll)window.scrollTo({top:0,behavior:'instant'});
 if(focus)document.querySelector(`[data-page="${pageName}"] h1`)?.focus({preventScroll:true});
}
function currentRoute(){return resolvePath(location.pathname);}
function navigate(path,{replace=false}={}){
 const url=new URL(path,location.origin);
 if(url.pathname+url.hash===location.pathname+location.hash&&!replace){showPage(currentRoute(),{focus:true});return;}
 history[replace?'replaceState':'pushState'](null,'',url.pathname+url.search+url.hash);
 routeFromLocation({focus:true});
}
// Resolve the URL: legacy task hashes become paths, a hash naming an element
// opens that element's page, and the private dashboard hashes are left alone.
function routeFromLocation({focus=false}={}){
 const legacy=legacyHashes[location.hash.replace(/\/$/,'')];
 if(legacy){history.replaceState(null,'',legacy);showPage(resolvePath(legacy),{focus});return;}
 const hash=location.hash;
 if(hash.length>1&&!isDashboardRoute(hash)){
  let id=hash.slice(1);
  try{id=decodeURIComponent(id);}catch{}
  const target=document.getElementById(id==='research-explorer'?'research-explorer-mount':id);
  const owner=pageOf(target);
  if(owner&&owner!=='scholarship'){
   const path=pagePaths[owner];
   if(path&&path!==location.pathname)history.replaceState(null,'',path+hash);
   if(owner!==currentPage)showPage({page:owner},{scroll:false});
   revealHashTarget();
   return;
  }
 }
 showPage(currentRoute(),{focus});
}
window.addEventListener('popstate',()=>routeFromLocation({focus:true}));
window.addEventListener('hashchange',()=>{routeFromLocation();if(isDashboardRoute(location.hash))ensureMount('dashboard');dashboard?.sync(signedIn,true);});
document.addEventListener('click',event=>{
 const url=routableLink(event);
 if(url){event.preventDefault();navigate(url.pathname+url.search+url.hash);return;}
 // Re-selecting a link whose hash is already current fires no hashchange, so the
 // same target must still be revealed instead of silently doing nothing.
 const link=event.target.closest?.('a[href^="#"]');if(!link)return;const href=link.getAttribute('href');if(!href||href.length<2)return;queueMicrotask(()=>{if(location.hash===href)routeFromLocation();});
});
// "Review this source" (list, detail page, recently checked programme): open the
// source check with the official URL filled in, never submitted on its own.
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-research-prepare],[data-verified-prepare]');
 if(!button)return;
 const id=button.dataset.researchPrepare??button.dataset.verifiedPrepare;
 const row=[...researchScholarships,...checkedPrograms].find(item=>item.id===id);
 const url=sourceUrlOf(row?.sourceUrl);
 if(!url)return;
 navigate(pagePaths.check);
 await ensureMount('analysis');
 const input=document.querySelector('#assistant #source-url');
 if(!input)return;
 input.value=url;input.dispatchEvent(new Event('input',{bubbles:true}));
 input.focus();
});
// Tooltips close on Escape (WCAG 1.4.13), the drawer closes on Escape too.
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const tip=document.activeElement?.closest?.('.ui-tip');
 if(tip){tip.dataset.dismissed='true';return;}
 const drawer=document.querySelector('.ui-drawer[open]');
 if(drawer){drawer.open=false;drawer.querySelector('summary')?.focus();}
});
document.addEventListener('focusout',event=>{event.target.closest?.('.ui-tip')?.removeAttribute('data-dismissed');});
function bindShellControls(){
 // Language buttons in the drawer and footer drive the one language select.
 for(const button of document.querySelectorAll('[data-set-language]'))button.addEventListener('click',()=>{
  const select=document.querySelector('#language');
  if(!select||select.value===button.dataset.setLanguage)return;
  select.value=button.dataset.setLanguage;
  select.dispatchEvent(new Event('change'));
 });
 // Profile tabs (WAI-ARIA tabs pattern with arrow keys and automatic activation).
 const tabs=[...document.querySelectorAll('.ui-tabs [role=tab]')];
 const select=tab=>{
  for(const other of tabs){
   const on=other===tab;
   other.setAttribute('aria-selected',String(on));other.tabIndex=on?0:-1;
   document.getElementById(other.getAttribute('aria-controls')).hidden=!on;
  }
 };
 tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>select(tab));
  tab.addEventListener('keydown',event=>{
   const rtl=document.documentElement.dir==='rtl';
   const step={ArrowRight:rtl?-1:1,ArrowLeft:rtl?1:-1,Home:-i,End:tabs.length-1-i}[event.key];
   if(step===undefined)return;
   event.preventDefault();
   const next=tabs[(i+step+tabs.length)%tabs.length];
   select(next);next.focus();
  });
 });
}
// A deep link into one profile tab (for example #documents-mount from the
// dashboard) has to select that tab, not land inside a hidden panel.
function selectTabFor(target){
 const panel=target?.closest?.('.ui-tabpanel');
 if(panel&&panel.hidden)document.querySelector(`[aria-controls="${panel.id}"]`)?.click();
}
function renderAccountControls(){
 const root=document.querySelector('#account-controls');
 if(!root)return;
 const account=root.closest('details');
 const dialog=account?.querySelector('.account-dialog');
 const trigger=account?.querySelector('summary');
 if(dialog&&!trigger.hasAttribute('aria-haspopup')){
  trigger.setAttribute('aria-haspopup','dialog');
  account.addEventListener('toggle',()=>{
   if(account.open&&!dialog.open)dialog.showModal();
   else if(!account.open&&dialog.open)dialog.close();
  });
  dialog.addEventListener('close',()=>{
   if(dialog.open)return;
   account.open=false;
   if(trigger.getClientRects().length)trigger.focus();
  });
  dialog.addEventListener('click',event=>{
   const rect=dialog.getBoundingClientRect();
   if(event.target===dialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))dialog.close();
  });
 }
 root.replaceChildren();
 const label=account?.querySelector('.account-label');
 if(label)label.textContent=signedIn?ui(state.language).account.account:ui(state.language).account.signIn;
 const copy=({
  en:{title:'Your workspace',browse:'Continue browsing',close:'Close',login:'Sign in with Google',logout:'Sign out'},
  fa:{title:'فضای کاری شما',browse:'ادامهٔ مرور سایت',close:'بستن',login:'ورود با گوگل',logout:'خروج از حساب'},
  ps:{title:'ستاسې کاري ځای',browse:'د سایټ کتلو ته دوام ورکړئ',close:'تړل',login:'له ګوګل سره ننوتل',logout:'له حسابه وتل'}
 })[state.language];
 const hostNotice=authHostNotice(state.language);
 const feedback=signInFeedback[state.language];
 const status=document.createElement('p');
 status.setAttribute('role','status');
 const button=document.createElement('button');
 button.className='bx-auth-primary';
 button.type='button';
 button.textContent=signedIn?copy.logout:copy.login;

 function showUnavailable(){
  button.hidden=true;
  status.textContent=feedback.host;
  const link=document.createElement('a');
  link.href=hostNotice.productionUrl;
  link.textContent=hostNotice.action;
  if(location.origin!==link.origin)status.after(link);
 }

 if(dialog){
  dialog.querySelector('h2').textContent=copy.title;
  dialog.querySelector('.bx-auth-browse').textContent=signedIn?copy.close:copy.browse;
 }
 root.append(button,status);
 if(!signedIn&&!hostNotice.available)showUnavailable();
 button.addEventListener('click',async()=>{
  button.disabled=true;
  status.textContent='';
  try{
   if(signedIn)await signOut();
   else await signIn();
   document.dispatchEvent(new Event('bursyar:identity'));
  }catch(error){
   if(error?.code==='auth/unauthorized-domain'){
    showUnavailable();
    dialog?.querySelector('.bx-auth-browse').focus();
   }else{
    status.textContent=signInFailureMessage(error,state.language);
    if(error?.message!=='Firebase sign-in is not configured')recordClientError('account_action',error);
   }
  }finally{button.disabled=false;}
 });

}
function recordClientError(stage,error){
 // Sanitised only: never the account, the token, the document text or a URL.
 try{console.error(JSON.stringify({event:'client_error',stage,message:String(error?.message??error).slice(0,240)}));}catch{/* logging must never break the page */}
}
function showRecoveryCard(){
 if(document.querySelector('.app-recovery'))return;
 const card=document.createElement('div');card.className='app-recovery';card.setAttribute('role','alert');
 const title=document.createElement('h1');title.textContent='BursYar could not start';
 const body=document.createElement('p');body.textContent='Something went wrong while loading this page. Nothing you saved was changed.';
 const retry=document.createElement('button');retry.type='button';retry.className='primary-link';retry.textContent='Reload BursYar';retry.addEventListener('click',()=>location.reload());
 card.append(title,body,retry);document.querySelector('#app')?.append(card);
}
window.addEventListener('error',event=>recordClientError('uncaught',event.error??event.message));
window.addEventListener('unhandledrejection',event=>recordClientError('unhandled_rejection',event.reason));
try{render();renderAccountControls();routeFromLocation();}catch(error){recordClientError('render',error);showRecoveryCard();}
onAuthChange(user=>{
 const wasSignedIn=signedIn;
 signedIn=!!user;
 if(wasSignedIn&&user?.uid!==signedInUid)document.dispatchEvent(new Event('bursyar:identity'));
 const researchScopeChanged=user?.uid!==signedInUid;
 signedInUid=user?.uid;
 setCurrentAccountId(signedInUid);
 if(researchScopeChanged)document.dispatchEvent(new Event('bursyar:research-scope'));
 renderAccountControls();
 // Signing in must not throw away the work in progress: only send the user to
 // the dashboard from the landing page, not from a section they are using.
 if(signedIn&&!wasSignedIn&&location.pathname==='/'&&(!location.hash||location.hash==='#top'))location.hash='#dashboard';
 if(!signedIn&&wasSignedIn&&isDashboardRoute(location.hash))history.replaceState(null,'','#top');
 dashboard?.sync(signedIn,true);
 if(signedIn)ensureMount('dashboard');
}).catch(error=>{
 // No Firebase configuration is an expected deployment state, not a client fault:
 // the account control stays signed out and a sign-in attempt explains the setup.
 if(error?.message==='Firebase sign-in is not configured')return;
 recordClientError('auth_init',error);
});
