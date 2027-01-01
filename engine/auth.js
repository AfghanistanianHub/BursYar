import {productionPilotEnrollment} from './pilot-enrollment.js';
import {createFirebaseAccountCheck} from './firebase-account-check.js';
import {initializeApp, applicationDefault, getApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';

// Sanitized startup diagnostic: names only, never credential values.
export function firebaseVerificationGaps(env={}){
 const gaps=[];
 if(!/^[a-z][a-z0-9-]{4,62}$/.test(String(env.FIREBASE_PROJECT_ID??'').trim()))gaps.push('FIREBASE_PROJECT_ID');
 if(!/^[A-Za-z0-9_-]{10,200}$/.test(String(env.FIREBASE_WEB_API_KEY??'').trim()))gaps.push('FIREBASE_WEB_API_KEY');
 return gaps;
}
export function createFirebaseVerifier({projectId, credential=applicationDefault(), webApiKey, accountFetch, onVerificationFailure} = {}) {
  if (!projectId || !/^[a-z][a-z0-9-]{4,62}$/.test(projectId)) throw new Error('Firebase project ID required');
  // Admin SDK accepts emulator unsigned tokens; this executable must never use that mode.
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Auth emulator forbidden in inference server');
  let app=null;
  try{app=getApp('bursyar-inference');}catch{/* No existing instance; initialize below. */}
  if(app){if(app.options?.projectId!==projectId)throw new Error('Firebase project mismatch in inference server');}
  else app=initializeApp({projectId,credential},'bursyar-inference');
  const auth=getAuth(app);
  // Active-provider validation needs the account lookup. Without a web API key
  // the verifier cannot prove the provider is still active, so it fails closed
  // instead of accepting an unchecked session (A49-09).
  if(webApiKey===undefined)return async () => { throw new Error('Firebase account check is not configured'); };
  const checkAccount=createFirebaseAccountCheck({projectId,webApiKey,onFailure:onVerificationFailure,...(accountFetch?{fetchImpl:accountFetch}:{})});
  return async token => {
    let decoded;
    try{decoded=await auth.verifyIdToken(token,false);}
    catch(error){onVerificationFailure?.('jwt');throw error;}
    try{await checkAccount(token,decoded);}
    catch(error){onVerificationFailure?.('account_lookup');throw error;}
    return decoded;
  };
}

// Distinct failures must stay distinct for the client:
//   401 unauthorized         — no valid Firebase identity (sign in again)
//   403 email_not_verified   — an email/password session whose address is not
//                              verified yet (verify the address, then refresh)
//   403 account_not_enrolled — valid identity, but the closed pilot has not
//                              enrolled it yet (request access; do not sign in again)
// Keep the same message text so no account existence is leaked.
export class AuthError extends Error {
  constructor(status, code) { super('Unauthorized'); this.status = status; this.code = code; }
}

// Explicitly supported Firebase sign-in providers. Every other provider
// (github.com, anonymous, phone, custom tokens, or a missing claim) is refused
// with the same 401 so the endpoint never leaks which providers exist.
export const SUPPORTED_SIGN_IN_PROVIDERS = Object.freeze(['google.com', 'password']);
const SUPPORTED_PROVIDERS = new Set(SUPPORTED_SIGN_IN_PROVIDERS);
function isSupportedProvider(provider) {
 return typeof provider === 'string' && SUPPORTED_PROVIDERS.has(provider);
}

/** Verify identity only. Used by the capability probe, never to authorise data. */
export async function identify(header, verify, projectId, pilotEnrollment=productionPilotEnrollment) {
  if (typeof header !== 'string' || header.length > 8192 || !/^Bearer [^\s]+$/.test(header)) throw new AuthError(401, 'unauthorized');
  let user;
  try { user = await verify(header.slice(7)); } catch { throw new AuthError(401, 'unauthorized'); }
  if (!user || typeof user.uid !== 'string' || !user.uid || user.uid.length > 128 || user.aud !== projectId || user.iss !== `https://securetoken.google.com/${projectId}` || !isSupportedProvider(user.firebase?.sign_in_provider)) throw new AuthError(401, 'unauthorized');
  // A session proves only that someone signed in. With one address per student
  // record, every provider (password, Google or anything Firebase later adds)
  // must report the address verified before private access is possible. This
  // also blocks a password account created for someone else's unverified
  // address and a provider whose token reports email_verified:false (A49-16).
  const emailUnverified = user.email_verified !== true;
  return { uid: user.uid, enrolled: !emailUnverified && pilotEnrollment(user) === true, emailUnverified };
}

export async function authenticate(header, verify, projectId, pilotEnrollment=productionPilotEnrollment) {
  const identity = await identify(header, verify, projectId, pilotEnrollment);
  // Verification is checked first so the client can ask for it instead of an
  // enrolment that would not help yet.
  if (identity.emailUnverified) throw new AuthError(403, 'email_not_verified');
  // The server's enrollment policy decides every private route: the closed pilot
  // requires its claim or allowlist, public beta an approved verified account.
  if (!identity.enrolled) throw new AuthError(403, 'account_not_enrolled');
  return identity.uid;
}
