import {apiCredentials} from './api-credentials.js';
import {persistenceFor} from './auth-persistence.js';
import {FIRST_REQUEST_TIMEOUT_MS} from './document-request.js';
import {setEnrollmentMode} from './enrollment-mode.js';
import {normalizeEmail,cleanName,displayNameFrom,actionCodeSettings,sendWithContinueFallback,createEmailDeliveryGuard,emailAuthProblem,accountSummary as summary,collisionEmail} from './auth-email.js';
import {authHostStatus,resolveAuthDomain,signInDisabled} from './auth-host.js';
import {createPendingGoogleLinkStore} from './auth-linking.js';
import {createEmailAccount} from './auth-registration.js';
import {createOperationGate} from './auth-operation.js';
import {createIdentityBroadcaster,remoteSignOutApplies,remoteSignInRequiresReload} from './auth-sync.js';
let session;
let firebaseConfig=null;
let firebaseAppApi=null;
let popupSession=null;
// A Google sign-in that found an existing password account for the same
// address. The credential stays in memory only, expires, and is cleared by
// cancellation, genuine sign-out or a sign-in for another address.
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
// A sign-out that happens while a sign-in or popup is still finishing must
// win: the late answer is discarded instead of signing the student back in.
let signOutEpoch=0;
let crossTab=null;
// Resolves when the first Firebase auth-state callback has reached main.js.
// The account panel waits for it before taking the one-shot redirect issue, so
// the initial signed-out event's panel rebuild cannot swallow the message.
let resolveFirstAuthEvent;
const firstAuthEvent=new Promise(resolve=>{resolveFirstAuthEvent=resolve;});
let firstAuthEventResolved=false;
const markFirstAuthEvent=()=>{if(!firstAuthEventResolved){firstAuthEventResolved=true;resolveFirstAuthEvent();}};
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

function setupCrossTab(auth,sdk){
 if(crossTab)return;
 let storage=null;try{storage=globalThis.localStorage??null;}catch{/* blocked storage */}
 crossTab=createIdentityBroadcaster({
  BroadcastChannelImpl:typeof BroadcastChannel==='function'?BroadcastChannel:null,
  storage,
  target:typeof window!=='undefined'?window:null
 });
 crossTab.subscribe(message=>{
  // A sign-out in another tab ends this tab's session only when it shows the
  // same account; independent non-persisted sessions in other tabs stay intact.
  if(remoteSignOutApplies(message,auth.currentUser?.uid)){
   pendingGoogleLink.clear();redirectIssue=null;
   void sdk.signOut(auth).catch(()=>{});
   return;
  }
  // With the shared "keep me signed in" session, another tab signing in as a
  // different person reloads this tab so no stale private screen survives.
  if(remoteSignInRequiresReload(message,{currentUid:auth.currentUser?.uid??null,keepSignedIn:keepSignedIn()})){
   try{location.reload();}catch{/* non-browser context */}
  }
 });
}
function announceIdentity(type,uid){try{crossTab?.emit({type,uid});}catch{/* channel unavailable */}}

