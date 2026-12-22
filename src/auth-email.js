// Email/password rules shared by the account dialog and its tests. Kept free of
// the Firebase SDK so validation and error mapping can be checked in node.
//
// The minimum is stricter than Firebase's default of six characters. If the
// project later enables a stronger Firebase password policy, the server's
// answer (auth/password-does-not-meet-requirements) is still explained.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
const EMAIL_MAX = 254;

export function normalizeEmail(value) {
 return String(value ?? '').trim();
}

// A deliberately small check: the address is confirmed by the verification
// email, not by a pattern. This only catches what cannot possibly be delivered.
export function emailProblem(value) {
 const email = normalizeEmail(value);
 if (!email) return 'emailRequired';
 if (email.length > EMAIL_MAX || /\s/.test(email) || !/^[^@]+@[^@]+\.[^@.]+$/.test(email)) return 'emailInvalid';
 return null;
}

export function passwordProblem(value, {creating = false} = {}) {
 const password = String(value ?? '');
 if (!password) return 'passwordRequired';
 if (!creating) return null;
 if ([...password].length < PASSWORD_MIN) return 'passwordShort';
 if ([...password].length > PASSWORD_MAX) return 'passwordLong';
 return null;
}

// Optional names only. Nothing here is required, and an empty value is valid.
export function cleanName(value) {
 return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function displayNameFrom(givenName, familyName) {
 return [cleanName(givenName), cleanName(familyName)].filter(Boolean).join(' ');
}

// The address of an existing password account that Google sign-in collided with.
// Only a deliverable address is returned; the Google credential itself stays in
// memory in auth.js and is never written to storage.
export function collisionEmail(error) {
 if (error?.code !== 'auth/account-exists-with-different-credential') return null;
 const email = normalizeEmail(error?.customData?.email);
 return emailProblem(email) ? null : email;
}

// Firebase error codes → copy keys. Raw provider text is never shown. With
// Firebase's email-enumeration protection a wrong password and an unknown
// address both arrive as auth/invalid-credential, so they share one message
// that never says whether the address has an account.
export function emailAuthProblem(error) {
 switch (error?.code) {
  case 'auth/invalid-credential':
  case 'auth/invalid-login-credentials':
  case 'auth/wrong-password':
  case 'auth/user-not-found': return 'wrongCredentials';
  case 'auth/invalid-email': return 'emailInvalid';
  case 'auth/missing-password': return 'passwordRequired';
  case 'auth/email-already-in-use': return 'emailInUse';
  case 'auth/weak-password':
  case 'auth/password-does-not-meet-requirements': return 'weakPassword';
  case 'auth/too-many-requests': return 'tooMany';
  case 'auth/network-request-failed': return 'network';
  case 'auth/user-disabled': return 'disabled';
  case 'auth/operation-not-allowed':
  case 'auth/admin-restricted-operation': return 'emailProviderOff';
  case 'auth/credential-already-in-use': return 'credentialInUse';
  case 'auth/provider-already-linked': return 'alreadyLinked';
  case 'auth/requires-recent-login': return 'recentLogin';
  case 'auth/expired-action-code':
  case 'auth/invalid-action-code': return 'linkExpired';
  case 'auth/popup-closed-by-user':
  case 'auth/cancelled-popup-request': return 'cancelled';
  case 'timeout':
  case 'auth/timeout': return 'timeout';
  default: return error?.message === 'Firebase sign-in is not configured' ? 'configuration' : 'retry';
 }
}

// Where Firebase's verification and reset emails send the student back. Only a
// registered HTTPS origin (or a loopback HTTP origin for local development) can
// be a continue URL. The caller's `authorized` flag is not trusted on its own:
// the origin host is checked again against the registered host list, the URL
// may not carry credentials, and an unregistered preview omits the continue URL
// instead of inviting Firebase to reject the email or redirect somewhere unsafe.
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
// Firebase can reject a continue URL when the local host is not an Authorized
// Domain for the live project. Retry the same email action without custom
// settings so Firebase's default action handler still delivers the mail.
const CONTINUE_FALLBACK_CODES = new Set(['auth/unauthorized-continue-uri', 'auth/unauthorized-domain']);
export async function sendWithContinueFallback(send, settings) {
 if (typeof send !== 'function') throw TypeError('Email sender is required');
 try {
  return settings === undefined ? await send() : await send(settings);
 } catch (error) {
  if (!settings || !CONTINUE_FALLBACK_CODES.has(error?.code)) throw error;
  return send();
 }
}

export function actionCodeSettings({origin, authorized, hosts = []}) {
 try {
  if (!authorized) return undefined;
  const url = new URL(String(origin ?? ''));
  if (url.username || url.password) return undefined;
  const host = url.hostname.toLowerCase();
  if (!host) return undefined;
  const allowedHosts = new Set((Array.isArray(hosts) ? hosts : []).map(value => String(value).toLowerCase()).filter(Boolean));
  if (!allowedHosts.has(host)) return undefined;
  const loopback = LOOPBACK_HOSTS.has(host);
  if (url.protocol === 'http:') {
   if (!loopback) return undefined;
  } else if (url.protocol !== 'https:') return undefined;
  return {url: `${url.origin}/#dashboard/account`};
 } catch {
  return undefined;
 }
}

// The signed-in student's own sign-in facts for their own screens. Built from a
// Firebase user object; nothing here authorises anything on the server.
export function accountSummary(user) {
 if (!user || typeof user.uid !== 'string') return null;
 const providers = (Array.isArray(user.providerData) ? user.providerData : []).map(item => item?.providerId).filter(id => typeof id === 'string');
 return {
  uid: user.uid,
  email: typeof user.email === 'string' ? user.email : '',
  emailVerified: user.emailVerified === true,
  displayName: typeof user.displayName === 'string' ? user.displayName.trim() : '',
  providers,
  usesPassword: providers.includes('password'),
  usesGoogle: providers.includes('google.com')
 };
}
