import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {createRequire, registerHooks} from 'node:module';
import {after, before, test} from 'node:test';
import {SignJWT, generateKeyPair} from 'jose';
import {checkEnvironment, createGate} from './server.mjs';

// wrangler bundles JSON imports without the import attribute Node asks for.
registerHooks({load(url, context, next) {
 return url.endsWith('/vercel.json') ? next(url, {...context, importAttributes: {type: 'json'}}) : next(url, context);
}});
const {handle, securityHeaders, testerState} = await import('./worker.js');

const DAY = 86400000, now = Date.parse('2027-01-05T12:00:00Z');
const domain = 'https://team.cloudflareaccess.com', secret = 's'.repeat(40);
const {privateKey, publicKey} = await generateKeyPair('RS256');
const other = await generateKeyPair('RS256');
const token = ({email = 'Tester@Example.org', aud = 'aud-1', iss = domain, exp = now + DAY, key = privateKey} = {}) =>
 new SignJWT(email ? {email} : {}).setProtectedHeader({alg: 'RS256'}).setIssuer(iss).setAudience(aud).setExpirationTime(Math.floor(exp / 1000)).sign(key);
const env = {TEAM_DOMAIN: domain, ACCESS_AUD: 'aud-1', GATE_SECRET: secret, BACKEND: 'https://backend.example',
 TESTERS_JSON: JSON.stringify({'tester@example.org': '2027-01-08T00:00:00Z', 'done@example.org': '2027-01-05T11:59:59Z', 'long@example.org': '2027-02-08T00:00:00Z'}),
 ASSETS: {fetch: async () => new Response('page', {headers: {'content-type': 'text/html'}})}};
const visit = async (path, {jwt, settings = env, init = {}, fetchImpl = () => assert.fail('backend must not be called')} = {}) =>
 handle(new Request(`https://staging.borsiyeh.com${path}`, {...init, headers: {...init.headers, ...(jwt && {'cf-access-jwt-assertion': jwt})}}), settings, {getKey: async () => publicKey, now, fetchImpl});

test('nobody gets a page, a scan file or the API without a valid Access token', async () => {
 const bad = [undefined, 'junk', await token({aud: 'other'}), await token({iss: 'https://evil.example'}), await token({exp: now - DAY}), await token({key: other.privateKey}), await token({email: ''})];
 for (const path of ['/', '/ocr/worker.min.js', '/api/v1/chat', '/health'])
  for (const jwt of bad) assert.equal((await visit(path, {jwt})).status, 403, path);
});

test('missing settings close the site', async () => {
 const jwt = await token();
 for (const name of ['TEAM_DOMAIN', 'ACCESS_AUD', 'TESTERS_JSON', 'GATE_SECRET', 'BACKEND'])
  assert.equal((await visit('/', {jwt, settings: {...env, [name]: undefined}})).status, 503, name);
 for (const broken of ['{', '[]', 'null', '{"tester@example.org":7}', '{"tester@example.org":"soon"}'])
  assert.equal((await visit('/', {jwt, settings: {...env, TESTERS_JSON: broken}})).status, 403, broken);
});

test('the seven days are enforced per person', async () => {
 assert.equal((await visit('/', {jwt: await token()})).status, 200);
 const ended = await visit('/', {jwt: await token({email: 'done@example.org'})});
 assert.equal(ended.status, 403);
 assert.match(await ended.text(), /seven days/);
 assert.equal((await visit('/', {jwt: await token({email: 'long@example.org'})})).status, 403, 'end date beyond seven days');
 assert.equal((await visit('/', {jwt: await token({email: 'stranger@example.org'})})).status, 403);
 assert.equal(testerState(env.TESTERS_JSON, 'constructor', now), 'unknown');
});

test('pages keep the reviewed security headers and cannot call the production API', async () => {
 const page = await visit('/', {jwt: await token()});
 for (const [key, value] of Object.entries(securityHeaders)) assert.equal(page.headers.get(key), value);
 assert.match(page.headers.get('content-security-policy'), /connect-src/);
 assert.doesNotMatch(page.headers.get('content-security-policy'), /onrender\.com/);
 assert.equal(page.headers.get('x-robots-tag'), 'noindex');
});

