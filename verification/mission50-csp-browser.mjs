// Mission 50 — real production-build CSP regression in Chromium or WebKit.
//
// Builds the real production bundle with Vite, compiles the shipped vercel.json
// header rules with the validator's exact path matcher, serves the bundle behind
// those headers and drives the real Firebase JS SDK (Google popup helper) through
// simulated Google pages. No request reaches Firebase, Google or Vercel.
//
//   npm run test:mission50-csp
//   BROWSER=webkit npm run test:mission50-csp
import assert from 'node:assert/strict';
import {chromium, webkit} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ruleAppliesTo} from '../scripts/validate-auth-environment.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const browserName = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const productionHost = 'bursyar.vercel.app';
const firebaseHost = 'afghanistanian-scholarships.firebaseapp.com';
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));

function headersFor(pathname) {
 const result = {};
 for (const rule of vercel.headers ?? []) {
  // Rules can be limited to one host; this suite is the production host.
  if (!ruleAppliesTo(rule, {host: productionHost, pathname})) continue;
  for (const header of rule.headers ?? []) result[String(header.key).toLowerCase()] = String(header.value);
 }
 return result;
}
function cspRulesFor(pathname) {
 return (vercel.headers ?? [])
  .filter(rule => ruleAppliesTo(rule, {host: productionHost, pathname}))
  .flatMap(rule => (rule.headers ?? []).filter(header => String(header.key).toLowerCase() === 'content-security-policy'));
}
const appHeaders = headersFor('/');
const appCsp = appHeaders['content-security-policy'];
const helperHeaders = headersFor('/__/auth/iframe');
const helperCsp = helperHeaders['content-security-policy'];
assert.ok(appCsp && helperCsp, 'vercel.json provides app and helper CSP');
assert.notEqual(appCsp, helperCsp, 'app and helper CSP are separate policies');
assert.equal(headersFor('/__/auth/iframe')['content-security-policy'], helperCsp, '/__/auth/iframe uses the helper CSP');
assert.equal(headersFor('/__/auth/handler')['content-security-policy'], helperCsp, '/__/auth/handler uses the helper CSP');
assert.equal(headersFor('/assets/app.js')['content-security-policy'], appCsp, 'application assets use the app CSP');
assert.ok(!/\bscript-src[^;]*'unsafe-inline'/.test(appCsp), 'app CSP does not allow inline scripts');
assert.match(helperCsp, /\bscript-src[^;]*'unsafe-inline'/, 'helper CSP allows the Firebase inline bootstrap');
assert.match(helperCsp, /\bframe-ancestors 'self'/, 'helper CSP frame-ancestors is self');
assert.equal((cspRulesFor('/__/auth/iframe') ?? []).length, 1, 'only the helper CSP rule applies to /__/auth/*');
assert.equal((cspRulesFor('/') ?? []).length, 1, 'only the app CSP rule applies to application pages');
assert.equal(cspRulesFor('/')[0].value, appCsp, 'app route receives the exact app CSP');
assert.equal(cspRulesFor('/__/auth/iframe')[0].value, helperCsp, 'helper route receives the exact helper CSP');

