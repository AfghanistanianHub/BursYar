import {forgetDocumentReturn} from './sign-in-return.js';
import {setCurrentAccountId} from './research-account.js';
import {localizedNumberFormat,countOf} from './localized-number.js';
import {onAuthChange,currentAccount,accountAction,signOut,getAccountCapability,recheckIdentity} from './auth.js';
import {mountAccountPanel,resetAccountPanelMemory} from './account-panel.js';
import {accountSummary,emailAuthProblem} from './auth-email.js';
import {
 AUTH_ACTION_TIMEOUT_MS,
 AUTH_SLOW_MS,
 authState,
 clearAuthNotice,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthBusy,
 setAuthCapability,
 setAuthNotice,
 setAuthSlow,
 withTimeout
} from './auth-status.js';
import {installStaleBuildReload} from './stale-build.js';
import {signInFeedback} from './auth-feedback.js';
import {authHostNotice} from './auth-host.js';
import {dashboardCopy} from './dashboard-copy.js';
import {isDashboardRoute} from './dashboard-route.js';
import {mountJourney} from './journey-navigation.js';
import {applyTaskRoute,resolveTaskRoute,taskRouteHref} from './task-routes.js';
import {resolveLegalRoute,legalLinkCopy} from './legal-routes.js';
import {analysisWorkspaceCopy} from './analysis-workspace-copy.js';
import {approvedStoryCopy} from './approved-story-copy.js';
import './fonts.css';
import '@fontsource-variable/newsreader/wght.css';
import './style.css';
import './journey-navigation.css';
import './workspace-theme.css';
import './analysis-workspace.css';
import './editorial-design.css';
import './trust-explainer.css';
import './storyboard.css';
import './documents-storyboard.css';
import './homepage-flow.css';
import './v0-integration.css';
import './student-dashboard.css';
import './design-system.css';
import './workspace-refinements.css';
import './visual-fixes.css';
import './mission52b-documents.css';
import './mission52b-public.css';
import './mission52b-auth.css';
import './mission52b-dashboard.css';
import {homeShell} from './home-shell.js';
import {mountHeroInstrument} from './hero-instrument.js';
import {journeyCopy} from './journey-copy.js';
import {translations} from './i18n.js';
import {researchScholarships,researchLabel,researchSourceUrl} from './research-catalog.js';
const app=document.querySelector('#app');
function readLanguagePreference(){try{return localStorage.getItem('bursyar-language')||'en';}catch{return 'en';}}
const state={language:readLanguagePreference()};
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
  cleanupResearch=mountResearchExplorer(document.querySelector('#research-explorer-mount'),state.language);
 },
 async analysis(gen){
  const [{mountAnalyzer},{mountAnalysisWorkspace}]=await Promise.all([import('./analyzer.js'),import('./analysis-workspace.js')]);
  if(gen!==mountGeneration)return;
  mountAnalyzer(document.querySelector('#analyze-form'),state.language,esc,analyzerInput);
  mountAnalysisWorkspace(document.querySelector('#analysis-workspace'),state.language);
 },
 async offline(gen){
  const module=await import('./local-workflow.js');
  if(gen!==mountGeneration)return;
  openLocalWorkflow=module.openLocalWorkflow;
  const {mountLocalWorkflow}=module;
  mountLocalWorkflow(document.querySelector('#local-workflow-mount'),state.language);
 },
 async workspace(gen){
  const [{mountProfile},{mountAcademicEvidence},{mountDocuments},{mountAcademicProfile},{mountLanguageProfile}]=await Promise.all([import('./profile-form.js'),import('./academic-evidence-form.js'),import('./documents.js'),import('./academic-profile.js'),import('./language-profile.js')]);
  if(gen!==mountGeneration)return;
  mountProfile(document.querySelector('#profile-mount'),state.language);
  mountAcademicEvidence(document.querySelector('#academic-evidence-mount'),state.language);
  mountDocuments(document.querySelector('#documents-mount'),state.language);
  mountAcademicProfile(document.querySelector('#academic-profile-mount'),state.language);
  mountLanguageProfile(document.querySelector('#language-profile-mount'),state.language);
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
  getDisplayName:()=>signedInName,
  getAccount:()=>signedInAccount,
  onAuthAction:action=>runAuthAction(action),
  onLeave:()=>syncView(),
  getStatus:()=>({
   documents:documentStatus,
   assessment:hasLocalAssessment||!!document.querySelector('#analyze-form')?.analysis?.data?.compilation?.rules?.length
  })};
}
let dashboard, signedIn=false, signedInUid, signedInName='', documentStatus, hasLocalAssessment=false;
let accountPanelCleanup, capabilityRequest=0, capabilitySlowTimer, authActionRequest=0;
// The signed-in student's own sign-in facts (email, verification, linked
// providers) for the account dialog only; the server never trusts them.
let signedInAccount=null;
let lastLocalNextAction=null;
// Set by local-workflow.js when its chunk loads; opens the form and focuses it.
let openLocalWorkflow=null;
// The saved plan the latest assessment belongs to, if it was stored.
let lastPlanId=null;
let nextActionsRevision=0;
let cleanupHeroInstrument,cleanupPathfinderMap,cleanupStory,cleanupApprovedStory;
function bindStoryMotion(site){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(reduced.matches||!('IntersectionObserver' in window))return;
 let dispose;
 let cancelled=false;
 const observer=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting)||reduced.matches)return;
  observer.disconnect();
  void import('./motion-story.js').then(({mountMotionStory})=>{
   if(!cancelled&&site.isConnected&&!reduced.matches)dispose=mountMotionStory(site,()=>false);
  }).catch(error=>recordClientError('story_motion',error));
 });
 for(const scene of site.querySelectorAll('.bx-hero,.pathfinder-timeline'))observer.observe(scene);
 return ()=>{cancelled=true;observer.disconnect();dispose?.();};
}

