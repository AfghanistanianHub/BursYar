// Where sign-in can actually work, and which stable site owns each environment.
//
// Firebase Authentication refuses a Google popup/redirect from any origin that
// is not listed under Authentication → Settings → Authorized domains. The
// browser cannot read that list, so the build declares the exact registered
// hostnames and everything else fails closed: the account panel explains the
// owner action before the attempt, email/password sign-in stays available, and
// the real sign-in code still runs unchanged (no bypass, no relaxed check).
//
// Unknown hosts include temporary Vercel deployment URLs and branch previews.
// They are never trusted automatically. The stable staging hostname is the
// protected site for Google sign-in testing; staging guidance never sends a
// student to production to finish authentication.
export const PRODUCTION_HOST = 'bursyar.vercel.app';
export const STAGING_HOST = 'staging.borsiyeh.com';
export const STABLE_PRODUCTION_URL = 'https://bursyar.vercel.app';
export const STABLE_STAGING_URL = 'https://staging.borsiyeh.com';
export const AUTH_HANDLER_MODES = Object.freeze(['firebase-hosted', 'same-origin']);

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
// Only the production host and loopback development hosts are implicit. Every
// other exact hostname (staging, approved public domains) must be declared in
// VITE_AUTH_AUTHORIZED_HOSTS by the deployment.
const DEFAULT_HOSTS = [PRODUCTION_HOST, 'localhost', '127.0.0.1'];
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function cleanUrl(value) {
 try {
  const url = new URL(String(value ?? ''));
  return url.protocol === 'https:' ? url.origin : null;
 } catch { return null; }
}

export function normalizeHost(value) {
 const raw = String(value ?? '').trim().toLowerCase();
 if (!raw) return null;
 if (LOOPBACK_HOSTS.has(raw)) return raw;
 // Reject wildcards, schemes, ports, paths, credentials and trailing dots.
 if (raw.length > 253 || raw.includes('*') || raw.includes('/') || raw.includes('@') || raw.includes(':') || raw.startsWith('.') || raw.endsWith('.')) return null;
 const labels = raw.split('.');
 if (labels.length < 2 || !labels.every(label => LABEL.test(label))) return null;
 return raw;
}

function declaredHost(value) {
 const host = normalizeHost(value);
 if (!host) return null;
 // A temporary Vercel deployment URL is never an authorized auth domain.
 if (host.endsWith('.vercel.app') && host !== PRODUCTION_HOST) return null;
 // Firebase hosting handler domains and the old wrong-project defaults are
 // never BursYar site origins, so they cannot be declared as authorized hosts.
 if (host.endsWith('.firebaseapp.com') || host.endsWith('.web.app')) return null;
 return host;
}

export function configuredHosts(env = {}) {
 const declared = String(env.VITE_AUTH_AUTHORIZED_HOSTS ?? '')
  .split(',')
  .map(entry => declaredHost(entry))
  .filter(Boolean);
 return [...new Set([...DEFAULT_HOSTS, ...declared])];
}

export function isAuthorizedHost(hostname, hosts = DEFAULT_HOSTS) {
 const host = normalizeHost(hostname) ?? String(hostname ?? '').trim().toLowerCase();
 if (!host) return false;
 const allowed = (Array.isArray(hosts) ? hosts : []).map(entry => normalizeHost(entry) ?? String(entry ?? '').trim().toLowerCase());
 return allowed.includes(host);
}

function environmentFor(host, declaredEnvironment, hosts) {
 if (host === PRODUCTION_HOST) return 'production';
 if (host === STAGING_HOST) return 'staging';
 if (LOOPBACK_HOSTS.has(host)) return 'development';
 // A build declaring production is trusted as production only for a host it
 // explicitly authorized (an approved public domain). A misconfigured preview
 // build stays preview and never gets a production recovery link.
 if (declaredEnvironment === 'production') return isAuthorizedHost(host, hosts) ? 'production' : 'preview';
 if (declaredEnvironment === 'staging') return 'staging';
 return 'preview';
}

function safeStagingSite(value) {
 const url = cleanUrl(value);
 if (!url) return STABLE_STAGING_URL;
 // Staging must never use the production origin or another production alias.
 if (url === STABLE_PRODUCTION_URL || url === `https://www.${PRODUCTION_HOST}` || url === `https://${PRODUCTION_HOST}`) return STABLE_STAGING_URL;
 return url;
}