test('the API receives the student token but never the Access identity', async () => {
 let sent;
 const jwt = await token();
 const answer = await visit('/api/v1/profile?x=1', {jwt, init: {method: 'POST', body: '{}', headers: {authorization: 'Bearer student', cookie: 'CF_Authorization=secret', 'cf-access-authenticated-user-email': 'tester@example.org', 'x-staging-gate': 'forged'}},
  fetchImpl: async (url, init) => { sent = {url: String(url), headers: init.headers}; return new Response('{}'); }});
 assert.equal(answer.status, 200);
 assert.equal(answer.headers.get('cache-control'), 'no-store');
 assert.equal(sent.url, 'https://backend.example/api/v1/profile?x=1');
 assert.equal(sent.headers.get('authorization'), 'Bearer student');
 assert.equal(sent.headers.get('x-staging-gate'), secret);
 assert.equal(sent.headers.get('cookie'), null);
 assert.deepEqual([...sent.headers.keys()].filter(name => name.startsWith('cf-access-')), []);
});

const good = {FIREBASE_PROJECT_ID: 'bursyar-phone-staging-a1b2', FIREBASE_WEB_API_KEY: 'k', BURSYAR_ORIGIN: 'https://staging.borsiyeh.com', GATE_SECRET: secret, BURSYAR_DOCUMENT_DB: '/tmp/bursyar/staging.sqlite', BURSYAR_STORAGE_SCOPE: 'review', BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE: '1'};
test('the staging server refuses production settings', () => {
 checkEnvironment(good);
 for (const change of [{FIREBASE_PROJECT_ID: 'afghanistanian-scholarships'}, {FIREBASE_WEB_API_KEY: ''}, {BURSYAR_ORIGIN: 'https://bursyar.vercel.app'}, {GATE_SECRET: 'short'},
  {BURSYAR_DOCUMENT_DB: '/var/data/x.sqlite'}, {BURSYAR_DOCUMENT_DB: '/tmp/../var/x.sqlite'}, {BURSYAR_SUPABASE_URL: 'x'}, {SUPABASE_SERVICE_ROLE_KEY: 'x'}, {GROQ_API_KEY: 'x'},
  {BURSYAR_STORAGE_SCOPE: 'production'}, {FIREBASE_AUTH_EMULATOR_HOST: 'x'}, {BURSYAR_ENROLLMENT_MODE: 'public_beta'}, {BURSYAR_REVIEW_PILOT_UIDS_JSON: '[]'}, {GOOGLE_APPLICATION_CREDENTIALS: '/x'}])
  assert.throws(() => checkEnvironment({...good, ...change}), JSON.stringify(change));
});

let upstream, gate, base, seen = [];
before(async () => {
 upstream = createServer((req, res) => { seen.push({url: req.url, headers: req.headers}); res.writeHead(200, {'content-type': 'application/json'}).end('{"revision":"private detail"}'); }).listen(0, '127.0.0.1');
 await once(upstream, 'listening');
 gate = createGate({secret, port: upstream.address().port}).listen(0, '127.0.0.1');
 await once(gate, 'listening');
 base = `http://127.0.0.1:${gate.address().port}`;
});
after(() => { gate.close(); upstream.close(); });
test('the server address is closed to anyone who skips Cloudflare', async () => {
 for (const headers of [{}, {'x-staging-gate': 'wrong'}, {'x-staging-gate': `${secret}x`}])
  for (const path of ['/health', '/api/v1/profile', '/gate-health/../health', '/gate-health?x'])
   assert.equal((await fetch(base + path, {headers})).status, 403);
 assert.equal(seen.length, 0);
 const probe = await fetch(`${base}/gate-health`);
 assert.equal(probe.status, 204);
 assert.equal(await probe.text(), '');
 assert.equal((await fetch(`${base}/api/v1/profile`, {headers: {'x-staging-gate': secret}})).status, 200);
 assert.equal(seen.at(-1).headers['x-staging-gate'], undefined);
});
