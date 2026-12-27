import {apiCredentials} from './api-credentials.js';
import {persistenceFor} from './auth-persistence.js';
import {FIRST_REQUEST_TIMEOUT_MS} from './document-request.js';
import {setEnrollmentMode} from './enrollment-mode.js';
import {normalizeEmail,cleanName,displayNameFrom,actionCodeSettings,sendWithContinueFallback,createEmailDeliveryGuard,emailAuthProblem,accountSummary as summary,collisionEmail} from './auth-email.js';
import {authHostStatus,resolveAuthDomain} from './auth-host.js';
import {createPendingGoogleLinkStore} from './auth-linking.js';
import {createEmailAccount} from './auth-registration.js';
import {createOperationGate} from './auth-operation.js';
let session;
// A Google sign-in that found an existing password account for the same
// address. The credential stays in memory only, expires, and is cleared by
// cancellation, sign-out or a sign-in for another address.
const pendingGoogleLink=createPendingGoogleLinkStore();
// One identity operation (Google, email sign-in, registration, linking) runs
// at a time. A timed-out Firebase call still holds the gate until it settles,
// so a quick retry cannot start a second account or a conflicting session.
const identityGate=createOperationGate();
// A sign-in that returned by redirect can end with an error before the account
// panel mounts. Keep the reason in memory for that one page so the panel can
// explain it or open the collision password prompt.
let redirectIssue=null;
let emailGuard=null;
const getEmailGuard=()=>emailGuard??(emailGuard=createEmailDeliveryGuard());
const KEEP_KEY='bursyar:keep-signed-in';
// A build without Firebase configuration is a supported state: deterministic and
// local features keep working and only sign-in is unavailable. Callers must be
// able to tell it apart from a real authentication failure so it is reported
// inline instead of as an unexpected client error.
// Session decision (BY-07): a reload, tab restore or phone lock must not sign
// the student out. The default is browser-session persistence, so the Firebase
// refresh token lives for this browser session only. "Keep me signed in on this
// device" is an explicit opt-in to local persistence and says so in the UI.
export function keepSignedIn(){try{return localStorage.getItem(KEEP_KEY)==='true';}catch{return false;}}
export function setKeepSignedIn(keep){try{keep?localStorage.setItem(KEEP_KEY,'true'):localStorage.removeItem(KEEP_KEY);}catch{/* blocked storage keeps the session default */}}
// Popups are blocked in iOS Safari and inside Telegram/Instagram/Facebook
// webviews; those environments must fall back to a full-page redirect.
const redirectErrors=new Set(['auth/popup-blocked','auth/operation-not-supported-in-this-environment']);
async function getSession(){
 if(!session)session=(async()=>{
  const env=import.meta.env;
  const apiKey=env.VITE_FIREBASE_API_KEY,projectId=env.VITE_FIREBASE_PROJECT_ID;
  const hostname=typeof location!=='undefined'?location.hostname:'';
  const origin=typeof location!=='undefined'?location.origin:'';
  // firebase-hosted keeps the cross-origin firebaseapp.com handler; the
  // selected same-origin mode resolves to this exact authorized hostname so
  // browser storage blocking cannot break redirect sign-in.
  const authDomain=resolveAuthDomain({env,hostname,origin});
  if(!apiKey||!projectId||!authDomain)throw Error('Firebase sign-in is not configured');
  const [{initializeApp},sdk]=await Promise.all([import('firebase/app'),import('firebase/auth')]);
  const auth=sdk.getAuth(initializeApp({apiKey,projectId,authDomain}));
  // Local verification runs against the Firebase Auth emulator. The DEV guard
  // keeps this unreachable in a production build, so a shipped bundle can never
  // be redirected to a local emulator by an environment variable.
  if(import.meta.env.DEV&&import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)
   sdk.connectAuthEmulator(auth,import.meta.env.VITE_FIREBASE_AUTH_EMULATOR,{disableWarnings:true});
  // Firebase exports browserLocalPersistence; there is no localPersistence
  // export, and passing undefined rejected every load after opting in.
  await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
  // Consume the result of a redirect sign-in before anything reads the state.
  // A normal page load has no pending result, which is not an error.
  try{await sdk.getRedirectResult(auth);}catch(error){
   if(error?.code==='auth/account-exists-with-different-credential'){
    const credential=sdk.GoogleAuthProvider.credentialFromError(error);
    const email=collisionEmail(error);
    if(credential&&email){pendingGoogleLink.set(email,credential);redirectIssue='link';}
    else redirectIssue='auth/unexpected';
   }else if(error?.code==='auth/popup-closed-by-user'||error?.code==='auth/cancelled-popup-request'){
    /* A closed redirect window needs no error message. */
   }else if(typeof error?.code==='string')redirectIssue=error.code;
   else if(error?.message!=='Firebase sign-in is not configured')redirectIssue='auth/unexpected';
  }
  await auth.authStateReady();
  // Every verification/reset mail goes through the same bounded recovery guard:
  // one network attempt per explicit request, no immediate continue-URL retry,
  // a cached unsupported origin, a per-address cooldown after throttling, and
  // in-flight duplicate coalescing in this tab and across tabs. The SDK surface
  // stays unchanged for callers.
  const guardedSdk=new Proxy(sdk,{get(target,prop){
   if(prop==='sendEmailVerification')return (user,settings)=>getEmailGuard().send({action:'verification',email:user?.email,settings,dispatch:value=>value===undefined?target.sendEmailVerification(user):target.sendEmailVerification(user,value)});
   if(prop==='sendPasswordResetEmail')return (auth,email,settings)=>getEmailGuard().send({action:'resetPassword',email,settings,dispatch:value=>value===undefined?target.sendPasswordResetEmail(auth,email):target.sendPasswordResetEmail(auth,email,value)});
   return target[prop];
  }});
  return {auth,sdk:guardedSdk};
 })().catch(error=>{session=undefined;throw error;});
 return session;
}
export async function signIn(){
 const {auth,sdk}=await getSession();
 if(!authHostStatus().available)throw Object.assign(Error('Google sign-in is unavailable at this site address'),{code:'auth/unauthorized-domain'});
 return identityGate.run('google',async()=>{
  // The keep-signed-in box can change after the session was created; apply
  // the current choice to the sign-in that follows it.
  await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
  const provider=new sdk.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  try{await sdk.signInWithPopup(auth,provider);pendingGoogleLink.clear();return 'popup';}
  catch(error){
   if(redirectErrors.has(error?.code)){await sdk.signInWithRedirect(auth,provider);return 'redirect';}
   // One address, one student record: Firebase refuses to make a second account
   // when a password account already owns this address. Keep the Google
   // credential in memory and ask for the password; linking then adds Google to
   // the same UID instead of creating a duplicate.
   if(error?.code==='auth/account-exists-with-different-credential'){
    const credential=sdk.GoogleAuthProvider.credentialFromError(error);
    const email=collisionEmail(error);
    if(credential&&email){pendingGoogleLink.set(email,credential);error.linkEmail=email;}
   }
   throw error;
  }
 });
}
function settingsForEmail(){
 const status=authHostStatus();
 const origin=typeof location!=='undefined'?location.origin:'';
 // Once Firebase rejects this origin's continue URL, stop sending it for the
 // rest of the browser session; the default action handler still delivers mail.
 if(getEmailGuard().isUnsupportedOrigin(origin))return undefined;
 const emulator=Boolean(import.meta.env.DEV&&import.meta.env.VITE_FIREBASE_AUTH_EMULATOR);
 return actionCodeSettings({origin,authorized:status.available,hosts:status.hosts,allowLoopback:emulator});
}
// The signed-in student's own account, for their own screens only.
export async function currentAccount(){const {auth}=await getSession();return summary(auth.currentUser);}
// Email/password, verification, recovery and linking. Every action returns
// only what the screen needs; errors keep their Firebase code for localized
// copy and never reach the page as raw text.
export async function accountAction(action,input={}){
 const {auth,sdk}=await getSession();
 switch(action){
  case 'pendingLink':return pendingGoogleLink.peek();
  case 'peekRedirectIssue':return redirectIssue;
  case 'takeRedirectIssue':{const issue=redirectIssue;redirectIssue=null;return issue;}
  case 'cancelLink':pendingGoogleLink.clear();return null;
  case 'signIn':{
   return identityGate.run('email-sign-in',async()=>{
    await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
    const email=normalizeEmail(input.email);
    const result=await sdk.signInWithEmailAndPassword(auth,email,String(input.password??''));
    let linked=false;
    // Use the signed-in account's own address so a mismatched account can
    // never consume or link another address's pending Google credential.
    const pending=pendingGoogleLink.consume(result.user?.email??email);
    if(pending){
     await sdk.linkWithCredential(result.user,pending);
     linked=true;
     await result.user.getIdToken(true);
    }
    return {linked,account:summary(result.user)};
   });
  }
  case 'create':{
   return identityGate.run('create-account',async()=>{
    await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
    const outcome=await createEmailAccount({
     sdk,auth,email:normalizeEmail(input.email),password:String(input.password??''),
     displayName:displayNameFrom(input.givenName,input.familyName),
     // The name goes only on the student's own Firebase sign-in profile, like a
     // Google name. It is not copied into BursYar's private personal details.
     sendVerification:user=>sendWithContinueFallback(settings=>settings?sdk.sendEmailVerification(user,settings):sdk.sendEmailVerification(user),settingsForEmail())
    });
    pendingGoogleLink.clear();
    // The account exists now. Report profile and delivery outcomes separately
    // so the screen never says "failed" for an existing account and never says
    // "sent" unless Firebase accepted the verification request.
    return {profileUpdated:outcome.profileUpdated,profileUpdateProblem:outcome.profileUpdateProblem,verificationSent:outcome.verificationSent,verificationReason:outcome.verificationReason,verificationRetryAfter:outcome.verificationRetryAfter,account:summary(outcome.user)};
   });
  }
  case 'sendVerification':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   await sendWithContinueFallback(settings=>settings?sdk.sendEmailVerification(auth.currentUser,settings):sdk.sendEmailVerification(auth.currentUser),settingsForEmail());return true;
  }
  case 'refreshVerification':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   await sdk.reload(auth.currentUser);
   // The server reads email_verified from the ID token, so a fresh token is
   // what actually lets a newly verified address reach private routes.
   if(auth.currentUser.emailVerified)await auth.currentUser.getIdToken(true);
   return summary(auth.currentUser);
  }
  case 'updateDisplayName':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   // Only the student's own Firebase sign-in profile changes here. Server-side
   // personal details and enrolment stay separate records.
   await sdk.updateProfile(auth.currentUser,{displayName:cleanName(input.displayName)});
   return summary(auth.currentUser);
  }
  case 'resetPassword':
   // Firebase answers the same way whether or not the address has an account
   // when enumeration protection is on; the screen says the same in both cases.
   await sendWithContinueFallback(settings=>settings?sdk.sendPasswordResetEmail(auth,normalizeEmail(input.email),settings):sdk.sendPasswordResetEmail(auth,normalizeEmail(input.email)),settingsForEmail());return true;
  case 'linkGoogle':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   return identityGate.run('link-google',async()=>{
    const provider=new sdk.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    try{await sdk.linkWithPopup(auth.currentUser,provider);}
    catch(error){
     if(redirectErrors.has(error?.code)){await sdk.linkWithRedirect(auth.currentUser,provider);return 'redirect';}
     throw error;
    }
    pendingGoogleLink.clear();
    await auth.currentUser.getIdToken(true);
    return summary(auth.currentUser);
   });
  }
  default:throw Error('Unknown account action');
 }
}
export async function signOut(){const {auth,sdk}=await getSession();pendingGoogleLink.clear();redirectIssue=null;await sdk.signOut(auth);setKeepSignedIn(false);}
export async function onAuthChange(callback){
 const {auth,sdk}=await getSession();
 let lastUid=auth.currentUser?.uid??null;
 return sdk.onAuthStateChanged(auth,user=>{
  const uid=user?.uid??null;
  // The listener can fire before the password sign-in promise resolves, so
  // keep a matching-address credential during that redeem step and clear it on
  // sign-out or a different account.
  pendingGoogleLink.accountChanged(user,lastUid);
  lastUid=uid;
  callback(user);
 });
}
export async function getInferenceToken(){
 const {auth}=await getSession();if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
 return auth.currentUser.getIdToken();
}
// Capability probe (BY-02). A valid Google identity is not the same as an
// enrolled pilot account; only the server decides, and this never authorises
// a private route by itself.
export async function getAccountCapability(){
 const {auth}=await getSession();
 if(!auth.currentUser)return {authenticated:false,enrolled:false,enrollment:'closed_pilot'};
 let token;
 try{token=await auth.currentUser.getIdToken();}
 catch{return {authenticated:true,enrolled:false,enrollment:'unreachable',reason:'token'};
 }
 try{
  // The free-tier backend can take most of a minute to answer its first request
  // after it idles out (BY-05). This probe is often that first request, so it
  // shares the document client's cold-start budget instead of reporting an
  // enrolled account as unreachable after 20 seconds. The result keeps the HTTP
  // status and failure kind so the UI can tell a backend outage from a closed
  // pilot account without guessing.
  const response=await fetch('/api/me',{credentials:apiCredentials(),headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(FIRST_REQUEST_TIMEOUT_MS)});
  if(!response.ok)return {authenticated:true,enrolled:false,enrollment:response.status===401?'unknown':'unreachable',reason:response.status===401?'unauthorized':'backend',status:response.status,...(response.status===429?{reason:'rate_limited'}:{})};
  const body=await response.json();
  if(!body||typeof body!=='object'||typeof body.enrolled!=='boolean')return {authenticated:true,enrolled:false,enrollment:'unreachable',reason:'backend',status:response.status};
  setEnrollmentMode(body.enrollmentMode);
  return {...body,status:response.status};
 }catch(error){
  return {authenticated:true,enrolled:false,enrollment:'unreachable',reason:['TimeoutError','AbortError'].includes(error?.name)?'timeout':'network'};
 }
}
