// Mission 57: same-origin sign-in on the staging address, and preview sign-in off.
//
// Uses the real Firebase SDK in real Vite bundles, served with the headers and
// rewrites that scripts/configure-staging-firebase.mjs produces. Until the owner
// creates the project a synthetic ID stands in; afterwards the contract's own ID
// is used. Google's pages are simulated and no request leaves this machine, so
// this proves BursYar's side only: the live Google round trip needs the project.
//
//   npm run test:mission57-staging-auth
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadContract, ruleAppliesTo} from '../scripts/validate-auth-environment.mjs';
import {checkConfiguration, configureStaging} from '../scripts/configure-staging-firebase.mjs';
import {runBuildGuard} from '../scripts/build.mjs';
import {authText} from '../src/auth-copy.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const contract = loadContract(root);
const projectId = contract.environments.staging.firebaseProjectId ?? 'bursyar-staging-synthetic';
const next = configureStaging({contract, vercel: JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')), projectId});
assert.deepEqual(checkConfiguration({root, ...next}).failures, []);
const STAGING = 'staging.borsiyeh.com', PREVIEW = 'bursyar-git-some-branch.vercel.app';
const stagingFirebase = `${projectId}.firebaseapp.com`, productionFirebase = contract.environments.production.firebaseAuthDomain;

const headersFor = (host, pathname) => Object.fromEntries(next.vercel.headers.filter(rule => ruleAppliesTo(rule, {host, pathname})).flatMap(rule => rule.headers).map(header => [header.key, header.value]));
// First match wins, as on Vercel.
function upstream(host, pathname) {
 for (const row of next.vercel.rewrites) {
  const prefix = row.source.replace(/:path\*$/, '');
  if (!(row.source.endsWith(':path*') ? pathname.startsWith(prefix) : pathname === row.source)) continue;
  if (row.has?.some(condition => condition.type !== 'host' || condition.value !== host)) continue;
  return new URL(row.destination.replace(':path*', pathname.slice(prefix.length)));
 }
 return null;
}

const temp = mkdtempSync(join(tmpdir(), 'bursyar-m57-auth-'));
const bundle = (name, env) => new Promise((resolve, reject) => {
 const outDir = join(temp, name), clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(VITE_|BURSYAR_|FIREBASE_|VERCEL)/.test(key)));
 const child = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'production', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {cwd: root, env: {...clean, ...env}, stdio: 'inherit'});
 child.on('exit', code => code === 0 ? resolve(outDir) : reject(Error(`${name} build failed`)));
});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png'};
const helper = {
 iframe: '<!DOCTYPE html><script src="iframe.js"></script><script>fireauth.iframe.AuthRelay.initialize();</script>',
 'iframe.js': "window.fireauth={iframe:{AuthRelay:{initialize(){parent.postMessage('relay-ready','*')}}}};",
 handler: '<!DOCTYPE html><script src="handler.js"></script><script>fireauth.oauthhelper.widget.initialize();</script>',
 'handler.js': "window.fireauth={oauthhelper:{widget:{initialize(){document.title='handler-initialised'}}}};"
};
const gapi = `window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){const f=document.createElement('iframe');f.src=o.url;const ready=new Promise(r=>addEventListener('message',e=>{if(e.source===f.contentWindow&&e.data==='relay-ready')r()}));o.where.append(f);return cb({restyle:async()=>{},ping(c){return ready.then(()=>c())},register(){},send(){}})}}}}};window[new URL(document.currentScript.src).searchParams.get('onload')]();`;

