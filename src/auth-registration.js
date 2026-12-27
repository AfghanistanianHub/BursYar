import {emailAuthProblem} from './auth-email.js';

// Complete email/password registration: create the account, then the optional
// sign-in display name, then send the verification mail. Each later step is
// reported separately so an account that already exists is never shown as a
// failed registration, and the verification step still runs after a name error.
export async function createEmailAccount({sdk, auth, email, password, displayName, sendVerification} = {}) {
 if (!sdk || typeof sdk.createUserWithEmailAndPassword !== 'function') throw TypeError('Firebase SDK is required');
 if (typeof sendVerification !== 'function') throw TypeError('Verification sender is required');
 const result = await sdk.createUserWithEmailAndPassword(auth, email, password);
 let profileUpdated = true;
 let profileUpdateProblem = null;
 if (displayName) {
  try { await sdk.updateProfile(result.user, {displayName}); }
  catch (error) {
   profileUpdated = false;
   profileUpdateProblem = emailAuthProblem(error);
  }
 }
 let verificationSent = true;
 let verificationReason = null;
 let verificationRetryAfter = null;
 try {
  const sent = await sendVerification(result.user);
  // A successful send also starts the resend cooldown. Carry its end time so
  // the resend button is withheld during the cooldown.
  const retryAt = Number(sent?.retryAfter ?? sent?.result?.retryAfter);
  if (Number.isFinite(retryAt) && retryAt > 0) verificationRetryAfter = retryAt;
 } catch (error) {
  verificationSent = false;
  verificationReason = emailAuthProblem(error);
  verificationRetryAfter = Number.isFinite(error?.retryAfter) ? error.retryAfter : null;
 }
 return {user: result.user, profileUpdated, profileUpdateProblem, verificationSent, verificationReason, verificationRetryAfter};
}
