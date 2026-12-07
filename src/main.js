import {onAuthChange} from './auth.js';
import {dashboardCopy} from './dashboard-copy.js';
import {isDashboardRoute,mountStudentDashboard} from './student-dashboard.js';
import {mountWorkspaceOverview} from './workspace-overview.js';
import {mountResearchExplorer} from './research-explorer.js';
import {mountLocalWorkflow} from './local-workflow.js';
import {mountJourney,journeyNavCopy} from './journey-navigation.js';
import {mountProfile} from './profile-form.js';
import {mountAcademicEvidence} from './academic-evidence-form.js';
import {mountDocuments} from './documents.js';
import {mountAnalyzer} from './analyzer.js';
import {mountEligibility} from './eligibility-demo.js';
import {mountAnalysisWorkspace,analysisWorkspaceCopy} from './analysis-workspace.js';
import './fonts.css';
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
import './student-dashboard.css';
import {heroDemoFlow,heroDocumentDemo,heroDocumentReader,mountHeroDocumentDemo} from './hero-document-demo.js';
import {sampleScholarships,filterScholarships,localizedCountry,localizedLevel} from './catalog.js';
import {journeyCopy} from './journey-copy.js';
import {translations} from './i18n.js';
import {researchScholarships,researchLabel,researchSourceUrl,researchDeadlineState} from './research-catalog.js';
const app=document.querySelector('#app');
// Storage can throw in privacy modes; keep the app usable with an in-memory fallback.
const store={
 get(key){try{return globalThis.localStorage?.getItem(key)??null;}catch{return null;}},
 set(key,value){try{globalThis.localStorage?.setItem(key,value);}catch{} }
};
const state={language:store.get('bursyar-language')||'en',q:'',country:'all',level:'all',selected:null};
if(!translations[state.language])state.language='en';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sampleCard(x){
 const t=translations[state.language];
 return `<article class="scholarship"><p class="small-caps">${esc(localizedCountry(x.country,state.language))} · ${esc(localizedLevel(x.level,state.language))}</p><h3>${esc(t.demoTitle)} — ${esc(localizedCountry(x.country,state.language))}</h3><p class="muted">${esc(t.sourceMissing)}</p><div class="card-bottom"><span class="pill">${esc(t.unverified)}</span><button class="detail-button" data-id="${esc(x.id)}" aria-label="${esc(t.details)}: ${esc(t.demoTitle)} ${esc(localizedCountry(x.country,state.language))}">${esc(t.details)} <span aria-hidden="true">↗</span></button></div></article>`;
}
function bindDetailButtons(scope=document){
 scope.querySelectorAll('[data-id]').forEach(el=>el.addEventListener('click',()=>{state.selected=sampleScholarships.find(x=>x.id===el.dataset.id);render();document.querySelector('#detail .detail')?.focus()}));
}
// Repaint only the sample listing instead of re-rendering the whole app and
// discarding unrelated form state (profile draft, chosen assessment degree...).
function refreshSampleResults(){
 const t=translations[state.language];const items=filterScholarships(sampleScholarships,state);const fmt=new Intl.NumberFormat(state.language);
 const count=document.querySelector('#sample-count');if(count)count.textContent=`${t.results}: ${fmt.format(items.length)}`;
 const empty=document.querySelector('#sample-empty');if(empty)empty.hidden=items.length>0;
 const list=document.querySelector('#sample-listing');if(list){list.innerHTML=items.map(sampleCard).join('');bindDetailButtons(list);}
}
let analyzerInput={};
let dashboard, signedIn=false, signedInUid, documentStatus, hasLocalAssessment=false;
function render(){const disclosures=Object.fromEntries(['workspace','resources','scenarios','guided-demo'].map(key=>[key,document.querySelector('.'+key)?.open]));const old=document.querySelector('#analyze-form');if(old)analyzerInput={text:old.querySelector('textarea').value,sourceUrl:old.querySelector('[name=sourceUrl]')?.value||'',analysis:old.analysis,receipt:old.sourceReceipt,sourceApproved:old.sourceApproved,preview:old.sourcePreview,barrierAnswers:old.barrierAnswers,manualMode:old.manualMode,sourceFailure:old.sourceFailure};if(old)old.__cleanup?.();const t=translations[state.language],rtl=state.language!=='en';document.documentElement.lang=state.language;document.documentElement.dir=rtl?'rtl':'ltr';document.title=`${t.brand} | ${t.missionTitle}`;document.querySelector('meta[name="description"]')?.setAttribute('content',t.description);const fmt=new Intl.NumberFormat(state.language);
const j=journeyCopy[state.language];
const ed={
en:{platform:"Platform",scholarships:"Scholarships",resources:"Resources",about:"About",mainNav:"Main navigation",studentAlt:"Student organizing academic records at a desk",headline:"Start with the documents you have.",lead:"Build a profile from your transcript, review what was extracted, and check it against scholarship requirements.",explore:"Explore Scholarships",study:["Start with what you have","Review your information and documents when you are ready."],curated:"A place to begin.",selected:"Opportunities to explore",view:"Browse scholarships"},
fa:{platform:"پلتفرم",scholarships:"بورسیه‌ها",resources:"منابع",about:"دربارهٔ ما",mainNav:"ناوبری اصلی",studentAlt:"دانشجویی که مدارک تحصیلی را روی میز مرتب می‌کند",headline:"با مدارکی که دارم، از کجا شروع کنم؟",lead:"از روی کارنامهٔ خود پروفایل بسازید، اطلاعات آن را بازبینی کنید و شرایط بورسیه را بسنجید.",explore:"جست‌وجوی بورسیه‌ها",study:["از داشته‌های خود شروع کنید","هر زمان آماده بودید، اطلاعات و مدارک خود را بررسی کنید."],curated:"جایی برای شروع.",selected:"فرصت‌هایی برای بررسی",view:"مشاهدهٔ بورسیه‌ها"},
ps:{platform:"پلېټفارم",scholarships:"بورسونه",resources:"سرچینې",about:"زموږ په اړه",mainNav:"اصلي لارښود",studentAlt:"زده کوونکی چې تحصیلي اسناد پر مېز سمبالوي",headline:"له خپلو شته اسنادو څنګه پیل وکړم؟",lead:"له خپلو نومرو پروفایل جوړ کړئ، راایستل شوي معلومات وګورئ او د بورس شرطونه وارزوئ.",explore:"بورسونه وپلټئ",study:["له شته معلوماتو پیل وکړئ","کله چې چمتو وئ خپل معلومات او اسناد وګورئ."],curated:"د پیل ځای.",selected:"د څېړلو فرصتونه",view:"بورسونه وګورئ"}
}[state.language]||null;
const nav=journeyNavCopy[state.language];
const pathUI={
en:{eyebrow:'PATHFINDER',title:'Your path, mapped.',barrier:'Your next actions',note:'Guidance appears here when an assessment is available. Nothing is marked complete without evidence.'},
fa:{eyebrow:'مسیر‌یاب',title:'مسیر شما، روشن و مشخص.',barrier:'گام‌های بعدی شما',note:'پس از ارزیابی، راهنمایی در این بخش نمایش داده می‌شود. هیچ مرحله‌ای بدون مدرک تکمیل‌شده محسوب نمی‌شود.'},
ps:{eyebrow:'لارموندونکی',title:'ستاسې لاره، روښانه.',barrier:'ستاسې راتلونکي ګامونه',note:'تر ارزونې وروسته دلته لارښوونې ښودل کېږي. هېڅ پړاو له شواهدو پرته بشپړ نه ګڼل کېږي.'}
}[state.language]||null;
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
const dueLocale={en:'en-GB',fa:'fa',ps:'ps'}[state.language]||'en-GB';
const dueCopy={
 en:{closes:'Closes',passed:'Deadline passed',check:'Check official details',days:n=>n+' '+(n==='1'?'day':'days')+' left'},
 fa:{closes:'مهلت',passed:'مهلت گذشته',check:'بررسی منبع رسمی',days:n=>n+' روز مانده'},
 ps:{closes:'وروستۍ نېټه',passed:'نېټه تېره شوې',check:'رسمی سرچینه وګورئ',days:n=>n+' ورځې پاتې'}
}[state.language]||{closes:'Closes',passed:'Deadline passed',check:'Check official details',days:n=>n+' days left'};
const leadCountCopy={
 en:{leads:'research leads',upcoming:'with upcoming deadlines'},
 fa:{leads:'فرصت پژوهشی',upcoming:'با مهلت نزدیک'},
 ps:{leads:'څېړنیز فرصتونه',upcoming:'نږدې نېټې لري'}
}[state.language]||{leads:'research leads',upcoming:'with upcoming deadlines'};
// A dated lead states its date; an undated one keeps the check-the-source note.
function researchDue(row){
 const kind=researchDeadlineState(row);
 if(kind==='unknown')return null;
 if(kind==='past')return {state:'past',label:dueCopy.passed};
 const today=new Date().toISOString().slice(0,10);
 const days=Math.round((Date.parse(row.deadline+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
 if(days<=14)return {state:'urgent',label:dueCopy.days(new Intl.NumberFormat(dueLocale).format(days))};
 // Pashto has no date patterns in some browsers and falls back to English months,
 // so it uses the unambiguous ISO date instead of a mixed-script chip.
 // U+2066/U+2069 keep the ISO date left-to-right inside Pashto's RTL chip.
 const date=state.language==='ps'?'\u2066'+row.deadline+'\u2069':new Intl.DateTimeFormat(dueLocale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC',calendar:'gregory'}).format(new Date(row.deadline+'T00:00:00Z'));
 return {state:'soon',label:dueCopy.closes+' '+date};
}
const leads=researchScholarships.map(row=>({...row,due:researchDue(row)}));
const items=filterScholarships(sampleScholarships,state);
app.innerHTML=`<div class="site"><a class="skip-link" href="#top">${esc(t.skipToContent)}</a><header class="header"><a class="logo" href="#top" aria-label="${esc(t.brand)}"><span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 42 42" width="37" height="37" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="M21 34c-6-5-11-5-17-4V11c7-1 12 1 17 5 5-4 10-6 17-5v19c-6-1-11-1-17 4Z"/><path d="M21 16v18M6 33c7-1 11 0 15 3 4-3 8-4 15-3"/><path d="M21 4a7 7 0 0 0-7 7c0 5 7 11 7 11s7-6 7-11a7 7 0 0 0-7-7Z"/><circle cx="21" cy="11" r="2.5"/></svg></span><span>${esc(t.brand)}<small>${esc(t.tag)}</small></span></a><nav class="editorial-nav" aria-label="${esc(ed.mainNav)}"><a href="#top">${esc(ed.platform)}</a><a href="#editorial-selected">${esc(ed.scholarships)}</a><a href="#research-explorer" data-open=".resources">${esc(ed.resources)}</a><a href="#about">${esc(ed.about)}</a></nav><details class="account"><summary>${esc(j.account)}</summary><div id="account-controls"></div></details><a class="dashboard-entry" id="dashboard-entry" href="#dashboard" hidden>${esc(dashboardCopy[state.language].home)}</a><a class="header-start" href="#getting-started">${esc(state.language==='fa'?'شروع':state.language==='ps'?'پیل':'Get started')}</a><label class="language"><span class="sr-only">${esc(t.language)}</span><select id="language" aria-label="${esc(t.language)}"><option value="en" ${state.language==='en'?'selected':''}>English</option><option value="fa" ${state.language==='fa'?'selected':''}>فارسی</option><option value="ps" ${state.language==='ps'?'selected':''}>پښتو</option></select></label></header><main id="top" tabindex="-1"><section class="hero"><div class="hero-copy"><div class="hero-intro"><p class="hero-kicker">${esc(j.heroKicker)}</p><h1>${esc(ed.headline)}</h1><div class="editorial-divider"></div><p class="lead">${esc(ed.lead)}</p><div class="hero-actions"><a class="primary-link" href="#documents-mount" data-open=".workspace">${esc(j.startDocuments)}</a><a class="primary-link secondary" href="#research-explorer" data-open=".resources">${esc(ed.explore)} <span aria-hidden="true">↗</span></a></div></div></div><div class="hero-demo"><p class="hero-demo-flow">${esc(heroDemoFlow(state.language))}</p><div class="hero-demo-card">${heroDocumentReader(state.language)}<div class="hero-demo-link" aria-hidden="true"><span></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v13m-5-5 5 5 5-5"/></svg></div>${heroDocumentDemo(state.language)}</div></div></section>
<section class="guided-entry" id="getting-started" aria-labelledby="guided-entry-heading">
 <div class="guided-entry-head"><p class="guided-kicker">${esc(welcome.eyebrow)}</p><h2 id="guided-entry-heading">${esc(welcome.title)}</h2><p>${esc(welcome.intro)}</p></div>
 <div class="guided-entry-options">
  <a href="#research-explorer" data-open=".resources" class="guided-option"><span class="guided-option-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/></svg></span><strong>${esc(welcome.browse)}</strong><span>${esc(welcome.browseNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
  <a href="#assistant" class="guided-option"><span class="guided-option-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg></span><strong>${esc(welcome.understand)}</strong><span>${esc(welcome.understandNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
  <a href="#profile-mount" data-open=".workspace" class="guided-option"><span class="guided-option-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 13h6M9 17h6"/></svg></span><strong>${esc(welcome.prepare)}</strong><span>${esc(welcome.prepareNote)}</span><span class="guided-arrow" aria-hidden="true">↗</span></a>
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


<section class="how-it-works" aria-label="${esc(j.howTitle)}"><h2>${esc(j.howTitle)}</h2><ol><li><a href="#profile-mount" data-open=".workspace"><span class="step-num">${fmt.format(1)}</span><strong>${esc(nav.profile)}</strong><span>${esc(j.how1d)}</span></a></li><li><a href="#assistant"><span class="step-num">${fmt.format(2)}</span><strong>${esc(nav.source)}</strong><span>${esc(j.how2d)}</span></a></li><li><a href="#eligibility-mount"><span class="step-num">${fmt.format(3)}</span><strong>${esc(nav.assessment)}</strong><span>${esc(j.how3d)}</span></a></li><li><a href="#next-steps"><span class="step-num">${fmt.format(4)}</span><strong>${esc(nav.next)}</strong><span>${esc(j.how4d)}</span></a></li></ol></section><details class="journey-more"><summary>${esc(state.language==='fa'?'راهنمای مرحله‌به‌مرحلهٔ بیشتر':state.language==='ps'?'نورې ګام په ګام لارښوونې':'More step-by-step guidance')}</summary><div id="journey-nav-mount"></div></details><section class="assistant" id="assistant" aria-labelledby="assistant-heading"><h2 id="assistant-heading">${esc(welcome.understand)}</h2><p class="assistant-copy">${esc(welcome.understandNote)}</p><form id="analyze-form"><div id="source-entry"></div><div id="source-text" hidden><label for="requirements">${esc(t.inputLabel)}</label><textarea id="requirements" minlength="30" maxlength="12000" placeholder="${esc(t.inputPlaceholder)}" required rows="7" dir="auto"></textarea></div><div id="analysis-consent" hidden><button type="submit" class="primary-link">${esc(t.translate)}</button></div><section id="requirements-step" hidden><h2 tabindex="-1">${fmt.format(2)} · ${esc(j.requirements)}</h2><div role="status" id="analysis-result" class="status" hidden></div><a class="next-link" href="#eligibility-mount">${esc(j.eligibility)}</a></section></form></section><div id="local-workflow-mount"></div><div id="eligibility-mount"></div><section class="editorial-selected" id="editorial-selected" aria-labelledby="editorial-selected-heading">
 <div class="editorial-selected-heading">
  <p class="editorial-label">${esc(ed.selected)}</p>
  <h2 id="editorial-selected-heading">${esc(ed.curated)}</h2>
  <p class="editorial-research-disclaimer">${esc(state.language==='fa'?'فرصت‌های پژوهشی؛ شرایط، زمان‌بندی و پذیرش هنوز باید از منبع رسمی دوباره بررسی شوند.':state.language==='ps'?'د څېړنې فرصتونه؛ شرایط، نېټې او د نوم‌لیکنې حالت باید له رسمي سرچینې بیا وکتل شي.':'Research leads, not verified openings. Recheck dates and eligibility at the official source.')}</p>
  <p class="editorial-leads-note">${fmt.format(leads.length)} ${esc(leadCountCopy.leads)} · ${fmt.format(leads.filter(row=>row.due&&row.due.state!=='past').length)} ${esc(leadCountCopy.upcoming)}</p>
 </div>
 <div class="editorial-opportunities">
 ${leads.map((row,i)=>`<article class="editorial-opportunity">
    <span class="editorial-opportunity-num">${String(i+1).padStart(2,'0')}</span>
    <div class="editorial-opportunity-body">
      <p class="editorial-opportunity-meta">${esc(researchLabel(row.country,state.language))} · ${esc(row.degrees.map(degree=>researchLabel(degree,state.language)).join(' / '))}</p>
      <h3 dir="auto">${esc(row.title)}</h3>
      <p class="editorial-opportunity-provider" dir="auto">${esc(row.provider)}</p>
      <span class="editorial-opportunity-status" data-state="${row.due?row.due.state:'check'}">${esc(row.due?row.due.label:dueCopy.check)}</span>
    </div>
    <a href="${esc(researchSourceUrl(row.sourceUrl)??'#research-explorer')}" ${researchSourceUrl(row.sourceUrl)?'target="_blank" rel="noopener noreferrer"':'data-open=".resources"'} aria-label="${esc(row.title)} — ${esc(state.language==='fa'?'بازکردن منبع برنامه':state.language==='ps'?'د پروګرام سرچینه پرانیزئ':'Open program source')}"><span aria-hidden="true">↗</span></a>
  </article>`).join('')}
 <a class="editorial-browse-all" href="#research-explorer" data-open=".resources">${esc(ed.view)} <span aria-hidden="true">↗</span></a>
 </div>
</section>
<section class="editorial-study-band" aria-label="${esc(ed.study[0])}"><div class="editorial-study-copy"><p class="editorial-label">${esc(ed.study[0])}</p><h2>${esc(ed.study[1])}</h2><a href="#profile-mount" data-open=".workspace">${esc(j.profile)} <span aria-hidden="true">↗</span></a></div><img src="/editorial/document-student.webp" alt="${esc(ed.studentAlt)}" width="2288" height="1088" loading="lazy" decoding="async"></section><section id="workspace-overview" aria-label="${esc(t.brand)}"></section><details class="guided-demo" id="guided-demo"><summary>${esc(welcome.demo)}</summary><p class="guided-demo-note">${esc(welcome.demoNote)}</p><section id="analysis-workspace" aria-label="${esc((analysisWorkspaceCopy[state.language]??analysisWorkspaceCopy.en).title)}"></section></details><details class="workspace"><summary>${esc(j.profile)}</summary><div id="profile-mount"></div><div id="academic-evidence-mount"></div><div id="documents-mount"></div></details><section class="next-steps-panel" aria-labelledby="next-steps-title">
 <div class="next-steps-copy"><p class="pathfinder-eyebrow">${esc(pathUI.eyebrow)}</p><h2 id="next-steps-title">${esc(pathUI.title)}</h2><p class="pathfinder-note">${esc(pathUI.note)}</p></div>
 <div class="pathfinder-live"><p class="pathfinder-eyebrow">${esc(pathUI.barrier)}</p><section id="next-steps"><h2>${fmt.format(4)} · ${esc(j.next)}</h2><div id="next-actions"><p class="empty-note">${esc(j.nextEmpty)} <a href="#assistant">${esc(j.nextEmptyCta)}</a></p></div><p>${esc(j.nextNote)}</p></section></div>
</section><details class="resources"><summary>${esc(j.resources)}</summary><div id="research-explorer-mount"></div><section id="explore" class="section"><div class="section-top"><div><p class="eyebrow">BursYar / 01</p><h2>${esc(t.scholarships)}</h2></div><span class="sample-note">${esc(t.demo)}</span></div><div class="filters"><label><span class="sr-only">${esc(t.search)}</span><input id="search" type="search" value="${esc(state.q)}" placeholder="${esc(t.search)}" autocomplete="off"></label><label><span class="sr-only">${esc(t.country)}</span><select id="country"><option value="all">${esc(t.allCountries)}</option>${['Canada','Germany','Japan'].map(x=>`<option value="${x}" ${state.country===x?'selected':''}>${esc(localizedCountry(x,state.language))}</option>`).join('')}</select></label><label><span class="sr-only">${esc(t.degree)}</span><select id="level"><option value="all">${esc(t.allLevels)}</option>${['Undergraduate','Masters','PhD'].map(x=>`<option value="${x}" ${state.level===x?'selected':''}>${esc(localizedLevel(x,state.language))}</option>`).join('')}</select></label></div><p class="count" role="status" id="sample-count">${esc(t.results)}: ${fmt.format(items.length)}</p><p class="empty-note" id="sample-empty" ${items.length?'hidden':''}>${esc(t.noResults)}</p><div class="listing" id="sample-listing">${items.map(sampleCard).join('')}</div><div id="detail" aria-live="polite">${state.selected?`<section class="detail" tabindex="-1"><h3>${esc(t.demoTitle)} · ${esc(localizedCountry(state.selected.country,state.language))}</h3><p>${esc(t.demo)}</p><p>${esc(t.deadline)}: ${esc(t.none)}</p><p>${esc(t.sourceMissing)}</p><button id="close-detail" type="button" aria-label="${esc(t.close)}">×</button></section>`:''}</div></section></details><section class="section about" id="about"><p class="eyebrow">BursYar / 03</p><h2>${esc(t.missionTitle)}</h2><p>${esc(t.missionCopy)}</p></section></main><footer><span>${esc(t.brand)} © 2026</span><span>${esc(t.footnote)}</span></footer></div><div id="student-dashboard" hidden></div>`;
document.querySelector('#language').addEventListener('change',e=>{state.language=e.target.value;store.set('bursyar-language',state.language);render();document.querySelector('#student-dashboard:not([hidden]) #dashboard-language, .site:not([hidden]) #language')?.focus()});
document.querySelector('#search').addEventListener('input',e=>{state.q=e.target.value;const p=e.target.selectionStart;refreshSampleResults();const el=document.querySelector('#search');el.focus();el.setSelectionRange(p,p)});
for(const id of ['country','level'])document.querySelector('#'+id).addEventListener('change',e=>{state[id]=e.target.value;state.selected=null;refreshSampleResults();document.querySelector('#detail').replaceChildren()});
bindDetailButtons();
document.querySelector('#close-detail')?.addEventListener('click',()=>{state.selected=null;render()});
document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>{const panel=document.querySelector(el.dataset.open);if(panel)panel.open=true;}));
mountHeroDocumentDemo(document.querySelector('.hero'),state.language);
mountWorkspaceOverview(document.querySelector('#workspace-overview'),state.language);
mountAnalysisWorkspace(document.querySelector('#analysis-workspace'),state.language);
mountResearchExplorer(document.querySelector('#research-explorer-mount'),state.language);
mountJourney(document.querySelector('#journey-nav-mount'),state.language);
mountAnalyzer(document.querySelector('#analyze-form'),state.language,esc,analyzerInput);
hasLocalAssessment=false;
mountLocalWorkflow(document.querySelector('#local-workflow-mount'),state.language);
mountProfile(document.querySelector('#profile-mount'),state.language);
mountAcademicEvidence(document.querySelector('#academic-evidence-mount'),state.language);
documentStatus=undefined;
mountDocuments(document.querySelector('#documents-mount'),state.language);
mountEligibility(document.querySelector('#eligibility-mount'),state.language,document.querySelector('#analyze-form')?.analysis?.data?.compilation);
for(const [key,open]of Object.entries(disclosures))if(open!==undefined&&document.querySelector('.'+key))document.querySelector('.'+key).open=open;
dashboard=mountStudentDashboard(document.querySelector('#student-dashboard'),{
 language:state.language,brand:t.brand,languageLabel:t.language,skipLabel:t.skipToContent,
 getStatus:()=>({
  documents:documentStatus,
  assessment:hasLocalAssessment||!!document.querySelector('#analyze-form')?.analysis?.data?.compilation?.rules?.length
 })
});
dashboard.sync(signedIn);
}
// Only a localized action message is propagated; never broadcast private profile data.
function paintNextEmpty(){const actions=document.querySelector('#next-actions');if(!actions)return;const t=journeyCopy[state.language];actions.innerHTML=`<p class="empty-note">${esc(t.nextEmpty)} <a href="#assistant">${esc(t.nextEmptyCta)}</a></p>`;}
document.addEventListener('bursyar:local-next',event=>{
 hasLocalAssessment=typeof event.detail==='string'&&!!event.detail;
 dashboard?.update();
 const actions=document.querySelector('#next-actions');
 if(!actions)return;
 actions.replaceChildren();
 if(typeof event.detail==='string'&&event.detail){
  const p=document.createElement('p');p.textContent=event.detail;actions.append(p);
 }else{
  paintNextEmpty();
 }
});
document.addEventListener('bursyar:compilation',event=>{dashboard?.update();mountEligibility(document.querySelector('#eligibility-mount'),state.language,event.detail);queueMicrotask(()=>{const active=!!event.detail;document.querySelector('#requirements-step').hidden=!active&&document.querySelector('#analysis-result').hidden;if(!active)paintNextEmpty();if(active){const result=document.querySelector('#analysis-result');const fields=result.querySelector('fieldset'),guidance=result.querySelector('#barrier-guidance');if(fields)document.querySelector('#next-actions').replaceChildren(fields,guidance);}});});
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
 if(!id||id.startsWith('dashboard'))return;
 const target=document.getElementById(id);
 if(!target)return;
 // Open an enclosing disclosure, or the single disclosure a mount point wraps
 // (for example #eligibility-mount → #eligibility-example). Never open
 // unrelated disclosures that merely sit inside a large container.
 const holders=[target.closest('details')];
 if(target.children.length===1&&target.firstElementChild.tagName==='DETAILS')holders.push(target.firstElementChild);
 for(const details of holders)if(details)details.open=true;
}
window.addEventListener('hashchange',()=>{revealHashTarget();dashboard?.sync(signedIn,true);});
// Re-selecting a link whose hash is already current fires no hashchange, so the
// same target must still open its disclosure instead of silently doing nothing.
document.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="#"]');if(!link)return;const href=link.getAttribute('href');if(!href||href.length<2)return;queueMicrotask(()=>{if(location.hash===href)revealHashTarget();});});
render();
revealHashTarget();
onAuthChange(user=>{
 const wasSignedIn=signedIn;
 signedIn=!!user;
 if(wasSignedIn&&user?.uid!==signedInUid)document.dispatchEvent(new Event('bursyar:identity'));
 signedInUid=user?.uid;
 // Signing in must not throw away the work in progress: only send the user to
 // the dashboard from the landing page, not from a section they are using.
 if(signedIn&&!wasSignedIn&&(!location.hash||location.hash==='#top'))location.hash='#dashboard';
 if(!signedIn&&wasSignedIn&&isDashboardRoute(location.hash))history.replaceState(null,'','#top');
 dashboard.sync(signedIn,true);
}).catch(()=>{});