const buildBaseEnv = {
 PATH: process.env.PATH ?? '',
 HOME: process.env.HOME ?? tmpdir(),
 VITE_FIREBASE_API_KEY: 'demo-public-web-key',
 VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 VITE_FIREBASE_AUTH_DOMAIN: firebaseHost,
 VITE_AUTH_ENVIRONMENT: 'production',
 VITE_PUBLIC_SITE_URL: `https://${productionHost}`,
 VITE_AUTH_AUTHORIZED_HOSTS: productionHost,
 VITE_ACCESS_REQUEST_URL: 'https://example.test/request',
 BURSYAR_ORIGIN: `https://${productionHost}`,
 FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 FIREBASE_WEB_API_KEY: 'backend-test-key-123',
 BURSYAR_STORAGE_SCOPE: 'production',
 BURSYAR_ENROLLMENT_MODE: 'closed_pilot'
};
const tempDir = mkdtempSync(join(tmpdir(), 'bursyar-mission50-csp-'));
const built = {};
function buildVariant(name, extraEnv) {
 const outDir = join(tempDir, `dist-${name}`);
 const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
 const env = {...process.env, ...buildBaseEnv, ...extraEnv};
 delete env.VITE_AUTH_HANDLER_MODE;
 if (extraEnv.VITE_AUTH_HANDLER_MODE) env.VITE_AUTH_HANDLER_MODE = extraEnv.VITE_AUTH_HANDLER_MODE;
 execFileSync(process.execPath, [viteBin, 'build', '--mode', 'production', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {cwd: root, env, stdio: 'pipe'});
 const index = readFileSync(join(outDir, 'index.html'), 'utf8');
 assert.ok(index.includes('assets/'), `${name} is a bundled production build`);
 built[name] = outDir;
 return outDir;
}
built['same-origin'] = buildVariant('same-origin', {VITE_AUTH_HANDLER_MODE: 'same-origin'});
built.hosted = buildVariant('hosted', {VITE_AUTH_HANDLER_MODE: 'firebase-hosted'});

const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
// Page bodies copied from Google's/public Firebase Auth helper shape; the inline
// bootstrap is the part the old app-wide CSP blocked.
const iframeHtml = '<!DOCTYPE html><html><head><script src="iframe.js"></script><script type="text/javascript" nonce="firebase-auth-helper">\nif (window.fireauth && fireauth.iframe && fireauth.iframe.AuthRelay) {\n  fireauth.iframe.AuthRelay.initialize();\n}\n</script></head><body></body></html>';
const handlerHtml = '<!DOCTYPE html><html><head><script src="experiments.js"></script><script src="handler.js"></script><script type="text/javascript" nonce="firebase-auth-helper">\nvar POST_BODY = \'\';\nfireauth.oauthhelper.widget.initialize();\n</script></head><body></body></html>';
const helperJs = {
 'iframe.js': "window.fireauth={iframe:{AuthRelay:{initialize(){parent.postMessage('relay-ready','*')}}}};",
 'handler.js': "window.fireauth={oauthhelper:{widget:{initialize(){document.title='handler-initialised'}}}};",
 'experiments.js': ''
};
// Minimal gapi.iframes: opens the frame the SDK asks for; ping answers only if
// the helper relay code actually ran inside that frame.
const gapi = `window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){const f=document.createElement('iframe');f.src=o.url;const ready=new Promise(r=>addEventListener('message',e=>{if(e.source===f.contentWindow&&e.data==='relay-ready')r()}));o.where.append(f);const i={restyle:async()=>{},ping(c){return ready.then(()=>c())},register(){},send(){}};return cb(i)}}}}};const cb=new URL(document.currentScript.src).searchParams.get('onload');window[cb]();`;

let browser;
let checks = 0;
const results = [];
const check = (condition, message) => { assert.ok(condition, message); checks++; };

async function runCase(name, {dist, mode, host = productionHost, viewport = {width: 1180, height: 920}}) {
 const context = await browser.newContext({viewport, deviceScaleFactor: 1});
 const violations = [];
 const pageErrors = [];
 const helperRequests = [];
 const appRequests = [];
 const attach = page => {
  page.on('console', message => { if (/Content Security Policy/i.test(message.text())) violations.push(message.text().replace(/\s+/g, ' ').slice(0, 240)); });
  page.on('pageerror', error => pageErrors.push(String(error?.message ?? error).slice(0, 200)));
 };
 context.on('page', attach);
 await context.route('**/*', async route => {
  const requestUrl = new URL(route.request().url());
  const hostname = requestUrl.hostname;
  const pathname = requestUrl.pathname;
  const serveHeaders = path => Object.fromEntries(Object.entries(headersFor(path)).map(([key, value]) => [key === 'content-security-policy' ? 'Content-Security-Policy' : key.replace(/(^|-)[a-z]/g, part => part.toUpperCase()), value]));
  const helperFile = pathname.startsWith('/__/auth/') ? pathname.split('/').pop() : null;
  const serveHelper = headers => {
   helperRequests.push(`${hostname}${pathname}`);
   if (helperFile === 'iframe') return route.fulfill({status: 200, contentType: 'text/html', headers, body: iframeHtml});
   if (helperFile === 'handler') return route.fulfill({status: 200, contentType: 'text/html', headers, body: handlerHtml});
   return route.fulfill({status: 200, contentType: 'text/javascript', headers, body: helperJs[helperFile] ?? ''});
  };
  if (hostname === host) {
   if (pathname.startsWith('/__/auth/')) return serveHelper(serveHeaders(pathname));
   if (pathname === '/__/firebase/init.json') return route.fulfill({status: 200, contentType: 'application/json', headers: serveHeaders(pathname), body: '{}'});
   if (pathname.startsWith('/api/')) return route.fulfill({status: 403, contentType: 'application/json', headers: serveHeaders(pathname), body: '{"code":"account_not_enrolled"}'});
   let file = normalize(join(dist, pathname));
   if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
   appRequests.push(pathname);
   return route.fulfill({status: 200, contentType: mime[extname(file)] ?? 'application/octet-stream', headers: serveHeaders(pathname), body: readFileSync(file)});
  }
  if (hostname === firebaseHost) {
   if (pathname.startsWith('/__/auth/')) return serveHelper({});
   if (pathname === '/__/firebase/init.json') return route.fulfill({status: 200, contentType: 'application/json', body: '{}'});
   return route.abort();
  }
  if (hostname === 'apis.google.com') return route.fulfill({status: 200, contentType: 'text/javascript', body: gapi});
  if (hostname === 'identitytoolkit.googleapis.com') {
   return route.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: pathname.endsWith('/projects') ? JSON.stringify({authorizedDomains: [host]}) : '{}'});
  }
  return route.abort();
 });
 const page = await context.newPage();
 const started = Date.now();
 await page.goto(`https://${host}/#dashboard`);
 let sessionResolvedMs = null;
 try {
  await page.waitForFunction(() => document.querySelector('.site details.account')?.open, null, {timeout: 12000});
  sessionResolvedMs = Date.now() - started;
 } catch { /* asserted below */ }
 check(sessionResolvedMs !== null, `${name}: auth session resolved and opened the dashboard sign-in prompt`);
 check(sessionResolvedMs < 8000, `${name}: session resolved quickly (${sessionResolvedMs} ms)`);
 const dialog = page.locator('.site details.account .account-dialog');
 const google = dialog.locator('button.bx-auth-primary');
 await google.waitFor({state: 'visible', timeout: 5000});
 const popupPromise = context.waitForEvent('page');
 await google.click();
 const popup = await popupPromise;
 let handlerRan = false;
 for (let attempt = 0; attempt < 100; attempt++) {
  if (await popup.title().catch(() => '') === 'handler-initialised') { handlerRan = true; break; }
  await page.waitForTimeout(150);
 }
 check(handlerRan, `${name}: Google helper popup ran its inline bootstrap and set the handler title`);
 check(violations.length === 0, `${name}: no CSP violations (${violations.join(' | ')})`);
 const expectedHelperHost = mode === 'same-origin' ? host : firebaseHost;
 check(helperRequests.some(request => request === `${expectedHelperHost}/__/auth/iframe`), `${name}: helper iframe loaded from ${expectedHelperHost}`);
 check(helperRequests.some(request => request === `${expectedHelperHost}/__/auth/handler`), `${name}: helper handler loaded from ${expectedHelperHost}`);
 check(helperRequests.every(request => request.startsWith(`${host}/__/auth/`) || request.startsWith(`${firebaseHost}/__/auth/`)), `${name}: helper requests only use exact authorized origins (${helperRequests.join(', ')})`);
 if (viewport.width < 600) {
  const overflow = await dialog.evaluate(element => element.scrollWidth - element.clientWidth);
  check(overflow <= 2, `${name}: mobile sign-in dialog has no sideways overflow (${overflow}px)`);
 }
 results.push({name, mode, viewport: `${viewport.width}x${viewport.height}`, sessionResolvedMs, handlerRan, helperRequests: [...new Set(helperRequests)], cspViolations: violations.length, appRequests: appRequests.length});
 await context.close();
}

try {
 const webkitExecutable = process.env.WEBKIT_EXECUTABLE_PATH || undefined;
 browser = await (browserName === 'webkit' ? webkit : chromium).launch(browserName === 'webkit' ? (webkitExecutable ? {executablePath: webkitExecutable} : {}) : {channel: 'chromium', args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']});
 await runCase('production same-origin desktop', {dist: built['same-origin'], mode: 'same-origin'});
 await runCase('production firebase-hosted desktop', {dist: built.hosted, mode: 'firebase-hosted'});
 await runCase('production same-origin mobile', {dist: built['same-origin'], mode: 'same-origin', viewport: {width: 390, height: 844}});
 console.log(`PASS mission50-csp (${browserName}) ${checks} checks`);
 console.log(JSON.stringify({browser: browserName, checks, cases: results}, null, 1));
} catch (error) {
 console.error(`FAIL mission50-csp (${browserName}): ${error?.message ?? error}`);
 process.exitCode = 1;
} finally {
 await browser?.close().catch(() => {});
 rmSync(tempDir, {recursive: true, force: true});
}
