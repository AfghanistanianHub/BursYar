import {apiCredentials} from './api-credentials.js';
import {getInferenceToken,onAuthChange} from './auth.js';
import {formatLocalizedDate,localizedRegionName} from './localized-date.js';

// The student's own choice to send pasted scholarship text to Amazon Bedrock.
// The server only offers it when the owner enabled self-declared consent for an
// enabled Bedrock entry; otherwise the panel stays hidden.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
// Mission 21 neutralTitle (shown only while checking or unavailable) is also
// UNREVIEWED pending fluent human review (see docs/mission21/HUMAN-ACCEPTANCE.md).
export const aiConsentCopy={
 en:{title:'Optional AI reading with Amazon Bedrock',neutralTitle:'Optional AI reading',note:'For an AI reading of a scholarship page, the text you paste is sent to Amazon Bedrock, a service of the US company Amazon Web Services (AWS). AWS says Bedrock does not keep this text or use it to train models. Do not paste personal details. You can withdraw at any time.',adult:'I am 18 or older.',country:'Country I am in now',other:'Another country',agree:'I agree that the scholarship text I paste for analysis is sent to Amazon Bedrock.',give:'Give consent',withdraw:'Withdraw consent',given:'You gave consent on {date} ({country}).',withdrawn:'Consent withdrawn. Nothing more will be sent to Amazon Bedrock.',required:'Tick both boxes and choose your country.',region:'AI reading is not offered in this country yet. You can still use the assessment without AI.',error:'Could not save your choice. Nothing was changed.',saved:'Consent saved. You can now ask for an AI reading.',busy:'Saving…',notEnrolled:'Your account is not approved for the BursYar pilot yet, so AI reading is not available. Ask the BursYar team to approve it.',loadError:'Could not check AI reading for this account. Reload the page to try again.',signIn:'Sign in with your approved account to choose AI reading with Amazon Bedrock.',checking:'Checking AI reading for this account…'},
 fa:{title:'خوانش اختیاری با هوش مصنوعی Amazon Bedrock',neutralTitle:'خوانش اختیاری با هوش مصنوعی',note:'برای خوانش هوش مصنوعی از صفحهٔ بورسیه، متنی که می‌چسپانید به Amazon Bedrock، یک سرویس شرکت امریکایی Amazon Web Services (AWS)، فرستاده می‌شود. AWS می‌گوید Bedrock این متن را نگه نمی‌دارد و از آن برای آموزش مدل‌ها استفاده نمی‌کند. اطلاعات شخصی خود را نچسپانید. هر وقت بخواهید می‌توانید رضایت خود را پس بگیرید.',adult:'۱۸ سال یا بیشتر دارم.',country:'کشوری که اکنون در آن هستم',other:'کشوری دیگر',agree:'موافقم متن بورسیه‌ای که برای بررسی می‌چسپانم به Amazon Bedrock فرستاده شود.',give:'دادن رضایت',withdraw:'پس گرفتن رضایت',given:'شما در {date} رضایت دادید ({country}).',withdrawn:'رضایت پس گرفته شد. دیگر چیزی به Amazon Bedrock فرستاده نمی‌شود.',required:'هر دو کادر را علامت بزنید و کشور خود را انتخاب کنید.',region:'خوانش هوش مصنوعی هنوز در این کشور ارائه نمی‌شود. ارزیابی بدون هوش مصنوعی همچنان در دسترس است.',error:'انتخاب شما ذخیره نشد. چیزی تغییر نکرد.',saved:'رضایت ذخیره شد. اکنون می‌توانید خوانش هوش مصنوعی بخواهید.',busy:'در حال ذخیره…',notEnrolled:'حساب شما هنوز برای آزمایش بورس‌یار تأیید نشده است، پس خوانش هوش مصنوعی در دسترس نیست. از تیم بورس‌یار بخواهید آن را تأیید کند.',loadError:'بررسی خوانش هوش مصنوعی برای این حساب ممکن نشد. برای تلاش دوباره صفحه را تازه کنید.',signIn:'برای انتخاب خوانش هوش مصنوعی با Amazon Bedrock، با حساب تأییدشدهٔ خود وارد شوید.',checking:'در حال بررسی خوانش هوش مصنوعی برای این حساب…'},
 ps:{title:'د Amazon Bedrock مصنوعي ځیرکتیا اختیاري لوستنه',neutralTitle:'مصنوعي ځیرکتیا اختیاري لوستنه',note:'د بورس د پاڼې د مصنوعي ځیرکتیا لوستنې لپاره، هغه متن چې تاسو یې ورکوئ Amazon Bedrock ته لېږل کېږي، چې د امریکايي شرکت Amazon Web Services (AWS) یو خدمت دی. AWS وايي چې Bedrock دا متن نه ساتي او د ماډلونو د روزنې لپاره یې نه کاروي. شخصي معلومات مه ورکوئ. هر وخت کولای شئ خپل رضایت بېرته واخلئ.',adult:'زه ۱۸ کلن یا تر دې زیات یم.',country:'هغه هېواد چې اوس پکې یم',other:'بل هېواد',agree:'زه منم چې کوم د بورس متن د څېړنې لپاره ورکوم Amazon Bedrock ته ولېږل شي.',give:'رضایت ورکول',withdraw:'رضایت بېرته اخیستل',given:'تاسو په {date} رضایت ورکړ ({country}).',withdrawn:'رضایت بېرته واخیستل شو. نور څه Amazon Bedrock ته نه لېږل کېږي.',required:'دواړه چوکاټونه په نښه کړئ او خپل هېواد وټاکئ.',region:'د مصنوعي ځیرکتیا لوستنه لا په دې هېواد کې نشته. له مصنوعي ځیرکتیا پرته ارزونه لا هم شته.',error:'ستاسو انتخاب ونه ساتل شو. هېڅ شی بدل نه شو.',saved:'رضایت وساتل شو. اوس کولای شئ د مصنوعي ځیرکتیا لوستنه وغواړئ.',busy:'ساتل کېږي…',notEnrolled:'ستاسو حساب لا د بورس‌یار د ازمایښتي پړاو لپاره نه دی تایید شوی، نو د مصنوعي ځیرکتیا لوستنه نشته. له بورس‌یار ټیم وغواړئ چې تایید یې کړي.',loadError:'د دې حساب لپاره د مصنوعي ځیرکتیا لوستنه ونه کتل شوه. د بیا هڅې لپاره پاڼه بیا پرانیزئ.',signIn:'د Amazon Bedrock سره د مصنوعي ځیرکتیا لوستنې د ټاکلو لپاره، په خپل تایید شوي حساب ننوځئ.',checking:'د دې حساب لپاره د مصنوعي ځیرکتیا لوستنه کتل کېږي…'}
};

