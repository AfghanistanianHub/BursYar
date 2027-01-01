import {apiCredentials} from './api-credentials.js';
import {getInferenceToken} from './auth.js';
import {mountSignInAction} from './sign-in-action.js';
import {assessBarriers,barrierText} from './pathfinder.js';
import {planGaps,actionText} from './gap-actions.js';
import {buildAssessmentPlan,requirementState} from './assessment-plan.js';
import {savePlan} from './plan-store.js';
import {awaitAccount} from './account-scope.js';
import {researchStatusText} from './research-status.js';
import {appendUkStudyVisaNotice} from './visa-guidance.js';
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const localWorkflowCopy={
 en:{title:'Assessment without an AI provider',note:'Use reviewed scholarship criteria and your saved profile. Unknown evidence stays unknown. This is not an award or issuer authentication.',student:'Student scope ID (needs a guardian grant; leave empty for yourself)',refresh:'Load reviewed scholarships',program:'Reviewed scholarship',degree:'Highest degree',unknown:'Unknown',bachelor:'Bachelor',master:'Master',doctorate:'Doctorate',secondary:'Secondary',consent:'I confirm this degree and agree to save it in my private profile.',consentRequired:'Tick the consent box before saving this degree.',save:'Save degree',evaluate:'Assess saved profile',empty:'No current reviewed scholarships are available.',error:'Unavailable. Sign in and check the reviewed catalog or guardian grant.',saved:'Degree saved in the selected profile.',met:'Meets reviewed requirements only',not_met:'A reviewed requirement is not met',unknownResult:'Missing, conflicting or unsupported evidence',nextMet:'Next: verify current policy and submit documents through the institution’s official channel.',nextNotMet:'Next: inspect the cited condition and ask the institution whether an official exception or accepted alternative exists.',nextUnknown:'Next: obtain missing documents or ask admissions to clarify the cited requirement. Unknown is not a rejection.',official:'Open source for independent verification',sourceNote:'Source was reviewed for this local rule set; confirm its current conditions directly with the institution.',stepChoose:'1. Choose a reviewed scholarship',stepEvidence:'2. Check your evidence',stepResult:'3. See the result',loading:'Loading reviewed scholarships…',choosePrompt:'Reviewed scholarships have not been loaded yet.',evidenceNote:'The assessment reads only what is saved in your profile. Save your highest degree here, or add grades, language results and documents in your profile.',openProfile:'Open documents & profile',resultNote:'You will see each reviewed requirement, what your evidence shows, and the next step.',guardian:'Assess for a student you support',emptyNext:'A reviewed scholarship is removed when its review expires, so an old rule is never used. You can check again later, or browse research leads and read the official source yourself.',loadFailed:'The reviewed list could not be loaded. Nothing was changed.',signInFirst:'Sign in to load reviewed scholarships.',retry:'Try again',browse:'Browse scholarships',planSaved:'Result saved to your application plan on this device; not synced yet.',planFull:'The result is shown here, but this device already holds 12 saved plans. Remove one in your dashboard to save this result.',planNotSaved:'The result is shown here, but it could not be saved as a plan on this device.',planGuardian:'A result for another student is shown here only. It is not saved to your plan.',openPlan:'Open your application plan'},
 fa:{title:'ارزیابی بدون ارائه‌دهندهٔ هوش مصنوعی',note:'از شرایط بازبینی‌شدهٔ بورسیه و پروفایل ذخیره‌شده استفاده کنید. شواهد نامشخص، نامشخص می‌مانند. این ارزیابی اعطای بورسیه یا تأیید صادرکننده نیست.',student:'شناسهٔ دانش‌آموز (نیازمند مجوز سرپرست؛ برای خودتان خالی بگذارید)',refresh:'بارگذاری بورسیه‌های بازبینی‌شده',program:'بورسیهٔ بازبینی‌شده',degree:'بالاترین مدرک',unknown:'نامشخص',bachelor:'لیسانس',master:'ماستری',doctorate:'دوکتورا',secondary:'مکتب',consent:'این مدرک را تأیید می‌کنم و با ذخیرهٔ آن در پروفایل خصوصی موافقم.',consentRequired:'پیش از ذخیرهٔ این مدرک، کادر رضایت را علامت بزنید.',save:'ذخیرهٔ مدرک',evaluate:'ارزیابی پروفایل ذخیره‌شده',empty:'بورسیهٔ بازبینی‌شدهٔ معتبر در دسترس نیست.',error:'در دسترس نیست. ورود، فهرست بازبینی‌شده یا مجوز سرپرست را بررسی کنید.',saved:'مدرک در پروفایل انتخاب‌شده ذخیره شد.',met:'فقط شرایط بازبینی‌شده برآورده شده‌اند',not_met:'یک شرط بازبینی‌شده برآورده نشده است',unknownResult:'شواهد مفقود، متناقض یا پشتیبانی‌نشده',nextMet:'گام بعدی: شرایط روز را بررسی کنید و اسناد را فقط از مسیر رسمی مؤسسه ارسال کنید.',nextNotMet:'گام بعدی: شرط مستند را بررسی کنید و دربارهٔ استثنا یا راه جایگزین مورد تأیید از مؤسسه بپرسید.',nextUnknown:'گام بعدی: سند مفقود را تهیه کنید یا دربارهٔ شرط نامشخص از بخش پذیرش بپرسید. نتیجهٔ نامشخص به معنی رد شدن نیست.',official:'باز کردن منبع برای بررسی مستقل',sourceNote:'این منبع برای قواعد محلی بازبینی شده است؛ شرایط روز آن را مستقیماً از مؤسسه تأیید کنید.',stepChoose:'۱. یک بورسیهٔ بازبینی‌شده انتخاب کنید',stepEvidence:'۲. شواهد خود را بررسی کنید',stepResult:'۳. نتیجه را ببینید',loading:'در حال بارگذاری بورسیه‌های بازبینی‌شده…',choosePrompt:'بورسیه‌های بازبینی‌شده هنوز بارگذاری نشده‌اند.',evidenceNote:'ارزیابی فقط اطلاعات ذخیره‌شده در پروفایل شما را می‌خواند. بالاترین مدرک را اینجا ذخیره کنید یا نمره‌ها، نتایج زبان و مدارک را در پروفایل اضافه کنید.',openProfile:'باز کردن مدارک و پروفایل',resultNote:'هر شرط بازبینی‌شده، آنچه شواهد شما نشان می‌دهد و قدم بعدی را خواهید دید.',guardian:'ارزیابی برای دانش‌آموزی که حمایت می‌کنید',emptyNext:'وقتی اعتبار بازبینی یک بورسیه تمام شود، از فهرست حذف می‌شود تا از قاعدهٔ قدیمی استفاده نشود. بعداً دوباره بررسی کنید یا بورسیه‌ها را مرور و منبع رسمی را خودتان بخوانید.',loadFailed:'فهرست بازبینی‌شده بارگذاری نشد. چیزی تغییر نکرد.',signInFirst:'برای بارگذاری بورسیه‌های بازبینی‌شده وارد شوید.',retry:'تلاش دوباره',browse:'مرور بورسیه‌ها',planSaved:'نتیجه در پلان درخواست شما در این دستگاه ذخیره شد؛ هنوز همگام نشده است.',planFull:'نتیجه اینجا نمایش داده می‌شود، اما این دستگاه همین حالا ۱۲ پلان ذخیره‌شده دارد. برای ذخیرهٔ این نتیجه، یکی را در پیشخوان حذف کنید.',planNotSaved:'نتیجه اینجا نمایش داده می‌شود، اما در این دستگاه به‌عنوان پلان ذخیره نشد.',planGuardian:'نتیجهٔ دانش‌آموز دیگر فقط اینجا نمایش داده می‌شود و در پلان شما ذخیره نمی‌شود.',openPlan:'باز کردن پلان درخواست'},
 ps:{title:'له هوښیار ماډل پرته ارزونه',note:'د بورس بیاکتل شوي شرایط او ساتل شوی پروفایل وکاروئ. نامعلوم شواهد نامعلوم پاتې کېږي. دا د بورس ورکول یا د صادرونکي تایید نه دی.',student:'د زده کوونکي پېژند (د سرپرست اجازه غواړي؛ د ځان لپاره تش پرېږدئ)',refresh:'بیاکتل شوي بورسونه راوړئ',program:'بیاکتل شوی بورس',degree:'تر ټولو لوړ تحصیلي سند',unknown:'نامعلوم',bachelor:'لېسانس',master:'ماسټري',doctorate:'دوکتورا',secondary:'ثانوي',consent:'دا سند تاییدوم او په شخصي پروفایل کې یې ساتلو ته اجازه ورکوم.',consentRequired:'د دې سند ساتلو مخکې د رضایت چوکاټ وټاکئ.',save:'سند وساتئ',evaluate:'ساتل شوی پروفایل وارزوئ',empty:'اوس مهال د بیاکتنې معتبر بورس نشته.',error:'نشته. ننوتل، بیاکتل شوی لړ یا د سرپرست اجازه وګورئ.',saved:'سند په ټاکلي پروفایل کې وساتل شو.',met:'یوازې بیاکتل شوي شرایط پوره دي',not_met:'یو بیاکتل شوی شرط نه دی پوره',unknownResult:'ورک، متضاد یا نه ملاتړ شوي شواهد',nextMet:'بل ګام: تازه رسمي شرطونه وګورئ او اسناد یوازې د ادارې رسمي لارې وسپارئ.',nextNotMet:'بل ګام: یاد شوی شرط وڅېړئ او د رسمي استثنا یا منل شوې بدیلې لارې پوښتنه وکړئ.',nextUnknown:'بل ګام: ورک سند برابر کړئ یا له ادارې د نامعلوم شرط وضاحت وغواړئ. نامعلومه پایله رد نه ده.',official:'د خپلواکې کتنې لپاره سرچینه پرانیزئ',sourceNote:'دا سرچینه د محلي قواعدو لپاره بیاکتل شوې؛ تازه شرطونه له ادارې سره تایید کړئ.',stepChoose:'۱. یو بیاکتل شوی بورس وټاکئ',stepEvidence:'۲. خپل شواهد وګورئ',stepResult:'۳. پایله وګورئ',loading:'بیاکتل شوي بورسونه راوړل کېږي…',choosePrompt:'بیاکتل شوي بورسونه لا نه دي راوړل شوي.',evidenceNote:'ارزونه یوازې ستاسو په پروفایل کې ساتل شوي معلومات لولي. خپل تر ټولو لوړ سند دلته وساتئ، یا نمرې، د ژبې پایلې او اسناد په پروفایل کې زیات کړئ.',openProfile:'اسناد او پروفایل پرانیزئ',resultNote:'هر بیاکتل شوی شرط، ستاسو د شواهدو ښودنه او بل ګام به ووینئ.',guardian:'د هغه زده کوونکي لپاره ارزونه چې ملاتړ یې کوئ',emptyNext:'کله چې د بورس د بیاکتنې اعتبار پای ته ورسېږي، له لړه لرې کېږي څو زوړ شرط ونه کارول شي. وروسته بیا وګورئ، یا بورسونه وګورئ او رسمي سرچینه پخپله ولولئ.',loadFailed:'بیاکتل شوی لړ پورته نه شو. هېڅ شی بدل نه شو.',signInFirst:'د بیاکتل شویو بورسونو د راوړلو لپاره ننوځئ.',retry:'بیا هڅه وکړئ',browse:'بورسونه وګورئ',planSaved:'پایله ستاسو د غوښتنلیک په پلان کې په دې وسیله وساتل شوه؛ لا همغږې شوې نه ده.',planFull:'پایله دلته ښکاري، خو په دې وسیله دمخه ۱۲ ساتل شوي پلانونه شته. د دې پایلې د ساتلو لپاره په خپله کاري پاڼه کې یو لرې کړئ.',planNotSaved:'پایله دلته ښکاري، خو په دې وسیله د پلان په توګه ونه ساتل شوه.',planGuardian:'د بل زده کوونکي پایله یوازې دلته ښکاري او ستاسو په پلان کې نه ساتل کېږي.',openPlan:'د غوښتنلیک پلان پرانیزئ'}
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
// Opens the panel and moves the reader to the usable form. Links that promise an
// assessment use this, so they can never end on a closed summary or on the page
// section that happens to be under it.
export function openLocalWorkflow(root){
 const panel=root?.querySelector('.local-workflow');
 const form=panel?.querySelector('#local-assessment');
 if(!form)return false;
 panel.open=true;
 panel.scrollIntoView({behavior:'instant',block:'start'});
 form.focus({preventScroll:true});
 return document.activeElement===form;
}
// Rule ids are internal keys; show them as words.
const ruleName=id=>String(id).replace(/[-_]+/g,' ').trim();
export function mountLocalWorkflow(root,language='en'){
 handlers.get(root)?.();const t=localWorkflowCopy[language]??localWorkflowCopy.en;
 // A remount (session hydration, sign-in) must not close the panel or drop the
 // keyboard position of a reader who is already using it.
 const wasOpen=root.querySelector('.local-workflow')?.open===true;
 const hadFocus=root.contains(document.activeElement);
 root.replaceChildren();
 const add=(tag,text,parent=root)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;};
 const panel=add('details');panel.className='local-workflow section';
 const summary=add('summary',t.title,panel);summary.id='local-workflow-title';add('p',t.note,panel);
 const form=add('form',null,panel);form.id='local-assessment';form.tabIndex=-1;form.setAttribute('aria-labelledby',summary.id);
 const step=(title,note)=>{const group=add('fieldset',null,form);group.className='local-step';add('legend',title,group);if(note)add('p',note,group).className='local-step-note';return group;};
 const label=(text,tag,id,parent)=>{const l=add('label',text,parent);l.htmlFor=id;const input=add(tag,null,parent);input.id=id;return input;};
 // 1. Which scholarship. This is what the student came to do, so it is first.
 const choose=step(t.stepChoose);
 const select=label(t.program,'select','local-program',choose);select.required=true;
 const sourceInfo=add('div',null,choose);sourceInfo.id='local-source-info';
 const history=add('details',null,choose);history.id='local-history';history.className='local-history';history.hidden=true;
 const empty=add('div',null,choose);empty.className='local-empty';empty.hidden=true;
 const refresh=add('button',t.refresh,choose);refresh.type='button';refresh.id='local-refresh';
 // Guardian access is a rarer task: it stays available without being the first
 // question every student has to understand.
 const guardian=add('details',null,choose);guardian.className='local-guardian';add('summary',t.guardian,guardian);
 const scope=label(t.student,'input','local-scope',guardian);scope.maxLength=80;scope.dir='ltr';scope.pattern='[a-zA-Z0-9_-]{1,80}';scope.autocomplete='off';
 // 2. What evidence the assessment will read.
 const evidenceStep=step(t.stepEvidence,t.evidenceNote);
 const degree=label(t.degree,'select','local-degree',evidenceStep);for(const value of ['', 'secondary','bachelor','master','doctorate']){const o=add('option',t[value||'unknown'],degree);o.value=value;}
 const consentLabel=add('label','',evidenceStep);consentLabel.className='consent-field';const consent=add('input',null,consentLabel);consent.id='local-consent';consent.type='checkbox';add('span',t.consent,consentLabel);
 const evidenceActions=add('div',null,evidenceStep);evidenceActions.className='local-actions';
 const save=add('button',t.save,evidenceActions);save.type='button';save.id='local-save';
 const profileLink=add('a',t.openProfile,evidenceActions);profileLink.href='#dashboard/documents';profileLink.className='local-link';
 // 3. The result.
 const resultStep=step(t.stepResult,t.resultNote);
 const submit=add('button',t.evaluate,resultStep);submit.type='submit';submit.disabled=true;
 const status=add('p',null,panel);status.id='local-status';status.setAttribute('role','status');
 const output=add('div',null,panel);output.className='local-result';output.tabIndex=-1;let epoch=0,sourceMap=new Map(),titleMap=new Map(),loaded=false;
 const placeholderOption=text=>{select.replaceChildren();const o=add('option',text,select);o.value='';};
 const clearEmpty=()=>{empty.replaceChildren();empty.hidden=true;};
 placeholderOption(t.choosePrompt);
 const clear=()=>{epoch++;loaded=false;for(const e of form.elements)e.disabled=false;scope.value='';degree.value='';consent.checked=false;consent.removeAttribute('aria-invalid');placeholderOption(t.choosePrompt);clearEmpty();submit.disabled=true;status.textContent='';sourceInfo.replaceChildren();output.replaceChildren();sourceMap=new Map();titleMap=new Map();};
 const publish=message=>document.dispatchEvent(new CustomEvent('bursyar:local-next',{detail:message}));
 // Identity changes remount the panel so a stale sign-in prompt or a previous
 // account's form state is never reused.
 const identity=()=>{clear();publish(null);if(root.isConnected)mountLocalWorkflow(root,document.documentElement.lang);};document.addEventListener('bursyar:identity',identity,{once:true});
 degree.addEventListener('change',()=>{output.replaceChildren();status.textContent='';publish(null);});
 // Re-rendered panels discard their handler before another identity event.
 const cleanup=()=>document.removeEventListener('bursyar:identity',identity);handlers.set(root,cleanup);
 scope.addEventListener('input',()=>{epoch++;loaded=false;placeholderOption(t.choosePrompt);clearEmpty();submit.disabled=true;output.replaceChildren();sourceInfo.replaceChildren();status.textContent='';consent.checked=false;publish(null);});
 async function api(path,method='GET',body){const started=epoch;const scopeId=scope.value;const token=await getInferenceToken();if(started!==epoch)throw Error();const response=await fetch('/api'+(scopeId?'/family/'+encodeURIComponent(scopeId):'')+path,{method,credentials:apiCredentials(),headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});if(!response.ok||started!==epoch)throw Error();const data=await response.json();if(started!==epoch)throw Error();return data;}
 // Disabling a focused control drops focus to the page. Hand it back to the
 // control that was used unless the action moved it somewhere on purpose.
 async function busy(action,onError){const started=epoch;const used=form.contains(document.activeElement)?document.activeElement:null;for(const e of form.elements)e.disabled=true;panel.setAttribute('aria-busy','true');try{await action();}catch(error){if(started===epoch){if(onError)onError(error);else status.textContent=t.error;}}finally{panel.removeAttribute('aria-busy');if(started===epoch){for(const e of form.elements)e.disabled=false;submit.disabled=!select.value;if(used&&used!==form&&used.isConnected&&!used.disabled&&document.activeElement===document.body)used.focus({preventScroll:true});}}}
 const showSource=()=>{sourceInfo.replaceChildren();const raw=sourceMap.get(select.value);if(!raw)return;let parsed;try{parsed=new URL(raw);}catch{return;}if(parsed.protocol!=='https:'||parsed.username||parsed.password)return;const a=add('a',t.official,sourceInfo);a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer';a.dir='auto';add('p',t.sourceNote,sourceInfo);appendUkStudyVisaNotice(sourceInfo,select.value,language);};
 // An empty or unreachable catalog is stated as such, with actions that work
 // without it: ask again, or read the research leads, which need no server.
 const showUnavailable=message=>{placeholderOption(t.empty);sourceInfo.replaceChildren();clearEmpty();empty.hidden=false;add('p',message,empty);const actions=add('div',null,empty);actions.className='local-actions';const again=add('button',t.retry,actions);again.type='button';again.addEventListener('click',()=>void loadCatalog());const browse=add('a',t.browse,actions);browse.href='#research-explorer-mount';browse.className='local-link';};
 // Listings that left the reviewed set stay visible as history. A passed
 // deadline and an out-of-date reading are different facts and say so.
 const showHistory=items=>{history.replaceChildren();const rows=(Array.isArray(items)?items:[]).filter(p=>['opportunity_closed','evidence_review_due'].includes(p?.reason));history.hidden=!rows.length;if(!rows.length)return;add('summary',researchStatusText('unavailableTitle',language),history);const list=add('ul',null,history);for(const p of rows){const item=add('li',null,list);item.dataset.reason=p.reason;const name=add('bdi',p.title??p.id,item);name.lang='en';add('span',' — '+researchStatusText(p.reason==='opportunity_closed'?'opportunityClosed':'evidenceDue',language),item);appendUkStudyVisaNotice(item,p.id,language);}};
 async function loadCatalog({quiet=false}={}){
  // An automatic load never clears a result or the next step it did not create.
  if(!quiet){output.replaceChildren();publish(null);}
  status.textContent=t.loading;
  await busy(async()=>{
   const data=await api('/scholarships');
   loaded=true;clearEmpty();showHistory(data.unavailable);
   sourceMap=new Map(data.scholarships.map(p=>[p.id,p.sourceUrl]));titleMap=new Map(data.scholarships.map(p=>[p.id,p.title??null]));
   if(!data.scholarships.length){showUnavailable(t.emptyNext);status.textContent=t.empty;return;}
   select.replaceChildren();for(const p of data.scholarships){const o=add('option',p.title??p.id,select);o.value=p.id;o.dir='auto';}
   showSource();status.textContent='';
  },()=>{showUnavailable(t.loadFailed);status.textContent='';});
 }
 select.addEventListener('change',()=>{output.replaceChildren();status.textContent='';showSource();publish(null);});
 save.addEventListener('click',()=>{if(!scope.reportValidity())return;if(!consent.checked){consent.setAttribute('aria-invalid','true');status.textContent=t.consentRequired;consent.focus();return;}consent.removeAttribute('aria-invalid');busy(async()=>{const selfScope=!scope.value;const saved=await api('/profile','PUT',{consent:true,values:{degree:degree.value||null}});
  // The student's own profile changed: tell the page-level copy so dashboard
  // readiness and leads use the new degree. A guardian-scoped save is another
  // student's data and is never published into this page.
  if(selfScope&&saved&&typeof saved==='object')document.dispatchEvent(new CustomEvent('bursyar:profile',{detail:saved}));
  output.replaceChildren();publish(null);status.textContent=t.saved;});});
 refresh.addEventListener('click',()=>{if(!scope.reportValidity())return;void loadCatalog();});
 // Opening the panel is the request to assess, so a signed-in student sees the
 // current list without having to find a load button first.
 const autoLoad=()=>{if(!panel.open||loaded||panel.getAttribute('aria-busy'))return;loaded=true;getInferenceToken().then(()=>{if(panel.isConnected)void loadCatalog({quiet:true});},()=>{loaded=false;placeholderOption(t.signInFirst);});};
 panel.addEventListener('toggle',autoLoad);
 getInferenceToken().then(()=>{},()=>{
  if(!panel.isConnected)return;
  profileLink.hidden=true;
  panel.insertBefore(mountSignInAction(language),form);
 });
 form.addEventListener('submit',event=>{event.preventDefault();busy(async()=>{const result=await api('/evaluate','POST',{scholarshipId:select.value});
  // A self-scoped assessment becomes a durable plan on this device. Guardian
  // scope is another person's data, so it is displayed but never stored here.
  let stored=false,full=false;const scholarshipId=select.value;
  if(!scope.value){
   try{
    const owner=await awaitAccount(1000);
    const plan=buildAssessmentPlan({scholarshipId,title:titleMap.get(scholarshipId)??null,sourceUrl:sourceMap.get(scholarshipId)??null,sourceDigest:result.results?.[0]?.source?.digest??null,results:result.results,summary:result.summary,coverage:result.coverage,evaluatedAt:new Date().toISOString(),qualificationActions:result.qualificationActions,languageGuidance:result.languageGuidance});
    if(owner&&plan){const saved=savePlan(deviceStorage(),owner,plan);stored=saved.ok===true;full=saved.reason==='capacity';}
   }catch{/* storage is optional; the assessment still renders */}
   document.dispatchEvent(new CustomEvent('bursyar:plan',{detail:{scholarshipId:stored?scholarshipId:null}}));
  }else document.dispatchEvent(new CustomEvent('bursyar:plan',{detail:{scholarshipId:null}}));
  const barriers=assessBarriers(result.results);const gaps=new Map(planGaps(result).map(g=>[g.requirementId,g]));const actions=actionText[language]??actionText.en;const evidence=evidenceCopy[language]??evidenceCopy.en;output.replaceChildren();status.textContent=t[result.summary==='unknown'?'unknownResult':result.summary];
  const planNote=add('div',null,output);planNote.className='local-plan-note';add('p',scope.value?t.planGuardian:stored?t.planSaved:full?t.planFull:t.planNotSaved,planNote);
  if(stored){const open=add('a',t.openPlan,planNote);open.href='#dashboard/assessments';open.className='local-link';open.addEventListener('click',()=>document.dispatchEvent(new CustomEvent('bursyar:open-plan',{detail:scholarshipId})));}
  appendUkStudyVisaNotice(output,scholarshipId,language);add('h3',evidence.heading,output);if(result.sourceReview?.reviewedAt){const reviewed=add('p',`${evidence.checked}: `,output);reviewed.className='local-evidence-meta';add('bdi',result.sourceReview.reviewedAt.slice(0,10),reviewed);}
  for(const r of result.results){const card=add('article',null,output);card.className='local-evidence-item';const state=evidenceState(r);const heading=add('h4',null,card);const tag=add('span',evidence.states[state],heading);tag.className='local-evidence-state';tag.dataset.state=state;const name=add('bdi',ruleName(r.requirementId),heading);name.lang='en';add('strong',evidence.source,card);const quote=add('blockquote',r.source?.excerpt,card);quote.dir='auto';add('strong',evidence.student,card);add('p',evidence.studentNote,card);const barrier=barriers.find(b=>b.requirementId===r.requirementId);if(barrier){const text=barrierText(barrier,language);const item=add('p',`${text.status} — ${text.action}`,card);item.dir='auto';item.dataset.requirement=r.requirementId;}const gap=gaps.get(r.requirementId);if(gap&&actions[gap.action]){const item=add('p',actions[gap.action],card);item.dir='auto';}}add('p',evidence.scope,output);const next=add('p',t[result.summary==='met'?'nextMet':result.summary==='not_met'?'nextNotMet':'nextUnknown'],output);next.setAttribute('role','note');publish(next.textContent);
  // The answer replaces the form as the thing to read next.
  output.focus({preventScroll:true});status.scrollIntoView({behavior:'instant',block:'start'});});});
 if(wasOpen)panel.open=true;
 if(hadFocus)form.focus({preventScroll:true});
}
