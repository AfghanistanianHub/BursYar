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
  case 'auth/too-many-requests':
  case 'auth/quota-exceeded':
  case 'auth/email-cooldown': return 'tooMany';
  // A rejected continue/origin URL is a deployment configuration fault, not a
  // rate limit. It gets its own copy so the student and owner see the action.
  case 'auth/email-continue-unsupported':
  case 'auth/unauthorized-continue-uri':
  case 'auth/unauthorized-domain': return 'emailOriginNotAuthorized';
  case 'auth/email-in-flight': return 'emailInFlight';
  case 'auth/operation-in-progress': return 'operationInProgress';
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

export function actionCodeSettings({origin, authorized, hosts = [], allowLoopback = true}) {
 try {
  if (!authorized) return undefined;
  const url = new URL(String(origin ?? ''));
  if (url.username || url.password) return undefined;
  const host = url.hostname.toLowerCase();
  if (!host) return undefined;
  const allowedHosts = new Set((Array.isArray(hosts) ? hosts : []).map(value => String(value).toLowerCase()).filter(Boolean));
  if (!allowedHosts.has(host)) return undefined;
  const loopback = LOOPBACK_HOSTS.has(host);
  // Loopback continue URLs are for the Auth emulator. Live Firebase projects
  // reject unregistered localhost domains and consume sendOobCode quota even
  // on the rejected call, so live builds omit the continue URL entirely.
  if (loopback && allowLoopback === false) return undefined;
  if (url.protocol === 'http:') {
   if (!loopback) return undefined;
  } else if (url.protocol !== 'https:') return undefined;
  return {url: `${url.origin}/#dashboard/account`};
 } catch {
  return undefined;
 }
}

export const EMAIL_DELIVERY_KEY = 'bursyar:email-delivery:v1';
export const EMAIL_COOLDOWN_MS = 60_000;
// A cross-tab request lease suppresses an overlapping request while the first
// one is still on the network. It is longer than the visible auth action
// timeout (AUTH_ACTION_TIMEOUT_MS = 20 s) so a slow answer that the UI already
// stopped waiting for cannot be sent a second time from another tab. A crashed
// tab still leaves no permanent lock.
export const EMAIL_LEASE_MS = 30_000;
// localStorage is shared by every tab of this origin, so a rejected continue
// URL or an active cooldown in one tab also protects the others. Fall back to
// sessionStorage and then memory when browser storage is unavailable.
const browserStore = () => {
 try { if (globalThis.localStorage) return globalThis.localStorage; } catch { /* blocked storage */ }
 try { return globalThis.sessionStorage ?? null; } catch { return null; }
};