// Track the popup window Firebase opens so an email sign-in can close an
// abandoned Google window instead of waiting for it (A49-15). Only one
// identity operation runs at a time and the original window.open is restored.
function createPopupTracker(){
 let win=null,original=null,popup=null,cancelled=false,rejectCancel=null;
 // A new identity action cancels an abandoned Google popup. Firebase keeps its
 // own popup promise open for up to 10 s after window.close(), so the tracker
 // signals cancellation directly; the gate can then start the email sign-in.
 const signal=new Promise((_,reject)=>{rejectCancel=reject;});
 signal.catch(()=>{});
 return {
  arm(){
   if(win||typeof window==='undefined'||typeof window.open!=='function')return;
   win=window;original=win.open;
   win.open=function(...args){const opened=original.apply(this,args);if(opened)popup=opened;return opened;};
  },
  close(){
   if(cancelled)return;
   cancelled=true;
   try{if(popup&&!popup.closed)popup.close();}catch{/* already closed */}
   popup=null;
   rejectCancel?.(Object.assign(Error('Sign-in was cancelled'),{code:'auth/cancelled-popup-request'}));
  },
  disarm(){try{if(win&&original)win.open=original;}catch{/* window closed */}win=null;original=null;popup=null;},
  get cancelled(){return cancelled;},
  signal
 };
}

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
  if(signInDisabled(env)||!apiKey||!projectId||!authDomain)throw Error('Firebase sign-in is not configured');
  const [appModule,sdk]=await Promise.all([import('firebase/app'),import('firebase/auth')]);
  firebaseAppApi=appModule;
  firebaseConfig={apiKey,projectId,authDomain};
  const app=appModule.initializeApp(firebaseConfig);
  // Choose persistence when Firebase starts so its own cross-tab listener is
  // attached to the storage that actually holds the session (A49-04). Changing
  // persistence later with setPersistence does not move the listener.
  let auth;
  try{auth=sdk.initializeAuth(app,{persistence:persistenceFor(sdk,keepSignedIn()),popupRedirectResolver:sdk.browserPopupRedirectResolver});}
  catch{auth=sdk.getAuth(app);}
  // Local verification runs against the Firebase Auth emulator. The DEV guard
  // keeps this unreachable in a production build, so a shipped bundle can never
  // be redirected to a local emulator by an environment variable.
  if(import.meta.env.DEV&&import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)
   sdk.connectAuthEmulator(auth,import.meta.env.VITE_FIREBASE_AUTH_EMULATOR,{disableWarnings:true});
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
  setupCrossTab(auth,sdk);
  // Every verification/reset mail goes through the same bounded recovery guard:
  // one network attempt per explicit request, no immediate continue-URL retry,
  // a cached unsupported origin, a per-address cooldown after success or
  // throttling, and in-flight duplicate coalescing in this tab and across tabs.
  // The SDK surface stays unchanged for callers.
  const guardedSdk=new Proxy(sdk,{get(target,prop){
   if(prop==='sendEmailVerification')return async (user,settings)=>{
    const result=await getEmailGuard().send({action:'verification',email:user?.email,settings,dispatch:value=>value===undefined?target.sendEmailVerification(user):target.sendEmailVerification(user,value)});
    return {result,retryAfter:getEmailGuard().retryAfter('verification',user?.email)};
   };
   if(prop==='sendPasswordResetEmail')return async (authArg,email,settings)=>{
    const result=await getEmailGuard().send({action:'resetPassword',email,settings,dispatch:value=>value===undefined?target.sendPasswordResetEmail(authArg,email):target.sendPasswordResetEmail(authArg,email,value)});
    return {result,retryAfter:getEmailGuard().retryAfter('resetPassword',email)};
   };
   return target[prop];
  }});
  return {auth,sdk:guardedSdk};
 })().catch(error=>{session=undefined;markFirstAuthEvent();throw error;});
 return session;
}
// Google popup sign-in runs on a separate in-memory Auth instance. Closing an
// abandoned popup or letting its network request finish can then never replace
// or sign out a newer email session in the main Auth instance (A49-15).
function getPopupAuth(sdk){
 if(popupSession)return popupSession;
 const app=firebaseAppApi.initializeApp(firebaseConfig,'bursyar-google-popup');
 const auth=sdk.initializeAuth(app,{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
 if(import.meta.env.DEV&&import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)
  sdk.connectAuthEmulator(auth,import.meta.env.VITE_FIREBASE_AUTH_EMULATOR,{disableWarnings:true});
 popupSession=auth;
 return auth;
}
export async function signIn(){
 const {auth,sdk}=await getSession();
 if(!authHostStatus().available)throw Object.assign(Error('Google sign-in is unavailable at this site address'),{code:'auth/unauthorized-domain'});
 const tracker=createPopupTracker();
 try{
  return await identityGate.run('google',async()=>{
   // The keep-signed-in box can change after the session was created; apply
   // the current choice to the sign-in that follows it.
   await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
   const epoch=signOutEpoch;
   if(tracker.cancelled)throw Object.assign(Error('Sign-in was cancelled'),{code:'auth/popup-closed-by-user'});
   const provider=new sdk.GoogleAuthProvider();
   provider.setCustomParameters({prompt:'select_account'});
   const popupAuth=getPopupAuth(sdk);
   tracker.arm();
   try{
    const popupTask=sdk.signInWithPopup(popupAuth,provider);
    // If the popup answers after another action cancelled it, discard the
    // secondary popup session. The main Auth instance and any newer email
    // session are never touched by the late answer.
    popupTask.then(()=>{
     if(tracker.cancelled)void sdk.signOut(popupAuth).catch(()=>{});
    },()=>{});
    const popupResult=await Promise.race([popupTask,tracker.signal]);
    if(tracker.cancelled)throw Object.assign(Error('Sign-in was cancelled'),{code:'auth/cancelled-popup-request'});
    if(epoch!==signOutEpoch){await sdk.signOut(auth).catch(()=>{});throw Object.assign(Error('Sign-in was cancelled by sign-out'),{code:'auth/popup-closed-by-user'});}
    // Move the completed Google credential into the main Auth instance so the
    // popup's own session never becomes the application session.
    const credential=sdk.GoogleAuthProvider.credentialFromResult(popupResult);
    if(!credential)throw Object.assign(Error('Google credential was not returned'),{code:'auth/unexpected'});
    await sdk.signInWithCredential(auth,credential);
    void sdk.signOut(popupAuth).catch(()=>{});
    if(epoch!==signOutEpoch){await sdk.signOut(auth).catch(()=>{});throw Object.assign(Error('Sign-in was cancelled by sign-out'),{code:'auth/popup-closed-by-user'});}
    pendingGoogleLink.clear();
    announceIdentity('signin',auth.currentUser?.uid??null);
    return 'popup';
   }catch(error){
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
   }finally{tracker.disarm();}
  },{onCancel:()=>tracker.close()});
 }catch(error){tracker.disarm();throw error;}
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
 if(action==='waitForFirstAuthEvent')return firstAuthEvent;
 const {auth,sdk}=await getSession();
 switch(action){
  case 'pendingLink':return pendingGoogleLink.peek();
  case 'peekRedirectIssue':return redirectIssue;
  case 'takeRedirectIssue':{const issue=redirectIssue;redirectIssue=null;return issue;}
  case 'cancelLink':pendingGoogleLink.clear();return null;
  case 'signIn':{
   return identityGate.run('email-sign-in',async()=>{
    await sdk.setPersistence(auth,persistenceFor(sdk,keepSignedIn()));
    const epoch=signOutEpoch;
    const email=normalizeEmail(input.email);
    const result=await sdk.signInWithEmailAndPassword(auth,email,String(input.password??''));
    if(epoch!==signOutEpoch){
     await sdk.signOut(auth).catch(()=>{});
     throw Object.assign(Error('Sign-in was cancelled by sign-out'),{code:'auth/popup-closed-by-user'});
    }
    let linked=false,linkProblem=null,linkRetryable=false;
    // Use the signed-in account's own address so a mismatched account can
    // never consume or link another address's pending Google credential.
    const signedEmail=result.user?.email??email;
    const pending=pendingGoogleLink.consume(signedEmail);
    if(pending){
     try{
      await sdk.linkWithCredential(result.user,pending);
      linked=true;
      await result.user.getIdToken(true);
     }catch(error){
      const key=emailAuthProblem(error);
      if(key==='alreadyLinked'){linked=true;}
      else{
       // The password sign-in already succeeded. Keep that success and report
       // the linking outcome separately instead of showing "Sign-in successful"
       // as if Google had been linked (A49-12).
       linkProblem=key;
       linkRetryable=!['credentialInUse','disabled','emailProviderOff'].includes(key);
       if(linkRetryable)pendingGoogleLink.set(signedEmail,pending);
       else pendingGoogleLink.clear();
      }
     }
    }
    announceIdentity('signin',result.user?.uid??null);
    return {linked,linkProblem,linkRetryable,account:summary(result.user)};
   },{cancelKinds:['google','link-google'],cancelWaitMs:3000});
  }
  case 'retryLink':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   return identityGate.run('link-google',async()=>{
    const email=normalizeEmail(auth.currentUser?.email);
    const pending=pendingGoogleLink.consume(email);
    if(!pending)return {linked:false,linkProblem:'retry',linkRetryable:false,account:summary(auth.currentUser)};
    try{
     await sdk.linkWithCredential(auth.currentUser,pending);
     await auth.currentUser.getIdToken(true);
     return {linked:true,linkProblem:null,linkRetryable:false,account:summary(auth.currentUser)};
    }catch(error){
     const key=emailAuthProblem(error);
     if(key==='alreadyLinked')return {linked:true,linkProblem:null,linkRetryable:false,account:summary(auth.currentUser)};
     const retryable=!['credentialInUse','disabled','emailProviderOff'].includes(key);
     if(retryable)pendingGoogleLink.set(email,pending);
     return {linked:false,linkProblem:key,linkRetryable:retryable,account:summary(auth.currentUser)};
    }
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
    announceIdentity('signin',outcome.user?.uid??null);
    // The account exists now. Report profile and delivery outcomes separately
    // so the screen never says "failed" for an existing account and never says
    // "sent" unless Firebase accepted the verification request.
    return {profileUpdated:outcome.profileUpdated,profileUpdateProblem:outcome.profileUpdateProblem,verificationSent:outcome.verificationSent,verificationReason:outcome.verificationReason,verificationRetryAfter:outcome.verificationRetryAfter,account:summary(outcome.user)};
   },{cancelKinds:['google','link-google'],cancelWaitMs:3000});
  }
  case 'sendVerification':{
   if(!auth.currentUser)throw Object.assign(Error('Sign in required'),{code:'signInRequired'});
   const outcome=await sendWithContinueFallback(settings=>settings?sdk.sendEmailVerification(auth.currentUser,settings):sdk.sendEmailVerification(auth.currentUser),settingsForEmail());
   return {sent:true,retryAfter:Number.isFinite(outcome?.retryAfter)?outcome.retryAfter:null};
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
  case 'resetPassword':{
   // Firebase answers the same way whether or not the address has an account
   // when enumeration protection is on; the screen says the same in both cases.
   const outcome=await sendWithContinueFallback(settings=>settings?sdk.sendPasswordResetEmail(auth,normalizeEmail(input.email),settings):sdk.sendPasswordResetEmail(auth,normalizeEmail(input.email)),settingsForEmail());
   return {sent:true,retryAfter:Number.isFinite(outcome?.retryAfter)?outcome.retryAfter:null};
  }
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
export async function signOut(){
 signOutEpoch++;
 identityGate.cancelActive();
 const {auth,sdk}=await getSession();
 const uid=auth.currentUser?.uid??null;
 pendingGoogleLink.clear();redirectIssue=null;
 await sdk.signOut(auth);
 setKeepSignedIn(false);
 if(uid)announceIdentity('signout',uid);
}
export async function onAuthChange(callback){
 let live;
 try{live=await getSession();}catch(error){markFirstAuthEvent();throw error;}
 const {auth,sdk}=live;
 let lastUid=auth.currentUser?.uid??null;
 return sdk.onAuthStateChanged(auth,user=>{
  const uid=user?.uid??null;
  // The listener can fire before the password sign-in promise resolves, and
  // Firebase always sends an initial signed-out event at page load. The
  // pending-link store keeps a matching-address credential during that redeem
  // step and clears it on a genuine sign-out or a different account.
  pendingGoogleLink.accountChanged(user,lastUid);
  lastUid=uid;
  markFirstAuthEvent();
  callback(user);
 });
}
// Recheck the current identity when a tab regains focus or visibility. A
// disabled account or revoked refresh token ends the local session; a network
// failure keeps it for offline recovery and lets the server decide on the next
// private request.
const SESSION_ENDING_CODES=new Set(['auth/user-disabled','auth/user-not-found','auth/user-token-expired','auth/invalid-user-token','auth/token-revoked','auth/user-mismatch','auth/requires-recent-login']);
// A late background answer applies only to the exact account that was checked:
// a disabled answer for account A must never sign out account B (C50-03).
export function identityEndsSession(error,checkedUser,currentUser){
 return SESSION_ENDING_CODES.has(error?.code)&&currentUser===checkedUser;
}
export async function recheckIdentity(){
 const {auth,sdk}=await getSession();
 const user=auth.currentUser;
 if(!user)return null;
 try{
  await sdk.reload(user);
  await sdk.getIdToken(user,true);
  return summary(auth.currentUser);
 }catch(error){
  if(identityEndsSession(error,user,auth.currentUser)){
   pendingGoogleLink.clear();redirectIssue=null;
   await sdk.signOut(auth).catch(()=>{});
   return null;
  }
  return summary(auth.currentUser);
 }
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