// The same panel, when the server offers Groq instead of Amazon Bedrock. The
// disclosure always names the provider the consent is actually given for.
export const aiConsentProviderCopy={
 groq:{
  en:{title:'Optional AI reading with Groq',note:'For an AI reading of a scholarship page, the text you paste is sent to Groq, a US company. Groq says it does not keep this text by default. Do not paste personal details. You can withdraw at any time.',agree:'I agree that the scholarship text I paste for analysis is sent to Groq.',withdrawn:'Consent withdrawn. Nothing more will be sent to Groq.',signIn:'Sign in with your approved account to choose AI reading with Groq.'},
  fa:{title:'خوانش اختیاری با هوش مصنوعی Groq',note:'برای خوانش هوش مصنوعی از صفحهٔ بورسیه، متنی که می‌چسپانید به Groq، یک شرکت امریکایی، فرستاده می‌شود. Groq می‌گوید این متن را به‌طور پیش‌فرض نگه نمی‌دارد. اطلاعات شخصی خود را نچسپانید. هر وقت بخواهید می‌توانید رضایت خود را پس بگیرید.',agree:'موافقم متن بورسیه‌ای که برای بررسی می‌چسپانم به Groq فرستاده شود.',withdrawn:'رضایت پس گرفته شد. دیگر چیزی به Groq فرستاده نمی‌شود.',signIn:'برای انتخاب خوانش هوش مصنوعی با Groq، با حساب تأییدشدهٔ خود وارد شوید.'},
  ps:{title:'د Groq مصنوعي ځیرکتیا اختیاري لوستنه',note:'د بورس د پاڼې د مصنوعي ځیرکتیا لوستنې لپاره، هغه متن چې تاسو یې ورکوئ Groq ته لېږل کېږي، چې یو امریکايي شرکت دی. Groq وايي چې دا متن په عادي ډول نه ساتي. شخصي معلومات مه ورکوئ. هر وخت کولای شئ خپل رضایت بېرته واخلئ.',agree:'زه منم چې کوم د بورس متن د څېړنې لپاره ورکوم Groq ته ولېږل شي.',withdrawn:'رضایت بېرته واخیستل شو. نور څه Groq ته نه لېږل کېږي.',signIn:'د Groq سره د مصنوعي ځیرکتیا لوستنې د ټاکلو لپاره، په خپل تایید شوي حساب ننوځئ.'}
 }
};
export function consentCopyFor(provider,language){
 const base=aiConsentCopy[language]??aiConsentCopy.en;
 const override=aiConsentProviderCopy[provider];
 return override?{...base,...(override[language]??override.en)}:base;
}

