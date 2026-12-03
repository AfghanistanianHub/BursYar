import {onAuthChange,signIn,signOut} from './auth.js';
import {signInFailureMessage} from './auth-feedback.js';
import {dashboardCopy} from './dashboard-copy.js';
import {isDashboardRoute} from './dashboard-route.js';
import {mountJourney,journeyNavCopy} from './journey-navigation.js';
import {applyTaskRoute,taskRouteHref} from './task-routes.js';
import {analysisWorkspaceCopy} from './analysis-workspace-copy.js';
import './fonts.css';
import '@fontsource-variable/newsreader/wght.css';
import './style.css';
import './journey-navigation.css';
import './workspace-theme.css';
import './analysis-workspace.css';
import './editorial-design.css';
import './editorial-landing.css';
import './editorial-repair.css';
import './editorial-composition.css';
import './guided-entry.css';
import './trust-explainer.css';
import './storyboard.css';
import './documents-storyboard.css';
import './hero-document-demo.css';
import './hero-cables-reference.css';
import './homepage-flow.css';
import {referenceHero,mountReferenceHero} from './hero-cables-reference.js';
import './student-dashboard.css';
import {heroDocumentDemo,heroDocumentReader,heroDemoCopy,mountHeroDocumentDemo} from './hero-document-demo.js';
import {mountAnalyzer} from './analyzer.js';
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
let latestCompilation, mountGeneration=0, mountObserver, eligibilityQueue=Promise.resolve();
const mountedAt=new Map();
let cleanupResearchExplorer;
const lazyMounts={
 async overview(gen){
  const {mountWorkspaceOverview}=await import('./workspace-overview.js');
  if(gen!==mountGeneration)return;
  mountWorkspaceOverview(document.querySelector('#workspace-overview'),state.language);
 },
 async research(gen){
  const {mountResearchExplorer}=await import('./research-explorer.js');
  if(gen!==mountGeneration)return;
  cleanupResearchExplorer=mountResearchExplorer(document.querySelector('#research-explorer-mount'),state.language);
 },
 async analysis(gen){
  const {mountAnalysisWorkspace}=await import('./analysis-workspace.js');
  if(gen!==mountGeneration)return;
  mountAnalysisWorkspace(document.querySelector('#analysis-workspace'),state.language);
 },
 async offline(gen){
  const {mountLocalWorkflow}=await import('./local-workflow.js');
  if(gen!==mountGeneration)return;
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
  },{rootMargin:'200% 0px'});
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
 // Prepare the two small below-the-fold workflows after first paint. Their
 // containers keep a reserved height, but mounting them before the reader
 // reaches them removes the last source of avoidable scroll layout shifts.
 const lazyGeneration=mountGeneration;
 const mountBelowFold=()=>{
  if(lazyGeneration!==mountGeneration)return;
  ensureMount('offline');
  ensureMount('eligibility');
 };
 if('requestIdleCallback' in window)requestIdleCallback(mountBelowFold,{timeout:2500});
 else setTimeout(mountBelowFold,1200);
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
let cleanupReferenceHero;
let cleanupMotionStory;
let heroMotionPaused=false;
let cleanupPathfinderMap;
function render(){cleanupResearchExplorer?.();cleanupResearchExplorer=undefined;cleanupPathfinderMap?.();cleanupPathfinderMap=undefined;mountGeneration++;cleanupMotionStory?.();cleanupMotionStory=undefined;cleanupReferenceHero?.();const disclosures=Object.fromEntries(['workspace','resources','scenarios','guided-demo'].map(key=>[key,document.querySelector('.'+key)?.open]));const old=document.querySelector('#analyze-form');if(old)analyzerInput={text:old.querySelector('textarea').value,sourceUrl:old.querySelector('[name=sourceUrl]')?.value||'',analysis:old.analysis,receipt:old.sourceReceipt,sourceApproved:old.sourceApproved,preview:old.sourcePreview,barrierAnswers:old.barrierAnswers,manualMode:old.manualMode,sourceFailure:old.sourceFailure};latestCompilation=analyzerInput.analysis?.data?.compilation;const t=translations[state.language],rtl=state.language!=='en';document.documentElement.lang=state.language;document.documentElement.dir=rtl?'rtl':'ltr';document.title=`${t.brand} | ${t.missionTitle}`;document.querySelector('meta[name="description"]')?.setAttribute('content',t.description);const fmt=new Intl.NumberFormat(state.language);
const j=journeyCopy[state.language];
const ed={
en:{platform:"Platform",scholarships:"Scholarships",resources:"Resources",about:"About",headlineHtml:'Start with the <span class="by-hero-accent">documents you have.</span>',lead:"Build a profile from your transcript, review what was extracted, and check it against scholarship requirements.",explore:"Explore Scholarships",pillars:[["Start with what you have","Review your information and documents when you are ready."],["Understand each requirement","See what is met, not met, or still unknown — without guessing."],["Find your next step","Turn missing evidence and unanswered questions into a practical plan."]],curated:"A place to begin.",selected:"Opportunities to explore",note:"Browse opportunities with source and verification status. Sample data is always identified.",view:"Browse scholarships",heroNote:"Explore without an account. Nothing is submitted on your behalf."},
fa:{platform:"پلتفرم",scholarships:"بورسیه‌ها",resources:"منابع",about:"دربارهٔ ما",headlineHtml:'با مدارکی که دارم، <span class="by-hero-accent">از کجا شروع کنم؟</span>',lead:"از روی کارنامهٔ خود پروفایل بسازید، اطلاعات آن را بازبینی کنید و شرایط بورسیه را بسنجید.",explore:"جست‌وجوی بورسیه‌ها",pillars:[["از داشته‌های خود شروع کنید","هر زمان آماده بودید، اطلاعات و مدارک خود را بررسی کنید."],["شرایط را روشن بفهمید","ببینید کدام شرایط برآورده شده، نشده یا هنوز نامشخص است."],["گام بعدی را پیدا کنید","پرسش‌ها و مدارک ناقص را به یک برنامهٔ عملی تبدیل کنید."]],curated:"جایی برای شروع.",selected:"فرصت‌هایی برای بررسی",note:"فرصت‌ها را همراه با وضعیت منبع و صحت‌سنجی بررسی کنید. داده‌های نمونه مشخص شده‌اند.",view:"مشاهدهٔ بورسیه‌ها",heroNote:"بدون حساب کاربری ببینید. هیچ درخواستی از طرف شما ارسال نمی‌شود."},
ps:{platform:"پلېټفارم",scholarships:"بورسونه",resources:"سرچینې",about:"زموږ په اړه",headlineHtml:'له خپلو شته اسنادو <span class="by-hero-accent">څنګه پیل وکړم؟</span>',lead:"له خپلو نومرو پروفایل جوړ کړئ، راایستل شوي معلومات وګورئ او د بورس شرطونه وارزوئ.",explore:"بورسونه وپلټئ",pillars:[["له شته معلوماتو پیل وکړئ","کله چې چمتو وئ خپل معلومات او اسناد وګورئ."],["هر شرط درک کړئ","وګورئ کوم شرطونه پوره، ناپوره یا لا هم نامعلوم دي."],["راتلونکی ګام ومومئ","ناڅرګندې پوښتنې په عملي پلان بدلې کړئ."]],curated:"د پیل ځای.",selected:"د څېړلو فرصتونه",note:"فرصتونه د سرچینې او تایید له حالت سره وګورئ. بېلګې په ښکاره نښه کېږي.",view:"بورسونه وګورئ",heroNote:"له حساب پرته وګورئ. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي."}
}[state.language]||null;
const nav=journeyNavCopy[state.language];
const pathUI={
en:{eyebrow:'PATHFINDER',title:'Your path, mapped.',steps:[['Discover','Find promising opportunities.'],['Document','Collect and review your evidence.'],['Qualify','Check each requirement without guessing.'],['Apply','Use the institution’s official application route.'],['Follow up','Review dates and next actions.']],barrier:'Your next actions',note:'Guidance appears here when an assessment is available. Nothing is marked complete without evidence.'},
fa:{eyebrow:'مسیر‌یاب',title:'مسیر شما، روشن و مشخص.',steps:[['کشف','فرصت‌های مناسب را پیدا کنید.'],['مدارک','شواهد خود را گردآوری و بازبینی کنید.'],['ارزیابی','هر شرط را بدون حدس بررسی کنید.'],['درخواست','از مسیر رسمی مؤسسه درخواست دهید.'],['پیگیری','مهلت‌ها و گام‌های بعدی را بررسی کنید.']],barrier:'گام‌های بعدی شما',note:'پس از ارزیابی، راهنمایی در این بخش نمایش داده می‌شود. هیچ مرحله‌ای بدون مدرک تکمیل‌شده محسوب نمی‌شود.'},
ps:{eyebrow:'لارموندونکی',title:'ستاسې لاره، روښانه.',steps:[['موندل','مناسب فرصتونه ومومئ.'],['اسناد','شواهد راټول او بیاکتنه وکړئ.'],['ارزونه','هر شرط له اټکل پرته وارزوئ.'],['غوښتنلیک','د ادارې رسمي لاره وکاروئ.'],['تعقیب','نېټې او راتلونکي ګامونه وګورئ.']],barrier:'ستاسې راتلونکي ګامونه',note:'تر ارزونې وروسته دلته لارښوونې ښودل کېږي. هېڅ پړاو له شواهدو پرته بشپړ نه ګڼل کېږي.'}
}[state.language]||null;
const welcome={
en:{eyebrow:'START HERE',title:'What would you like to do today?',intro:'Choose one step. You can explore first and return to the others whenever you are ready.',browse:'Find scholarships',browseNote:'Explore research leads and check their official sources. No account needed.',understand:'Understand a scholarship',understandNote:'Bring a public scholarship link. Review the source before any analysis.',prepare:'Prepare my profile',prepareNote:'Sign in when you are ready to save or review your own information.',reassurance:'You are in control. Nothing here submits an application to a university.',demo:'See a guided example (fictional data)',demoNote:'Optional: explore how BursYar connects a source to evidence and next steps.'},
fa:{eyebrow:'از اینجا شروع کنید',title:'امروز می‌خواهید چه کاری انجام دهید؟',intro:'فقط یک مسیر را انتخاب کنید. هر زمان آماده بودید، می‌توانید سراغ بخش‌های دیگر بروید.',browse:'یافتن بورسیه‌ها',browseNote:'فرصت‌های پژوهشی و منابع رسمی آن‌ها را ببینید؛ بدون نیاز به حساب کاربری.',understand:'بررسی یک بورسیه',understandNote:'پیوند عمومی بورسیه را وارد کنید و پیش از تحلیل، منبع را بررسی کنید.',prepare:'آماده‌کردن پروفایل',prepareNote:'وقتی آمادهٔ ذخیره یا بررسی اطلاعات شخصی خود بودید، وارد حساب شوید.',reassurance:'کنترل با شماست. بورس‌یار هیچ درخواستی را مستقیماً به دانشگاه ارسال نمی‌کند.',demo:'مشاهدهٔ نمونهٔ راهنما (اطلاعات فرضی)',demoNote:'اختیاری: ببینید چگونه منبع، شواهد و گام‌های بعدی به هم وصل می‌شوند.'},
ps:{eyebrow:'له دې ځایه پیل کړئ',title:'نن څه کول غواړئ؟',intro:'یوه لاره وټاکئ. هر وخت چې چمتو وئ، نورو برخو ته تلای شئ.',browse:'بورسونه موندل',browseNote:'څېړنیز فرصتونه او رسمي سرچینې یې وګورئ؛ حساب ته اړتیا نشته.',understand:'د بورس پوهېدل',understandNote:'د بورس عامه لینک ورکړئ او تر تحلیل مخکې یې سرچینه وګورئ.',prepare:'خپل پروفایل چمتو کول',prepareNote:'کله چې خپل معلومات ساتل یا کتل غواړئ، حساب ته ننوځئ.',reassurance:'واک ستاسو په لاس کې دی. بورس‌یار پوهنتون ته ستاسو پر ځای غوښتنلیک نه لېږي.',demo:'لارښوود بېلګه وګورئ (فرضی معلومات)',demoNote:'اختیاري: وګورئ چې سرچینه، شواهد او راتلونکي ګامونه څنګه نښلي.'}
}[state.language]||null;
// The transcript facsimile is quoted as issued: an English-language registrar's
// document with English course rows, shown unchanged in every locale. Only the
// reading around it is translated. Translating the document itself would invent
// wording no registrar wrote and mix two languages inside one sheet.
const documentCopy={kicker:'OFFICIAL TRANSCRIPT',school:'Kabul University',award:'Degree awarded',gpa:'Cumulative GPA',registrar:'Registrar · 14 June 2026',registrarName:'Kabul University',seal:'KABUL<br>UNIVERSITY<br>REGISTRAR'};
const storyCopy={
 en:{outcome:'Sample outcome',degree:'Bachelor’s degree',language:'Language test',met:'Evidence in transcript',unknown:'No language evidence yet',paperKicker:'OFFICIAL TRANSCRIPT',paperSchool:'Kabul University',paperAward:'Degree awarded',lead:'Research lead',leadNote:'An opportunity worth checking',unverified:'Unverified',source:'Official page',sourceNote:'The provider’s own words',sourceTag:'Source',requirement:'Requirement',requirementNote:'Compare with your evidence',requirementTag:'Your evidence',seal:'Source check',states:'Requirement states'},
 fa:{outcome:'نتیجهٔ نمونه',degree:'مدرک کارشناسی',language:'آزمون زبان',met:'شواهد در کارنامه',unknown:'هنوز شاهد زبانی نیست',paperKicker:'ریزنمرات رسمی',paperSchool:'دانشگاه کابل',paperAward:'مدرک اعطاشده',lead:'فرصت پژوهشی',leadNote:'فرصتی که ارزش بررسی دارد',unverified:'تأییدنشده',source:'صفحهٔ رسمی',sourceNote:'متن خود ارائه‌دهنده',sourceTag:'منبع',requirement:'شرط برنامه',requirementNote:'با شواهد خود مقایسه کنید',requirementTag:'شواهد شما',seal:'بررسی منبع',states:'وضعیت شرایط'},
 ps:{outcome:'د بېلګې پایله',degree:'د لیسانس سند',language:'د ژبې ازموینه',met:'کارنامه کې شواهد',unknown:'لا د ژبې شواهد نشته',paperKicker:'رسمي کارنامه',paperSchool:'کابل پوهنتون',paperAward:'ورکړل شوی سند',lead:'څېړنیز فرصت',leadNote:'د کتلو وړ فرصت',unverified:'نه دی تایید شوی',source:'رسمي پاڼه',sourceNote:'د چمتوکوونکي خپل متن',sourceTag:'سرچینه',requirement:'د پروګرام شرط',requirementNote:'له خپلو شواهدو سره پرتله کړئ',requirementTag:'ستاسو شواهد',seal:'د سرچینې کتنه',states:'د شرطونو حالت'}
}[state.language]||null;
const trustCopy={
 en:{summary:'How can I trust these results?',intro:'BursYar separates what a source says, what a tool interprets, and what you have checked. A badge never means a university has approved an application.',source:'Official source',sourceNote:'A link or quotation from a program provider. Check the live provider page for changes.',ai:'AI interpretation',aiNote:'A suggested reading of source text. It may be wrong and needs your review.',human:'Reviewed by you',humanNote:'You confirmed this information for your own assessment. This does not authenticate a document.',met:'Met',metNote:'The reviewed evidence satisfies the stated requirement.',notMet:'Not met',notMetNote:'The reviewed evidence conflicts with the stated requirement.',unknown:'Unknown',unknownNote:'There is not enough reliable evidence to decide. It is not a rejection.',offline:'When AI is unavailable, the rule-based assessment can still work on reviewed information.'},
 fa:{summary:'چطور می‌توانم به این نتیجه‌ها اعتماد کنم؟',intro:'بورس‌یار متن منبع، تفسیر ابزار و بررسی شما را جدا نشان می‌دهد. هیچ نشانکی به معنی تأیید درخواست از طرف دانشگاه نیست.',source:'منبع رسمی',sourceNote:'پیوند یا نقل‌قول از ارائه‌دهندهٔ بورسیه؛ تغییرات را در صفحهٔ رسمی بررسی کنید.',ai:'تفسیر هوش مصنوعی',aiNote:'برداشت پیشنهادی از متن منبع که ممکن است اشتباه باشد و باید بازبینی شود.',human:'بازبینی‌شده توسط شما',humanNote:'شما اطلاعات را برای ارزیابی خود بررسی کرده‌اید؛ این به معنی تأیید اصالت سند نیست.',met:'برآورده شده',metNote:'شواهد بازبینی‌شده با شرط اعلام‌شده سازگار است.',notMet:'برآورده نشده',notMetNote:'شواهد بازبینی‌شده با شرط اعلام‌شده ناسازگار است.',unknown:'نامشخص',unknownNote:'هنوز شواهد قابل اتکای کافی وجود ندارد؛ این به معنی رد درخواست نیست.',offline:'وقتی AI در دسترس نیست، ارزیابی مبتنی بر قواعد همچنان می‌تواند با اطلاعات بازبینی‌شده کار کند.'},
 ps:{summary:'پر دغو پایلو څنګه باور وکړم؟',intro:'بورس‌یار د سرچینې متن، د وسیلې تفسیر او ستاسو بیاکتنه بېل ښيي. هېڅ نښه د پوهنتون د منلو معنا نه لري.',source:'رسمي سرچینه',sourceNote:'د بورس چمتوکوونکي لینک یا نقل‌قول؛ بدلونونه یې په رسمي پاڼه کې وګورئ.',ai:'د AI تفسیر',aiNote:'د سرچینې د متن وړاندیز شوی تعبیر دی؛ تېروتنه پکې کېدای شي او بیاکتنې ته اړتیا لري.',human:'ستاسو له خوا بیاکتل شوی',humanNote:'تاسو معلومات د خپلې ارزونې لپاره کتلي؛ د سند اصالت نه تاییدوي.',met:'پوره شوی',metNote:'کتل شوي شواهد له ټاکلي شرط سره سمون لري.',notMet:'ناپوره',notMetNote:'کتل شوي شواهد له ټاکلي شرط سره سمون نه لري.',unknown:'نامعلوم',unknownNote:'د پرېکړې لپاره کافي باوري شواهد نشته؛ دا رد نه دی.',offline:'کله چې AI نه وي، د قواعدو ارزونه لا هم په بیاکتل شوو معلوماتو کار کولای شي.'}
}[state.language]||null;
app.innerHTML=`<div class="site"><a class="skip-link" href="#top">${esc(t.skipToContent)}</a><header class="header"><a class="logo" href="#top" aria-label="${esc(t.brand)}"><span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 42 42" width="37" height="37" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="M21 34c-6-5-11-5-17-4V11c7-1 12 1 17 5 5-4 10-6 17-5v19c-6-1-11-1-17 4Z"/><path d="M21 16v18M6 33c7-1 11 0 15 3 4-3 8-4 15-3"/><path d="M21 4a7 7 0 0 0-7 7c0 5 7 11 7 11s7-6 7-11a7 7 0 0 0-7-7Z"/><circle cx="21" cy="11" r="2.5"/></svg></span><span>${esc(t.brand)}<small>${esc(t.tag)}</small></span></a><nav class="editorial-nav" aria-label="Main navigation"><a href="#top" data-task-route="home">${esc(ed.platform)}</a><a href="${taskRouteHref('find')}" data-task-route="find">${esc(ed.scholarships)}</a><a href="#resources" data-open=".resources">${esc(ed.resources)}</a><a href="#about" data-open=".resources">${esc(ed.about)}</a></nav><details class="account"><summary>${esc(j.account)}</summary><div id="account-controls"></div></details><a class="dashboard-entry" id="dashboard-entry" href="#dashboard" hidden>${esc(dashboardCopy[state.language].home)}</a><a class="header-start" href="#getting-started">${esc(state.language==='fa'?'شروع':state.language==='ps'?'پیل':'Get started')}</a><label class="language"><span class="sr-only">${esc(t.language)}</span><select id="language" aria-label="${esc(t.language)}"><option value="en" ${state.language==='en'?'selected':''}>English</option><option value="fa" ${state.language==='fa'?'selected':''}>فارسی</option><option value="ps" ${state.language==='ps'?'selected':''}>پښتو</option></select></label></header><main id="top" tabindex="-1"><section class="hero hero-with-cables">${referenceHero(state.language)}<div class="hero-copy"><div class="hero-intro"><p class="hero-kicker">${esc(j.heroKicker)}</p><h1>${ed.headlineHtml}</h1><div class="editorial-divider"></div><p class="lead">${esc(ed.lead)}</p><div class="hero-actions"><a class="primary-link" href="#documents-mount" data-open=".workspace">${esc(j.startDocuments)}</a><a class="primary-link secondary" href="#research-explorer-mount" data-open=".resources">${esc(ed.explore)} <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9 9 3M4 3h5v5"/></svg></a></div><p class="hero-note">${esc(ed.heroNote)}</p></div></div><div class="hero-evidence-flow">${heroDocumentReader(state.language)}<div class="hero-evidence-connector" aria-hidden="true"><span></span><span></span><span></span><em>${esc(heroDemoCopy[state.language].extracted)}</em></div>${heroDocumentDemo(state.language)}</div></section>
<section class="guided-entry" id="getting-started" aria-labelledby="guided-entry-heading">
 <div class="guided-entry-head"><p class="guided-kicker">${esc(welcome.eyebrow)}</p><h2 id="guided-entry-heading">${esc(welcome.title)}</h2><p>${esc(welcome.intro)}</p></div>
 <div class="guided-entry-options">
  <a href="${taskRouteHref('find')}" data-task-route="find" class="guided-option"><span class="guided-option-icon" aria-hidden="true">⌕</span><strong>${esc(welcome.browse)}</strong><span>${esc(welcome.browseNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
  <a href="${taskRouteHref('check')}" data-task-route="check" class="guided-option"><span class="guided-option-icon" aria-hidden="true">≡</span><strong>${esc(welcome.understand)}</strong><span>${esc(welcome.understandNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
  <a href="${taskRouteHref('prepare')}" data-task-route="prepare" class="guided-option"><span class="guided-option-icon" aria-hidden="true">▤</span><strong>${esc(welcome.prepare)}</strong><span>${esc(welcome.prepareNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
 </div>
 <p class="guided-reassurance"><span aria-hidden="true">✓</span> ${esc(welcome.reassurance)}</p>
 <details class="trust-explainer" id="trust-explainer">
 <summary>${esc(trustCopy.summary)}</summary>
 <div class="trust-body">
  <p class="trust-intro">${esc(trustCopy.intro)}</p>
  <div class="trust-columns" role="list">
   ${[[trustCopy.source,trustCopy.sourceNote,'source'],[trustCopy.ai,trustCopy.aiNote,'interpretation'],[trustCopy.human,trustCopy.humanNote,'human']].map(([title,note,kind])=>`<div class="trust-cell" role="listitem"><span class="trust-pill" data-kind="${kind}">${esc(title)}</span><p>${esc(note)}</p></div>`).join('')}
  </div>
  <div class="trust-states" role="list">
    ${[[trustCopy.met,trustCopy.metNote,'met'],[trustCopy.notMet,trustCopy.notMetNote,'not_met'],[trustCopy.unknown,trustCopy.unknownNote,'unknown']].map(([title,note,kind])=>`<div class="trust-state" role="listitem"><span class="trust-verdict" data-status="${kind}">${esc(title)}</span><span>${esc(note)}</span></div>`).join('')}
  </div>
  <p class="trust-offline">${esc(trustCopy.offline)}</p>
 </div>
 </details>
</section>
<section class="by-story-scene" aria-labelledby="by-story-heading">
 <div class="by-story-scene-copy">
  <p class="by-story-eyebrow">${esc(state.language==='fa'?'از مدرک تا فرصت':state.language==='ps'?'له سند څخه تر فرصت':'FROM EVIDENCE TO OPPORTUNITY')}</p>
  <h2 id="by-story-heading">${esc(state.language==='fa'?'هر مدرک، آغاز یک مسیر روشن‌تر.':state.language==='ps'?'هر سند، د روښانه لارې پیل.':'Your evidence tells a clearer story.')}</h2>
  <p>${esc(state.language==='fa'?'بورس‌یار اطلاعات را به شرایط قابل‌فهم پیوند می‌دهد؛ آنچه هنوز معلوم نیست، نامشخص باقی می‌ماند.':state.language==='ps'?'بورس‌یار معلومات له روښانه شرایطو سره تړي؛ ناپېژندل شوي موارد ناپېژندل شوي پاتې کېږي.':'BursYar connects what your documents say to understandable requirements. Unknowns stay unknown until evidence is available.')}</p>
  <a class="by-story-link" href="#guided-demo" data-open="#guided-demo">${esc(welcome.demo)} <span aria-hidden="true">↗</span></a>
 </div>
 <div class="by-story-visual" aria-hidden="true">
  <div class="by-story-paper" lang="en">
   <span class="by-story-paper-fold"></span>
   <span class="by-story-paper-chrome"><i></i><i></i><i></i></span>
   <span class="by-story-paper-sheet">
    <span class="by-story-paper-kicker">${esc(documentCopy.kicker)}</span>
    <strong class="by-story-paper-school">${esc(documentCopy.school)}</strong>
    <span class="by-story-paper-rows">
     <span><i>Advanced Mathematics</i><b>A</b></span>
     <span><i>English Literature</i><b>B+</b></span>
     <span><i>Physics</i><b>A−</b></span>
     <span><i>Computer Science</i><b>A−</b></span>
    </span>
    <span class="by-story-paper-award"><i>${esc(documentCopy.award)}</i><b>B.Sc.</b></span>
    <span class="by-story-paper-gpa"><i>${esc(documentCopy.gpa)}</i><b>3.72 / 4.00</b></span>
    <span class="by-story-paper-registrar"><i>${esc(documentCopy.registrar)}<span class="by-story-paper-caret"></span></i><b>${esc(documentCopy.registrarName)}</b></span>
   </span>
   <span class="by-story-paper-seal">${documentCopy.seal}</span>
  </div>
  <svg class="by-story-route" viewBox="0 0 520 330" preserveAspectRatio="xMidYMid meet" focusable="false"><path class="by-story-lane by-story-lane-a" d="M196 170 H255 Q280 170 280 145 V120 Q280 96 307 96 H348" /><path class="by-story-lane by-story-lane-b" d="M280 170 V228 Q280 252 306 252 H348" /><circle cx="280" cy="170" r="5"/><circle cx="348" cy="96" r="4"/><circle cx="348" cy="252" r="4"/><g class="by-story-particles"><circle class="by-story-particle by-story-particle-a" r="3.6" style="--d:58%"/><circle class="by-story-particle by-story-particle-a" r="2.6" style="--d:78%"/><circle class="by-story-particle by-story-particle-a" r="3" style="--d:92%"/><circle class="by-story-particle by-story-particle-b" r="3.6" style="--d:54%"/><circle class="by-story-particle by-story-particle-b" r="2.6" style="--d:76%"/><circle class="by-story-particle by-story-particle-b" r="3" style="--d:90%"/></g></svg>
  <div class="by-story-evidence"><span class="by-story-evidence-symbol">✓</span><div class="by-story-outcome"><small>${esc(storyCopy.outcome)}</small><strong>${esc(storyCopy.degree)}</strong><span class="by-story-outcome-status" data-state="met">${esc(storyCopy.met)}</span></div></div>
  <div class="by-story-unknown"><span class="by-story-unknown-symbol">?</span><div class="by-story-outcome"><small>${esc(storyCopy.outcome)}</small><strong>${esc(storyCopy.language)}</strong><span class="by-story-outcome-status" data-state="unknown">${esc(storyCopy.unknown)}</span></div></div>
 </div>
 <p class="by-story-footnote">${esc(state.language==='fa'?'نمایش مفهومی؛ نتیجهٔ واقعی فقط پس از بررسی مدارک و شرایط ارائه می‌شود.':state.language==='ps'?'انځوریزه بېلګه؛ اصلي پایلې یوازې د اسنادو او شرایطو تر ارزونې وروسته څرګندېږي.':'Concept illustration — actual results require evidence and source review.')}</p>
</section>
<section class="editorial-selected" id="editorial-selected" aria-labelledby="editorial-selected-heading">
 <div class="editorial-selected-heading">
  <p class="editorial-label">${esc(ed.selected)}</p>
  <h2 id="editorial-selected-heading">${esc(ed.curated)}</h2>
  <p class="editorial-research-disclaimer">${esc(state.language==='fa'?'فرصت‌های پژوهشی؛ شرایط، زمان‌بندی و پذیرش هنوز باید از منبع رسمی دوباره بررسی شوند.':state.language==='ps'?'د څېړنې فرصتونه؛ شرایط، نېټې او د نوم‌لیکنې حالت باید له رسمي سرچینې بیا وکتل شي.':'Research leads, not verified openings. Recheck dates and eligibility at the official source.')}</p>
 </div>
 <div class="editorial-opportunities">
 ${researchScholarships.slice(0,3).map((row,i)=>`<article class="editorial-opportunity">
    <span class="editorial-opportunity-num">${String(i+1).padStart(2,'0')}</span>
    <div class="editorial-opportunity-body">
      <p class="editorial-opportunity-meta">${esc(researchLabel(row.country,state.language))} · ${esc(row.degrees.map(degree=>researchLabel(degree,state.language)).join(' / '))}</p>
      <h3 dir="auto">${esc(row.title)}</h3>
      <p class="editorial-opportunity-provider" dir="auto">${esc(row.provider)}</p>
      <span class="editorial-opportunity-status">${esc(state.language==='fa'?'بررسی منبع رسمی':state.language==='ps'?'رسمي سرچینه وګورئ':'Check official details')}</span>
    </div>
    <a href="${esc(researchSourceUrl(row.sourceUrl)??'#research-explorer')}" ${researchSourceUrl(row.sourceUrl)?'target="_blank" rel="noopener noreferrer"':'data-open=".resources"'} aria-label="${esc(row.title)} — ${esc(state.language==='fa'?'بازکردن منبع برنامه':state.language==='ps'?'د پروګرام سرچینه پرانیزئ':'Open program source')}"><span aria-hidden="true">↗</span></a>
  </article>`).join('')}
 <a class="editorial-browse-all" href="#research-explorer-mount" data-open=".resources">${esc(ed.view)} <span aria-hidden="true">↗</span></a>
 </div>
</section>
<section class="by-discovery-scene" aria-labelledby="by-discovery-heading">
 <div class="by-discovery-heading">
  <p class="by-story-eyebrow">${esc(state.language==='fa'?'کشف فرصت‌ها':state.language==='ps'?'فرصتونه ومومئ':'DISCOVER POSSIBILITIES')}</p>
  <h2 id="by-discovery-heading">${esc(state.language==='fa'?'از میان فرصت‌های بسیار، مسیر خود را پیدا کنید.':state.language==='ps'?'له ډېرو فرصتونو خپله لاره ومومئ.':'A world of possibilities. A clearer way forward.')}</h2>
  <p>${esc(state.language==='fa'?'فرصت‌ها را با منبع رسمی بررسی کنید؛ سپس شرایط هر برنامه را با مدارک خود مقایسه کنید.':state.language==='ps'?'فرصتونه له رسمي سرچینې سره وګورئ، بیا د هر پروګرام شرایط له خپلو اسنادو سره پرتله کړئ.':'Explore research leads, check the official source, then compare program requirements with your own evidence.')}</p>
  <a class="by-story-link" href="#research-explorer-mount" data-open=".resources">${esc(ed.view)} <span aria-hidden="true">↗</span></a>
 </div>
 <div class="by-discovery-art" aria-hidden="true">
  <svg class="by-discovery-map" viewBox="0 0 540 330" preserveAspectRatio="xMidYMid meet" focusable="false">
   <path class="by-discovery-orbit" d="M398 34 C486 34 512 106 512 170 S486 306 398 306"/>
   <path class="by-discovery-trail" d="M338 68 C392 68 398 118 410 140 M338 155 H412 M338 242 C392 242 398 192 410 170"/>
   <circle cx="338" cy="68" r="4"/><circle cx="338" cy="155" r="4"/><circle cx="338" cy="242" r="4"/>
  </svg>
  <span class="by-discovery-marker by-discovery-marker-one"><span class="by-discovery-marker-icon">01</span><span class="by-discovery-marker-copy"><strong>${esc(storyCopy.lead)}</strong><small>${esc(storyCopy.leadNote)}</small><span class="by-discovery-tag" data-state="unknown">${esc(storyCopy.unverified)}</span></span></span>
  <span class="by-discovery-marker by-discovery-marker-two"><span class="by-discovery-marker-icon">02</span><span class="by-discovery-marker-copy"><strong>${esc(storyCopy.source)}</strong><small>${esc(storyCopy.sourceNote)}</small><span class="by-discovery-tag" data-state="source">${esc(storyCopy.sourceTag)}</span></span></span>
  <span class="by-discovery-marker by-discovery-marker-three"><span class="by-discovery-marker-icon">03</span><span class="by-discovery-marker-copy"><strong>${esc(storyCopy.requirement)}</strong><small>${esc(storyCopy.requirementNote)}</small><span class="by-discovery-tag" data-state="met">${esc(storyCopy.requirementTag)}</span></span></span>
  <span class="by-discovery-core"><span class="by-discovery-core-ring"></span><strong>BursYar</strong><small>${esc(storyCopy.seal)}</small></span>
 </div>
 <p class="by-story-footnote">${esc(state.language==='fa'?'تصویر مفهومی است؛ هیچ فرصت یا واجدشرایط‌بودنی در این بخش تأیید نشده است.':state.language==='ps'?'دا انځوریزه بېلګه ده؛ دلته هېڅ فرصت یا وړتوب نه دی تایید شوی.':'Concept illustration — no opening or eligibility status is verified by this artwork.')}</p>
</section>
<details class="journey-more"><summary>${esc(state.language==='fa'?'راهنمای مرحله‌به‌مرحلهٔ بیشتر':state.language==='ps'?'نورې ګام په ګام لارښوونې':'More step-by-step guidance')}</summary><div id="journey-nav-mount"></div></details><section id="workspace-overview" aria-label="${esc(t.brand)}"></section><details class="guided-demo" id="guided-demo"><summary>${esc(welcome.demo)}</summary><p class="guided-demo-note">${esc(welcome.demoNote)}</p><section id="analysis-workspace" aria-label="${esc((analysisWorkspaceCopy[state.language]??analysisWorkspaceCopy.en).title)}"></section></details><section class="assistant" id="assistant" aria-labelledby="assistant-heading"><h2 id="assistant-heading">${esc(welcome.understand)}</h2><p class="assistant-copy">${esc(welcome.understandNote)}</p><form id="analyze-form"><div id="source-entry"></div><div id="source-text" hidden><label for="requirements">${esc(t.inputLabel)}</label><textarea id="requirements" minlength="30" maxlength="12000" placeholder="${esc(t.inputPlaceholder)}" required rows="7" dir="auto"></textarea></div><div id="analysis-consent" hidden><button type="submit" class="primary-link">${esc(t.translate)}</button></div><section id="requirements-step" hidden><h2 tabindex="-1">${fmt.format(2)} · ${esc(j.requirements)}</h2><div role="status" id="analysis-result" class="status" hidden></div><a class="next-link" href="#eligibility-mount" data-open="#eligibility-example">${esc(j.eligibility)}</a></section></form></section><div id="local-workflow-mount"></div><div id="eligibility-mount"></div><details class="workspace"><summary>${esc(j.profile)}</summary><div id="profile-mount"></div><div id="academic-evidence-mount"></div><div id="documents-mount"></div> <div id="academic-profile-mount"></div><div id="language-profile-mount"></div></details><section class="pathfinder-dashboard" aria-labelledby="pathfinder-dashboard-title">
 <div class="pathfinder-intro">
  <p class="pathfinder-eyebrow">${esc(pathUI.eyebrow)}</p>
  <h2 id="pathfinder-dashboard-title">${esc(pathUI.title)}</h2>
  <p class="pathfinder-note">${esc(pathUI.note)}</p>
  <ul class="pathfinder-legend" aria-label="${esc(storyCopy.states)}">
   <li data-state="met"><i aria-hidden="true"></i>${esc(trustCopy.met)}</li>
   <li data-state="not_met"><i aria-hidden="true"></i>${esc(trustCopy.notMet)}</li>
   <li data-state="unknown"><i aria-hidden="true"></i>${esc(trustCopy.unknown)}</li>
  </ul>
 </div>
 <ol class="pathfinder-timeline">
  ${pathUI.steps.map((step,i)=>`<li><a href="${['#research-explorer-mount','#documents-mount','#eligibility-mount','#research-explorer-mount','#next-steps'][i]}" ${i<4?`data-open="${['.resources','.workspace','#eligibility-example','.resources'][i]}"`:''}><span class="pathfinder-index">${fmt.format(i+1)}</span><span class="pathfinder-step-copy"><strong>${esc(step[0])}</strong><small>${esc(step[1])}</small></span><span class="pathfinder-step-arrow" aria-hidden="true">↗</span></a></li>`).join('')}
 </ol>
 <details class="pathfinder-map"><summary>${esc(state.language==='fa'?'نقشهٔ مراحل':state.language==='ps'?'د ګامونو نقشه':'Step map')}</summary><div class="pathfinder-map-canvas"></div></details>
 <div class="pathfinder-live"><p class="pathfinder-eyebrow">${esc(pathUI.barrier)}</p><section id="next-steps"><h2>${fmt.format(4)} · ${esc(j.next)}</h2><div id="next-actions"><p class="empty-note">${esc(j.nextEmpty)} <a href="#assistant">${esc(j.nextEmptyCta)}</a></p></div><p>${esc(j.nextNote)}</p></section></div></section><details class="resources" id="resources"><summary>${esc(j.resources)}</summary><div id="research-explorer-mount"></div><section id="explore" class="section"><div class="section-top"><div><p class="eyebrow">BURS YAR / 01</p><h2>${esc(t.scholarships)}</h2></div><span class="sample-note">${esc(t.demo)}</span></div><div class="filters"><label><span class="sr-only">${esc(t.search)}</span><input id="search" type="search" value="${esc(state.q)}" placeholder="${esc(t.search)}" autocomplete="off"></label><label><span class="sr-only">${esc(t.country)}</span><select id="country"><option value="all">${esc(t.allCountries)}</option>${['Canada','Germany','Japan'].map(x=>`<option value="${x}" ${state.country===x?'selected':''}>${esc(localizedCountry(x,state.language))}</option>`).join('')}</select></label><label><span class="sr-only">${esc(t.degree)}</span><select id="level"><option value="all">${esc(t.allLevels)}</option>${['Undergraduate','Masters','PhD'].map(x=>`<option value="${x}" ${state.level===x?'selected':''}>${esc(localizedLevel(x,state.language))}</option>`).join('')}</select></label></div><div id="sample-results"><p class="count" role="status"></p><div id="sample-listing"></div></div><div id="detail" aria-live="polite"></div></section><section class="section about" id="about"><p class="eyebrow">BURS YAR / 03</p><h2>${esc(t.missionTitle)}</h2><p>${esc(t.missionCopy)}</p></section></details></main><footer><span>${esc(t.brand)} © 2026</span><span>${esc(t.footnote)}</span></footer></div><div id="student-dashboard" hidden></div>`;
// The source-entry instrument is part of the assistant section's first paint.
// Mounting it synchronously keeps the section's final height stable; the
// heavier analysis workspace and the offline/eligibility workflows stay lazy.
const analyzerForm=document.querySelector('#analyze-form');
if(analyzerForm)mountAnalyzer(analyzerForm,state.language,esc,analyzerInput);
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
const pathfinderMap = app.querySelector('.pathfinder-map');
const mapCanvas = pathfinderMap.querySelector('.pathfinder-map-canvas');
const mapLanguage = state.language;
pathfinderMap.addEventListener('toggle', async () => {
 if(!pathfinderMap.open || cleanupPathfinderMap)return;
 try {
  const {mountPathfinderMap}=await import('./pathfinder-map.js');
  if(!pathfinderMap.isConnected || !pathfinderMap.open || cleanupPathfinderMap)return;
  cleanupPathfinderMap=mountPathfinderMap(mapCanvas,[...app.querySelectorAll('.pathfinder-timeline a')],mapLanguage);
 } catch {
  pathfinderMap.hidden=true;
 }
});
const sampleResults=document.querySelector('#sample-results');
function updateSampleResults(){
 const items=filterScholarships(sampleScholarships,state);
 sampleResults.querySelector('.count').textContent=`${t.results}: ${fmt.format(items.length)}`;
 sampleResults.querySelector('#sample-listing').innerHTML=`${items.length?'':`<p class="empty-note">${esc(t.noResults)}</p>`}<div class="listing">${items.map(x=>`<article class="scholarship"><p class="small-caps">${esc(localizedCountry(x.country,state.language))} · ${esc(localizedLevel(x.level,state.language))}</p><h3>${esc(t.demoTitle)} — ${esc(localizedCountry(x.country,state.language))}</h3><p class="muted">${esc(t.sourceMissing)}</p><div class="card-bottom"><span class="pill">${esc(t.unverified)}</span><button class="detail-button" aria-expanded="false" aria-controls="detail" data-id="${esc(x.id)}">${esc(t.details)} <span aria-hidden="true">↗</span></button></div></article>`).join('')}</div>`;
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
 sampleResults.querySelectorAll(".detail-button").forEach(item=>item.setAttribute("aria-expanded",String(item===button)));
 sampleDetail.innerHTML=`<section class="detail" role="region" aria-labelledby="sample-detail-title" tabindex="-1"><h3 id="sample-detail-title">${esc(t.demoTitle)} · ${esc(localizedCountry(selected.country,state.language))}</h3><p>${esc(t.demo)}</p><p>${esc(t.deadline)}: ${esc(t.none)}</p><p>${esc(t.sourceMissing)}</p><button id="close-detail" type="button" aria-label="${esc(t.close)}">×</button></section>`;
 const closeDetail=()=>{
  sampleDetail.replaceChildren();
  button.setAttribute('aria-expanded','false');
  if(button.isConnected)button.focus({preventScroll:true});
 };
 sampleDetail.querySelector('#close-detail').addEventListener('click',closeDetail);
 sampleDetail.firstElementChild.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();closeDetail();}
 });
 sampleDetail.firstElementChild.focus();
});
document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>{const panel=document.querySelector(el.dataset.open);if(panel)panel.open=true;if(el.dataset.open==='#eligibility-example')void ensureMount('eligibility').then(()=>{document.querySelector('#eligibility-example')?.setAttribute('open','');});}));
cleanupReferenceHero=mountReferenceHero(app,state.language,heroMotionPaused,paused=>{heroMotionPaused=paused;});
mountHeroDocumentDemo(document.querySelector('.hero'),state.language);
// Motion is optional. Wait until a relevant section approaches the viewport,
// and never request the optional module while reduced motion is enabled.
{
 const motionGeneration=mountGeneration;
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 let observer, mounted, loading=false, disposed=false, nearby=false;
 const start=()=>{
  if(disposed||motionGeneration!==mountGeneration||loading||mounted||preference.matches||heroMotionPaused||!nearby)return;
  loading=true;
  void import('./motion-story.js').then(({mountMotionStory})=>{
   if(!disposed&&motionGeneration===mountGeneration&&!preference.matches){
    mounted=mountMotionStory(app,()=>heroMotionPaused);
    observer?.disconnect();
   }
  }).catch(error=>recordClientError('mount_motion_story',error)).finally(()=>{loading=false;});
 };
 const onPreference=()=>start();
 const motionButton=app.querySelector('.by-motion');
 preference.addEventListener('change',onPreference);
 motionButton?.addEventListener('click',onPreference);
 if('IntersectionObserver' in window){
  const visible=new Set();
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);}
   nearby=visible.size>0;
   start();
  },{rootMargin:'240px'});
  for(const target of app.querySelectorAll('.by-story-scene,.editorial-selected,.by-discovery-scene,.pathfinder-dashboard,#guided-demo,#explore'))observer.observe(target);
 }
 cleanupMotionStory=()=>{
  disposed=true;
  observer?.disconnect();
  preference.removeEventListener('change',onPreference);
  motionButton?.removeEventListener('click',onPreference);
  mounted?.();
 };
}
mountJourney(document.querySelector('#journey-nav-mount'),state.language);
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
// Language changes replace the entire DOM without changing location.hash.
// Re-resolve the active deep link against the new mounts and disclosures.
queueMicrotask(()=>{
 if(document.querySelector('#app')&&location.hash&&!location.hash.startsWith('#/'))revealHashTarget();
});
}
// Only a localized action message is propagated; never broadcast private profile data.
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
  if(fields)actions.replaceChildren(...[fields,guidance].filter(Boolean));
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
 // Task routes (#/find, #/check, #/prepare) are handled by applyTaskRoute.
 if(!id||id.startsWith('dashboard')||id.startsWith('/'))return;
 const target=document.getElementById(id);
 if(!target)return;
 // Shortcuts may land on a currently empty lazy-mount node. Populate it
 // before scrolling so a visually hidden placeholder never becomes a dead end.
 const lazyShortcut={ 'local-workflow-mount':'offline', 'research-explorer-mount':'research', 'workspace-overview':'overview', 'profile-mount':'workspace', 'documents-mount':'workspace', 'academic-evidence-mount':'workspace', 'academic-profile-mount':'workspace', 'language-profile-mount':'workspace' }[id];
 if(lazyShortcut){
  // Reveal a closed parent before mounting; otherwise its descendants cannot
  // intersect the viewport and the browser scrolls to an invisible anchor.
  const disclosure=target.closest('details');
  if(disclosure)disclosure.open=true;
  void ensureMount(lazyShortcut).then(()=>{
   if(location.hash!=='#'+id||!target.isConnected||!target.childElementCount)return;
   requestAnimationFrame(()=>{
    if(location.hash==='#'+id)target.scrollIntoView({behavior:'instant',block:'start'});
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
window.addEventListener('hashchange',()=>{applyTaskRoute();revealHashTarget();if(isDashboardRoute(location.hash))ensureMount('dashboard');dashboard?.sync(signedIn,true);});
// Re-selecting a link whose hash is already current fires no hashchange, so the
// same target must still open its disclosure instead of silently doing nothing.
document.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="#"]');if(!link)return;const href=link.getAttribute('href');if(!href||href.length<2)return;queueMicrotask(()=>{if(location.hash===href){applyTaskRoute();revealHashTarget();}});});
function renderAccountControls(){
 const root=document.querySelector('#account-controls');
 if(!root)return;
 root.replaceChildren();
 const button=document.createElement('button');
 button.type='button';
 button.textContent=signedIn
  ?(state.language==='fa'?'خروج از حساب':state.language==='ps'?'له حسابه وتل':'Sign out')
  :(state.language==='fa'?'ورود با گوگل':state.language==='ps'?'له ګوګل سره ننوتل':'Sign in with Google');
 // A visible status region: a failed sign-in must explain itself in the reader's
 // language instead of only reaching the console, and a missing configuration is
 // an expected state rather than a client fault.
 const status=document.createElement('p');
 status.setAttribute('role','status');
 button.addEventListener('click',async()=>{
  button.disabled=true;
  status.textContent='';
  try{
   if(signedIn)await signOut();
   else await signIn();
   document.dispatchEvent(new Event('bursyar:identity'));
  }catch(error){
   status.textContent=signInFailureMessage(error,state.language);
   if(error?.message!=='Firebase sign-in is not configured')recordClientError('account_action',error);
  }finally{button.disabled=false;}
 });
 root.append(button,status);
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
try{render();renderAccountControls();applyTaskRoute(location.hash,{focus:false});revealHashTarget();}catch(error){recordClientError('render',error);showRecoveryCard();}
onAuthChange(user=>{
 const wasSignedIn=signedIn;
 signedIn=!!user;
 if(wasSignedIn&&user?.uid!==signedInUid)document.dispatchEvent(new Event('bursyar:identity'));
 signedInUid=user?.uid;
 renderAccountControls();
 // Signing in must not throw away the work in progress: only send the user to
 // the dashboard from the landing page, not from a section they are using.
 if(signedIn&&!wasSignedIn&&(!location.hash||location.hash==='#top'))location.hash='#dashboard';
 if(!signedIn&&wasSignedIn&&isDashboardRoute(location.hash))history.replaceState(null,'','#top');
 dashboard?.sync(signedIn,true);
 if(signedIn)ensureMount('dashboard');
}).catch(error=>{
 // No Firebase configuration is an expected deployment state, not a client fault:
 // the account control stays signed out and a sign-in attempt explains the setup.
 if(error?.message==='Firebase sign-in is not configured')return;
 recordClientError('auth_init',error);
});
