import {apiCredentials} from './api-credentials.js';
import {mountPuterQuestion} from './puter-question.js';
import {recoveryCopy} from './recovery-copy.js';
import {journeyCopy} from './journey-copy.js';
import {mountSourcePreview} from './source-preview.js';
import {CLIENT_ANALYSIS_TIMEOUT_MS} from '../engine/provider-config.js';
import {getInferenceToken} from './auth.js';
import {mountAiConsent} from './ai-consent.js';
import {findBarriers,barrierText,barrierLabels} from './pathfinder.js';
import {analysisFailureCopy,classifyAnalysisFailure} from './analysis-errors.js';
import {localizedNumber, localizedNumberFormat} from './localized-number.js';
import {waitForServer} from './server-wake.js';
import {rateLimitText} from './rate-limit-copy.js';
if(!globalThis.__bursyarAccountDismiss){globalThis.__bursyarAccountDismiss=true;
 // The site header and the dashboard each render a details.account; dismiss
 // whichever one is actually visible instead of only the hidden site header.
 const accountMenus=()=>[...document.querySelectorAll('details.account')].filter(details=>details.getClientRects().length>0);
 document.addEventListener('click',event=>{for(const details of accountMenus())if(details.open&&!details.contains(event.target))details.open=false;});
 document.addEventListener('keydown',event=>{if(event.key!=='Escape')return;for(const details of accountMenus())if(details.open){details.open=false;details.querySelector('summary')?.focus();}});}
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const analyzerCopy={
 en:{source:'Official source URL',login:'Sign in with Google (approved demo accounts)',logout:'Sign out',signedIn:'Signed in. Demo approval is checked by the server.',signedOut:'Signed out',authError:'Sign-in unavailable. Check Firebase configuration and the enabled Google provider.',loading:'Analyzing the source…',review:'AI interpretation and translations — not human reviewed. Verify every requirement.',scopeTitle:'Assessment scope',scopeNote:'This source review extracts candidate requirements. It does not evaluate your profile or verify the source or documents. Requirement statuses are available only when supported by reviewed criteria and profile evidence; otherwise they remain unknown.',scopeNotAssessed:'Eligibility: not assessed by source review',scopeResults:'Review requirement assessment',scopeProfile:'Review profile and documents',deadline:'Deadline',unknown:'Unknown; verify with the institution.',funding:'Funding evidence',uncertainties:'Uncertainties',provenance:'Source and review status',unreviewed:'Not human reviewed',analyzed:'Analysis time',digest:'Source SHA-256',barriers:'Optional document availability (stays in this page)',transcripts:'Academic documents',language_test:'Language test',travel_document:'Travel document',skip:'Unknown / skip',available:'Available',unavailable:'Unavailable',error:'Analysis unavailable. No verified result was returned.',unauthorized:'Sign in with an approved demo account.',quota:'Quota or concurrency limit reached. Try later or contact the demo administrator.',gateway:'The analysis service is unavailable. Check the server configuration.',offline:'Open deterministic assessment (no AI provider)'},
 fa:{source:'نشانی منبع رسمی',login:'ورود با گوگل (حساب‌های تأییدشدهٔ دمو)',logout:'خروج',signedIn:'وارد شدید. مجوز دمو در سرور بررسی می‌شود.',signedOut:'خارج شدید',authError:'ورود ممکن نیست. تنظیمات فایربیس و فعال بودن گوگل را بررسی کنید.',loading:'در حال بررسی منبع…',review:'برداشت و ترجمهٔ هوش مصنوعی — بازبینی انسانی نشده است. هر شرط را تأیید کنید.',scopeTitle:'دامنهٔ ارزیابی',scopeNote:'این بررسی منبع، شرایط احتمالی را استخراج می‌کند؛ پروفایل شما را ارزیابی نمی‌کند و منبع یا مدارک را تأیید نمی‌کند. وضعیت شرایط فقط در صورت پشتیبانی شواهد پروفایل و معیارهای بازبینی‌شده نمایش داده می‌شود؛ در غیر این صورت نامشخص می‌ماند.',scopeNotAssessed:'شایستگی: در بررسی منبع ارزیابی نشده است',scopeResults:'بررسی ارزیابی شرایط',scopeProfile:'بازبینی پروفایل و مدارک',deadline:'مهلت',unknown:'نامشخص؛ از مؤسسه تأیید بگیرید.',funding:'شواهد حمایت مالی',uncertainties:'موارد نامشخص',provenance:'منبع و وضعیت بازبینی',unreviewed:'بازبینی انسانی نشده است',analyzed:'زمان بررسی',digest:'شناسهٔ SHA-256 منبع',barriers:'دسترسی اختیاری به اسناد (فقط در این صفحه)',transcripts:'اسناد تحصیلی',language_test:'آزمون زبان',travel_document:'سند سفر',skip:'نامشخص / رد کردن',available:'موجود',unavailable:'موجود نیست',error:'بررسی در دسترس نیست. نتیجهٔ تأییدشده‌ای دریافت نشد.',unauthorized:'با حساب تأییدشدهٔ دمو وارد شوید.',quota:'محدودیت استفاده یا درخواست هم‌زمان تکمیل شده است. بعداً تلاش کنید یا با مدیر دمو تماس بگیرید.',gateway:'خدمت بررسی در دسترس نیست. تنظیمات سرور را بررسی کنید.',offline:'باز کردن ارزیابی مبتنی بر قواعد (بدون هوش مصنوعی)'},
 ps:{source:'د رسمي سرچینې پته',login:'د ګوګل له لارې ننوتل (د ډیمو تایید شوي حسابونه)',logout:'وتل',signedIn:'ننوتل بشپړ شول. د ډیمو اجازه په سرور کې کتل کېږي.',signedOut:'ووتل',authError:'ننوتل ممکن نه دي. د فایربیس تنظیم او د ګوګل فعالول وګورئ.',loading:'سرچینه څېړل کېږي…',review:'د مصنوعي ځیرکتیا تفسیر او ژباړې — انساني بیاکتنه نه ده شوې. هر شرط تایید کړئ.',scopeTitle:'د ارزونې ساحه',scopeNote:'دا سرچینه‌کتنه احتمالي شرطونه راوباسي؛ ستاسې پروفایل نه ارزوي او سرچینه یا اسناد نه تاییدوي. د شرطونو حالت یوازې د بیاکتل شوو معیارونو او پروفایل شواهدو پر بنسټ ښودل کېږي؛ که نه، نامعلوم پاتې کېږي.',scopeNotAssessed:'وړتوب: د سرچینې په کتنه کې نه دی ارزول شوی',scopeResults:'د شرطونو ارزونه وګورئ',scopeProfile:'پروفایل او اسناد بیا وګورئ',deadline:'وروستۍ نېټه',unknown:'نامعلوم؛ له ادارې یې تایید کړئ.',funding:'د مالي ملاتړ شواهد',uncertainties:'نامعلوم موارد',provenance:'سرچینه او د بیاکتنې حالت',unreviewed:'انساني بیاکتنه نه ده شوې',analyzed:'د څېړنې وخت',digest:'د سرچینې SHA-256 پېژند',barriers:'اسنادو ته اختیاري لاسرسی (یوازې په دې پاڼه کې)',transcripts:'تحصیلي اسناد',language_test:'د ژبې ازموینه',travel_document:'د سفر سند',skip:'نامعلوم / پرېښودل',available:'شته',unavailable:'نشته',error:'څېړنه شتون نه لري. تایید شوې پایله ترلاسه نه شوه.',unauthorized:'د ډیمو له تایید شوي حساب سره ننوځئ.',quota:'د کارونې یا هم‌مهاله غوښتنو حد پوره شوی. وروسته هڅه وکړئ یا د ډیمو له مدیر سره اړیکه ونیسئ.',gateway:'د څېړنې خدمت شتون نه لري. د سرور تنظیم وګورئ.',offline:'له ځیرک ماډل پرته د قواعدو ارزونه پرانیزئ'}
};