const countryName=(code,language)=>localizedRegionName(code,language);
// Shared helper: Chromium has no Pashto date patterns and would print English.
function formatDate(iso,language){
 return formatLocalizedDate(iso,language)||String(iso).slice(0,10);
}

// The API runs on a host that sleeps when idle and needs about a minute to
// start. While it wakes, the proxy answers with its own loading page or a
// gateway error, or the request times out. Reads of the consent state are
// asked again until WAKE_MS has passed, so the panel keeps saying it is
// checking instead of giving up. Writes are never repeated.
const WAKE_MS=90000,WAKE_STEP=5000;
const transient=error=>Object.assign(error,{transient:true});

// Returns the panel element (hidden until the server offers consent).
export function mountAiConsent(before,language,{fetchImpl=(...args)=>fetch(...args),getToken=getInferenceToken,onAuth=onAuthChange,doc=globalThis.document,wakeMs=WAKE_MS,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),now=()=>Date.now()}={}){
 let t=consentCopyFor(null,language);
 const make=(tag,parent,text)=>{const node=doc.createElement(tag);
  // Consent uses its own explicit API actions. Even when displayed between
  // source entry and analysis approval, none of its controls can belong to
  // or implicitly submit the surrounding analyzer form.
  if(['input','select','button'].includes(tag))node.setAttribute('form','');
  if(text!==undefined)node.textContent=text;parent?.append(node);return node;};
 const section=make('section');section.className='ai-consent';section.hidden=true;section.setAttribute('aria-labelledby','ai-consent-title');
 const title=make('h3',section,t.title);title.id='ai-consent-title';
 const note=make('p',section,t.note);
 const body=make('div',section);
 const status=make('p',section);status.className='ai-consent-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 before?.before?.(section);
 let offer=null,busy=false,alive=true;
 const request=async(method,payload)=>{
  // Only a missing account (or a build without sign-in) counts as signed
  // out; a token that fails to refresh for a signed-in account is shown as a
  // load error instead.
  const token=await getToken().catch(error=>{if(error?.message==='Firebase sign-in is not configured')throw Object.assign(Error('Sign in unavailable'),{signedOut:true,noSignIn:true});throw (error?.code==='signInRequired'||error?.message==='Sign in required')?Object.assign(Error('Sign in required'),{signedOut:true}):error;});
  const response=await fetchImpl('/api/ai-consent',{method,credentials:apiCredentials(),headers:{authorization:`Bearer ${token}`,...(payload?{'content-type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(20000)}).catch(error=>{throw transient(Object.assign(Error('AI consent request did not reach the server'),{cause:error}));});
  const data=await response.json().catch(()=>null);
  if(!response.ok){const failure=Object.assign(Error('AI consent request failed'),{status:response.status,code:data?.code});throw response.status>=500||!data?transient(failure):failure;}
  // Anything but the server's own answer (an HTML page from a host without the
  // /api proxy, an empty body) is an error to show, never a silent hide.
  if(!data||typeof data!=='object'||typeof data.available!=='boolean')throw transient(Object.assign(Error('Unexpected AI consent response'),{status:response.status}));
  return data;
 };
 const run=async(method,payload,success)=>{
  if(busy)return;busy=true;status.textContent=t.busy;section.setAttribute('aria-busy','true');
  try{offer=await request(method,payload);if(!alive)return;render();status.textContent=success;}
  catch(error){if(alive)status.textContent=error.code==='region'?t.region:t.error;}
  finally{busy=false;section.removeAttribute('aria-busy');}
 };
 function render(){
  body.replaceChildren();
  // Name the provider the server actually offers (Bedrock unless only Groq is on).
  t=consentCopyFor(offer?.provider??null,language);title.textContent=t.title;note.textContent=t.note;
  // A signed-in account the server refuses gets a reason, not a silent gap.
  // Keep checking and unavailable/blocked states compact so lengthy provider
  // privacy text never occupies mobile space before the server confirms an offer.
  // M20-02: while availability is being checked or the feature is unavailable,
  // use the neutral title so the panel never presents a provider as offered
  // before the server confirms it. The provider name and full disclosure stay
  // on screen for signIn, available and consented, when consent can be given.
  if(offer?.blocked){section.hidden=false;section.setAttribute('data-state','blocked');title.textContent=t.neutralTitle??t.title;note.hidden=true;make('p',body,offer.blocked==='notEnrolled'?t.notEnrolled:t.loadError);return;}
  if(offer?.signIn){section.hidden=false;section.setAttribute('data-state','signIn');note.hidden=false;make('p',body,t.signIn);return;}
  if(offer?.checking){section.hidden=false;section.setAttribute('data-state','checking');title.textContent=t.neutralTitle??t.title;note.hidden=true;make('p',body,t.checking);return;}
  if(!offer?.available){section.hidden=true;section.setAttribute('data-state','hidden');note.hidden=true;return;}
  section.hidden=false;note.hidden=false;
  if(offer.consent){
   section.setAttribute('data-state','consented');
   make('p',body,t.given.replace('{date}',formatDate(offer.consent.givenAt,language)).replace('{country}',countryName(offer.consent.country,language)));
   const withdraw=make('button',body,t.withdraw);withdraw.type='button';withdraw.className='secondary';
   withdraw.addEventListener('click',()=>run('DELETE',null,t.withdrawn));
   return;
  }
  section.setAttribute('data-state','available');
  const adultLabel=make('label',body);adultLabel.className='consent-field';
  const adult=make('input',adultLabel);adult.type='checkbox';adult.name='ai-consent-adult';make('span',adultLabel,t.adult);
  const countryLabel=make('label',body,t.country);
  const select=make('select',countryLabel);select.name='ai-consent-country';
  make('option',select,'').value='';
  for(const code of offer.regions){const option=make('option',select,countryName(code,language));option.value=code;}
  const other=make('option',select,t.other);other.value='other';
  const agreeLabel=make('label',body);agreeLabel.className='consent-field';
  const agree=make('input',agreeLabel);agree.type='checkbox';agree.name='ai-consent-agree';make('span',agreeLabel,t.agree);
  const give=make('button',body,t.give);give.type='button';
  select.addEventListener('change',()=>{status.textContent=select.value==='other'?t.region:'';});
  give.addEventListener('click',()=>{
   if(select.value==='other'){status.textContent=t.region;return;}
   if(!adult.checked||!agree.checked||!select.value){status.textContent=t.required;return;}
   run('PUT',{provider:offer.provider,version:offer.version,adult:true,consent:true,country:select.value},t.saved);
  });
 }
 // Signed-out visitors and servers without the offer see nothing here. The
 // panel usually mounts before Firebase has restored the session, so it asks
 // again whenever the signed-in account changes instead of only once.
 // Signed out, the server only says whether AI reading is offered at all; when it
 // is, the panel asks the visitor to sign in instead of staying invisible. If
 // the server cannot be reached the visitor sees that too, never an empty gap.
 let generation=0,unsubscribe=null;
 const untilAwake=async(attempt,current)=>{
  const deadline=now()+wakeMs;
  for(;;){
   try{return await attempt();}
   catch(error){if(!error?.transient||!alive||current!==generation||now()+WAKE_STEP>deadline)throw error;await sleep(WAKE_STEP);}
  }
 };
 const publicRead=async()=>{
  const response=await fetchImpl('/api/ai-consent',{method:'GET',credentials:apiCredentials(),signal:AbortSignal.timeout(20000)}).catch(error=>{throw transient(Object.assign(Error('unreachable'),{cause:error}));});
  const data=await response.json().catch(()=>null);
  if(typeof data?.available!=='boolean')throw response.status>=500||response.ok||!data?transient(Error('unexpected')):Error('unavailable');
  return data.available?{signIn:true,provider:typeof data.provider==='string'?data.provider:null}:null;
 };
 const publicOffer=current=>untilAwake(publicRead,current).catch(()=>({blocked:'error'}));
 const signedOut=current=>publicOffer(current).then(next=>{if(alive&&current===generation){offer=next;render();}});
 const load=()=>{const current=++generation;offer={checking:true};render();return untilAwake(()=>request('GET'),current).then(data=>{if(alive&&current===generation){offer=data;render();}}).catch(error=>{if(!alive||current!==generation)return;if(error?.noSignIn){offer=null;render();return;}if(error?.signedOut)return signedOut(current);offer={blocked:error?.status===403&&error?.code==='account_not_enrolled'?'notEnrolled':'error'};render();});};
 let first;
 const ready=new Promise(resolve=>{first=resolve;});
 Promise.resolve().then(()=>onAuth(user=>{
  if(!alive)return;
  if(!user){const current=++generation;offer={checking:true};render();status.textContent='';signedOut(current).then(first);return;}
  load().then(first);
 })).then(stop=>{unsubscribe=typeof stop==='function'?stop:null;if(!alive)unsubscribe?.();}).catch(()=>{load().then(first);});
 return {section,ready,cleanup(){alive=false;unsubscribe?.();section.remove();}};
}
