import {apiCredentials} from './api-credentials.js';
import {getInferenceToken} from './auth.js';
import {mountSignInAction} from './sign-in-action.js';
import {assessBarriers,barrierText} from './pathfinder.js';
import {planGaps,actionText} from './gap-actions.js';
import {buildAssessmentPlan,requirementState} from './assessment-plan.js';
import {savePlan} from './plan-store.js';
import {awaitAccount} from './account-scope.js';
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const localWorkflowCopy={
 en:{title:'Assessment without an AI provider',note:'Use reviewed scholarship criteria and your saved profile. Unknown evidence stays unknown. This is not an award or issuer authentication.',student:'Student scope ID (guardian grant required; leave empty for yourself)',refresh:'Load reviewed scholarships',program:'Reviewed scholarship',degree:'Highest degree',unknown:'Unknown',bachelor:'Bachelor',master:'Master',doctorate:'Doctorate',secondary:'Secondary',consent:'I confirm this degree and consent to private local storage.',consentRequired:'Tick the consent box before saving this degree.',save:'Save degree in this scope',evaluate:'Assess saved profile',empty:'No current reviewed scholarships are available.',error:'Unavailable. Sign in and check the reviewed catalog or guardian grant.',saved:'Degree saved in the selected scope.',met:'Meets reviewed requirements only',not_met:'A reviewed requirement is not met',unknownResult:'Missing, conflicting or unsupported evidence',nextMet:'Next: verify current policy and submit documents through the institution’s official channel.',nextNotMet:'Next: inspect the cited condition and ask the institution whether an official exception or accepted alternative exists.',nextUnknown:'Next: obtain missing documents or ask admissions to clarify the cited requirement. Unknown is not a rejection.',official:'Open source for independent verification',sourceNote:'Source was reviewed for this local rule set; confirm its current conditions directly with the institution.'},
 fa:{title:'ارزیابی بدون ارائه‌دهندهٔ هوش مصنوعی',note:'از شرایط بازبینی‌شدهٔ بورسیه و پروفایل ذخیره‌شده استفاده کنید. شواهد نامعلوم، نامعلوم می‌مانند. این ارزیابی اعطای بورسیه یا تأیید صادرکننده نیست.',student:'شناسهٔ دانش‌آموز (نیازمند مجوز سرپرست؛ برای خودتان خالی بگذارید)',refresh:'بارگذاری بورسیه‌های بازبینی‌شده',program:'بورسیهٔ بازبینی‌شده',degree:'بالاترین مدرک',unknown:'نامعلوم',bachelor:'لیسانس',master:'ماستری',doctorate:'دوکتورا',secondary:'مکتب',consent:'این مدرک را تأیید می‌کنم و با ذخیرهٔ خصوصی محلی موافقم.',consentRequired:'پیش از ذخیرهٔ این مدرک، کادر رضایت را علامت بزنید.',save:'ذخیرهٔ مدرک در این پروفایل',evaluate:'ارزیابی پروفایل ذخیره‌شده',empty:'بورسیهٔ بازبینی‌شدهٔ معتبر در دسترس نیست.',error:'در دسترس نیست. ورود، فهرست بازبینی‌شده یا مجوز سرپرست را بررسی کنید.',saved:'مدرک در پروفایل انتخاب‌شده ذخیره شد.',met:'فقط شرایط بازبینی‌شده برآورده شده‌اند',not_met:'یک شرط بازبینی‌شده برآورده نشده است',unknownResult:'شواهد مفقود، متناقض یا پشتیبانی‌نشده',nextMet:'گام بعدی: شرایط روز را بررسی کنید و اسناد را فقط از مسیر رسمی مؤسسه ارسال کنید.',nextNotMet:'گام بعدی: شرط مستند را بررسی کنید و دربارهٔ استثنا یا راه جایگزین مورد تأیید از مؤسسه بپرسید.',nextUnknown:'گام بعدی: سند مفقود را تهیه کنید یا دربارهٔ شرط نامشخص از بخش پذیرش بپرسید. نتیجهٔ نامشخص به معنی رد شدن نیست.',official:'باز کردن منبع برای بررسی مستقل',sourceNote:'این منبع برای قواعد محلی بازبینی شده است؛ شرایط روز آن را مستقیماً از مؤسسه تأیید کنید.'},
 ps:{title:'له هوښیار ماډل پرته ارزونه',note:'د بورس بیاکتل شوي شرایط او ساتل شوی پروفایل وکاروئ. نامعلوم شواهد نامعلوم پاتې کېږي. دا د بورس ورکول یا د صادرونکي تایید نه دی.',student:'د زده کوونکي پېژند (د سرپرست اجازه غواړي؛ د ځان لپاره تش پرېږدئ)',refresh:'بیاکتل شوي بورسونه راوړئ',program:'بیاکتل شوی بورس',degree:'لوړ تحصیلي سند',unknown:'نامعلوم',bachelor:'لېسانس',master:'ماسټري',doctorate:'دوکتورا',secondary:'ثانوي',consent:'دا سند منم او شخصي محلي ساتنې ته اجازه ورکوم.',consentRequired:'د دې سند ساتلو مخکې د رضایت چوکاټ وټاکئ.',save:'په دې پروفایل کې سند وساتئ',evaluate:'ساتل شوی پروفایل وارزوئ',empty:'اوس مهال د بیاکتنې معتبر بورس نشته.',error:'نه شته. ننوتل، بیاکتل شوی لړ یا د سرپرست اجازه وګورئ.',saved:'سند په ټاکلي پروفایل کې وساتل شو.',met:'یوازې بیاکتل شوي شرایط پوره دي',not_met:'یو بیاکتل شوی شرط نه دی پوره',unknownResult:'ورک، متضاد یا نه ملاتړ شوي شواهد',nextMet:'بل ګام: تازه رسمي شرطونه وګورئ او اسناد یوازې د ادارې رسمي لارې وسپارئ.',nextNotMet:'بل ګام: یاد شوی شرط وڅېړئ او د رسمي استثنا یا منل شوې بدیلې لارې پوښتنه وکړئ.',nextUnknown:'بل ګام: ورک سند برابر کړئ یا له ادارې د نامعلوم شرط وضاحت وغواړئ. نامعلومه پایله رد نه دی.',official:'د خپلواکې کتنې لپاره سرچینه پرانیزئ',sourceNote:'دا سرچینه د محلي قواعدو لپاره بیاکتل شوې؛ تازه شرطونه له ادارې سره تایید کړئ.'}
};
const handlers=new WeakMap();
const evidenceCopy={
 en:{heading:'Evidence Support',source:'Official requirement',student:'Student evidence',studentNote:'The individual facts used are not included in this response. Review your saved profile.',checked:'Source reviewed',scope:'Not assessed: document authenticity, admission decisions, and requirements outside the reviewed list.',states:{match:'Match',notMet:'Not Met',needDocument:'Need Document',needsReview:'Needs Review',askProvider:'Ask Provider',notAssessed:'Not Assessed'}},
 fa:{heading:'پشتیبانی شواهد',source:'شرط رسمی',student:'شواهد دانشجو',studentNote:'جزئیات اطلاعات استفاده‌شده در این پاسخ موجود نیست. پروفایل ذخیره‌شده را بررسی کنید.',checked:'بازبینی منبع',scope:'ارزیابی نشده: اصالت اسناد، تصمیم پذیرش و شرایط خارج از فهرست بازبینی‌شده.',states:{match:'مطابقت',notMet:'برآورده نشده',needDocument:'نیاز به سند',needsReview:'نیاز به بررسی',askProvider:'پرسش از مؤسسه',notAssessed:'ارزیابی نشده'}},
 ps:{heading:'د شواهدو ملاتړ',source:'رسمي شرط',student:'د زده کوونکي شواهد',studentNote:'کارول شوي جلا معلومات په دې ځواب کې نشته. خپل ساتل شوی پروفایل وګورئ.',checked:'سرچینه کتل شوې',scope:'نه دي ارزول شوي: د اسنادو اصالت، د منلو پرېکړې او له بیاکتل شوي لړ بهر شرطونه.',states:{match:'سمون',notMet:'نه دی پوره',needDocument:'سند ته اړتیا',needsReview:'بیاکتنې ته اړتیا',askProvider:'له ادارې پوښتنه',notAssessed:'نه دی ارزول شوی'}}
};
export function evidenceState(result){
 return {match:'match',not_met:'notMet',need_document:'needDocument',needs_review:'needsReview',ask_provider:'askProvider',not_assessed:'notAssessed'}[requirementState(result)];
}
// Device-only plan storage. A blocked partition must not break the assessment.
const deviceStorage=()=>{try{return localStorage;}catch{return null;}};
export function mountLocalWorkflow(root,language='en'){
 handlers.get(root)?.();const t=localWorkflowCopy[language]??localWorkflowCopy.en;root.replaceChildren();
 const add=(tag,text,parent=root)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;};
 const panel=add('details');panel.className='local-workflow section';add('summary',t.title,panel);add('p',t.note,panel);
 const form=add('form',null,panel);form.id='local-assessment';
 const label=(text,tag,id)=>{const l=add('label',text,form);l.htmlFor=id;const input=add(tag,null,form);input.id=id;return input;};
 const scope=label(t.student,'input','local-scope');scope.maxLength=80;scope.pattern='[a-zA-Z0-9_-]{1,80}';scope.autocomplete='off';
 const degree=label(t.degree,'select','local-degree');for(const value of ['', 'secondary','bachelor','master','doctorate']){const o=add('option',t[value||'unknown'],degree);o.value=value;}
 const consentLabel=add('label','',form);consentLabel.className='consent-field';const consent=add('input',null,consentLabel);consent.id='local-consent';consent.type='checkbox';consentLabel.append(t.consent);
 const save=add('button',t.save,form);save.type='button';
 const refresh=add('button',t.refresh,form);refresh.type='button';
 const select=label(t.program,'select','local-program');select.required=true;
 const submit=add('button',t.evaluate,form);submit.type='submit';submit.disabled=true;
 const status=add('p',null,panel);status.id='local-status';status.setAttribute('role','status');
 const sourceInfo=add('div',null,panel);sourceInfo.id='local-source-info';const output=add('div',null,panel);let epoch=0,sourceMap=new Map(),titleMap=new Map();
 const clear=()=>{epoch++;for(const e of form.elements)e.disabled=false;scope.value='';degree.value='';consent.checked=false;consent.removeAttribute('aria-invalid');select.replaceChildren();const placeholder=add('option',t.empty,select);placeholder.value='';submit.disabled=true;status.textContent='';sourceInfo.replaceChildren();output.replaceChildren();sourceMap=new Map();titleMap=new Map();};
 const publish=message=>document.dispatchEvent(new CustomEvent('bursyar:local-next',{detail:message}));
 // Identity changes remount the panel so a stale sign-in prompt or a previous
 // account's form state is never reused.
 const identity=()=>{clear();publish(null);if(root.isConnected)mountLocalWorkflow(root,document.documentElement.lang);};document.addEventListener('bursyar:identity',identity);
 degree.addEventListener('change',()=>{output.replaceChildren();status.textContent='';publish(null);});
 // Re-rendered panels discard their handler before another identity event.
 const cleanup=()=>document.removeEventListener('bursyar:identity',identity);handlers.set(root,cleanup);
 scope.addEventListener('input',()=>{epoch++;select.replaceChildren();submit.disabled=true;output.replaceChildren();sourceInfo.replaceChildren();status.textContent='';consent.checked=false;publish(null);});
 async function api(path,method='GET',body){const started=epoch;const scopeId=scope.value;const token=await getInferenceToken();if(started!==epoch)throw Error();const response=await fetch('/api'+(scopeId?'/family/'+encodeURIComponent(scopeId):'')+path,{method,credentials:apiCredentials(),headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});if(!response.ok||started!==epoch)throw Error();const data=await response.json();if(started!==epoch)throw Error();return data;}
 async function busy(action){const started=epoch;for(const e of form.elements)e.disabled=true;try{await action();}catch{if(started===epoch)status.textContent=t.error;}finally{if(started===epoch){for(const e of form.elements)e.disabled=false;submit.disabled=!select.value;}}}
 save.addEventListener('click',()=>{if(!scope.reportValidity())return;if(!consent.checked){consent.setAttribute('aria-invalid','true');status.textContent=t.consentRequired;consent.focus();return;}consent.removeAttribute('aria-invalid');busy(async()=>{await api('/profile','PUT',{consent:true,values:{degree:degree.value||null}});output.replaceChildren();publish(null);status.textContent=t.saved;});});
 refresh.addEventListener('click',()=>{if(!scope.reportValidity())return;busy(async()=>{const data=await api('/scholarships');select.replaceChildren();for(const p of data.scholarships){const o=add('option',p.id,select);o.value=p.id;}sourceMap=new Map(data.scholarships.map(p=>[p.id,p.sourceUrl]));titleMap=new Map(data.scholarships.map(p=>[p.id,p.title??null]));const showSource=()=>{sourceInfo.replaceChildren();const raw=sourceMap.get(select.value);if(!raw)return;let parsed;try{parsed=new URL(raw);}catch{return;}if(parsed.protocol!=='https:'||parsed.username||parsed.password)return;const a=add('a',t.official,sourceInfo);a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer';a.dir='auto';add('p',t.sourceNote,sourceInfo);};select.onchange=()=>{output.replaceChildren();status.textContent='';showSource();publish(null);};showSource();output.replaceChildren();publish(null);status.textContent=data.scholarships.length?'':t.empty;});});
 getInferenceToken().then(()=>{},()=>{
  if(!panel.isConnected)return;
  panel.insertBefore(mountSignInAction(language),form);
 });
 form.addEventListener('submit',event=>{event.preventDefault();busy(async()=>{const result=await api('/evaluate','POST',{scholarshipId:select.value});
  // A self-scoped assessment becomes a durable plan on this device. Guardian
  // scope is another person's data, so it is displayed but never stored here.
  if(!scope.value){
   try{
    const owner=await awaitAccount(1000);
    const plan=buildAssessmentPlan({scholarshipId:select.value,title:titleMap.get(select.value)??null,sourceUrl:sourceMap.get(select.value)??null,sourceDigest:result.results?.[0]?.source?.digest??null,results:result.results,summary:result.summary,coverage:result.coverage,evaluatedAt:new Date().toISOString()});
    if(owner&&plan)savePlan(deviceStorage(),owner,plan);
   }catch{/* storage is optional; the assessment still renders */}
   document.dispatchEvent(new Event('bursyar:plan'));
  }
  const barriers=assessBarriers(result.results);const gaps=new Map(planGaps(result).map(g=>[g.requirementId,g]));const actions=actionText[language]??actionText.en;const evidence=evidenceCopy[language]??evidenceCopy.en;output.replaceChildren();status.textContent=t[result.summary==='unknown'?'unknownResult':result.summary];
  add('h3',evidence.heading,output);if(result.sourceReview?.reviewedAt){const reviewed=add('p',`${evidence.checked}: ${result.sourceReview.reviewedAt.slice(0,10)}`,output);reviewed.className='local-evidence-meta';}
  for(const r of result.results){const card=add('article',null,output);card.className='local-evidence-item';const heading=add('h4',`${r.requirementId}: ${evidence.states[evidenceState(r)]}`,card);heading.dir='auto';add('strong',evidence.source,card);const quote=add('blockquote',r.source?.excerpt,card);quote.dir='auto';add('strong',evidence.student,card);add('p',evidence.studentNote,card);const barrier=barriers.find(b=>b.requirementId===r.requirementId);if(barrier){const text=barrierText(barrier,language);const item=add('p',`${text.status} — ${text.action}`,card);item.dir='auto';item.dataset.requirement=r.requirementId;}const gap=gaps.get(r.requirementId);if(gap&&actions[gap.action]){const item=add('p',actions[gap.action],card);item.dir='auto';}}add('p',evidence.scope,output);const next=add('p',t[result.summary==='met'?'nextMet':result.summary==='not_met'?'nextNotMet':'nextUnknown'],output);next.setAttribute('role','note');publish(next.textContent);});});
}
