// Front door of the phone-testing staging site.
//
// Cloudflare Access asks for the emailed code first. This Worker then checks
// again, on every request, that Access really ran (signed token) and that the
// person's own end date has not passed. Access has no per-person end date, so
// the seven days are enforced here. Anything missing or malformed is refused.
import {createRemoteJWKSet, jwtVerify} from 'jose';
import vercel from '../../vercel.json';

const MAX_DAYS = 7;
const DAY = 86400000;
const PRODUCTION_API = 'https://bursyar-api.onrender.com';

// The same security headers the reviewed site uses, read from vercel.json so
// they cannot drift. The production API is taken out of connect-src: a staging
// page has no reason to be able to reach it.
export const securityHeaders = Object.fromEntries(
 vercel.headers.find(rule => rule.source === '/(.*)').headers.map(({key, value}) =>
  [key, value.replaceAll(` ${PRODUCTION_API}`, '')]));

const reply = (status, text) => new Response(`${text}\n`, {status, headers: {
 ...securityHeaders, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex'}});

// Returns 'ok', 'unknown' or 'expired'. An end date more than seven days away
// is a mistake, so it is refused rather than honoured.
export function testerState(json, email, now = Date.now()) {
 let list;
 try { list = JSON.parse(json); } catch { return 'unknown'; }
 if (!list || typeof list !== 'object' || Array.isArray(list) || typeof email !== 'string') return 'unknown';
 const wanted = email.trim().toLowerCase();
 const entry = Object.entries(list).find(([address]) => address.trim().toLowerCase() === wanted);
 if (!entry || typeof entry[1] !== 'string') return 'unknown';
 const until = Date.parse(entry[1]);
 if (!Number.isFinite(until) || until - now > MAX_DAYS * DAY) return 'unknown';
 return until > now ? 'ok' : 'expired';
}

let keys, keysFor;
const remoteKeys = domain => {
 if (keysFor !== domain) { keys = createRemoteJWKSet(new URL(`${domain}/cdn-cgi/access/certs`)); keysFor = domain; }
 return keys;
};

export async function handle(request, env, {getKey, now = Date.now(), fetchImpl = fetch} = {}) {
 const {TEAM_DOMAIN, ACCESS_AUD, TESTERS_JSON, GATE_SECRET, BACKEND, ASSETS} = env;
 if (!TEAM_DOMAIN || !ACCESS_AUD || !TESTERS_JSON || !GATE_SECRET || !BACKEND) return reply(503, 'Staging is not configured.');
 let payload;
 try {
  ({payload} = await jwtVerify(request.headers.get('cf-access-jwt-assertion') ?? '', getKey ?? remoteKeys(TEAM_DOMAIN),
   {issuer: TEAM_DOMAIN, audience: ACCESS_AUD, algorithms: ['RS256'], requiredClaims: ['exp', 'email'], currentDate: new Date(now)}));
 } catch { return reply(403, 'Please open this address again and sign in with your email code.'); }
 const state = testerState(TESTERS_JSON, payload.email, now);
 if (state === 'expired') return reply(403, 'Your seven days of test access have ended. Ask the project owner if you need more time.');
 if (state !== 'ok') return reply(403, 'This address is not on the tester list.');

 const url = new URL(request.url);
 let response;
 if (url.pathname === '/health' || url.pathname.startsWith('/api/')) {
  const headers = new Headers(request.headers);
  // The server identifies people by their Firebase token only. It never needs
  // the Access cookie, the Access token or the tester's real address.
  headers.delete('cookie');
  for (const name of [...headers.keys()]) if (name.startsWith('cf-access-')) headers.delete(name);
  headers.set('x-staging-gate', GATE_SECRET);
  try {
   response = await fetchImpl(new URL(url.pathname + url.search, BACKEND), {
    method: request.method, headers, redirect: 'manual',
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body, duplex: 'half'});
  } catch { return reply(502, 'The staging server did not answer.'); }
 } else response = await ASSETS.fetch(request);

 const out = new Response(response.body, response);
 for (const [key, value] of Object.entries(securityHeaders)) out.headers.set(key, value);
 out.headers.set('x-robots-tag', 'noindex');
 if (url.pathname === '/health' || url.pathname.startsWith('/api/')) out.headers.set('cache-control', 'no-store');
 return out;
}

export default {fetch: (request, env) => handle(request, env)};
