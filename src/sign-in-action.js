import {signIn,setKeepSignedIn,keepSignedIn,getAccountCapability} from './auth.js';
import {betaText} from './public-beta-copy.js';
import {rateLimitText} from './rate-limit-copy.js';
import {setGoogleButtonContent} from './google-mark.js';
// A visible, in-place sign-in recovery action for panels whose data is private.
// The panel is responsible for remounting after 'bursyar:identity'; this control
// never renders or stores any account detail.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const signInActionCopy={
 en:{action:'Sign in to continue',busy:'Opening sign-in…',failed:'Sign-in unavailable. Check the account configuration, then try again.',note:'This section is private to your account. You can keep browsing and assessing without signing in.',keepSignedIn:'Keep me signed in on this device',keepSignedInNote:'Only tick this on a device you control. It stores a refresh token in this browser until you sign out.',popupClosed:'Sign-in was cancelled. Try again when you are ready.',closedPilot:'This is an invitation-only pilot',notEnrolled:'This Google account is valid, but it has not been enrolled for private storage yet. Ask the person who invited you to enrol this exact address, then press “Check again”.',checkAgain:'Check again',requestAccess:'Request access',enrolled:'Signed in and enrolled.',checking:'Checking this account…',emailUnverified:'Verify your email address first. Open the link we sent you, then press “Check again”.',emailUnverifiedTitle:'Verify your email address',unavailable:'Access check unavailable',backendError:'The BursYar server could not be reached. Check your connection, then press “Check again”.',useEmail:'Sign in with email instead',google:'Continue with Google',jump:'Sign in at the top of this page'},
 fa:{action:'برای ادامه وارد شوید',busy:'در حال باز کردن ورود…',failed:'ورود ممکن نیست. تنظیمات حساب را بررسی و دوباره تلاش کنید.',note:'این بخش خصوصی و مربوط به حساب شماست. می‌توانید بدون ورود به مرور و ارزیابی ادامه دهید.',keepSignedIn:'مرا در این دستگاه وارد نگه دار',keepSignedInNote:'این گزینه را فقط در دستگاهی که کنترل می‌کنید انتخاب کنید. تا خروج، نشانهٔ تازه‌سازی در این مرورگر ذخیره می‌شود.',popupClosed:'ورود لغو شد. هر زمان آماده بودید دوباره تلاش کنید.',closedPilot:'این برنامهٔ آزمایشی فقط با دعوت است',notEnrolled:'این حساب گوگل معتبر است، اما هنوز برای ذخیرهٔ خصوصی مجاز نشده است. از کسی که شما را دعوت کرده بخواهید همین نشانی را مجاز کند و سپس «بررسی دوباره» را بزنید.',checkAgain:'بررسی دوباره',requestAccess:'درخواست دسترسی',enrolled:'وارد شدید و حساب مجاز است.',checking:'در حال بررسی این حساب…',emailUnverified:'اول نشانی ایمیل خود را تأیید کنید. پیوندی را که فرستادیم باز کنید و سپس «بررسی دوباره» را بزنید.',emailUnverifiedTitle:'نشانی ایمیل خود را تأیید کنید',unavailable:'بررسی دسترسی ممکن نشد',backendError:'سرور بورس‌یار در دسترس نبود. اتصال خود را بررسی کنید و سپس «بررسی دوباره» را بزنید.',useEmail:'به جای آن با ایمیل وارد شوید',google:'ادامه با گوگل',jump:'در بالای همین صفحه وارد شوید'},
 ps:{action:'د دوام لپاره ننوځئ',busy:'ننوتل پرانیستل کېږي…',failed:'ننوتل ممکن نه دي. د حساب تنظیمات وګورئ او بیا هڅه وکړئ.',note:'دا برخه ستاسو حساب ته ځانګړې ده. پرته له ننوتلو هم کولای شئ وګورئ او ارزونه وکړئ.',keepSignedIn:'په دې وسیله ننوتلی وساتئ',keepSignedInNote:'دا یوازې په هغه وسیله وټاکئ چې کنټرول یې لرئ. تر وتلو پورې په دې براوزر کې د تازه کولو ټوکن ساتل کېږي.',popupClosed:'ننوتل لغوه شول. کله چې چمتو یاست بیا هڅه وکړئ.',closedPilot:'دا یوازې د بلنې له مخې ازموینه ده',notEnrolled:'دا ګوګل حساب سم دی، خو لا د شخصي ساتنې لپاره نه دی منل شوی. له هغه چا وغواړئ چې تاسو یې بللي دي همدا پته ومني، بیا «بیا کتنه» وټاکئ.',checkAgain:'بیا کتنه',requestAccess:'د لاسرسي غوښتنه',enrolled:'ننوتل شول او حساب منل شوی دی.',checking:'دا حساب کتل کېږي…',emailUnverified:'لومړی خپله برېښنالیک پته تایید کړئ. هغه لینک پرانیزئ چې درمو لېږلی، بیا «بیا کتنه» وټاکئ.',emailUnverifiedTitle:'خپله برېښنالیک پته تایید کړئ',unavailable:'د لاسرسي کتنه ممکنه نه ده',backendError:'د بورس‌یار سرور ته لاسرسی نه شو. خپله اړیکه وګورئ، بیا «بیا کتنه» وټاکئ.',useEmail:'پر ځای یې له برېښنالیک سره ننوځئ',google:'له ګوګل سره دوام ورکړئ',jump:'د همدې پاڼې په سر کې ننوځئ'}
};
// Optional owner-configurable request path (for example a short form URL).
function accessRequestUrl(){
 const value=import.meta.env.VITE_ACCESS_REQUEST_URL;
 try{const url=new URL(value);return url.protocol==='https:'?url.href:null;}catch{return null;}
}
// `compact` is for the second and later private sections of one page: they say
// why they are locked and point to the one full sign-in card at the top, so a
// signed-out student sees a single sign-in panel, not one per section.
export function mountSignInAction(language='en',noteText,{compact=false}={}){
 const t=signInActionCopy[language]??signInActionCopy.en;
 const wrap=document.createElement('div');wrap.className='sign-in-action';
 if(compact){
  const primary=()=>[...document.querySelectorAll('.site .sign-in-action:not(.sign-in-action--compact)')].find(node=>node.querySelector('[data-action=sign-in]:not([hidden])'));
  if(primary()){
   wrap.classList.add('sign-in-action--compact');
   const note=document.createElement('p');note.textContent=noteText??t.note;
   const jump=document.createElement('button');jump.type='button';jump.className='text-button';jump.dataset.action='jump-to-sign-in';jump.textContent=t.jump;
   jump.addEventListener('click',()=>{
    const target=primary();
    if(!target){wrap.replaceWith(mountSignInAction(language,noteText));return;}
    target.scrollIntoView({behavior:'smooth',block:'center'});
    target.querySelector('[data-action=sign-in]')?.focus({preventScroll:true});
   });
   wrap.append(note,jump);
   return wrap;
  }
 }
 const note=document.createElement('p');note.textContent=noteText??t.note;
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
  account.open=true;
 });
 // Async collision recovery opens after the click event has finished, so the
 // outside-click handler cannot close the dialog opened inside the catch.
 const openAccountDialog=()=>setTimeout(()=>{const account=document.querySelector('.site details.account');if(account&&!account.open)account.open=true;},0);
 wrap.append(note,keepLabel,button,useEmail,status,enrolment);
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
  button.disabled=true;status.textContent=t.busy;
  try{
   setKeepSignedIn(keep.checked);
   const mode=await signIn();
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
   status.textContent=error?.code==='auth/popup-closed-by-user'||error?.code==='auth/cancelled-popup-request'?t.popupClosed:t.failed;
  }finally{button.disabled=false;}
 });
 return wrap;
}