export function authHostStatus(context = {}) {
 const hostname = context.hostname ?? (typeof location !== 'undefined' ? location.hostname : '');
 const env = context.env ?? (typeof import.meta !== 'undefined' ? import.meta.env ?? {} : {});
 const hosts = context.hosts ?? configuredHosts(env);
 const host = normalizeHost(hostname) ?? String(hostname ?? '').trim().toLowerCase();
 const declaredEnvironment = String(env.VITE_AUTH_ENVIRONMENT ?? '').trim().toLowerCase();
 const environment = environmentFor(host, declaredEnvironment, hosts);
 const explicitSite = cleanUrl(env.VITE_PUBLIC_SITE_URL);
 const siteUrl = environment === 'production'
  ? (explicitSite && !LOOPBACK_HOSTS.has(new URL(explicitSite).hostname) ? explicitSite : STABLE_PRODUCTION_URL)
  : environment === 'staging' ? safeStagingSite(explicitSite) : null;
 // A recovery link is offered only when it leads to a different approved stable
 // site that owns Google sign-in. Staging has no production recovery link, and
 // preview has no dead-end staging link while staging is pending owner action.
 const currentOrigin = cleanUrl(context.origin);
 const recoveryUrl = environment === 'production'
  ? (siteUrl && new URL(siteUrl).hostname !== host ? siteUrl : null)
  : null;
 return {
  host: hostname,
  environment,
  available: isAuthorizedHost(hostname, hosts),
  hosts: [...hosts],
  siteUrl,
  productionUrl: environment === 'production' ? siteUrl : null,
  recoveryUrl: recoveryUrl && recoveryUrl !== currentOrigin ? recoveryUrl : null
 };
}

// The Firebase authDomain for this build. The legacy cross-origin handler uses
// the declared firebaseapp.com domain. The selected same-origin proxy uses the
// exact current hostname, so the SDK's /__/auth/* iframe and handler stay on
// the first-party origin and browser third-party storage blocking cannot break
// the redirect result. Unknown modes and unauthorized hosts fail closed.
export function resolveAuthDomain({env = {}, hostname = '', origin = ''} = {}) {
 const mode = String(env.VITE_AUTH_HANDLER_MODE ?? 'firebase-hosted').trim().toLowerCase() || 'firebase-hosted';
 const declared = String(env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
 if (mode === 'firebase-hosted') return declared || null;
 if (mode !== 'same-origin') return null;
 const status = authHostStatus({hostname, env, origin});
 if (!status.available) return null;
 const host = normalizeHost(hostname);
 if (!host) return null;
 if (!LOOPBACK_HOSTS.has(host)) {
  try {
   const url = new URL(String(origin || `https://${host}`));
   if (url.protocol !== 'https:') return null;
  } catch { return null; }
 }
 return host;
}

// Set by the build only for an environment whose contract has sign-in off.
export function signInDisabled(env = (typeof import.meta !== 'undefined' ? import.meta.env : undefined) ?? {}) {
 return String(env.VITE_AUTH_DISABLED ?? '') === 'true';
}

export const authHostCopy = {
 en: {
  title: 'Sign-in needs a registered address',
  body: (host) => `Google sign-in is not available from ${host}. The sign-in service only accepts addresses registered for this project, and temporary preview addresses are not on that list. Email sign-in works here.`,
  action: 'Open the sign-in site',
  fix: 'Project owner: add this address under Firebase Authentication → Settings → Authorized domains, then reload. Never add a wildcard or a temporary deployment URL.'
 },
 fa: {
  title: 'ورود به نشانی ثبت‌شده نیاز دارد',
  body: (host) => `ورود با گوگل از نشانی ${host} در دسترس نیست. سرویس ورود فقط نشانی‌های ثبت‌شده برای این پروژه را می‌پذیرد و نشانی‌های پیش‌نمایش موقت در آن فهرست نیستند. ورود با ایمیل اینجا کار می‌کند.`,
  action: 'باز کردن نشانی ورود',
  fix: 'مسئول پروژه: این نشانی را در Firebase Authentication ← Settings ← Authorized domains بیفزاید و صفحه را دوباره بارگذاری کند. هرگز نشانی عام (wildcard) یا نشانی استقرار موقت را نیفزاید.'
 },
 ps: {
  title: 'ننوتل ثبت شوې پته غواړي',
  body: (host) => `له ${host} پتې د ګوګل له لارې ننوتل ممکن نه دي. د ننوتلو خدمت یوازې د دې پروژې لپاره ثبت شوې پتې مني او لنډمهاله مخکتنې پتې په دې لړلیک کې نه وي. دلته له برېښنالیک سره ننوتل کار کوي.`,
  action: 'د ننوتلو پته پرانیزئ',
  fix: 'د پروژې مسؤل: دا پته د Firebase Authentication ← Settings ← Authorized domains لاندې ورزیاته کړئ، بیا پاڼه بیا پرانیزئ. هیڅکله عامه نښه (wildcard) یا لنډمهاله ځای پرځای کولو پته مه ورزیاتوئ.'
 }
};

export function authHostNotice(language = 'en', status = authHostStatus()) {
 const copy = authHostCopy[language] ?? authHostCopy.en;
 return {
  available: status.available,
  host: status.host,
  environment: status.environment,
  title: copy.title,
  body: copy.body(status.host),
  action: copy.action,
  fix: copy.fix,
  siteUrl: status.siteUrl ?? null,
  productionUrl: status.productionUrl ?? null,
  recoveryUrl: status.recoveryUrl ?? null
 };
}