export const analyzerCoverage={en:'Source authenticity, completeness, interpretation and translations require human verification. Missing fields are unknown. Compact AI output covers at most four selected requirements and two funding excerpts; inspect the retained source for other conditions.',fa:'اعتبار منبع، کامل بودن، برداشت و ترجمه‌ها نیاز به بررسی انسانی دارند. اطلاعات غایب نامشخص است. خروجی محدود هوش مصنوعی حداکثر چهار شرط و دو نقل‌قول مالی دارد؛ سایر شرایط را در منبع حفظ‌شده بررسی کنید.',ps:'د سرچینې اعتبار، بشپړتیا، تفسیر او ژباړې انساني کتنې ته اړتیا لري. ورک معلومات نامعلوم دي. لنډ ځیرک ځواب تر څلورو شرطونو او دوو مالي نقلونو پورې لري؛ نور شرطونه په ساتل شوې سرچینه کې وګورئ.'};
export const analyzerNoCriteria={en:'No requirements were identified. Eligibility is unknown; review the official source and add the missing requirements.',fa:'هیچ شرطی شناسایی نشد. واجد شرایط بودن نامشخص است؛ منبع رسمی را بررسی و شرایط مفقود را اضافه کنید.',ps:'هیڅ شرط ونه پېژندل شو. وړتوب نامعلوم دی؛ رسمي سرچینه وګورئ او ورک شرطونه زیات کړئ.'};
export const analyzerInventoryLabels={
 en:{title:'Full source and retained conditions',note:'All submitted source text is retained. Tags are unreviewed navigation aids. Compact AI selections are not complete eligibility coverage.',mandatory:'Mandatory candidate',exclusion:'Exclusion',preference:'Selection preference',deadline:'Course deadline',funding:'Funding',unknown:'Needs review'},
 fa:{title:'منبع کامل و شرایط حفظ‌شده',note:'تمام متن ارسالی حفظ شده است. برچسب‌ها راهنمای بازبینی‌نشده‌اند؛ انتخاب محدود هوش مصنوعی پوشش کامل شرایط نیست.',mandatory:'شرط احتمالی الزامی',exclusion:'محرومیت',preference:'معیار ترجیحی',deadline:'مهلت دوره',funding:'حمایت مالی',unknown:'نیاز به بررسی'},
 ps:{title:'بشپړه سرچینه او ساتل شوي شرطونه',note:'ټول لېږل شوی متن ساتل شوی. نښې د لارښوونې لپاره دي، نه دي بیاکتل شوې؛ د ځیرکتیا ټاکنې بشپړ شرایط نه دي.',mandatory:'احتمالي لازمي شرط',exclusion:'محرومیت',preference:'د ټاکنې ترجیح',deadline:'د دورې مهلت',funding:'مالي ملاتړ',unknown:'بیاکتنې ته اړتیا'}};