let browser, checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
async function open(dist, host, {language = 'en', width = 390} = {}) {
 const context = await browser.newContext({viewport: {width, height: 844}});
 await context.addInitScript(value => { try { localStorage.setItem('bursyar-language', value); } catch { /* helper page */ } }, language);
 const state = {context, violations: [], errors: [], hosts: new Set(), helpers: [], upstreams: new Set()};
 context.on('page', page => {
  page.on('console', message => { if (/Content Security Policy/i.test(message.text())) state.violations.push(message.text().slice(0, 240)); });
  page.on('pageerror', error => state.errors.push(error.message));
 });
 await context.route('**/*', route => {
  const target = new URL(route.request().url()), {hostname, pathname} = target;
  state.hosts.add(hostname);
  if (hostname === host) {
   const headers = headersFor(host, pathname);
   if (pathname.startsWith('/__/')) {
    const destination = upstream(host, pathname), file = pathname.split('/').pop();
    state.helpers.push(`${hostname}${pathname}`); state.upstreams.add(destination?.hostname ?? 'none');
    if (!destination) return route.fulfill({status: 404, headers, body: ''});
    return route.fulfill({contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.json') ? 'application/json' : 'text/html', headers, body: helper[file] ?? '{}'});
   }
   if (pathname.startsWith('/api/')) return route.fulfill({status: 401, contentType: 'application/json', headers, body: '{}'});
   let file = normalize(join(dist, pathname));
   if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
   return route.fulfill({contentType: mime[extname(file)] ?? 'application/octet-stream', headers, body: readFileSync(file)});
  }
  if (hostname === 'apis.google.com') return route.fulfill({contentType: 'text/javascript', body: gapi});
  if (hostname === 'identitytoolkit.googleapis.com') return route.fulfill({contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: pathname.endsWith('/projects') ? JSON.stringify({authorizedDomains: [host]}) : '{}'});
  return route.abort();
 });
 state.page = await context.newPage();
 return state;
}
const googleButton = page => page.locator('.site details.account .account-dialog button.bx-auth-primary');

try {
 const [staging, preview] = await Promise.all([
  bundle('staging', {VITE_AUTH_ENVIRONMENT: 'staging', VITE_AUTH_HANDLER_MODE: 'same-origin', VITE_FIREBASE_API_KEY: 'demo-public-web-key', VITE_FIREBASE_PROJECT_ID: projectId, VITE_FIREBASE_AUTH_DOMAIN: stagingFirebase, VITE_AUTH_AUTHORIZED_HOSTS: STAGING, VITE_PUBLIC_SITE_URL: `https://${STAGING}`}),
  bundle('preview', {VITE_AUTH_DISABLED: 'true'})
 ]);
 assert.equal(runBuildGuard({root, env: {VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview'}}).authDisabled, true, 'a guarded preview build has sign-in off');
 browser = await chromium.launch();

 for (const flow of ['popup', 'redirect']) for (const width of [390, 1280]) {
  const state = await open(staging, STAGING, {width}), {page, context} = state, name = `staging ${flow} ${width}`;
  await page.goto(`https://${STAGING}/#dashboard`);
  await googleButton(page).waitFor({state: 'visible', timeout: 15000});
  let handler = page;
  if (flow === 'redirect') { await page.evaluate(() => { window.open = () => null; }); await googleButton(page).click(); }
  else [handler] = await Promise.all([context.waitForEvent('page'), googleButton(page).click()]);
  await handler.waitForFunction(() => document.title === 'handler-initialised', null, {timeout: 20000});
  const address = new URL(handler.url());
  check(address.origin === `https://${STAGING}` && address.pathname === '/__/auth/handler', `${name}: the SDK's authDomain is the staging address (${address.origin}${address.pathname})`);
  check(address.searchParams.get('providerId') === 'google.com' && address.searchParams.get('authType') === (flow === 'popup' ? 'signInViaPopup' : 'signInViaRedirect'), `${name}: it is a Google ${flow} (${address.searchParams.get('authType')})`);
  check(new URL(address.searchParams.get('redirectUrl')).origin === `https://${STAGING}`, `${name}: it returns to staging`);
  check([...state.upstreams].join() === stagingFirebase, `${name}: the proxy reaches only the staging project (${[...state.upstreams]})`);
  check(state.helpers.every(item => item.startsWith(`${STAGING}/__/`)), `${name}: every helper is first-party`);
  check(!state.hosts.has(productionFirebase) && !state.hosts.has('bursyar.vercel.app'), `${name}: production is never contacted`);
  check(state.violations.length === 0 && state.errors.length === 0, `${name}: no policy violations or errors (${[...state.violations, ...state.errors].join(' | ')})`);
  await context.close();
 }
 // A staging bundle opened on any other address starts no sign-in at all.
 const stray = await open(staging, PREVIEW);
 await stray.page.goto(`https://${PREVIEW}/#/prepare`); await stray.page.waitForTimeout(3000);
 check(stray.helpers.length === 0 && ![...stray.hosts].some(host => /firebaseapp|identitytoolkit|apis\.google/.test(host)), `stray host: no sign-in service is contacted (${[...stray.hosts]})`);
 await stray.context.close();

 for (const language of ['en', 'fa', 'ps']) {
  const state = await open(preview, PREVIEW, {language}), {page} = state, name = `preview ${language}`, message = authText(language).configuration;
  await page.goto(`https://${PREVIEW}/#/prepare`);
  const card = page.locator('#documents .sign-in-action').first();
  await card.waitFor({state: 'visible', timeout: 20000});
  check((await card.innerText()).includes(message), `${name}: says sign-in is unavailable`);
  const offered = await card.locator('button:visible, input:visible').evaluateAll(nodes => nodes.map(node => node.dataset.action ?? node.type));
  check(offered.length === 0, `${name}: the document card offers no sign-in that cannot work (${offered})`);
  await page.locator('.site details.account').evaluate(node => { node.open = true; });
  const controls = page.locator('#account-controls');
  await controls.locator('[role=status]').waitFor({state: 'visible', timeout: 10000});
  check((await controls.innerText()).includes(message) && await controls.locator('input, button').count() === 0, `${name}: the account dialog has no form`);
  await page.goto(`https://${PREVIEW}/#dashboard`); await page.waitForTimeout(1500);
  check(await page.locator('#student-dashboard:visible').count() === 0, `${name}: the private dashboard stays closed`);
  await page.goto(`https://${PREVIEW}/#/find`);
  await page.locator('#research-explorer .research-count').first().waitFor({state: 'visible', timeout: 20000});
  check(state.helpers.length === 0 && [...state.hosts].join() === PREVIEW, `${name}: scholarships work and no sign-in service is contacted (${[...state.hosts]})`);
  check(state.violations.length === 0 && state.errors.length === 0, `${name}: no violations or errors (${[...state.violations, ...state.errors].join(' | ')})`);
  await state.context.close();
 }
 console.log(`PASS mission57-staging-auth ${checks} checks (project: ${contract.environments.staging.firebaseProjectId ? 'configured' : 'synthetic stand-in'})`);
} catch (error) {
 console.error(`FAIL mission57-staging-auth after ${checks} checks: ${error?.message ?? error}`);
 process.exitCode = 1;
} finally {
 await browser?.close().catch(() => {});
 rmSync(temp, {recursive: true, force: true});
}