function bindApprovedStory(site){
 const story=site.querySelector('.v0-approved-story');
 if(!story)return;
 const scenes=[...story.querySelectorAll('[data-story-scene]')];
 const chapters=[...story.querySelectorAll('[data-story-target]')];
 const progress=story.querySelector('.v0-story-progress span');
 const count=story.querySelector('.v0-story-count');
 let activeIndex=-1;
 const setActive=index=>{
  if(index<0||index>=scenes.length||index===activeIndex)return;
  activeIndex=index;
  const scene=scenes[index];
  scene.classList.add('is-entered');
  for(const link of chapters){
   if(link.dataset.storyTarget===scene.id)link.setAttribute('aria-current','step');
   else link.removeAttribute('aria-current');
  }
  if(progress)progress.style.setProperty('--v0-progress',`${((index+1)/scenes.length)*100}%`);
  if(count)count.textContent=countOf(state.language,index+1,scenes.length);
 };
 let observer;
 if('IntersectionObserver' in window){
  observer=new IntersectionObserver(entries=>{
   const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    for(const entry of entries){
     if(entry.isIntersecting)entry.target.classList.add('is-entered');
     const reasoning=entry.target.querySelector('.v0-reasoning-system');
     reasoning?.classList.toggle('is-thinking',entry.isIntersecting);
    }
   if(visible)setActive(scenes.indexOf(visible.target));
  },{rootMargin:'-20% 0px -45% 0px',threshold:[0,.2,.45,.7]});
  for(const scene of scenes)observer.observe(scene);
 }else if(scenes.length)setActive(0);

 const onClick=event=>{
  const choice=event.target.closest?.('[data-story-choice]');
  if(choice&&story.contains(choice)){
   const language=translations[state.language]?state.language:'en';
   const paths=approvedStoryCopy[language]?.uncertainty?.paths;
   const path=paths?.[choice.dataset.storyChoice];
   const output=choice.closest('.v0-uncertainty-card')?.querySelector('.v0-uncertainty-output');
   if(path&&output){
    for(const button of story.querySelectorAll('[data-story-choice]'))button.setAttribute('aria-pressed',String(button===choice));
    output.querySelector('span').textContent=path[0];
    output.querySelector('p').textContent=path[1];
    const link=output.querySelector('a');
    link.href=taskRouteHref(path[3]);
    link.firstChild.textContent=path[2]+' ';
   }
   return;
  }
  const toggle=event.target.closest?.('[data-support-toggle]');
  if(toggle&&story.contains(toggle)){
   const details=document.getElementById(toggle.getAttribute('aria-controls'));
   if(!details)return;
   const expanded=toggle.getAttribute('aria-expanded')!=='true';
   toggle.setAttribute('aria-expanded',String(expanded));
   details.hidden=!expanded;
  }
 };
 // Browsers leave a half-visible item where it is when the keyboard reaches it
 // in a sideways strip. Only the strip moves, never the page, and only for
 // keyboard focus: moving it under a pressed pointer would lose the click.
 // The jump is never animated, so reduced motion needs no exception.
 const onStripFocus=({target})=>{
  const strip=target.closest('.v0-story-chapters,.v0-support-grid,.editorial-opportunities');
  if(!strip||!target.matches(':focus-visible'))return;
  // The whole card, not the control in it: strips of cards snap to card edges.
  const item=[...strip.children].find(child=>child.contains(target)).getBoundingClientRect();
  const view=strip.getBoundingClientRect();
  // scrollTo, not scrollBy: a relative scroll snaps onwards to the next card.
  strip.scrollTo({left:strip.scrollLeft+(item.left+item.right-view.left-view.right)/2,behavior:'instant'});
 };
 story.addEventListener('click',onClick);
 site.addEventListener('focusin',onStripFocus);
 return ()=>{observer?.disconnect();story.removeEventListener('click',onClick);site.removeEventListener('focusin',onStripFocus);};
}


function bindPathfinderMap(language){
 const panel=document.querySelector('.pathfinder-map');
 const canvas=panel.querySelector('.pathfinder-map-canvas');
 const links=[...document.querySelectorAll('.pathfinder-timeline li>a')];
 let loading=false;
 async function loadMap(){
  if(!panel.open||loading||canvas.childElementCount)return;
  loading=true;
  try{
   const {mountPathfinderMap}=await import('./pathfinder-map.js');
   if(panel.isConnected&&panel.open)cleanupPathfinderMap=mountPathfinderMap(canvas,links,language);
  }catch(error){
   if(panel.isConnected)panel.open=false;
   recordClientError('pathfinder_map',error);
  }finally{loading=false;}
 }
 panel.addEventListener('toggle',loadMap);
 void loadMap();
}

