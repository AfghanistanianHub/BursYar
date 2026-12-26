import {getInferenceToken} from './auth.js';
import {documentRequest,FIRST_REQUEST_TIMEOUT_MS} from './document-request.js';
import {mountSignInAction,signInActionCopy} from './sign-in-action.js';
import {betaText} from './public-beta-copy.js';
import {rateLimitText} from './rate-limit-copy.js';
import {scanRecoveryCopy} from './scan-recovery-copy.js';
// Cold-start and access copy (BY-05, BY-02). fa/ps strings are UNREVIEWED
// pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const profileStatusCopy={
 en:{requestTimedOut:'The profile service is starting. On the free tier this can take up to a minute; nothing was saved. Wait a moment, then press Save again.',requestNetworkError:'The profile server could not be reached. Check your connection, then try again.',mutationUncertain:'The response was lost. Your profile may already be saved; press “Load my saved profile” before saving again.',signInRequired:'Sign in to load or save your private profile.',limitError:'Too many attempts. Wait a minute, then try again.',unavailableError:'The profile service is temporarily unavailable. Nothing was saved; try again shortly.'},
 fa:{requestTimedOut:'سرویس پروفایل در حال راه‌اندازی است. در طرح رایگان تا یک دقیقه طول می‌کشد و چیزی ذخیره نشده است. کمی صبر کنید و دوباره «ذخیره» را بزنید.',requestNetworkError:'ارتباط با سرور پروفایل برقرار نشد. اتصال خود را بررسی و دوباره تلاش کنید.',mutationUncertain:'پاسخ دریافت نشد. ممکن است پروفایل ذخیره شده باشد؛ پیش از ذخیرهٔ دوباره «بارگذاری پروفایل ذخیره‌شده» را بزنید.',signInRequired:'برای بارگذاری یا ذخیرهٔ پروفایل خصوصی وارد شوید.',limitError:'تلاش‌های زیاد. یک دقیقه صبر کنید و دوباره تلاش کنید.',unavailableError:'سرویس پروفایل موقتاً در دسترس نیست و چیزی ذخیره نشد؛ کمی بعد دوباره تلاش کنید.'},
 ps:{requestTimedOut:'د پروفایل خدمت پیلېږي. په وړیا پلان کې تر یوې دقیقې پورې وخت نیسي او هېڅ شی نه دی ساتل شوی. لږ انتظار وکړئ او بیا «ساتل» وټاکئ.',requestNetworkError:'د پروفایل له سرور سره اړیکه ونه شوه. خپله اړیکه وګورئ او بیا هڅه وکړئ.',mutationUncertain:'ځواب ترلاسه نه شو. ښايي پروفایل ساتل شوی وي؛ تر بیا ساتلو مخکې «ساتل شوی پروفایل راوړل» وټاکئ.',signInRequired:'د شخصي پروفایل د راوړلو یا ساتلو لپاره ننوځئ.',limitError:'ډېرې هڅې. یوه دقیقه انتظار وکړئ او بیا هڅه وکړئ.',unavailableError:'د پروفایل خدمت لنډمهاله نشته او هېڅ شی نه دی ساتل شوی؛ لږ وروسته بیا هڅه وکړئ.'}
};
const coreFields=['degree','targetDegree','academicHistory','languages'];
const optionalFields=['courseStart','testExpiry'];
const oxfordFields=['deferredOffer','continuingSameDegree'];
const fields=[...coreFields,...optionalFields,...oxfordFields];
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const profileCopy={
 en:{title:'Your educational profile',intro:'Save only information you approve. Your declarations and reviewed documents remain unverified.',degree:'Highest degree',academicHistory:'Academic history (institution, subject, dates)',languages:'Languages and proficiency — a declaration is not a certificate',targetDegree:'Intended study level',deferredOffer:'Do you hold a deferred graduate offer?',continuingSameDegree:'Will you continue the same Oxford degree next year?',courseStart:'Planned course start (if known)',testExpiry:'Certificate expiry date as reported on your document',unknown:'Unknown / not provided',yes:'Yes',no:'No',secondary:'Secondary school',bachelor:'Bachelor',master:'Master',doctorate:'Doctorate',moreDetails:'More details (optional)',oxfordTitle:'Oxford Clarendon context (optional)',oxfordNote:'Only answer if Oxford Clarendon applies to you. Leave as Unknown otherwise; it does not affect other scholarships.',consent:'I confirm these edits and consent to private profile storage on the server.',save:'Save approved edits',load:'Load my saved profile',remove:'Delete profile only',removeConfirm:'Click again to delete your profile',loaded:'Profile loaded. Your declarations are not issuer verification.',note:'Deleting the profile leaves uploaded documents until you delete them separately.',deleted:'Profile deleted. Uploaded documents remain until deleted separately.',saved:'Profile saved. Your declarations are not issuer verification.',error:'Profile unavailable. Sign in with an approved account and check private storage.',consentRequired:'Tick the consent box before saving your profile.',loading:'Working…',declared:'User declared',document:'Reviewed document; not verified',verified:'Issuer-verified field; editing is locked',expired:'The reported certificate expiry is past. Ask admissions whether newer evidence is required.',unconfirmed:'A date alone does not establish institutional acceptance or authenticity.'},
 fa:{title:'پروفایل تحصیلی شما',intro:'فقط اطلاعاتی را ذخیره کنید که تأیید می‌کنید. اظهارات و اسناد بازبینی‌شده تأیید رسمی نیستند.',degree:'بالاترین مدرک',academicHistory:'سوابق تحصیلی (مؤسسه، رشته، تاریخ)',languages:'زبان‌ها و مهارت — اظهار کاربر سند زبان نیست',targetDegree:'مقطع مورد نظر',deferredOffer:'آیا پذیرش تحصیلات تکمیلی با شروع به‌تعویق‌افتاده دارید؟',continuingSameDegree:'آیا سال آینده همان دورهٔ آکسفورد را ادامه می‌دهید؟',courseStart:'تاریخ آغاز دوره، اگر معلوم است',testExpiry:'تاریخ انقضای درج‌شده در سند',unknown:'نامشخص / ارائه نشده',yes:'بله',no:'خیر',secondary:'مکتب',bachelor:'لیسانس',master:'ماستری',doctorate:'دوکتورا',moreDetails:'جزئیات بیشتر (اختیاری)',oxfordTitle:'شرایط آکسفورد کلارندون (اختیاری)',oxfordNote:'فقط اگر کلارندون آکسفورد برای شما صدق می‌کند پاسخ دهید. در غیر این صورت نامشخص بگذارید؛ روی بورسیه‌های دیگر تأثیری ندارد.',consent:'این ویرایش‌ها را تأیید می‌کنم و با ذخیرهٔ خصوصی روی سرور موافقم.',save:'ذخیرهٔ ویرایش‌های تأییدشده',load:'بارگذاری پروفایل ذخیره‌شده',remove:'حذف فقط پروفایل',removeConfirm:'برای حذف پروفایل دوباره کلیک کنید',loaded:'پروفایل بارگذاری شد. اظهارات شما تأیید صادرکننده نیست.',note:'با حذف پروفایل، اسناد بارگذاری‌شده تا حذف جداگانه باقی می‌مانند.',deleted:'پروفایل حذف شد. اسناد تا حذف جداگانه باقی می‌مانند.',saved:'پروفایل ذخیره شد. اظهارات شما تأیید صادرکننده نیست.',error:'پروفایل در دسترس نیست. با حساب مجاز وارد شوید و ذخیرهٔ خصوصی را بررسی کنید.',consentRequired:'پیش از ذخیرهٔ پروفایل، کادر رضایت را علامت بزنید.',loading:'در حال انجام…',declared:'اظهار کاربر',document:'سند بازبینی‌شده؛ تأیید نشده',verified:'فیلد تأییدشدهٔ صادرکننده؛ ویرایش قفل است',expired:'تاریخ انقضای گزارش‌شده گذشته است. دربارهٔ نیاز به سند جدید از پذیرش بپرسید.',unconfirmed:'تاریخ به‌تنهایی پذیرش مؤسسه یا اصالت سند را ثابت نمی‌کند.'},
 ps:{title:'ستاسو تحصیلي پروفایل',intro:'یوازې هغه معلومات وساتئ چې تاسې یې منئ. ستاسو وینا او بیاکتل شوي اسناد رسمي تایید نه دي.',degree:'تر ټولو لوړ تحصیلي سند',academicHistory:'تحصیلي سابقه (اداره، رشته، نېټې)',languages:'ژبې او مهارت — خپله وینا د ژبې سند نه دی',targetDegree:'د زده کړو غوښتل شوې کچه',deferredOffer:'ایا د لوړو زده کړو ځنډول شوی وړاندیز لرئ؟',continuingSameDegree:'ایا راتلونکی کال په اکسفورډ کې هماغه دوره دواموئ؟',courseStart:'د دورې د پیل نېټه، که معلومه وي',testExpiry:'په سند کې ښودل شوې د پای نېټه',unknown:'نامعلوم / نه دی ورکړل شوی',yes:'هو',no:'نه',secondary:'ثانوي',bachelor:'لېسانس',master:'ماسټري',doctorate:'دوکتورا',moreDetails:'نور جزئیات (اختیاري)',oxfordTitle:'د اکسفورډ کلارنډون شرایط (اختیاري)',oxfordNote:'یوازې که د اکسفورډ کلارنډون پر تاسو پلي کېږي ځواب ورکړئ. که نه، نامعلوم پرېږدئ؛ پر نورو بورسونو اغېز نه کوي.',consent:'دا بدلونونه منم او په سرور کې شخصي ساتنې ته اجازه ورکوم.',save:'منل شوي بدلونونه ساتل',load:'ساتل شوی پروفایل راوړل',remove:'یوازې پروفایل ړنګول',removeConfirm:'د پروفایل د ړنګولو لپاره بیا کلیک وکړئ',loaded:'پروفایل راوړل شو. ستاسو وینا د صادرونکي تایید نه دی.',note:'د پروفایل له ړنګولو وروسته اسناد تر جلا ړنګولو پورې پاتې کېږي.',deleted:'پروفایل ړنګ شو. اسناد تر جلا ړنګولو پورې پاتې کېږي.',saved:'پروفایل وساتل شو. ستاسو وینا د صادرونکي تایید نه دی.',error:'پروفایل نشته. له مجاز حساب سره ننوځئ او شخصي ساتنه وګورئ.',consentRequired:'د پروفایل تر ساتلو مخکې د رضایت چوکاټ وټاکئ.',loading:'کار روان دی…',declared:'د کارن وینا',document:'بیاکتل شوی سند؛ نه دی تایید شوی',verified:'د صادرونکي تایید شوی ډګر؛ بدلون بند دی',expired:'راپور شوې د سند د پای نېټه تېره شوې. له ادارې د نوي سند پوښتنه وکړئ.',unconfirmed:'یوازې نېټه د ادارې منل یا د سند اصالت نه ثابتوي.'}
};
let cached={},epoch=0,draft={},notice='';
// The dashboard mounts this form as part of its documents route, where the
// saved profile is the point of the page. Load it once per identity instead of
// making every reader find a secondary button first. Public mounts keep the
// explicit action.
let dashboardLoaded=false;
document.addEventListener('bursyar:identity',()=>{cached={};draft={};notice='';dashboardLoaded=false;epoch++;const root=document.querySelector('#profile-mount');if(root)mountProfile(root,document.documentElement.lang);});
document.addEventListener('bursyar:profile',event=>{cached=structuredClone(event.detail??{});draft={};const root=document.querySelector('#profile-mount');if(root)mountProfile(root,document.documentElement.lang);});
export function mountProfile(root,language='en'){
 if(!root)return;const t=profileCopy[language]??profileCopy.en,startedEpoch=epoch;
 root.replaceChildren();const section=document.createElement('section');section.id='profile';section.className='section';root.append(section);
 const el=(tag,text,parent=section)=>{const x=document.createElement(tag);if(text)x.textContent=text;parent.append(x);return x;};
 el('h2',t.title);el('p',t.intro);const form=el('form');form.id='profile-form';const controls={};
 const makeField=(key,parent)=>{
  const group=document.createElement('div');group.className='profile-field field';parent.append(group);
  const label=document.createElement('label');label.textContent=t[key];group.append(label);label.htmlFor=`profile-${key}`;
  let control;
  if(['degree','targetDegree','deferredOffer','continuingSameDegree'].includes(key)){
   control=document.createElement('select');let choices=[''];if(key==='degree')choices.push('secondary','bachelor','master','doctorate');else if(key==='targetDegree')choices.push('bachelor','master','doctorate');else choices.push('true','false');
   for(const value of choices){const option=document.createElement('option');option.textContent=value===''?t.unknown:value==='true'?t.yes:value==='false'?t.no:t[value];option.value=value;control.append(option);}
  }else if(['courseStart','testExpiry'].includes(key)){control=document.createElement('input');control.type='date';control.dir='ltr';}
  else{control=document.createElement('textarea');control.rows=2;control.maxLength=key==='languages'?300:1000;control.dir='auto';}
  control.id=`profile-${key}`;control.name=key;group.append(control);controls[key]=control;control.value=Object.prototype.hasOwnProperty.call(draft,key)?draft[key]:cached[key]?.value===undefined?'':String(cached[key].value);
  const origin=cached[key]?.origin;if(origin){const hint=document.createElement('small');hint.id=`profile-${key}-origin`;hint.textContent=origin==='issuer_verified'?t.verified:origin==='document_extracted'?t.document:t.declared;if(cached[key].uncertain===true)hint.textContent+=' '+(scanRecoveryCopy[language]??scanRecoveryCopy.en).factUncertain;group.append(hint);control.setAttribute('aria-describedby',hint.id);if(origin==='issuer_verified')control.disabled=true;}
 };
 for(const key of coreFields)makeField(key,form);
 const hasSaved=(keys)=>keys.some(k=>cached[k]?.value!==undefined&&cached[k]?.value!==null);
 const more=document.createElement('details');more.id='profile-more';form.append(more);
 const moreSummary=document.createElement('summary');moreSummary.textContent=t.moreDetails;more.append(moreSummary);
 if(hasSaved(optionalFields))more.open=true;
 for(const key of optionalFields)makeField(key,more);
 const oxford=document.createElement('details');oxford.id='profile-oxford';form.append(oxford);
 const oxfordSummary=document.createElement('summary');oxfordSummary.textContent=t.oxfordTitle;oxford.append(oxfordSummary);
 const oxfordNote=document.createElement('p');oxfordNote.textContent=t.oxfordNote;oxford.append(oxfordNote);
 if(hasSaved(oxfordFields))oxford.open=true;
 for(const key of oxfordFields)makeField(key,oxford);
 const consentWrap=el('div','',form);consentWrap.className='consent-field';
 const consent=el('input','',consentWrap);consent.type='checkbox';consent.name='consent';consent.id='profile-consent';
 const consentLabel=el('label',t.consent,consentWrap);consentLabel.htmlFor='profile-consent';
 const actions=el('div','',form);actions.className='form-actions';
 const save=el('button',t.save,actions);save.type='submit';save.className='primary-link';
 const secondaryActions=el('div','',form);secondaryActions.className='secondary-actions';
 const load=el('button',t.load,secondaryActions);load.type='button';load.className='primary-link secondary';
 const remove=el('button',t.remove,secondaryActions);remove.type='button';remove.className='text-button danger';
 el('p',t.note,form).className='field-hint';
 const status=el('p','',form);status.className='form-status';
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');if(notice)status.textContent=t[notice];
 if(cached.testExpiry?.value){const p=el('p',cached.testExpiry.value<new Date().toISOString().slice(0,10)?t.expired:t.unconfirmed);p.className='status';}
 async function api(method,body){if(epoch!==startedEpoch)throw Error();const token=await getInferenceToken();if(epoch!==startedEpoch)throw Error();const data=await documentRequest('/api/profile',{token,method,body,timeoutMs:FIRST_REQUEST_TIMEOUT_MS});if(epoch!==startedEpoch)throw Error();return data;}
 const statusCopy=profileStatusCopy[language]??profileStatusCopy.en;
 // A timeout or an unenrolled account must never be reported as an account or
 // storage problem: each has its own next step.
 const failureCopy=error=>error?.code==='rateLimitError'?rateLimitText(language):error?.code==='accountNotEnrolled'?(betaText(language,'signIn')??signInActionCopy[language]??signInActionCopy.en).notEnrolled:statusCopy[error?.code]??t.error;
 const publish=(data,message='saved')=>{notice=message;cached=data;document.dispatchEvent(new CustomEvent('bursyar:profile',{detail:data}));};
 let requiresSignIn=false;
 async function run(action){if(requiresSignIn){status.textContent=statusCopy.signInRequired;return;}section.setAttribute('aria-busy','true');for(const b of section.querySelectorAll('button'))b.disabled=true;status.textContent=t.loading;try{await action();if(status.isConnected)status.textContent=t.saved;}catch(error){if(status.isConnected)status.textContent=failureCopy(error);}finally{section.removeAttribute('aria-busy');for(const b of section.querySelectorAll('button'))b.disabled=false;}}
 form.addEventListener('input',()=>{draft=Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.value]));});
 form.addEventListener('submit',event=>{event.preventDefault();consent.removeAttribute('aria-invalid');if(!consent.checked){status.textContent=t.consentRequired;consent.setAttribute('aria-invalid','true');consent.focus();return;}run(async()=>{const values={};for(const [key,c]of Object.entries(controls)){if(cached[key]?.origin==='issuer_verified')continue;values[key]=c.value===''?null:['deferredOffer','continuingSameDegree'].includes(key)?c.value==='true':c.value;}publish(await api('PUT',{values,consent:true}));});});
 load.addEventListener('click',()=>run(async()=>publish(await api('GET'),'loaded')));
 let removeConfirming=false,removeTimer;
 remove.addEventListener('click',()=>{
  if(!removeConfirming){removeConfirming=true;remove.textContent=t.removeConfirm;removeTimer=setTimeout(()=>{removeConfirming=false;remove.textContent=t.remove;},8000);return;}
  clearTimeout(removeTimer);removeConfirming=false;remove.textContent=t.remove;
  run(async()=>{await api('DELETE');publish({},'deleted');});
 });
 getInferenceToken().then(()=>{},()=>{
  if(epoch!==startedEpoch)return;
  requiresSignIn=true;
  save.disabled=load.disabled=remove.disabled=true;
  // Signed out, save/load/delete cannot work: the sign-in card above the form
  // is the one action, instead of a row of greyed-out buttons with no reason.
  actions.hidden=secondaryActions.hidden=true;
  section.insertBefore(mountSignInAction(language,undefined,{shared:true}),form);
 });
 // One automatic load per identity keeps the dashboard route truthful without
 // looping through the `bursyar:profile` remount.
 if(!dashboardLoaded&&document.querySelector('#student-dashboard:not([hidden])')){
  dashboardLoaded=true;
  void run(async()=>publish(await api('GET'),'loaded'));
 }
}
