// Where sign-in can actually work.
//
// Firebase Authentication refuses a Google popup/redirect from any origin that
// is not listed under Authentication → Settings → Authorized domains, and it
// only says so after the user has clicked (auth/unauthorized-domain). The
// browser cannot read that list, so the build declares the origins that have
// been registered and everything else is treated as a preview address: the
// account panel explains it before the attempt and offers the main site, while
// the real sign-in code still runs unchanged (no bypass, no relaxed check).
const DEFAULT_HOSTS = ['bursyar.vercel.app', 'localhost', '127.0.0.1', 'bursyar.firebaseapp.com', 'bursyar.web.app'];

function cleanUrl(value) {
 try {
  const url = new URL(String(value ?? ''));
  return url.protocol === 'https:' ? url.origin : null;
 } catch { return null; }
}

export function configuredHosts(env = {}) {
 const declared = String(env.VITE_AUTH_AUTHORIZED_HOSTS ?? '')
  .split(',')
  .map((entry) => entry.trim().toLowerCase())
  .filter(Boolean);
 return [...new Set([...DEFAULT_HOSTS, ...declared])];
}

export function isAuthorizedHost(hostname, hosts = DEFAULT_HOSTS) {
 const host = String(hostname ?? '').toLowerCase();
 if (!host) return false;
 return hosts.some((allowed) => host === allowed)
  || host.endsWith('.firebaseapp.com')
  || host.endsWith('.web.app');
}

export function authHostStatus(context = {}) {
 const hostname = context.hostname ?? (typeof location !== 'undefined' ? location.hostname : '');
 const env = context.env ?? (typeof import.meta !== 'undefined' ? import.meta.env ?? {} : {});
 const hosts = context.hosts ?? configuredHosts(env);
 const productionUrl = cleanUrl(context.productionUrl ?? env.VITE_PUBLIC_SITE_URL) ?? 'https://bursyar.vercel.app';
 return {
  host: hostname,
  available: isAuthorizedHost(hostname, hosts),
  productionUrl
 };
}

export const authHostCopy = {
 en: {
  title: 'Sign-in needs a registered address',
  body: (host) => `Google sign-in is not available from ${host}. Firebase Authentication only accepts addresses registered for this project, and preview addresses are usually not on that list.`,
  action: 'Continue on the main site',
  fix: 'Project owner: add this address under Firebase Authentication → Settings → Authorized domains, then reload.'
 },
 fa: {
  title: 'ورود به نشانی ثبت‌شده نیاز دارد',
  body: (host) => `ورود با گوگل از نشانی ${host} در دسترس نیست. Firebase Authentication فقط نشانی‌های ثبت‌شده برای این پروژه را می‌پذیرد و نشانی‌های پیش‌نمایش معمولاً در آن فهرست نیستند.`,
  action: 'ادامه در سایت اصلی',
  fix: 'مسئول پروژه: این نشانی را در Firebase Authentication ← Settings ← Authorized domains بیفزاید و صفحه را دوباره بارگذاری کند.'
 },
 ps: {
  title: 'ننوتل ثبت شوې پته غواړي',
  body: (host) => `له ${host} پتې د ګوګل له لارې ننوتل ممکن نه دي. Firebase Authentication یوازې د دې پروژې لپاره ثبت شوې پتې مني او د مخکتنې پتې معمولاً په دې لړلیک کې نه وي.`,
  action: 'په اصلي سایټ کې دوام ورکړئ',
  fix: 'د پروژې مسؤل: دا پته د Firebase Authentication ← Settings ← Authorized domains لاندې ورزیاته کړئ، بیا پاڼه بیا پرانیزئ.'
 }
};

export function authHostNotice(language = 'en', status = authHostStatus()) {
 const copy = authHostCopy[language] ?? authHostCopy.en;
 return {
  available: status.available,
  host: status.host,
  title: copy.title,
  body: copy.body(status.host),
  action: copy.action,
  fix: copy.fix,
  productionUrl: status.productionUrl
 };
}