// One guard per browser origin for Firebase verification and password-reset mail.
// - Remembers an origin whose continue URL Firebase rejected, so later requests
//   omit actionCodeSettings on the first try instead of burning quota again.
// - Enforces a per-action/per-address cooldown after throttling or a rejected
//   continue URL, and coalesces an in-flight duplicate request.
// - Has no automatic retry loop: the next attempt is the student's explicit
//   resend after the cooldown.
export function createEmailDeliveryGuard({storage = browserStore, now = () => Date.now(), cooldownMs = EMAIL_COOLDOWN_MS, leaseMs = EMAIL_LEASE_MS} = {}) {
 const leaseLifetime = Number.isFinite(leaseMs) && leaseMs >= 1000 ? Math.min(leaseMs, 60_000) : EMAIL_LEASE_MS;
 let fallback = {unsupportedOrigins: {}, cooldowns: {}, inflight: {}};
 let storageFailed = false;
 let leaseSequence = 0;
 // Unique per guard instance (per tab), so two tabs never produce the same
 // lease owner string even with an identical clock reading.
 const guardId = (() => { try { return crypto.randomUUID(); } catch { return `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`; } })();
 const store = () => { try { return typeof storage === 'function' ? storage() : storage; } catch { return null; } };
 const read = () => {
  const target = store();
  if (!target) { storageFailed = true; return fallback; }
  // Once this tab's storage rejects a write, keep using its in-memory copy
  // instead of reading back the stale/empty value the store still exposes.
  if (storageFailed) return fallback;
  try {
   const raw = target.getItem(EMAIL_DELIVERY_KEY);
   if (raw == null) {
    fallback = {unsupportedOrigins: {}, cooldowns: {}, inflight: {}};
    return fallback;
   }
   const parsed = JSON.parse(raw);
   if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    fallback = {
     unsupportedOrigins: parsed.unsupportedOrigins && typeof parsed.unsupportedOrigins === 'object' && !Array.isArray(parsed.unsupportedOrigins) ? parsed.unsupportedOrigins : {},
     cooldowns: parsed.cooldowns && typeof parsed.cooldowns === 'object' && !Array.isArray(parsed.cooldowns) ? parsed.cooldowns : {},
     inflight: parsed.inflight && typeof parsed.inflight === 'object' && !Array.isArray(parsed.inflight) ? parsed.inflight : {}
    };
   }
  } catch { storageFailed = true; /* blocked or corrupt storage uses the in-memory copy */ }
  return fallback;
 };
 const write = state => {
  fallback = state;
  const target = store();
  if (!target) { storageFailed = true; return; }
  try { target.setItem(EMAIL_DELIVERY_KEY, JSON.stringify(state)); storageFailed = false; } catch { storageFailed = true; /* keep the in-memory copy */ }
 };
 const cleanOrigin = value => {
  try { const url = new URL(String(value ?? '')); return url.origin && url.origin !== 'null' ? url.origin : null; } catch { return null; }
 };
 const keyOf = (action, email) => `${action}:${normalizeEmail(email).toLowerCase()}`;
 const cooldownUntil = (action, email) => {
  const key = keyOf(action, email);
  const state = read();
  const until = Number(state.cooldowns[key]);
  if (!Number.isFinite(until) || until <= now()) {
   if (Object.hasOwn(state.cooldowns, key)) {
    const cooldowns = {...state.cooldowns};
    delete cooldowns[key];
    write({...state, cooldowns});
   }
   return 0;
  }
  return until;
 };
 const rememberUnsupported = origin => {
  const value = cleanOrigin(origin);
  if (!value) return;
  const state = read();
  if (state.unsupportedOrigins[value]) return;
  const unsupportedOrigins = {...state.unsupportedOrigins, [value]: true};
  const origins = Object.keys(unsupportedOrigins);
  if (origins.length > 8) delete unsupportedOrigins[origins[0]];
  write({...state, unsupportedOrigins});
 };
 const setCooldown = (action, email, ms) => {
  const key = keyOf(action, email);
  const state = read();
  const wait = Math.max(0, Math.min(Number.isFinite(Number(ms)) ? Number(ms) : cooldownMs, 10 * 60_000));
  const retryAfter = now() + wait;
  const cooldowns = {...state.cooldowns};
  for (const [entry, until] of Object.entries(cooldowns)) if (!Number.isFinite(Number(until)) || Number(until) <= now()) delete cooldowns[entry];
  cooldowns[key] = retryAfter;
  const entries = Object.keys(cooldowns);
  if (entries.length > 20) delete cooldowns[entries[0]];
  write({...state, cooldowns});
  return retryAfter;
 };
 const inflight = new Map();
 const leaseFor = (key, state) => {
  const lease = state.inflight?.[key];
  if (!lease || typeof lease !== 'object') return null;
  const until = Number(lease.until);
  if (!Number.isFinite(until) || until <= now()) return null;
  return {owner: String(lease.owner ?? ''), until};
 };
 const rememberLease = (key, owner) => {
  const state = read();
  const nowValue = now();
  const kept = {};
  for (const [entry, lease] of Object.entries(state.inflight ?? {})) {
   const until = Number(lease?.until);
   if (entry !== key && Number.isFinite(until) && until > nowValue) kept[entry] = lease;
  }
  kept[key] = {owner, until: nowValue + leaseLifetime};
  const keys = Object.keys(kept);
  while (keys.length > 20) delete kept[keys.shift()];
  write({...state, inflight: kept});
  return kept[key].until;
 };
 const clearLease = (key, owner) => {
  const state = read();
  const lease = state.inflight?.[key];
  if (!lease || String(lease.owner ?? '') !== owner) return;
  const next = {...(state.inflight ?? {})};
  delete next[key];
  write({...state, inflight: next});
 };
 async function send({action, email, settings, dispatch} = {}) {
  if (typeof dispatch !== 'function') throw TypeError('Email dispatch is required');
  const key = keyOf(action, email);
  const pending = inflight.get(key);
  if (pending) return pending;
  const cooling = cooldownUntil(action, email);
  if (cooling > now()) {
   throw Object.assign(Error('Email request is cooling down'), {code: 'auth/email-cooldown', retryAfter: cooling, retryAfterMs: Math.max(0, cooling - now())});
  }
  // Another tab of this origin may already be sending the same mail. Its lease
  // stops a second overlapping sendOobCode request during the network wait.
  const owner = `${guardId}:${++leaseSequence}:${now()}`;
  const sharedLease = leaseFor(key, read());
  if (sharedLease && sharedLease.owner !== owner) {
   throw Object.assign(Error('Email request is already in flight'), {code: 'auth/email-in-flight', retryAfter: sharedLease.until, retryAfterMs: Math.max(0, sharedLease.until - now())});
  }
  rememberLease(key, owner);
  const task = Promise.resolve().then(async () => {
   try {
    const result = settings === undefined ? await dispatch() : await dispatch(settings);
    // A successful request starts the resend cooldown too, so repeated clicks
    // or a second tab cannot send the same mail again immediately.
    setCooldown(action, email, cooldownMs);
    return result;
   } catch (error) {
    const code = error?.code;
    if (CONTINUE_FALLBACK_CODES.has(code)) {
     if (settings?.url) rememberUnsupported(settings.url);
     const retryAfter = setCooldown(action, email, cooldownMs);
     throw Object.assign(Error('Email continue URL was rejected'), {code: 'auth/email-continue-unsupported', causeCode: code, retryAfter, retryAfterMs: Math.max(0, retryAfter - now())});
    }
    // Firebase reports throttling either as too-many-requests or as
    // quota-exceeded (free-plan mail limit). Both start the same cooldown so
    // the next click does not call Firebase again immediately.
    if (code === 'auth/too-many-requests' || code === 'auth/quota-exceeded') {
     const requested = Number(error?.retryAfter ?? error?.customData?.retryAfter);
     const wait = Number.isFinite(requested) && requested > now() && requested - now() <= 10 * 60_000 ? requested - now() : cooldownMs;
     const retryAfter = setCooldown(action, email, wait);
     throw Object.assign(error, {retryAfter, retryAfterMs: Math.max(0, retryAfter - now())});
    }
    // Equal cooldown for known and unknown addresses (C50-04): without
    // enumeration protection an unknown address answers user-not-found and
    // must not reveal itself by skipping the waiting time.
    if (code === 'auth/user-not-found') setCooldown(action, email, cooldownMs);
    throw error;
   } finally {
    clearLease(key, owner);
    if (inflight.get(key) === task) inflight.delete(key);
   }
  });
  inflight.set(key, task);
  return task;
 }
 return {
  send,
  retryAfter: (action, email) => { const until = cooldownUntil(action, email); return until > now() ? until : null; },
  isUnsupportedOrigin: origin => { const value = cleanOrigin(origin); return Boolean(value && read().unsupportedOrigins[value]); }
 };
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
