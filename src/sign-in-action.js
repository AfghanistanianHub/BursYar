import {signIn,setKeepSignedIn,keepSignedIn,getAccountCapability} from './auth.js';
import {betaText} from './public-beta-copy.js';
import {rateLimitText} from './rate-limit-copy.js';
import {setGoogleButtonContent} from './google-mark.js';
import {authHostStatus,authHostNotice,signInDisabled} from './auth-host.js';
import {authText} from './auth-copy.js';
import {AUTH_ACTION_TIMEOUT_MS,withTimeout} from './auth-status.js';
// A visible, in-place sign-in recovery action for panels whose data is private.
// The panel is responsible for remounting after 'bursyar:identity'; this control
// never renders or stores any account detail.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const signInActionCopy={
 en:{action:'Sign in to continue',busy:'Opening sign-in…',failed:'Sign-in unavailable. Check the account configuration, then try again.',note:'This section is private to your account. You can keep browsing and assessing without signing in.',keepSignedIn:'Keep me signed in on this device',keepSignedInNote:'Only tick this on a device you control. It keeps you signed in on this browser until you sign out.',popupClosed:'Sign-in was cancelled. Try again when you are ready.',timeout:'Sign-in is taking longer than expected. Check your connection and try again. If you already signed in, the page will update when it finishes.',busyNote:'Another sign-in is still finishing. If a Google sign-in window is open, close it, then try again.',closedPilot:'This is an invitation-only pilot',notEnrolled:'This Google account is valid, but it has not been enrolled for private storage yet. Ask the person who invited you to enrol this exact address, then press “Check again”.',checkAgain:'Check again',requestAccess:'Request access',enrolled:'Signed in and enrolled.',checking:'Checking this account…',emailUnverified:'Verify your email address first. Open the link we sent you, then press “Check again”.',emailUnverifiedTitle:'Verify your email address',unavailable:'Access check unavailable',backendError:'The BursYar server could not be reached. Check your connection, then press “Check again”.',useEmail:'Sign in with email instead',google:'Continue with Google',jump:'Go to sign-in'},
 fa:{action:'برای ادامه وارد شوید',busy:'در حال باز کردن ورود…',failed:'ورود ممکن نیست. تنظیمات حساب را بررسی و دوباره تلاش کنید.',note:'این بخش خصوصی و مربوط به حساب شماست. می‌توانید بدون ورود به مرور و ارزیابی ادامه دهید.',keepSignedIn:'مرا در این دستگاه وارد نگه دار',keepSignedInNote:'این گزینه را فقط در دستگاهی که کنترل می‌کنید انتخاب کنید. تا خروج، ورود شما در این مرورگر نگه داشته می‌شود.',popupClosed:'ورود لغو شد. هر زمان آماده بودید دوباره تلاش کنید.',timeout:'ورود بیش از حد انتظار طول کشید. اتصال خود را بررسی و دوباره تلاش کنید. اگر قبلاً وارد شده‌اید، با کامل شدن کار صفحه به‌روز می‌شود.',busyNote:'یک ورود دیگر هنوز کامل نشده است. اگر پنجرهٔ ورود گوگل باز است، آن را ببندید و دوباره تلاش کنید.',closedPilot:'این برنامهٔ آزمایشی فقط با دعوت است',notEnrolled:'این حساب گوگل معتبر است، اما هنوز برای ذخیرهٔ خصوصی مجاز نشده است. از کسی که شما را دعوت کرده بخواهید همین نشانی را مجاز کند و سپس «بررسی دوباره» را بزنید.',checkAgain:'بررسی دوباره',requestAccess:'درخواست دسترسی',enrolled:'وارد شدید و حساب مجاز است.',checking:'در حال بررسی این حساب…',emailUnverified:'اول نشانی ایمیل خود را تأیید کنید. پیوندی را که فرستادیم باز کنید و سپس «بررسی دوباره» را بزنید.',emailUnverifiedTitle:'نشانی ایمیل خود را تأیید کنید',unavailable:'بررسی دسترسی ممکن نشد',backendError:'سرور بورس‌یار در دسترس نبود. اتصال خود را بررسی کنید و سپس «بررسی دوباره» را بزنید.',useEmail:'به جای آن با ایمیل وارد شوید',google:'ادامه با گوگل',jump:'رفتن به بخش ورود'},
 ps:{action:'د دوام لپاره ننوځئ',busy:'ننوتل پرانیستل کېږي…',failed:'ننوتل ممکن نه دي. د حساب تنظیمات وګورئ او بیا هڅه وکړئ.',note:'دا برخه ستاسو حساب ته ځانګړې ده. پرته له ننوتلو هم کولای شئ وګورئ او ارزونه وکړئ.',keepSignedIn:'په دې وسیله ننوتلی وساتئ',keepSignedInNote:'دا یوازې په هغه وسیله وټاکئ چې کنټرول یې لرئ. تر وتلو پورې به تاسو په دې براوزر کې ننوتلي وساتل شئ.',popupClosed:'ننوتل لغوه شول. کله چې چمتو یاست بیا هڅه وکړئ.',timeout:'ننوتل له تمې ډېر وخت ونیو. خپله اړیکه وګورئ او بیا هڅه وکړئ. که مخکې ننوتلي یاست، پاڼه به د بشپړېدو سره تازه شي.',busyNote:'بل ننوتل لا بشپړ نه دی. که د ګوګل د ننوتلو کړکۍ پرانیستې ده، هغه وتړئ، بیا هڅه وکړئ.',closedPilot:'دا یوازې د بلنې له مخې ازموینه ده',notEnrolled:'دا ګوګل حساب سم دی، خو لا د شخصي ساتنې لپاره نه دی منل شوی. له هغه چا وغواړئ چې تاسو یې بللي دي همدا پته ومني، بیا «بیا کتنه» وټاکئ.',checkAgain:'بیا کتنه',requestAccess:'د لاسرسي غوښتنه',enrolled:'ننوتل شول او حساب منل شوی دی.',checking:'دا حساب کتل کېږي…',emailUnverified:'لومړی خپله برېښنالیک پته تایید کړئ. هغه لینک پرانیزئ چې درمو لېږلی، بیا «بیا کتنه» وټاکئ.',emailUnverifiedTitle:'خپله برېښنالیک پته تایید کړئ',unavailable:'د لاسرسي کتنه ممکنه نه ده',backendError:'د بورس‌یار سرور ته لاسرسی نه شو. خپله اړیکه وګورئ، بیا «بیا کتنه» وټاکئ.',useEmail:'پر ځای یې له برېښنالیک سره ننوځئ',google:'له ګوګل سره دوام ورکړئ',jump:'د ننوتلو برخې ته لاړ شئ'}
};
// Optional owner-configurable request path (for example a short form URL).
function accessRequestUrl(){
 const value=import.meta.env.VITE_ACCESS_REQUEST_URL;
 try{const url=new URL(value);return url.protocol==='https:'?url.href:null;}catch{return null;}
}
// `shared` sign-in panels belong to one page (the profile and documents
// workspace). The first one in reading order shows the full sign-in card; the
// others collapse to one line that says why they are locked and moves focus
// to that card, so a signed-out student sees a single Google button.
const SHARED_SCOPE='details.workspace';
export function settleSharedSignIn(){
 const groups=new Map();
 for(const node of document.querySelectorAll('.site .sign-in-action[data-shared]')){
  const scope=node.closest(SHARED_SCOPE)??document.body;
  if(!groups.has(scope))groups.set(scope,[]);
  groups.get(scope).push(node);
 }
 for(const nodes of groups.values())nodes.forEach((node,index)=>node.classList.toggle('sign-in-action--compact',index>0));
}
// `why` adds the reason an account is needed under the first line. `onStart` runs
// when the student chooses either way of signing in from this panel.
export function mountSignInAction(language='en',noteText,{shared=false,why='',onStart}={}){
 const t=signInActionCopy[language]??signInActionCopy.en;
 const wrap=document.createElement('div');wrap.className='sign-in-action';
 const hostStatus=authHostStatus();
 const hostNotice=authHostNotice(language,hostStatus);
 let hostBox=null;
 const showHostNotice=()=>{
  button.hidden=true;keepLabel.hidden=true;status.textContent='';
  if(hostBox){if(!hostBox.isConnected)wrap.insertBefore(hostBox,useEmail);return;}
  hostBox=document.createElement('div');hostBox.className='sign-in-host-note';
  const text=document.createElement('p');text.textContent=hostNotice.body;
  hostBox.append(text);
  if(hostNotice.recoveryUrl){
   const link=document.createElement('a');link.className='primary-link';link.href=hostNotice.recoveryUrl;link.textContent=hostNotice.action;
   hostBox.append(link);
  }
  wrap.insertBefore(hostBox,useEmail);
 };
 if(shared){
  wrap.dataset.shared='true';
  const row=document.createElement('div');row.className='sign-in-compact';
  const rowNote=document.createElement('p');rowNote.textContent=noteText??t.note;
  const jump=document.createElement('button');jump.type='button';jump.className='text-button';jump.dataset.action='jump-to-sign-in';jump.textContent=t.jump;
  jump.addEventListener('click',()=>{
   const scope=wrap.closest(SHARED_SCOPE)??document;
   const target=scope.querySelector('.sign-in-action[data-shared]:not(.sign-in-action--compact)');
   if(!target||target===wrap)return;
   target.scrollIntoView({behavior:'smooth',block:'center'});
   const focusTarget=target.querySelector('[data-action=sign-in]:not([hidden])')??target.querySelector('[data-action=sign-in-email]');
   focusTarget?.focus({preventScroll:true});
  });
  row.append(rowNote,jump);
  wrap.append(row);
  // The caller inserts the panel after this returns, sometimes only after an
  // await, so wait until it is actually in the page before settling which
  // panel is the full one.
  const settleWhenPlaced=(tries=0)=>{
   if(wrap.isConnected){settleSharedSignIn();return;}
   if(tries<400)setTimeout(()=>settleWhenPlaced(tries+1),25);
  };
  setTimeout(settleWhenPlaced,0);
 }
 const note=document.createElement('p');note.textContent=noteText??t.note;
 const reason=why?document.createElement('p'):null;
 if(reason){note.className='sign-in-title';reason.className='sign-in-why';reason.textContent=why;}
 const keepLabel=document.createElement('label');keepLabel.className='sign-in-keep';
 const keep=document.createElement('input');keep.type='checkbox';keep.checked=keepSignedIn();
 const keepText=document.createElement('span');keepText.textContent=t.keepSignedIn;
 const keepHint=document.createElement('small');keepHint.textContent=t.keepSignedInNote;
 keepLabel.append(keep,keepText,keepHint);
 const button=document.createElement('button');button.type='button';button.className='primary-link';button.dataset.action='sign-in';setGoogleButtonContent(button,t.google);
 const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const enrolment=document.createElement('div');enrolment.className='sign-in-enrolment';enrolment.hidden=true;
 const enrolmentTitle=document.createElement('strong');enrolmentTitle.textContent=t.closedPilot;
 const enrolmentText=document.createElement('p');enrolmentText.textContent=t.notEnrolled;
 const actions=document.createElement('div');actions.className='secondary-actions';
 const again=document.createElement('button');again.type='button';again.className='primary-link secondary';again.dataset.action='check-enrolment';again.textContent=t.checkAgain;
 const request=document.createElement('a');request.className='text-button';request.textContent=t.requestAccess;
 const requestUrl=accessRequestUrl();
 if(requestUrl){request.href=requestUrl;request.target='_blank';request.rel='noopener noreferrer';}else request.hidden=true;
 actions.append(again,request);
 enrolment.append(enrolmentTitle,enrolmentText,actions);
 // The Google button stays the quick path; students with an email/password
 // account open the account dialog, which holds every sign-in method.
 const useEmail=document.createElement('button');useEmail.type='button';useEmail.className='text-button';useEmail.dataset.action='sign-in-email';useEmail.textContent=t.useEmail;
 useEmail.addEventListener('click',event=>{
  const account=document.querySelector('.site details.account');
  if(!account)return;
  // The document's outside-click handler would immediately close this dialog.
  event.stopPropagation();
  onStart?.();
  account.open=true;
 });
 // Async collision recovery opens after the click event has finished, so the
 // outside-click handler cannot close the dialog opened inside the catch.
 const openAccountDialog=()=>setTimeout(()=>{const account=document.querySelector('.site details.account');if(account&&!account.open)account.open=true;},0);
 wrap.append(note,...(reason?[reason]:[]),keepLabel,button,useEmail,status,enrolment);
 // Sign-in is off for this whole version: say so, and offer no way in that
 // cannot work.
 if(signInDisabled()){
  for(const control of [keepLabel,button,useEmail])control.remove();
  status.textContent=authText(language).configuration;
  return wrap;
 }
 if(!hostStatus.available)showHostNotice();
 async function verify(){
  status.textContent=t.checking;
  let capability;
  try{capability=await getAccountCapability();}
  catch{capability={enrolled:false,enrollment:'unreachable'};}
  if(capability?.enrolled===true){
   enrolment.hidden=true;button.hidden=true;status.textContent=t.enrolled;
   document.dispatchEvent(new Event('bursyar:identity'));
  }else if(capability?.enrollment==='email_unverified'){
   // The address must be verified before any enrolment can apply.
   enrolment.hidden=false;enrolmentTitle.textContent=t.emailUnverifiedTitle;enrolmentText.textContent=t.emailUnverified;status.textContent='';
  }else if(['unreachable','unknown'].includes(capability?.enrollment)||capability?.authenticated===false){
   // A server outage or rejected session is not a closed pilot; keep retry visible.
   enrolment.hidden=false;enrolmentTitle.textContent=t.unavailable;enrolmentText.textContent=capability?.reason==='rate_limited'?rateLimitText(language):t.backendError;status.textContent='';
  }else{
   const refused={...t,...betaText(language,'signIn')};
   enrolment.hidden=false;enrolmentTitle.textContent=refused.closedPilot;enrolmentText.textContent=refused.notEnrolled;status.textContent='';
  }
 }
 again.addEventListener('click',()=>{again.disabled=true;verify().catch(()=>{status.textContent=t.failed;}).finally(()=>{again.disabled=false;});});
 button.addEventListener('click',async()=>{
  if(!authHostStatus().available){showHostNotice();return;}
  button.disabled=true;status.textContent=t.busy;
  onStart?.();
  try{
   setKeepSignedIn(keep.checked);
   const mode=await withTimeout(signIn(),AUTH_ACTION_TIMEOUT_MS);
   // A redirect leaves the page; state is restored on return.
   if(mode==='redirect')return;
   await verify();
  }catch(error){
   // A Google address that already has a password account needs the account
   // dialog's password prompt and linking offer, not a generic failure.
   if(error?.code==='auth/account-exists-with-different-credential'&&error.linkEmail){
    status.textContent='';
    document.dispatchEvent(new Event('bursyar:account-updated'));
    openAccountDialog();
    return;
   }
   if(error?.code==='auth/unauthorized-domain'){showHostNotice();return;}
   status.textContent=error?.code==='auth/popup-closed-by-user'||error?.code==='auth/cancelled-popup-request'?t.popupClosed:error?.code==='timeout'||error?.code==='auth/timeout'?t.timeout:error?.code==='auth/operation-in-progress'?t.busyNote:t.failed;
  }finally{button.disabled=false;}
 });
 return wrap;
}