function render(){mountGeneration++;accountPanelCleanup?.();accountPanelCleanup=null;document.querySelector('#student-dashboard')?.__dashboardCleanup?.();cleanupResearch?.();cleanupResearch=undefined;cleanupStory?.();cleanupApprovedStory?.();cleanupHeroInstrument?.();cleanupPathfinderMap?.();cleanupPathfinderMap=undefined;const disclosures=Object.fromEntries(['workspace','resources','scenarios','guided-demo','bx-sample-demo','pathfinder-panel','pathfinder-map','assistant','journey-more'].map(key=>[key,document.querySelector('.'+key)?.open]));const old=document.querySelector('#analyze-form');if(old)analyzerInput={text:old.querySelector('textarea').value,sourceUrl:old.querySelector('[name=sourceUrl]')?.value||'',analysis:old.analysis,receipt:old.sourceReceipt,sourceApproved:old.sourceApproved,preview:old.sourcePreview,barrierAnswers:old.barrierAnswers,manualMode:old.manualMode,sourceFailure:old.sourceFailure};if(old)old.__cleanup?.();latestCompilation=analyzerInput.analysis?.data?.compilation;const t=translations[state.language],rtl=state.language!=='en';document.documentElement.lang=state.language;document.documentElement.dir=rtl?'rtl':'ltr';document.title=`${t.brand} | ${t.missionTitle}`;document.querySelector('meta[name="description"]')?.setAttribute('content',t.description);const fmt=localizedNumberFormat(state.language);
const j=journeyCopy[state.language];
const ed={
en:{platform:"Platform",check:"Check a source",prepare:"Your profile",scholarships:"Scholarships",resources:"Resources",about:"About",headlineHtml:'Start with the <span class="by-hero-accent">documents you have.</span>',lead:"Build a profile from your transcript, review what was extracted, and check it against scholarship requirements.",explore:"Browse scholarships",pillars:[["Start with what you have","Review your information and documents when you are ready."],["Understand each requirement","See what is met, not met, or still unknown — without guessing."],["Find your next step","Turn missing evidence and unanswered questions into a practical plan."]],curated:"A place to begin.",selected:"Opportunities to explore",note:"Browse opportunities with source and verification status. Sample data is always identified.",view:"Browse scholarships",heroNote:"Explore without an account. Nothing is submitted on your behalf."},
fa:{platform:"پلتفرم",check:"بررسی منبع",prepare:"پروفایل شما",scholarships:"بورسیه‌ها",resources:"منابع",about:"دربارهٔ ما",headlineHtml:'با مدارکی که دارم، <span class="by-hero-accent">از کجا شروع کنم؟</span>',lead:"از روی کارنامهٔ خود پروفایل بسازید، اطلاعات آن را بازبینی کنید و شرایط بورسیه را بسنجید.",explore:"مشاهدهٔ بورسیه‌ها",pillars:[["از داشته‌های خود شروع کنید","هر زمان آماده بودید، اطلاعات و مدارک خود را بررسی کنید."],["شرایط را روشن بفهمید","ببینید کدام شرایط برآورده شده، نشده یا هنوز نامشخص است."],["گام بعدی را پیدا کنید","پرسش‌ها و مدارک ناقص را به یک برنامهٔ عملی تبدیل کنید."]],curated:"جایی برای شروع.",selected:"فرصت‌هایی برای بررسی",note:"فرصت‌ها را همراه با وضعیت منبع و صحت‌سنجی بررسی کنید. داده‌های نمونه مشخص شده‌اند.",view:"مشاهدهٔ بورسیه‌ها",heroNote:"بدون حساب کاربری ببینید. هیچ درخواستی از طرف شما ارسال نمی‌شود."},
ps:{platform:"پلېټفارم",check:"سرچینه وګورئ",prepare:"ستاسو پروفایل",scholarships:"بورسونه",resources:"سرچینې",about:"زموږ په اړه",headlineHtml:'له خپلو شته اسنادو <span class="by-hero-accent">څنګه پیل وکړم؟</span>',lead:"له خپلو نومرو پروفایل جوړ کړئ، راایستل شوي معلومات وګورئ او د بورس شرطونه وارزوئ.",explore:"بورسونه وګورئ",pillars:[["له شته معلوماتو پیل وکړئ","کله چې چمتو وئ خپل معلومات او اسناد وګورئ."],["هر شرط درک کړئ","وګورئ کوم شرطونه پوره، ناپوره یا لا هم نامعلوم دي."],["راتلونکی ګام ومومئ","ناڅرګندې پوښتنې په عملي پلان بدلې کړئ."]],curated:"د پیل ځای.",selected:"د څېړلو فرصتونه",note:"فرصتونه د سرچینې او تایید له حالت سره وګورئ. بېلګې په ښکاره نښه کېږي.",view:"بورسونه وګورئ",heroNote:"له حساب پرته وګورئ. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي."}
}[state.language]||null;
const pathUI={
en:{eyebrow:'PATHFINDER',title:'Your path, mapped.',steps:[['Discover','Find promising opportunities.'],['Document','Collect and review your evidence.'],['Qualify','Check each requirement without guessing.'],['Apply','Use the institution’s official application route.'],['Follow up','Review dates and next actions.']],barrier:'Your next actions',note:'Guidance appears here when an assessment is available. Nothing is marked complete without evidence.'},
fa:{eyebrow:'مسیر‌یاب',title:'مسیر شما، روشن و مشخص.',steps:[['کشف','فرصت‌های مناسب را پیدا کنید.'],['مدارک','شواهد خود را گردآوری و بازبینی کنید.'],['ارزیابی','هر شرط را بدون حدس بررسی کنید.'],['درخواست','از مسیر رسمی مؤسسه درخواست دهید.'],['پیگیری','مهلت‌ها و گام‌های بعدی را بررسی کنید.']],barrier:'گام‌های بعدی شما',note:'پس از ارزیابی، راهنمایی در این بخش نمایش داده می‌شود. هیچ مرحله‌ای بدون مدرک تکمیل‌شده محسوب نمی‌شود.'},
ps:{eyebrow:'لارموندونکی',title:'ستاسو لاره، روښانه.',steps:[['موندل','مناسب فرصتونه ومومئ.'],['اسناد','شواهد راټول او بیاکتنه وکړئ.'],['ارزونه','هر شرط له اټکل پرته وارزوئ.'],['غوښتنلیک','د ادارې رسمي لاره وکاروئ.'],['تعقیب','نېټې او راتلونکي ګامونه وګورئ.']],barrier:'ستاسو راتلونکي ګامونه',note:'تر ارزونې وروسته دلته لارښوونې ښودل کېږي. هېڅ پړاو له شواهدو پرته بشپړ نه ګڼل کېږي.'}
}[state.language]||null;
const welcome={
en:{eyebrow:'START HERE',title:'What would you like to do today?',intro:'Choose one step. You can explore first and return to the others whenever you are ready.',browse:'Find scholarships',browseNote:'Explore research leads and check their official sources. No account needed.',understand:'Understand a scholarship',understandNote:'Bring a public scholarship link. Review the source before any analysis.',prepare:'Prepare my profile',prepareNote:'Sign in when you are ready to save or review your own information.',reassurance:'You are in control. Nothing here submits an application to a university.',demo:'See a guided example (fictional data)',demoNote:'Optional: explore how BursYar connects a source to evidence and next steps.'},
fa:{eyebrow:'از اینجا شروع کنید',title:'امروز می‌خواهید چه کاری انجام دهید؟',intro:'فقط یک مسیر را انتخاب کنید. هر زمان آماده بودید، می‌توانید سراغ بخش‌های دیگر بروید.',browse:'یافتن بورسیه‌ها',browseNote:'فرصت‌های پژوهشی و منابع رسمی آن‌ها را ببینید؛ بدون نیاز به حساب کاربری.',understand:'بررسی یک بورسیه',understandNote:'پیوند عمومی بورسیه را وارد کنید و پیش از تحلیل، منبع را بررسی کنید.',prepare:'آماده‌کردن پروفایل',prepareNote:'وقتی آمادهٔ ذخیره یا بررسی اطلاعات شخصی خود بودید، وارد حساب شوید.',reassurance:'کنترل با شماست. بورس‌یار هیچ درخواستی را مستقیماً به دانشگاه ارسال نمی‌کند.',demo:'مشاهدهٔ نمونهٔ راهنما (اطلاعات فرضی)',demoNote:'اختیاری: ببینید چگونه منبع، شواهد و گام‌های بعدی به هم وصل می‌شوند.'},
ps:{eyebrow:'له دې ځایه پیل کړئ',title:'نن څه کول غواړئ؟',intro:'یوه لاره وټاکئ. هر وخت چې چمتو وئ، نورو برخو ته تلای شئ.',browse:'بورسونه موندل',browseNote:'څېړنیز فرصتونه او رسمي سرچینې یې وګورئ؛ حساب ته اړتیا نشته.',understand:'د بورس پوهېدل',understandNote:'د بورس عامه لینک ورکړئ او تر تحلیل مخکې یې سرچینه وګورئ.',prepare:'خپل پروفایل چمتو کول',prepareNote:'کله چې خپل معلومات ساتل یا کتل غواړئ، حساب ته ننوځئ.',reassurance:'واک ستاسو په لاس کې دی. بورس‌یار پوهنتون ته ستاسو پر ځای غوښتنلیک نه لېږي.',demo:'لارښوود بېلګه وګورئ (فرضی معلومات)',demoNote:'اختیاري: وګورئ چې سرچینه، شواهد او راتلونکي ګامونه څنګه نښلي.'}
}[state.language]||null;
const storyCopy={
 en:{outcome:'Sample outcome',degree:'Bachelor’s degree',language:'Language test',met:'Evidence in transcript',unknown:'No language evidence yet',paperKicker:'OFFICIAL TRANSCRIPT',paperSchool:'Kabul University',paperAward:'Degree awarded',lead:'Research lead',leadNote:'An opportunity worth checking',unverified:'Unverified',source:'Official page',sourceNote:'The provider’s own words',sourceTag:'Source',requirement:'Requirement',requirementNote:'Compare with your evidence',requirementTag:'Your evidence',seal:'Source check',states:'Requirement states'},
 fa:{outcome:'نتیجهٔ نمونه',degree:'مدرک لیسانس',language:'آزمون زبان',met:'شواهد در کارنامه',unknown:'هنوز شاهد زبانی نیست',paperKicker:'ریزنمرات رسمی',paperSchool:'دانشگاه کابل',paperAward:'مدرک اعطاشده',lead:'فرصت پژوهشی',leadNote:'فرصتی که ارزش بررسی دارد',unverified:'تأییدنشده',source:'صفحهٔ رسمی',sourceNote:'متن خود ارائه‌دهنده',sourceTag:'منبع',requirement:'شرط برنامه',requirementNote:'با شواهد خود مقایسه کنید',requirementTag:'شواهد شما',seal:'بررسی منبع',states:'وضعیت شرایط'},
 ps:{outcome:'د بېلګې پایله',degree:'د لیسانس سند',language:'د ژبې ازموینه',met:'کارنامه کې شواهد',unknown:'لا د ژبې شواهد نشته',paperKicker:'رسمي کارنامه',paperSchool:'کابل پوهنتون',paperAward:'ورکړل شوی سند',lead:'څېړنیز فرصت',leadNote:'د کتلو وړ فرصت',unverified:'نه دی تایید شوی',source:'رسمي پاڼه',sourceNote:'د چمتوکوونکي خپل متن',sourceTag:'سرچینه',requirement:'د پروګرام شرط',requirementNote:'له خپلو شواهدو سره پرتله کړئ',requirementTag:'ستاسو شواهد',seal:'د سرچینې کتنه',states:'د شرطونو حالت'}
}[state.language]||null;
const trustCopy={
 en:{summary:'How can I trust these results?',intro:'BursYar separates what a source says, what a tool interprets, and what you have checked. A badge never means a university has approved an application.',source:'Official source',sourceNote:'A link or quotation from the official program page. Check the live page for changes.',ai:'Automated interpretation',aiNote:'A suggested reading of source text by an automated tool. It may be wrong and needs your review.',human:'Reviewed by you',humanNote:'You confirmed this information for your own assessment. This does not authenticate a document.',met:'Met',metNote:'The reviewed evidence satisfies the stated requirement.',notMet:'Not met',notMetNote:'The reviewed evidence conflicts with the stated requirement.',unknown:'Unknown',unknownNote:'There is not enough reliable evidence to decide. It is not a rejection.',offline:'If automated reading is unavailable, the rule-based assessment can still work on reviewed information.'},
 fa:{summary:'چطور می‌توانم به این نتیجه‌ها اعتماد کنم؟',intro:'بورس‌یار متن منبع، تفسیر ابزار و بررسی شما را جدا نشان می‌دهد. هیچ نشانکی به معنی تأیید درخواست از طرف دانشگاه نیست.',source:'منبع رسمی',sourceNote:'پیوند یا نقل‌قول از صفحهٔ رسمی برنامه؛ تغییرات را در صفحهٔ زندهٔ رسمی بررسی کنید.',ai:'تفسیر خودکار',aiNote:'برداشت پیشنهادی یک ابزار خودکار از متن منبع که ممکن است اشتباه باشد و باید بازبینی شود.',human:'بازبینی‌شده توسط شما',humanNote:'شما اطلاعات را برای ارزیابی خود بررسی کرده‌اید؛ این به معنی تأیید اصالت سند نیست.',met:'برآورده شده',metNote:'شواهد بازبینی‌شده با شرط اعلام‌شده سازگار است.',notMet:'برآورده نشده',notMetNote:'شواهد بازبینی‌شده با شرط اعلام‌شده ناسازگار است.',unknown:'نامشخص',unknownNote:'هنوز شواهد قابل اتکای کافی وجود ندارد؛ این به معنی رد درخواست نیست.',offline:'اگر خواندن خودکار در دسترس نباشد، ارزیابی مبتنی بر قواعد همچنان می‌تواند با اطلاعات بازبینی‌شده کار کند.'},
 ps:{summary:'پر دغو پایلو څنګه باور وکړم؟',intro:'بورس‌یار د سرچینې متن، د وسیلې تفسیر او ستاسو بیاکتنه بېل ښيي. هېڅ نښه د پوهنتون د منلو معنا نه لري.',source:'رسمي سرچینه',sourceNote:'د رسمي پروګرام له پاڼې لینک یا نقل‌قول؛ بدلونونه یې په ژوندۍ رسمي پاڼه کې وګورئ.',ai:'اتومات تفسیر',aiNote:'د یوه اتومات وسیلې وړاندیز شوی تعبیر دی؛ تېروتنه پکې کېدای شي او بیاکتنې ته اړتیا لري.',human:'ستاسو له خوا بیاکتل شوی',humanNote:'تاسو معلومات د خپلې ارزونې لپاره کتلي؛ د سند اصالت نه تاییدوي.',met:'پوره شوی',metNote:'کتل شوي شواهد له ټاکلي شرط سره سمون لري.',notMet:'ناپوره',notMetNote:'کتل شوي شواهد له ټاکلي شرط سره سمون نه لري.',unknown:'نامعلوم',unknownNote:'د پرېکړې لپاره کافي باوري شواهد نشته؛ دا رد نه دی.',offline:'که اتومات لوستل نه وي، د قواعدو ارزونه لا هم په بیاکتل شوو معلوماتو کار کولای شي.'}
}[state.language]||null;
app.innerHTML=homeShell({state,translations,ed,dashboardCopy,journeyCopy,analysisWorkspaceCopy,fmt,trustCopy,storyCopy,pathUI,welcome});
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
 syncPublicRoute({focus:false,scroll:false});
 window.scrollTo({top:y,behavior:'instant'});
 // The dashboard is a lazy mount and replaces the hidden public picker.
 const focusLanguage=()=>document.querySelector('#student-dashboard:not([hidden]) #dashboard-language, .site:not([hidden]) #language')?.focus({preventScroll:true});
 if(signedIn&&isDashboardRoute(location.hash)){const generation=mountGeneration;void ensureMount('dashboard').then(()=>{if(generation===mountGeneration)focusLanguage();});}
 else focusLanguage();
});
document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>{const panel=document.querySelector(el.dataset.open);if(panel)panel.open=true;if(el.dataset.open==='#eligibility-example')void ensureMount('eligibility').then(()=>{document.querySelector('#eligibility-example')?.setAttribute('open','');});}));
const menu=document.querySelector('.bx-menu');
const menuSummary=menu.querySelector('summary');
menuSummary.setAttribute('aria-expanded','false');
menu.addEventListener('toggle',()=>{menuSummary.setAttribute('aria-expanded',String(menu.open));});
menu.querySelector('nav').addEventListener('click',event=>{
 if(!event.target.closest('a')||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 closeSiteMenu();
});
cleanupHeroInstrument=mountHeroInstrument(document.querySelector('#getting-started'),state.language);
bindPathfinderMap(state.language);
cleanupStory=bindStoryMotion(app.querySelector('.site'));
cleanupApprovedStory=bindApprovedStory(app.querySelector('.site'));
mountJourney(document.querySelector('#journey-nav-mount'),state.language);
// Rebuild the result panel after the shell is replaced by a language switch.
// User-specific next-step text is kept verbatim, never machine-translated.
if(lastLocalNextAction){
 const actions=document.querySelector('#next-actions');
 if(actions){const p=document.createElement('p');p.textContent=lastLocalNextAction.text;p.lang=lastLocalNextAction.language;actions.replaceChildren(p);appendPlanAction(actions);}
}
// Preserve the current assessment and document state across language rerenders.
// The lazy modules will remount into the new shell; clearing their shared state
// here incorrectly resets dashboard progress and the user's next-step status.
for(const [key,open]of Object.entries(disclosures))if(open!==undefined&&document.querySelector('.'+key))document.querySelector('.'+key).open=open;
wireLazyMounts();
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
// PathFinder's step becomes useful once it is in the plan, so a stored result
// offers that directly instead of leaving the student to copy the sentence.
function appendPlanAction(actions){
 const step=lastLocalNextAction;
 if(!step?.planId)return;
 void import('./plan-action.js').then(({mountPlanAction})=>{
  if(step===lastLocalNextAction&&actions.isConnected&&!actions.querySelector('.plan-action'))mountPlanAction(actions,{scholarshipId:step.planId,text:step.text,language:state.language});
 }).catch(error=>recordClientError('plan_action',error));
}
document.addEventListener('bursyar:plan',event=>{if(event.detail)lastPlanId=event.detail.scholarshipId??null;});
document.addEventListener('bursyar:local-next',event=>{
 hasLocalAssessment=typeof event.detail==='string'&&!!event.detail;
 nextActionsRevision++;
 lastLocalNextAction=hasLocalAssessment?{text:event.detail,language:state.language,planId:lastPlanId}:null;
 dashboard?.update();
 const actions=document.querySelector('#next-actions');
 if(!actions)return;
 actions.replaceChildren();
 if(typeof event.detail==='string'&&event.detail){
  const p=document.createElement('p');p.textContent=event.detail;p.lang=state.language;actions.append(p);appendPlanAction(actions);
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
// Public names for content that a lazy module creates: the hash names what the
// student asked for, the mount point is what exists before the module loads.
const hashAliases={'research-explorer':'research-explorer-mount','local-assessment':'local-workflow-mount'};
// A hash may point at content inside a closed disclosure (for example the
// eligibility illustration or the profile workspace). Open it so the target the
// user asked for is actually visible instead of landing on a collapsed summary.
function revealHashTarget(){
 const id=location.hash.slice(1);
 // Task routes (#/find, #/check, #/prepare) are handled by applyTaskRoute.
 if(!id||id.startsWith('dashboard')||id.startsWith('/'))return;
 const mountId=hashAliases[id]??id;
 const target=document.getElementById(mountId);
 if(!target)return;
 // Shortcuts may land on a currently empty lazy-mount node. Populate it
 // before scrolling so a visually hidden placeholder never becomes a dead end.
 const lazyShortcut={ 'local-workflow-mount':'offline', 'research-explorer-mount':'research', 'workspace-overview':'overview', 'profile-mount':'workspace', 'documents-mount':'workspace', 'academic-evidence-mount':'workspace', 'academic-profile-mount':'workspace', 'language-profile-mount':'workspace' }[mountId];
 if(lazyShortcut){
  // Reveal a closed parent before mounting; otherwise its descendants cannot
  // intersect the viewport and the browser scrolls to an invisible anchor.
  const disclosure=target.closest('details');
  if(disclosure)disclosure.open=true;
  void ensureMount(lazyShortcut).then(()=>{
   if(location.hash!=='#'+id||!target.isConnected||!target.childElementCount)return;
   requestAnimationFrame(()=>{
    if(location.hash!=='#'+id)return;
    if(id==='local-assessment'&&openLocalWorkflow?.(target))return;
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
 const inResources=!!target.closest('#resources')&&id!=='resources';
 if(opened||inResources||id==='eligibility-mount'){
  // Opening the research disclosure also mounts the library above the
  // section, which pushes a later target (#about) out of view. Wait for that
  // mount, then position and focus the destination.
  const settled=target.closest('#resources')?ensureMount('research'):Promise.resolve();
  void settled.then(()=>requestAnimationFrame(()=>{
   if(location.hash!=='#'+id||!target.isConnected)return;
   const destination=id==='eligibility-mount'
    ?document.querySelector('#eligibility-heading')||target:target;
   destination.scrollIntoView({behavior:'instant',block:'start'});
   if((opened||inResources)&&!target.contains(document.activeElement)){
    if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
   }
  }));
 }
}
// The homepage ends at the footer. The working tools (upload, source analysis,
// PathFinder, profile and the full research library) form a separate view that
// replaces the homepage sections while a task route or a link into one of those
// tools is active, and gives way to the homepage again for any other hash.
function syncView(){
 const hash=location.hash;
 let view='home',target=null;
 if(resolveTaskRoute(hash))view='tools';
 else if(resolveLegalRoute(hash))view='legal';
 else if(hash.length>1&&!isDashboardRoute(hash)){
  let id=hash.slice(1);
  try{id=decodeURIComponent(id);}catch{}
  target=document.getElementById(hashAliases[id]??id);
  if(target?.closest('#tools'))view='tools';
 }
 const root=document.documentElement;
 if(root.dataset.view===view)return;
 root.dataset.view=view;
 // The browser's own anchor scroll ran while the destination was hidden.
 if(target&&target.id!=='top')target.scrollIntoView({behavior:'instant',block:'start'});
 else if(!resolveTaskRoute(hash))window.scrollTo({top:0,behavior:'instant'});
}
// The dashboard can borrow tool nodes. Return them before resolving a public
// destination. Use this same path for native links and programmatic navigation.
function syncPublicRoute({focus=true,scroll=true}={}){
 syncView();
 const route=applyTaskRoute(location.hash,{focus,scroll});
 const legalPage=resolveLegalRoute(location.hash);
 if(legalPage)void showLegal(legalPage,{focus,scroll});
 if(route)void ensureMount({find:'research',check:'analysis',prepare:'workspace'}[route.name]);
 const heading=document.querySelector('#bx-workbench-title');
 const isTools=document.documentElement.dataset.view==='tools';
 if(!document.querySelector('#student-dashboard:not([hidden])')){
  const t=translations[state.language];
  // A policy page names itself once its text has loaded (showLegal); until then
  // keep its name rather than flashing the homepage title back over it.
  if(legalPage)document.title=`${(legalLinkCopy[state.language]??legalLinkCopy.en)[legalPage]} · ${t.brand}`;
  else document.title=isTools&&heading?`${heading.textContent} · ${t.brand}`:`${t.brand} | ${t.missionTitle}`;
 }
 return route;
}
// The policy text is a separate download, fetched when one of its pages opens.
async function showLegal(page,{focus,scroll}){
 const generation=mountGeneration,hash=location.hash;
 const {renderLegal}=await import('./legal-view.js');
 const root=document.querySelector('#legal');
 if(!root||generation!==mountGeneration||location.hash!==hash)return;
 const heading=renderLegal(root,page,state.language);
 document.title=`${heading.textContent} · ${translations[state.language].brand}`;
 if(scroll)window.scrollTo({top:0,behavior:'instant'});
 if(focus)heading.focus({preventScroll:true});
}
// The phone menu is a disclosure over the page: whatever moved the reader to a
// new place (a menu link, a story link, the back button) must also close it, or
// the dropdown stays drawn over the page it just opened.
function closeSiteMenu({focus=false}={}){
 const menu=document.querySelector('.site:not([hidden]) .bx-menu[open]');
 if(!menu)return false;
 menu.open=false;
 if(focus)menu.querySelector('summary')?.focus({preventScroll:true});
 return true;
}
document.addEventListener('pointerdown',event=>{
 const menu=document.querySelector('.site:not([hidden]) .bx-menu[open]');
 if(menu&&!menu.contains(event.target))closeSiteMenu();
});
window.addEventListener('hashchange',()=>{
 closeSiteMenu();
 sourceSelection++;
 if(isDashboardRoute(location.hash))ensureMount('dashboard');
 dashboard?.sync(signedIn,true);
 syncPublicRoute();revealHashTarget();promptDashboardSignIn();
});
// Re-selecting the current hash does not fire hashchange. The public skip link
// moves focus without switching back to the homepage or changing browser history.
document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const link=event.target.closest?.('a[href^="#"]');
 const href=link?.getAttribute('href');
 if(link?.matches('.site > .skip-link')){
  event.preventDefault();
  const view=document.documentElement.dataset.view;
  const target=document.querySelector(view==='tools'?'#bx-workbench-title':view==='legal'?'#legal-title':'#top');
  target?.classList.remove('is-route-focus');
  target?.focus({preventScroll:true});
  target?.scrollIntoView({behavior:'instant',block:'start'});
 }else if(href&&href===location.hash){
  syncPublicRoute();revealHashTarget();promptDashboardSignIn();
 }
});
document.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.key!=='Escape'||document.querySelector('.account-dialog[open]'))return;
 const menu=document.querySelector('.site:not([hidden]) .bx-menu[open]');
 const summary=menu?.querySelector('summary');
 if(!summary?.getClientRects().length)return;
 event.preventDefault();
 closeSiteMenu({focus:true});
});
let sourceSelection=0;
document.addEventListener('bursyar:review-public-source',async event=>{
 const url=researchSourceUrl(event.detail);
 if(!url)return;
 const revision=++sourceSelection;
 const hash=taskRouteHref('check');
 if(location.hash!==hash)history.pushState(null,'',hash);
 dashboard?.sync(signedIn);
 syncPublicRoute({focus:false});
 const generation=mountGeneration;
 await ensureMount('analysis');
 if(location.hash!==hash||revision!==sourceSelection||generation!==mountGeneration)return;
 const form=document.querySelector('#analyze-form');
 const input=form?.querySelector('#source-url');
 if(!input)return;
 form.dispatchEvent(new CustomEvent('bursyar:select-source',{detail:url}));
 input.scrollIntoView({behavior:'instant',block:'nearest'});
 input.focus({preventScroll:true});
});
function renderAccountControls(){
 const root=document.querySelector('#account-controls');
 if(!root)return;
 const account=root.closest('details');
 const dialog=account?.querySelector('.account-dialog');
 const trigger=account?.querySelector('summary');
 // Select the intentional primary control inside #account-controls in explicit
 // priority order rather than a single comma-separated querySelector (which
 // follows DOM order and would match the header close button first).
 const firstDialogFocus=()=>{
  if(!dialog)return null;
  const controls=dialog.querySelector('#account-controls');
  return controls?.querySelector('.bx-auth-primary:not([hidden]):not(:disabled)')
   ??controls?.querySelector('input[type="email"]:not([hidden]):not(:disabled)')
   ??controls?.querySelector('input[autocomplete="current-password"]:not([hidden]):not(:disabled)')
   ??controls?.querySelector('button:not([hidden]):not(:disabled), a[href], input:not([hidden]):not(:disabled)')
   ??dialog.querySelector('.bx-auth-browse:not([hidden]):not(:disabled)')
   ??dialog.querySelector('.bx-dialog-close:not([hidden]):not(:disabled)');
 };
 if(dialog&&!trigger.hasAttribute('aria-haspopup')){
  trigger.setAttribute('aria-haspopup','dialog');
  account.addEventListener('toggle',()=>{
   if(account.open&&!dialog.open){
    dialog.showModal();
    firstDialogFocus()?.focus({preventScroll:true});
    requestAnimationFrame(()=>{
     if(!dialog.open)return;
     const active=document.activeElement;
     if(!dialog.contains(active)||active===dialog||active?.classList?.contains('bx-dialog-close')){
      firstDialogFocus()?.focus({preventScroll:true});
     }
    });
   }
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
  // Native modal dialogs let one Tab step land on the browser chrome in some
  // engines before cycling back. Keep sequential focus inside the dialog.
  dialog.addEventListener('keydown',event=>{
   if(event.key!=='Tab'||!dialog.open)return;
   const items=[...dialog.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(element=>!element.hidden&&element.getClientRects().length&&getComputedStyle(element).visibility!=='hidden'&&!element.closest('[hidden]'));
   if(!items.length)return;
   const first=items[0],last=items[items.length-1],active=document.activeElement;
   if(event.shiftKey){if(active===first||!dialog.contains(active)){event.preventDefault();last.focus();}}
   else if(active===last||!dialog.contains(active)){event.preventDefault();first.focus();}
  });
 }
 // A late auth result can rebuild these controls while the dialog is open:
 // replacing the focused button would drop focus out of the modal dialog.
 const hadDialogFocus=!!dialog?.open&&(root.contains(document.activeElement)||document.activeElement===dialog);
 const copy=({
  en:{title:'Your account',browse:'Continue browsing',close:'Close'},
  fa:{title:'حساب شما',browse:'ادامهٔ مرور سایت',close:'بستن'},
  ps:{title:'ستاسو حساب',browse:'د سایټ کتلو ته دوام ورکړئ',close:'تړل'}
 })[state.language];
 if(dialog){
  dialog.querySelector('h2').textContent=copy.title;
  dialog.querySelector('.bx-auth-browse').textContent=signedIn?copy.close:copy.browse;
  const closeBtn=dialog.querySelector('.bx-dialog-close');
  if(closeBtn)closeBtn.setAttribute('aria-label',copy.close);
 }
 accountPanelCleanup?.();
 accountPanelCleanup=mountAccountPanel(root,{
  language:state.language,signedIn,account:signedInAccount,displayName:signedInName,
  hostNotice:authHostNotice(state.language),dialog,
  onIdentity:()=>{void refreshAccount({identity:true});},
  onAccountChanged:()=>{void refreshAccount();},
  onAuthAction:action=>runAuthAction(action),
  onError:recordClientError
 });
 if(dialog?.open&&hadDialogFocus&&!dialog.contains(document.activeElement))firstDialogFocus()?.focus({preventScroll:true});
}
// A verification check or a link changes the account without a new sign-in, so
// Firebase sends no auth-state event: read the account again and redraw.
// After a sign-in or sign-out the private panels remount for whoever is here
// now. A newly linked provider keeps the same person, so their drafts stay and
// only the account controls are redrawn. A verified address is the same person
// too, but the server now allows private routes it refused before, so private
// panels reload as for a new identity (nothing could be drafted in them yet).
async function refreshAccount({identity=false}={}){
 let nameChanged=false;
 try{
  const next=await currentAccount();
  if(next&&next.uid===signedInUid){
   nameChanged=next.displayName!==signedInName;
   signedInAccount=next;
   signedInName=next.displayName;
  }
 }catch{/* keep the last known account */}
 renderAccountControls();
 if(nameChanged)dashboard?.update();
 if(identity){document.dispatchEvent(new Event('bursyar:identity'));if(signedIn)void refreshPilotAccess();}
}
// Ask the server, not the sign-in screen, whether this account is enrolled.
// Firebase authentication only proves who is signed in; private features stay
// closed until /api/me answers enrolled:true for this exact session.
async function refreshPilotAccess(){
 if(!signedIn){setAuthCapability(null);setAuthBusy(null);setAuthSlow(false);return;}
 const request=++capabilityRequest;
 const uid=signedInUid;
 clearTimeout(capabilitySlowTimer);
 setAuthSlow(false);
 setAuthBusy('capability');
 setAuthCapability({state:'checking',enrollment:'checking',uid});
 capabilitySlowTimer=setTimeout(()=>{if(request===capabilityRequest&&signedIn&&signedInUid===uid)setAuthSlow(true);},AUTH_SLOW_MS);
 let result;
 try{
  const capability=await getAccountCapability();
  if(!capability?.authenticated){result={state:'session_expired',enrollment:'unknown'};}
  else if(capability.enrolled===true){result={state:'enrolled',enrollment:capability.enrollment??'enrolled'};}
  else if(capability.enrollment==='email_unverified'){
   // If Firebase says the address is verified but the server still sees an
   // unverified token, the session needs a fresh sign-in rather than showing
   // "verify your email" to someone who already did.
   const verifiedInClient=!!signedInAccount&&!signedInAccount.usesPassword||!!signedInAccount?.emailVerified;
   result={state:verifiedInClient?'session_expired':'unverified',enrollment:'email_unverified'};
  }else if(capability.reason==='unauthorized'||capability.status===401){result={state:'session_expired',enrollment:'unknown'};}
  else if(capability.enrollment==='closed_pilot'||capability.enrollment==='public_beta'||capability.enrollment==='not_enrolled'){result={state:'not_enrolled',enrollment:capability.enrollment};}
  else{result={state:'error',enrollment:capability.enrollment??'unknown',...(capability.reason==='rate_limited'?{reason:'rate_limited'}:{})};}
 }catch(error){
  result={state:'error',enrollment:'unknown'};
  recordClientError('capability_probe',error);
 }
 // Bind the answer to both the request and the account that started it.
 if(request!==capabilityRequest||!signedIn||signedInUid!==uid)return;
 clearTimeout(capabilitySlowTimer);
 setAuthSlow(false);
 setAuthCapability({...result,uid});
 setAuthBusy(null);
}
// One handler for the persistent notice actions in the account panel and the
// dashboard banner. State lives in auth-status.js, so remounting either surface
// (dashboard routing, language change, another auth event) never loses it.
async function runAuthAction(action){
 if(!action)return;
 if(action==='dismiss'){clearAuthNotice();setAuthActionMessage(null);return;}
 if(action==='signOut'){
  const uid=signedInUid;
  try{await withTimeout(signOut(),AUTH_ACTION_TIMEOUT_MS);}
  catch(error){const key=emailAuthProblem(error);if(signedInUid===uid)setAuthActionMessage({key,uid});if(key!=='timeout')recordClientError('account_action',error);}
  return;
 }
 if(action==='checkEnrollment'||action==='retryCapability'){await refreshPilotAccess();return;}
 if(!signedInUid)return;
 const uid=signedInUid;
 const request=++authActionRequest;
 const stillCurrent=()=>request===authActionRequest&&signedInUid===uid;
 const email=signedInAccount?.email??'';
 if(action==='retryLink'){
  setAuthBusy('link');setAuthActionMessage(null);
  try{
   const result=await withTimeout(accountAction('retryLink'),AUTH_ACTION_TIMEOUT_MS);
   if(stillCurrent()){
    if(result?.account){signedInAccount=result.account;signedInName=result.account.displayName;}
    if(result?.linked)setAuthNotice({kind:'linked',uid,email:result.account?.email||email});
    else setAuthNotice({kind:'linkedFailed',uid,email,reason:result?.linkProblem??'retry',linkRetryable:result?.linkRetryable===true});
   }
  }catch(error){
   const key=emailAuthProblem(error);
   if(stillCurrent())setAuthNotice({kind:'linkedFailed',uid,email,reason:key,linkRetryable:['network','timeout','tooMany','operationInProgress','emailInFlight'].includes(key)});
   if(!['network','timeout','tooMany','operationInProgress','emailInFlight'].includes(key))recordClientError('account_link',error);
  }finally{if(stillCurrent())setAuthBusy(null);}
  return;
 }
 if(action==='resendVerification'){
  setAuthBusy('verificationSend');setAuthActionMessage(null);
  try{
   const sent=await withTimeout(accountAction('sendVerification'),AUTH_ACTION_TIMEOUT_MS);
   if(stillCurrent())setAuthNotice({kind:'verificationSent',uid,email,...(Number.isFinite(sent?.retryAfter)?{retryAfter:sent.retryAfter}:{})});
  }catch(error){
   const key=emailAuthProblem(error);
   if(stillCurrent())setAuthNotice({kind:'verificationSendFailed',uid,email,reason:key,...(Number.isFinite(error?.retryAfter)?{retryAfter:error.retryAfter}:{})});
   if(!['tooMany','network','timeout','emailOriginNotAuthorized','emailInFlight','operationInProgress'].includes(key))recordClientError('verification_send',error);
  }finally{if(stillCurrent())setAuthBusy(null);}
  return;
 }
 if(action==='checkVerification'){
  setAuthBusy('verificationCheck');setAuthActionMessage(null);
  let verified=false;
  try{
   const next=await withTimeout(accountAction('refreshVerification'),AUTH_ACTION_TIMEOUT_MS);
   if(!stillCurrent())return;
   if(next?.emailVerified){
    verified=true;
    signedInAccount=next;signedInName=next.displayName;
    setAuthNotice({kind:'emailVerified',uid,email:next.email||email});
   }else setAuthActionMessage({key:'stillUnverified',uid});
  }catch(error){
   const key=emailAuthProblem(error);
   if(stillCurrent())setAuthActionMessage({key,uid,...(Number.isFinite(error?.retryAfter)?{retryAfter:error.retryAfter}:{})});
   if(!['network','timeout','tooMany','emailOriginNotAuthorized','emailInFlight','operationInProgress'].includes(key))recordClientError('verification_refresh',error);
  }finally{if(stillCurrent())setAuthBusy(null);}
  if(verified&&stillCurrent()){
   renderAccountControls();
   document.dispatchEvent(new Event('bursyar:identity'));
   void refreshPilotAccess();
  }
 }
}
document.addEventListener('bursyar:account-updated',()=>{void refreshAccount();});
document.addEventListener('bursyar:account-verified',()=>{void refreshAccount({identity:true});});
// Identity can change while this tab was in the background: a sign-out or a
// disabled account in another tab, an administrator revoking access, or an
// expired refresh token. Recheck on focus and when the page becomes visible.
let identityRecheckAt=0;
async function recheckSignedInIdentity(){
 if(!signedIn||document.visibilityState==='hidden')return;
 const now=Date.now();
 if(now-identityRecheckAt<1500)return;
 identityRecheckAt=now;
 const uid=signedInUid;
 try{
  const next=await recheckIdentity();
  if(!signedIn||signedInUid!==uid)return;
  if(!next){await refreshAccount({identity:true});return;}
  if(next.uid===uid){
   const changed=next.displayName!==signedInName||next.emailVerified!==signedInAccount?.emailVerified;
   signedInAccount=next;signedInName=next.displayName;
   if(changed)renderAccountControls();
  }
  void refreshPilotAccess();
 }catch(error){
  if(error?.message!=='Firebase sign-in is not configured')recordClientError('identity_recheck',error);
 }
}
window.addEventListener('focus',()=>{void recheckSignedInIdentity();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void recheckSignedInIdentity();});
// A dashboard address is private. Signed out, it opens the account dialog with
// a reason instead of silently showing the homepage under a #dashboard URL;
// signing in from there keeps the address, so the requested view opens.
let authResolved=false;
const dashboardSignInCopy={
 en:'Sign in to open your dashboard.',
 fa:'برای باز کردن پیشخوان وارد حساب شوید.',
 ps:'د خپلې کاري پاڼې د پرانیستلو لپاره ننوځئ.'
};
function promptDashboardSignIn(){
 if(!authResolved||signedIn||!isDashboardRoute(location.hash))return;
 const account=document.querySelector('.site details.account');
 const status=account?.querySelector('#account-controls [role=status]');
 if(!account)return;
 if(status&&!status.textContent)status.textContent=dashboardSignInCopy[state.language]??dashboardSignInCopy.en;
 if(!account.open){
  account.open=true;
  // Declining leaves the private address behind, so a reload does not ask again.
  // The opening itself queues a toggle event, so wait for the one that closes.
  const onToggle=()=>{if(account.open)return;account.removeEventListener('toggle',onToggle);if(!signedIn&&isDashboardRoute(location.hash))history.replaceState(null,'','#top');};
  account.addEventListener('toggle',onToggle);
 }
 queueMicrotask(()=>account.querySelector('.bx-auth-primary:not([hidden])')?.focus());
}
function recordClientError(stage,error){
 // Log only the known stage; raw exceptions may contain account or source data.
 try{console.error(JSON.stringify({event:'client_error',stage}));}catch{/* logging must never break the page */}
}
const startupCopy={
 en:['BursYar could not start','This page did not load. Reload to try again.','Reload BursYar'],
 fa:['بورس‌یار باز نشد','این صفحه بارگیری نشد. برای تلاش دوباره صفحه را تازه کنید.','بارگیری دوبارهٔ بورس‌یار'],
 ps:['بورس‌یار پرانیستل نه شو','دا پاڼه راوړل نه شوه. د بیا هڅې لپاره پاڼه تازه کړئ.','بورس‌یار بیا پرانیزئ']
};
function showRecoveryCard(){
 if(document.querySelector('.app-recovery'))return;
 const [heading,message,action]=startupCopy[state.language];
 const card=document.createElement('div');card.className='app-recovery';card.setAttribute('role','alert');
 const title=document.createElement('h1');title.textContent=heading;
 const body=document.createElement('p');body.textContent=message;
 const retry=document.createElement('button');retry.type='button';retry.className='primary-link';retry.textContent=action;retry.addEventListener('click',()=>location.reload());
 card.append(title,body,retry);document.querySelector('#app')?.replaceChildren(card);
}
// After a deploy, an open tab's lazy chunks 404: reload once onto the current build.
installStaleBuildReload({onGiveUp:payload=>{recordClientError('stale_build',payload);showRecoveryCard();}});
window.addEventListener('error',event=>recordClientError('uncaught',event.error??event.message));
window.addEventListener('unhandledrejection',event=>recordClientError('unhandled_rejection',event.reason));
try{render();renderAccountControls();syncPublicRoute({focus:false});revealHashTarget();}catch(error){recordClientError('render',error);showRecoveryCard();}
// The main stylesheet is loaded without blocking (see the boot splash in
// index.html), so it can arrive after this script. A route position measured on
// the unstyled page then opens thousands of pixels down, because the homepage
// above the tool is not hidden yet. Settle the position again once styles apply.
const bootStylesheet=document.querySelector('link[data-boot-css]');
if(bootStylesheet&&!bootStylesheet.sheet){
 const settleRoute=()=>{
  if(!bootStylesheet.sheet)return; // the preload finished; the styles have not
  bootStylesheet.removeEventListener('load',settleRoute);
  syncPublicRoute({focus:false});revealHashTarget();
 };
 bootStylesheet.addEventListener('load',settleRoute);
}
onAuthChange(user=>{
 const wasSignedIn=signedIn;
 const first=!authResolved;
 const previousUid=signedInUid;
 const accountChanged=user?.uid!==previousUid;
 if(accountChanged)authActionRequest++;
 signedIn=!!user;
 signedInName=typeof user?.displayName==='string'?user.displayName.trim():'';
 signedInAccount=accountSummary(user);
 // Signing out, switching accounts and signing back in must all rebuild
 // account-scoped panels. On the very first callback the panel mounts itself,
 // so an initial restored session does not dispatch a duplicate event.
 if(accountChanged&&(wasSignedIn||!first))document.dispatchEvent(new Event('bursyar:identity'));
 const researchScopeChanged=accountChanged;
 signedInUid=user?.uid;
 setCurrentAccountId(signedInUid);
 if(researchScopeChanged)document.dispatchEvent(new Event('bursyar:research-scope'));
 if(signedIn){
  if(accountChanged)setAuthBusy(null);
  if(first){
   // A restored session is not a fresh sign-in: let the capability probe
   // explain the state instead of claiming success.
   clearAuthNotice();
  }else{
   const pending=authState().notice;
   if(!pending||pending.uid!==user.uid){
    setAuthNotice({kind:'signedIn',uid:user.uid,email:signedInAccount?.email??''});
   }
  }
 }else{
  capabilityRequest++;
  clearTimeout(capabilitySlowTimer);
  resetAuthStatus();
  // Only a real sign-out clears the remembered form state (C50-02).
  if(wasSignedIn)resetAccountPanelMemory();
  if(wasSignedIn)forgetDocumentReturn();
 }
 // The first signed-out answer changes nothing the open form shows: keep what the student already typed.
 const typing=first&&!signedIn&&[...document.querySelectorAll('#account-controls .bx-auth-form input:not([type="checkbox"])')].some(input=>input.value);
 if(!typing)renderAccountControls();
 // Signing in must not throw away the work in progress: only send the user to
 // the dashboard from the landing page, not from a section they are using.
 if(signedIn&&!wasSignedIn&&(!location.hash||location.hash==='#top'))location.hash='#dashboard';
 if(researchScopeChanged)lastPlanId=null;
 if(!signedIn&&wasSignedIn&&isDashboardRoute(location.hash))history.replaceState(null,'','#top');
 dashboard?.sync(signedIn,true);
 dashboard?.update();
 if(signedIn){void refreshPilotAccess();ensureMount('dashboard');}
 if(!authResolved){authResolved=true;promptDashboardSignIn();}
}).catch(error=>{
 // Sign-in could not start (offline, blocked script, or not configured). The
 // student is signed out either way, so a #dashboard address still explains
 // itself instead of silently showing the homepage.
 if(!authResolved){authResolved=true;promptDashboardSignIn();}
 // No Firebase configuration is an expected deployment state, not a client fault:
 // the account control stays signed out and a sign-in attempt explains the setup.
 if(error?.message==='Firebase sign-in is not configured')return;
 recordClientError('auth_init',error);
});