export const analyzerOxfordNotice={
 en:{policy:'Scholarship eligibility and course admission are separate. Confirm the course deadline and its actual English-test policy; do not book a test solely from this scholarship analysis.',link:'Official Oxford English-language guidance'},
 fa:{policy:'شرایط بورسیه و پذیرش دوره جدا هستند. مهلت دوره و سیاست واقعی آزمون زبان را بررسی کنید؛ فقط بر اساس این تحلیل آزمون رزرو نکنید.',link:'راهنمای رسمی زبان آکسفورد'},
 ps:{policy:'د بورس وړتوب او د دورې منل جلا دي. د دورې مهلت او د ژبې واقعي تګلاره وګورئ؛ یوازې له دې تحلیل څخه ازموینه مه رزروئ.',link:'د اکسفورډ رسمي ژبنی لارښود'}};
export function mountAnalyzer(form,language,esc,initial={}){
 const coverage=analyzerCoverage[language];
 const t=analyzerCopy[language]||analyzerCopy.en,result=form.querySelector('#analysis-result')??form.closest('.assistant')?.querySelector('#analysis-result'),submit=form.querySelector('button[type="submit"]');
 let controller;form.barrierAnswers=initial.barrierAnswers??{};
 const source=document.createElement('label');source.textContent=t.source;
 const url=document.createElement('input');url.type='url';url.required=true;url.name='sourceUrl';url.id='source-url';url.placeholder='https://';url.value=initial.sourceUrl||'';url.dir='ltr';source.append(url);
 const textarea=form.querySelector('textarea');textarea.value=initial.text||'';
 // The account control lives once, in the header (see renderAccountControls in
 // main.js); the analyzer used to append a second login/logout pair to the same
 // container, which duplicated the menu entry and split its feedback.
 form.querySelector('#source-entry').append(source);
 const approved=mountSourcePreview(form,url,textarea,submit,language,initial);
 // The source preview keeps a document-level identity listener; release it
 // when the shell replaces this form on the next render.
 // Read/fetch the public source first. AI consent remains before the analysis
 // submit control in DOM order; the server still decides whether it is offered.
 const aiConsent=mountAiConsent(form.querySelector('#analysis-consent'),language);
 form.__cleanup=()=>{controller?.abort();form.__sourceCleanup?.();aiConsent.cleanup();};
 // Standalone opt-in Puter Q&A; never receives form, source text, identity or documents.
 // The optional Puter assistant loads a third-party script that the deployed
 // Content-Security-Policy does not allow, so it is offered only on a build that
 // turns it on together with a matching policy. Otherwise every attempt failed.
 if(import.meta.env?.VITE_PUTER_ENABLED==='true')mountPuterQuestion(form.parentElement??form,language);
 form.addEventListener('bursyar:sourcechanged',()=>{controller?.abort();form.barrierAnswers={};form.analysis=undefined;form.querySelector('#requirements-step').hidden=true;result.replaceChildren();result.hidden=true;delete result.dataset.state;document.dispatchEvent(new CustomEvent('bursyar:compilation',{detail:null}));});

 function renderAnalysis(a,submittedSource){
  form.analysis={data:a,url:submittedSource.href};result.hidden=false;result.dataset.state='result';form.querySelector('#requirements-step').hidden=false;
   document.dispatchEvent(new CustomEvent('bursyar:compilation',{detail:a.compilation??null}));
   const origin=document.createElement('p');origin.className='source-origin';origin.textContent=a.sourceProvenance?.kind==='server_fetched'?recoveryCopy[language].server:recoveryCopy[language].supplied;
   const evidence=items=>items.length?`<ul>${items.map(x=>`<li dir="auto">${esc(x)}</li>`).join('')}</ul>`:`<p>${esc(t.unknown)}</p>`;
   const hasAssessmentRules=Array.isArray(a.compilation?.rules)&&a.compilation.rules.length>0;
   const assessmentHref=hasAssessmentRules?'#eligibility-mount':'#/prepare';
   const assessmentAction=hasAssessmentRules?t.scopeResults:t.scopeProfile;
  result.innerHTML=`<section class="analysis-scope" aria-labelledby="analysis-scope-title"><div class="analysis-scope-head"><span aria-hidden="true">?</span><h3 id="analysis-scope-title">${esc(t.scopeTitle)}</h3></div><p>${esc(t.scopeNote)}</p><p class="analysis-scope-status" data-status="unknown">${esc(t.scopeNotAssessed)}</p><a href="${assessmentHref}">${esc(assessmentAction)} <span aria-hidden="true">↗</span></a></section><p class="review-note">${esc(t.review)}</p><details><summary>${esc(t.provenance)}</summary><p><a href="${esc(submittedSource.href)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(submittedSource.href)}</a></p><p>${esc(t.unreviewed)}</p><p>${esc(t.analyzed)}: <bdi>${esc(a.analyzedAt)}</bdi></p><p class="source-digest">${esc(t.digest)}: <bdi>${esc(a.sourceDigest)}</bdi></p></details>${a.criteria.map(c=>`<article class="criterion v0-assessment-criterion" data-status="unknown"><div class="v0-assessment-criterion-head"><h3 lang="en" dir="ltr">${esc(c.en)}</h3><span data-status="unknown">${esc(t.scopeNotAssessed)}</span></div><details><summary>${esc(journeyCopy[language].facts)}</summary><blockquote dir="auto">${esc(c.excerpt)}</blockquote></details>${language!=='en'?`<p lang="${language}" dir="rtl">${esc(c[language])}</p>`:''}</article>`).join('')}<section class="v0-assessment-evidence"><h3>${esc(t.deadline)}</h3><p dir="auto">${esc(a.deadline??t.unknown)}</p><h3>${esc(t.funding)}</h3>${evidence(a.funding)}<h3>${esc(t.uncertainties)}</h3>${evidence(a.uncertainties.map(x=>x.startsWith('Source authenticity, completeness, interpretation and translations require human verification.')?coverage:x))}</section>`;
  result.prepend(origin);
  if(!a.criteria.length){const empty=document.createElement('p');empty.className='analysis-no-criteria';empty.dataset.status='unknown';empty.textContent=analyzerNoCriteria[language]??analyzerNoCriteria.en;result.querySelector('.analysis-scope').append(empty);}
   if(a.compilation?.inventory){
    const labels=analyzerInventoryLabels[language];
    const details=document.createElement('details');details.className='source-inventory';
    details.innerHTML=`<summary>${esc(labels.title)} · ${localizedNumber(language,a.compilation.inventory.items.length)}</summary><p>${esc(labels.note)}</p><ol>${a.compilation.inventory.items.map(item=>`<li><bdi dir="ltr">${esc(item.id)}</bdi> · ${item.tags.map(tag=>esc(labels[tag]??labels.unknown)).join(' · ')}<blockquote dir="auto">${esc(item.excerpt)}</blockquote></li>`).join('')}</ol>`;
    result.append(details);
   }
   if(submittedSource.href==='https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants'){
    const p=document.createElement('p');p.textContent=analyzerOxfordNotice[language].policy;const link=document.createElement('a');link.href='https://www.ox.ac.uk/admissions/graduate/application-guide/qualifications-experience-languages-funding/english-language-proficiency';link.textContent=analyzerOxfordNotice[language].link;link.target='_blank';link.rel='noopener noreferrer';p.append(document.createElement('br'),link);result.append(p);
   }
   const fields=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent=t.barriers;fields.append(legend);
   const answers=form.barrierAnswers,guidance=document.createElement('div');guidance.setAttribute('aria-live','polite');guidance.id='barrier-guidance';
   const update=()=>{guidance.replaceChildren();const rows=findBarriers(a.criteria,answers);const labels=barrierLabels[language]||barrierLabels.en;const fmt=localizedNumberFormat(language);const mismatched=rows.filter(r=>r.status==='potential mismatch').length;const head=document.createElement('p');head.className='barrier-summary';head.textContent=`${fmt.format(mismatched)} × ${labels.mismatch} · ${fmt.format(rows.length-mismatched)} × ${labels.unknown}`;guidance.append(head);for(const r of rows){const p=document.createElement('p'),content=barrierText(r,language);p.textContent=`${content.status} — ${content.action}`;p.dataset.criterion=r.criterionId;p.dataset.status=r.status==='potential mismatch'?'mismatch':'unknown';guidance.append(p);}};
   for(const kind of ['transcripts','language_test','travel_document']){const label=document.createElement('label');label.textContent=t[kind];const select=document.createElement('select');select.name=kind;for(const [value,key]of [['unknown','skip'],['available','available'],['unavailable','unavailable']]){const option=document.createElement('option');option.value=value;option.textContent=t[key];select.append(option);}select.value=answers[kind]??'unknown';select.addEventListener('change',()=>{answers[kind]=select.value;update();});label.append(select);fields.append(label);}
   result.append(fields,guidance);update();
 }
 if(initial.analysis)renderAnalysis(initial.analysis.data,new URL(initial.analysis.url));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!approved())return;form.analysis=undefined;document.dispatchEvent(new CustomEvent('bursyar:compilation',{detail:null}));controller?.abort();const current=controller=new AbortController();
  form.querySelector('#requirements-step').hidden=false;result.hidden=false;result.dataset.state='loading';result.textContent=t.loading;form.setAttribute('aria-busy','true');submit.disabled=true;
  let response=null;
  try{
   const token=await getInferenceToken().catch(()=>{throw Object.assign(Error(),{status:401});});
   const submittedSource=new URL(url.value);if(submittedSource.protocol!=='https:'||submittedSource.username||submittedSource.password)throw Error();
   // The API host sleeps when idle. A reading sent while it starts never
   // reaches BursYar, and a reading is never sent twice, so wait for the free
   // health check to answer first and then send the reading once.
   const wake=await waitForServer({credentials:apiCredentials(),signal:current.signal,onWaiting:()=>{if(!current.signal.aborted&&form.isConnected)result.textContent=(analysisFailureCopy[language]??analysisFailureCopy.en).starting;}});
   if(current.signal.aborted||!form.isConnected)return;
   if(!wake.awake)throw Object.assign(Error(),{wake:wake.kind});
   result.textContent=t.loading;
   try{response=await fetch('/api/analyze',{method:'POST',credentials:apiCredentials(),redirect:'manual',headers:{'content-type':'application/json',authorization:`Bearer ${token}`},body:JSON.stringify({text:textarea.value,sourceUrl:submittedSource.href,language,sourceApproved:true,...(form.sourceReceipt?{receipt:form.sourceReceipt,sourceApproved:true}:{})}),signal:AbortSignal.any([current.signal,AbortSignal.timeout(CLIENT_ANALYSIS_TIMEOUT_MS)])});}catch(fetchError){if(current.signal.aborted)throw fetchError;throw Object.assign(Error(),{transport:fetchError});}
   if(!response.ok||response.type==='opaqueredirect')throw Object.assign(Error(),{status:response.status,failed:true});
   if(!/application\/json/i.test(response.headers.get('content-type')??''))throw Object.assign(Error(),{failed:true});
   const a=await response.json();
   if(a.requiresHumanReview!==true||!Array.isArray(a.criteria)||!Array.isArray(a.funding)||!Array.isArray(a.uncertainties)||!a.criteria.every(c=>typeof c.excerpt==='string'&&typeof c.en==='string'&&typeof c[language]==='string'))throw Error();
   if(current.signal.aborted||!form.isConnected)return;
   renderAnalysis(a,submittedSource);
  }catch(error){if(!current.signal.aborted&&form.isConnected){
    const privacyNote={
     en:'Remove personal contact or identity details and try again.',
     fa:'اطلاعات شخصی تماس یا هویتی را حذف کنید و دوباره تلاش کنید.',
     ps:'د شخصي اړیکو یا پېژندنې معلومات لرې کړئ او بیا هڅه وکړئ.',
    };
    // A request that never left the browser (sign-in token, bad URL) keeps
    // its status; otherwise the response says why the reading failed.
    const failure=error.wake?{kind:error.wake,reference:error.wake==='waking'?'wake-timeout':'protection'}:error.failed?await classifyAnalysisFailure(response):error.transport?await classifyAnalysisFailure(null,error.transport):{kind:'legacy',reference:error.status?String(error.status):response?'response':'request'};
    if(current.signal.aborted||!form.isConnected)return;
    const copy=analysisFailureCopy[language]??analysisFailureCopy.en;
    result.dataset.state='error';result.dataset.failure=failure.kind;
    result.textContent=failure.kind==='rateLimited'?rateLimitText(language):failure.kind!=='legacy'?copy[failure.kind]:error.status===422?(privacyNote[language]??privacyNote.en):error.status===401?t.unauthorized:error.status===429?t.quota:error.status===503?t.gateway:t.error;
    const reference=document.createElement('small');reference.className='analysis-failure-reference';reference.dir='ltr';reference.textContent=`${copy.reference}: ${failure.reference}`;result.append(document.createElement('br'),reference);
    // No fabricated model result or automatic retry; the offline workflow uses a separate authenticated deterministic API.
    const fallback=document.createElement('button');fallback.type='button';fallback.textContent=t.offline;
    fallback.id='deterministic-fallback';fallback.addEventListener('click',()=>{
     // The workflow is lazy-loaded. Preserve the click when it has not mounted
     // yet, and re-open the panel if a late mount replaces an already-open one.
     const reveal=()=>{
      const panel=document.querySelector('.local-workflow');
      if(!panel)return false;
      panel.open=true;panel.scrollIntoView({block:'start'});panel.querySelector('summary')?.focus();
      return true;
     };
     if(reveal())return;
     document.dispatchEvent(new Event('bursyar:open-offline-workflow'));
     const mount=document.querySelector('#local-workflow-mount')??document.body;
     const observer=new MutationObserver(()=>{if(!reveal())return;observer.disconnect();clearTimeout(timeout);});
     observer.observe(mount,{childList:true,subtree:true});
     const timeout=setTimeout(()=>observer.disconnect(),8000);
     if(reveal()){observer.disconnect();clearTimeout(timeout);}
    });result.append(document.createElement('p'),fallback);
   }}
  finally{if(controller===current){submit.disabled=!approved();form.removeAttribute('aria-busy');}}
 });
}
