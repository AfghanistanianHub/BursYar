import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createPendingGoogleLinkStore, PENDING_GOOGLE_LINK_TTL_MS} from '../src/auth-linking.js';
import {createOperationGate} from '../src/auth-operation.js';
import {createEmailDeliveryGuard, EMAIL_LEASE_MS, emailAuthProblem, EMAIL_DELIVERY_KEY} from '../src/auth-email.js';
import {createIdentityBroadcaster, remoteSignOutApplies, remoteSignInRequiresReload} from '../src/auth-sync.js';
import {
 AUTH_ACTION_TIMEOUT_MS,
 authStatusCopy,
 authState,
 describeAuthOutcome,
 resetAuthStatus,
 setAuthCapability,
 setAuthNotice,
 setAuthActionMessage
} from '../src/auth-status.js';
import {authCopy} from '../src/auth-copy.js';
import {signInFailureMessage, signInFeedback} from '../src/auth-feedback.js';
import {identify, authenticate, createFirebaseVerifier} from '../engine/auth.js';
import {loadContract, validateContract, validateRepository, sourceMatchesPath, ruleAppliesTo} from '../scripts/validate-auth-environment.mjs';
import {deploymentEnvironmentFor, runBuildGuard, build} from '../scripts/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const memoryStorage = () => {
 const data = new Map();
 return {getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key)};
};
const project = 'demo-bursyar';
const claims = (extra = {}) => ({uid: 'student-1', aud: project, iss: `https://securetoken.google.com/${project}`, email_verified: true, firebase: {sign_in_provider: 'google.com'}, ...extra});
const unverifiedAccount = {uid: 'account-A', email: 'a@example.test', usesPassword: true, emailVerified: false};
const verifiedAccount = {uid: 'account-A', email: 'a@example.test', usesPassword: true, emailVerified: true};
const productionEnv = {
 VITE_AUTH_ENVIRONMENT: 'production',
 VITE_FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 VITE_FIREBASE_AUTH_DOMAIN: 'afghanistanian-scholarships.firebaseapp.com',
 VITE_AUTH_HANDLER_MODE: 'same-origin',
 VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app',
 VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar.vercel.app',
 VITE_FIREBASE_API_KEY: 'public-test-key',
 BURSYAR_ORIGIN: 'https://bursyar.vercel.app',
 FIREBASE_PROJECT_ID: 'afghanistanian-scholarships',
 FIREBASE_WEB_API_KEY: 'backend-test-key-123',
 BURSYAR_STORAGE_SCOPE: 'production',
 BURSYAR_ENROLLMENT_MODE: 'closed_pilot'
};

// ---------- A49-01: exact Firebase origins and separate helper CSP ----------

test('A49-01 app and helper CSP rules are separate, exact and non-overlapping', () => {
 const vercel = JSON.parse(read('vercel.json'));
 const contract = loadContract(root);
 const {production, staging} = contract.environments;
 // Mission 57: every sign-in host has its own pair of policies.
 for (const {authorizedHosts: [host], firebaseAuthDomain, other} of [{...production, other: staging.firebaseAuthDomain}, {...staging, other: production.firebaseAuthDomain}]) {
 const rules = vercel.headers.filter(rule => ['/', '/__/auth/iframe'].some(pathname => ruleAppliesTo(rule, {host, pathname})));
 const cspRules = rules.filter(rule => rule.headers.some(header => header.key === 'Content-Security-Policy'));
 const app = cspRules.find(rule => sourceMatchesPath(rule.source, '/'));
 const helper = cspRules.find(rule => sourceMatchesPath(rule.source, '/__/auth/iframe'));
 assert.ok(app && helper, 'app and /__/auth/* rules exist');
 assert.notEqual(app.source, helper.source);
 assert.equal(sourceMatchesPath(helper.source, '/__/auth/iframe'), true);
 assert.equal(sourceMatchesPath(helper.source, '/__/auth/handler'), true);
 assert.equal(sourceMatchesPath(helper.source, '/__/auth/iframe.js'), true);
 assert.equal(sourceMatchesPath(helper.source, '/'), false);
 assert.equal(sourceMatchesPath(helper.source, '/api/me'), false);
 assert.equal(sourceMatchesPath(app.source, '/'), true);
 assert.equal(sourceMatchesPath(app.source, '/assets/index.js'), true);
 assert.equal(sourceMatchesPath(app.source, '/__/auth/iframe'), false);
 assert.equal(sourceMatchesPath(app.source, '/__/auth/handler'), false);
 assert.equal(sourceMatchesPath(app.source, '/__/auth/iframe.js'), false);
 assert.equal(sourceMatchesPath('/(.*)', '/__/auth/iframe'), true, 'global non-CSP headers still apply');
 const appCsp = app.headers.find(header => header.key === 'Content-Security-Policy').value;
 const helperCsp = helper.headers.find(header => header.key === 'Content-Security-Policy').value;
 assert.equal(rules.filter(rule => rule.headers.some(header => header.key === 'Content-Security-Policy')).length, 2, `exactly two CSP rules on ${host}`);
 assert.ok(appCsp.includes(`frame-src 'self' https://accounts.google.com https://${firebaseAuthDomain};`), `${host} frames its own Firebase project`);
 assert.equal(appCsp.includes(other), false, `${host} never names the other project`);
 assert.ok(helperCsp.includes(`frame-src 'self' https://accounts.google.com https://${firebaseAuthDomain};`), `${host} frames its own Firebase project`);
 assert.equal(helperCsp.includes(other), false, `${host} never names the other project`);
 assert.doesNotMatch(appCsp, /\bscript-src[^;]*'unsafe-inline'/);
 assert.match(helperCsp, /script-src[^;]*'unsafe-inline'/);
 assert.match(helperCsp, /frame-ancestors 'self'/);
 assert.doesNotMatch(appCsp, /\*/);
 assert.doesNotMatch(helperCsp, /\*/);
 assert.equal((appCsp.match(/frame-ancestors 'self'/g) ?? []).length, 1);
 }
 const verdict = validateContract(contract);
 assert.deepEqual(verdict.failures, []);
 assert.equal(contract.backendEnvironmentVariables.required.includes('FIREBASE_WEB_API_KEY'), true);
 const repo = validateRepository({root});
 assert.deepEqual(repo.failures, []);
});

// ---------- A49-05 / A49-17: build guard and backend requirement ----------

test('A49-05 deployment builds enforce the environment contract and fail closed without printing secrets', () => {
 assert.equal(deploymentEnvironmentFor({VERCEL: '1', VERCEL_ENV: 'production'}), 'production');
 assert.equal(deploymentEnvironmentFor({VERCEL: '1', VERCEL_ENV: 'preview'}), 'preview');
 assert.equal(deploymentEnvironmentFor({VITE_AUTH_ENVIRONMENT: 'staging', VERCEL: '1'}), 'staging');
 assert.equal(deploymentEnvironmentFor({}), null);

 const local = runBuildGuard({root, env: {}});
 assert.equal(local.ok, true);
 assert.equal(local.mode, 'static');

 const vercelNoEnv = runBuildGuard({root, env: {VERCEL: '1'}});
 assert.equal(vercelNoEnv.ok, false);
 assert.equal(vercelNoEnv.mode, 'deployment');
 assert.ok(vercelNoEnv.failures.some(label => /VITE_AUTH_ENVIRONMENT|VERCEL_ENV/.test(label)));

 const missing = runBuildGuard({root, env: {VERCEL: '1', VERCEL_ENV: 'production', VITE_FIREBASE_API_KEY: '', FIREBASE_WEB_API_KEY: ''}});
 assert.equal(missing.ok, false);
 assert.ok(missing.failures.some(label => /VITE_FIREBASE_API_KEY/.test(label)));
 assert.ok(missing.failures.some(label => /FIREBASE_WEB_API_KEY/.test(label)));
 assert.ok(!missing.failures.join(' ').includes('backend-test-key-123'));

 const aligned = runBuildGuard({root, env: {...productionEnv, VERCEL: '1', VERCEL_ENV: 'production'}});
 assert.equal(aligned.ok, true);
 assert.equal(aligned.mode, 'deployment');
 assert.equal(aligned.environment, 'production');

 const secret = 'super-secret-api-key-value-123456';
 const leaked = runBuildGuard({root, env: {...productionEnv, VERCEL: '1', VERCEL_ENV: 'production', BURSYAR_ORIGIN: 'https://wrong.example', FIREBASE_WEB_API_KEY: secret, VITE_FIREBASE_API_KEY: secret}});
 assert.equal(leaked.ok, false);
 assert.ok(!JSON.stringify(leaked.failures).includes(secret), 'build guard never echoes secret values');

 const declaredStaging = runBuildGuard({root, env: {VITE_AUTH_ENVIRONMENT: 'staging'}});
 assert.equal(declaredStaging.ok, false, 'unconfigured staging/owner action fails closed');

 let spawned = 0;
 const badBuild = build({root, env: {VERCEL: '1', VERCEL_ENV: 'production'}, spawn: () => { spawned++; return {status: 0}; }});
 assert.equal(badBuild.status, 1);
 assert.equal(spawned, 0, 'Vite never runs when the guard fails');
 const goodBuild = build({root, env: {...productionEnv, VERCEL: '1', VERCEL_ENV: 'production'}, spawn: (command, args) => { spawned++; assert.match(args[0], /vite\/bin\/vite\.js$/); assert.deepEqual(args.slice(1), ['build']); return {status: 0}; }});
 assert.equal(goodBuild.status, 0);
 assert.equal(spawned, 1);
 assert.match(read('package.json'), /"build": "node scripts\/build\.mjs"/);
});

test('A49-17 FIREBASE_WEB_API_KEY is required by the contract, validator, docs and render config', () => {
 const contract = loadContract(root);
 assert.deepEqual(contract.backendEnvironmentVariables.required.includes('FIREBASE_WEB_API_KEY'), true);
 const render = read('render.yaml');
 assert.match(render, /key:\s*FIREBASE_WEB_API_KEY[\s\S]{0,80}sync:\s*false/);
 assert.match(read('.env.example'), /FIREBASE_WEB_API_KEY/);
 const owner = read('docs/mission48/OWNER-ACTIONS.md');
 assert.match(owner, /FIREBASE_WEB_API_KEY/);
 assert.match(read('docs/mission48/ENVIRONMENT-CONTRACT.md'), /FIREBASE_WEB_API_KEY/);
 const missing = clone(contract);
 missing.backendEnvironmentVariables.required = missing.backendEnvironmentVariables.required.filter(name => name !== 'FIREBASE_WEB_API_KEY');
 assert.ok(validateContract(missing).failures.some(label => /FIREBASE_WEB_API_KEY/.test(label)));
});

// ---------- A49-02 / A49-03: pending link and redirect errors ----------

test('A49-02 pending Google credential survives the initial signed-out event and clears only on real sign-out, cancel, expiry or mismatch', () => {
 let now = 10_000;
 const store = createPendingGoogleLinkStore({now: () => now});
 const credential = {providerId: 'google.com', id: 'google-credential'};
 store.set('student@example.test', credential);
 // Initial signed-out auth event at page load: nobody was signed in before.
 store.accountChanged(null, null);
 assert.deepEqual(store.peek(), {email: 'student@example.test'}, 'initial signed-out event keeps the credential');
 // Password sign-in event arrives before signInWithEmailAndPassword resolves.
 store.accountChanged({uid: 'same-uid', email: 'STUDENT@example.test'}, null);
 assert.deepEqual(store.peek(), {email: 'student@example.test'}, 'matching account keeps the credential');
 // A genuine sign-out (previously signed in) clears.
 store.accountChanged(null, 'same-uid');
 assert.equal(store.peek(), null, 'genuine sign-out clears');
 // Cancel and mismatch.
 store.set('student@example.test', credential);
 store.clear();
 assert.equal(store.peek(), null, 'cancel clears');
 store.set('student@example.test', credential);
 store.accountChanged({uid: 'other', email: 'other@example.test'}, null);
 assert.equal(store.peek(), null, 'account mismatch clears');
 store.set('student@example.test', credential);
 store.accountChanged({uid: 'other'}, null);
 assert.equal(store.peek(), null, 'email-less account clears');
 store.set('student@example.test', credential);
 now += PENDING_GOOGLE_LINK_TTL_MS;
 assert.equal(store.peek(), null, 'expired credential clears');
 assert.equal(store.consume('student@example.test'), null);
 const linking = read('src/auth-linking.js');
 assert.match(linking, /if \(!uid\) \{ if \(previous !== null\) entry = null; return; \}/);
 const auth = read('src/auth.js');
 assert.match(auth, /export async function onAuthChange\(callback\)/);
 assert.match(auth, /pendingGoogleLink\.accountChanged\(user,lastUid\)/);
 assert.match(auth, /let lastUid=auth\.currentUser\?\.uid\?\?null/);
 assert.match(auth, /markFirstAuthEvent\(\)/);
 assert.match(auth, /if\(action==='waitForFirstAuthEvent'\)return firstAuthEvent/);
 assert.match(auth, /let redirectIssue=null/);
 assert.match(auth, /case 'takeRedirectIssue'/);
 const panel = read('src/account-panel.js');
 assert.match(panel, /accountAction\('waitForFirstAuthEvent'\)/);
 assert.match(panel, /await accountAction\('takeRedirectIssue'\)/);
 assert.match(panel, /memory\.redirectIssue = issue/);
 assert.match(panel, /const isCurrentMount = \(\) => root\.dataset\.accountPanelMount === String\(mountId\);/);
});

test('A49-03 every Google redirect error is mapped and preserved across remounts', () => {
 for (const language of ['en', 'fa', 'ps']) {
  assert.deepEqual(Object.keys(signInFeedback[language]).sort(), Object.keys(signInFeedback.en).sort(), language);
  for (const key of ['disabled', 'tooMany', 'network']) assert.ok(signInFeedback[language][key].length > 10, `${language}.${key}`);
 }
 for (const language of ['fa', 'ps']) {
  for (const key of ['disabled', 'tooMany', 'network']) assert.match(signInFeedback[language][key], /[\u0600-\u06ff]/, `${language}.${key}`);
 }
 assert.equal(signInFailureMessage({code: 'auth/user-disabled'}, 'en'), signInFeedback.en.disabled);
 assert.equal(signInFailureMessage({code: 'auth/too-many-requests'}, 'en'), signInFeedback.en.tooMany);
 assert.equal(signInFailureMessage({code: 'auth/quota-exceeded'}, 'en'), signInFeedback.en.tooMany);
 assert.equal(signInFailureMessage({code: 'auth/network-request-failed'}, 'en'), signInFeedback.en.network);
 assert.equal(signInFailureMessage({code: 'auth/web-storage-unsupported'}, 'en'), signInFeedback.en.browser);
 assert.notEqual(signInFailureMessage({code: 'auth/user-disabled'}, 'en'), signInFailureMessage({}, 'en'), 'disabled is not a generic retry');
 const auth = read('src/auth.js');
 assert.match(auth, /else if\(typeof error\?\.code==='string'\)redirectIssue=error\.code/);
 assert.match(auth, /else if\(error\?\.message!=='Firebase sign-in is not configured'\)redirectIssue='auth\/unexpected'/);
 assert.doesNotMatch(auth, /redirectIssue=null;\s*\/\/.*initial/);
});

// ---------- A49-04: cross-tab identity and focus recheck ----------

test('A49-04 cross-tab sign-out and account switch rules plus focus/visibility recheck', () => {
 assert.equal(remoteSignOutApplies({type: 'signout', uid: 'A'}, 'A'), true);
 assert.equal(remoteSignOutApplies({type: 'signout', uid: 'B'}, 'A'), false);
 assert.equal(remoteSignOutApplies({type: 'signout'}, 'A'), false);
 assert.equal(remoteSignOutApplies({type: 'signin', uid: 'A'}, 'A'), false);
 assert.equal(remoteSignOutApplies({type: 'signout', uid: 'A'}, null), false);
 assert.equal(remoteSignInRequiresReload({type: 'signin', uid: 'B'}, {currentUid: 'A', keepSignedIn: true}), true);
 assert.equal(remoteSignInRequiresReload({type: 'signin', uid: 'B'}, {currentUid: 'B', keepSignedIn: true}), false);
 assert.equal(remoteSignInRequiresReload({type: 'signin', uid: 'B'}, {currentUid: 'A', keepSignedIn: false}), false, 'non-persisted sessions stay isolated');
 assert.equal(remoteSignInRequiresReload({type: 'signin', uid: 'B'}, {currentUid: null, keepSignedIn: true}), true);

 // Broadcaster delivers to another receiver, not to itself, and ignores duplicates.
 const channels = [];
 class FakeChannel {
  constructor(name) { this.name = name; this.listeners = new Set(); channels.push(this); }
  addEventListener(type, listener) { if (type === 'message') this.listeners.add(listener); }
  removeEventListener(type, listener) { this.listeners.delete(listener); }
  postMessage(data) { for (const channel of channels) for (const listener of channel.listeners) listener({data}); }
  close() { this.listeners.clear(); }
 }
 const storage = memoryStorage();
 const targetA = new EventTarget();
 const receivedA = [];
 const a = createIdentityBroadcaster({BroadcastChannelImpl: FakeChannel, storage, target: targetA, randomId: () => 'tab-a'});
 const b = createIdentityBroadcaster({BroadcastChannelImpl: FakeChannel, storage, target: new EventTarget(), randomId: () => 'tab-b'});
 const stop = a.subscribe(message => receivedA.push(message));
 b.emit({type: 'signout', uid: 'A'});
 assert.equal(receivedA.length, 1, 'remote tab message arrives once despite channel + storage');
 assert.equal(receivedA[0].uid, 'A');
 assert.equal(receivedA[0].from, 'tab-b');
 stop();
 b.emit({type: 'signout', uid: 'A'});
 assert.equal(receivedA.length, 1, 'unsubscribed receiver stops getting messages');
 const payload = JSON.parse(storage.getItem('bursyar:auth-sync:v1'));
 assert.deepEqual(Object.keys(payload).sort(), ['at', 'from', 'type', 'uid'].sort(), 'only type, uid and sender metadata are broadcast');

 const auth = read('src/auth.js');
 const main = read('src/main.js');
 assert.match(auth, /sdk\.initializeAuth\(app,\{persistence:persistenceFor\(sdk,keepSignedIn\(\)\),popupRedirectResolver:sdk\.browserPopupRedirectResolver\}\)/);
 assert.match(auth, /const guardedSdk=new Proxy/);
 assert.match(auth, /remoteSignOutApplies\(message,auth\.currentUser\?\.uid\)/);
 assert.match(auth, /remoteSignInRequiresReload\(message/);
 assert.match(auth, /export async function recheckIdentity\(\)/);
 assert.match(auth, /await sdk\.reload\(user\)/);
 assert.match(auth, /await sdk\.getIdToken\(user,true\)/);
 assert.match(auth, /SESSION_ENDING_CODES/);
 assert.match(main, /window\.addEventListener\('focus',\(\)=>\{void recheckSignedInIdentity\(\);\}\)/);
 assert.match(main, /document\.addEventListener\('visibilitychange',\(\)=>\{if\(document\.visibilityState==='visible'\)void recheckSignedInIdentity\(\);\}\)/);
 assert.match(main, /await recheckIdentity\(\)/);
 assert.match(main, /void refreshPilotAccess\(\)/);
});

// ---------- A49-12: linking outcome, retry and credential retention ----------

test('A49-12 linking failure is reported separately and retryable transient errors keep the credential', () => {
 resetAuthStatus();
 setAuthCapability({state: 'enrolled', uid: verifiedAccount.uid});
 setAuthNotice({kind: 'linkedFailed', reason: 'credentialInUse', linkRetryable: false, uid: verifiedAccount.uid, email: verifiedAccount.email});
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authStatusCopy[language];
  const view = describeAuthOutcome(authState(), language, verifiedAccount);
  assert.ok(view, language);
  assert.equal(view.tone, 'warning', language);
  assert.match(view.title, new RegExp(copy.linkedFailedTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), language);
  assert.ok(view.body.includes(authCopy[language].credentialInUse), `${language} explains the account conflict`);
  assert.deepEqual(view.actions, ['dismiss'], `${language} does not offer retry for a permanent conflict`);
 }
 resetAuthStatus();
 setAuthCapability({state: 'enrolled', uid: verifiedAccount.uid});
 setAuthNotice({kind: 'linkedFailed', reason: 'network', linkRetryable: true, uid: verifiedAccount.uid, email: verifiedAccount.email});
 const retry = describeAuthOutcome(authState(), 'en', verifiedAccount);
 assert.equal(retry.tone, 'warning');
 assert.ok(retry.actions.includes('retryLink'));
 assert.ok(retry.actions.includes('dismiss'));
 assert.notEqual(retry.title, authStatusCopy.en.linkedTitle);
 assert.notEqual(retry.statusText, authCopy.en.linked);
 assert.match(authStatusCopy.en.actions.retryLink, /link/i);
 assert.match(authCopy.en.linkFailed, /not linked/i);
 for (const language of ['fa', 'ps']) assert.match(authCopy[language].linkFailed, /[\u0600-\u06ff]/, language);
 resetAuthStatus();
 const auth = read('src/auth.js');
 assert.match(auth, /case 'retryLink':/);
 assert.match(auth, /linkProblem=key/);
 assert.match(auth, /linkRetryable=!\['credentialInUse','disabled','emailProviderOff'\]\.includes\(key\)/);
 assert.match(auth, /if\(linkRetryable\)pendingGoogleLink\.set\(signedEmail,pending\)/);
 assert.match(auth, /if\(key==='alreadyLinked'\)\{linked=true;\}/);
 const main = read('src/main.js');
 assert.match(main, /if\(action==='retryLink'\)\{/);
 assert.match(main, /kind:'linkedFailed'/);
 const panel = read('src/account-panel.js');
 assert.match(panel, /kind: result\?\.linkProblem \? 'linkedFailed'/);
});

// ---------- A49-13 / A49-14: lease, cooldown, duplicate prevention ----------

test('A49-13 cross-tab mail lease outlasts the visible timeout', async () => {
 assert.ok(EMAIL_LEASE_MS > AUTH_ACTION_TIMEOUT_MS, `${EMAIL_LEASE_MS} > ${AUTH_ACTION_TIMEOUT_MS}`);
 let clock = 1_000_000;
 const storage = memoryStorage();
 const tabA = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 const tabB = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 let release;
 let aCalls = 0, bCalls = 0;
 const first = tabA.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: async () => { aCalls++; await new Promise(resolve => { release = resolve; }); return 'sent'; }});
 await Promise.resolve();
 clock += AUTH_ACTION_TIMEOUT_MS - 1;
 assert.equal(clock > 0, true);
 // Even after the visible timeout, the in-flight lease still blocks another tab.
 await assert.rejects(
  () => tabB.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: async () => { bCalls++; return 'sent'; }}),
  error => error.code === 'auth/email-in-flight' && error.retryAfter === 1_000_000 + EMAIL_LEASE_MS
 );
 assert.equal(aCalls, 1);
 assert.equal(bCalls, 0);
 release();
 assert.equal(await first, 'sent');
 assert.equal(JSON.parse(storage.getItem(EMAIL_DELIVERY_KEY)).inflight?.['verification:student@example.test'], undefined, 'lease released after settle');
});

test('A49-14 a successful send starts a shared cooldown and quota-exceeded is throttled, not retried', async () => {
 let clock = 2_000_000;
 const storage = memoryStorage();
 const guard = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 let calls = 0;
 assert.equal(await guard.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}), 'sent');
 assert.equal(guard.retryAfter('verification', 'student@example.test'), clock + 60_000);
 for (let attempt = 0; attempt < 5; attempt++) {
  await assert.rejects(
   () => guard.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}),
   error => error.code === 'auth/email-cooldown' && error.retryAfter === clock + 60_000
  );
 }
 assert.equal(calls, 1, 'repeated clicks send one mail');
 // A different action for the same address is isolated and not blocked by this cooldown.
 assert.equal(await guard.send({action: 'resetPassword', email: 'student@example.test', settings: undefined, dispatch: async () => { calls++; return 'reset'; }}), 'reset');
 assert.equal(calls, 2);

 let quotaClock = 3_000_000;
 const quotaStorage = memoryStorage();
 const quotaGuard = createEmailDeliveryGuard({storage: quotaStorage, now: () => quotaClock, cooldownMs: 60_000});
 let quotaCalls = 0;
 await assert.rejects(
  () => quotaGuard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { quotaCalls++; throw Object.assign(Error('quota'), {code: 'auth/quota-exceeded'}); }}),
  error => error.retryAfter === quotaClock + 60_000 && error.retryAfterMs === 60_000
 );
 assert.equal(emailAuthProblem({code: 'auth/quota-exceeded'}), 'tooMany');
 for (let attempt = 0; attempt < 3; attempt++) {
  await assert.rejects(
   () => quotaGuard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { quotaCalls++; return 'sent'; }}),
   error => error.code === 'auth/email-cooldown'
  );
 }
 assert.equal(quotaCalls, 1, 'quota-exceeded cools down after one request');
 quotaClock += 60_001;
 assert.equal(await quotaGuard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { quotaCalls++; return 'sent'; }}), 'sent');
 assert.equal(quotaCalls, 2);

 // A successful sent notice hides resend while its cooldown runs.
 resetAuthStatus();
 setAuthCapability({state: 'unverified', uid: unverifiedAccount.uid});
 setAuthNotice({kind: 'verificationSent', retryAfter: Date.now() + 60_000, uid: unverifiedAccount.uid, email: unverifiedAccount.email});
 const cooling = describeAuthOutcome(authState(), 'en', unverifiedAccount);
 assert.ok(!cooling.actions.includes('resendVerification'), 'resend withheld during sent cooldown');
 setAuthNotice({kind: 'verificationSent', retryAfter: Date.now() - 1, uid: unverifiedAccount.uid, email: unverifiedAccount.email});
 const ready = describeAuthOutcome(authState(), 'en', unverifiedAccount);
 assert.ok(ready.actions.includes('resendVerification'));
 resetAuthStatus();

 const auth = read('src/auth.js');
 const registration = read('src/auth-registration.js');
 const main = read('src/main.js');
 assert.match(auth, /retryAfter:getEmailGuard\(\)\.retryAfter\('verification',user\?\.email\)/);
 assert.match(auth, /return \{sent:true,retryAfter:Number\.isFinite\(outcome\?\.retryAfter\)\?outcome\.retryAfter:null\}/);
 assert.match(registration, /Number\(sent\?\.retryAfter \?\? sent\?\.result\?\.retryAfter\)/);
 assert.match(main, /Number\.isFinite\(sent\?\.retryAfter\)\?\{retryAfter:sent\.retryAfter\}/);
 const panel = read('src/account-panel.js');
 assert.match(panel, /Number\.isFinite\(result\?\.verificationRetryAfter\)/);
});

// ---------- A49-15: abandoned popup recovery ----------

test('A49-15 email sign-in cancels an abandoned Google popup operation before it starts', async () => {
 const gate = createOperationGate();
 let cancelled = 0;
 let release;
 const popup = gate.run('google', () => new Promise(resolve => { release = resolve; }), {onCancel: () => { cancelled++; release?.('cancelled-popup'); }});
 const email = await gate.run('email-sign-in', async () => 'email-done', {cancelKinds: ['google'], cancelWaitMs: 50});
 assert.equal(email, 'email-done');
 assert.equal(cancelled, 1);
 assert.equal(await popup, 'cancelled-popup');
 assert.equal(gate.activeKind, null, 'gate is free after both operations finish');

 // Without a cancelKinds match the second operation still fails closed.
 const gate2 = createOperationGate();
 let release2;
 const first2 = gate2.run('google', () => new Promise(resolve => { release2 = resolve; }), {onCancel: () => {}});
 await assert.rejects(gate2.run('create-account', async () => 'no', {cancelKinds: ['google']}), {code: 'auth/operation-in-progress'});
 release2('end');
 assert.equal(await first2, 'end');
 let cancelled2 = 0;
 const popup2 = gate2.run('google', () => new Promise(resolve => { setTimeout(() => resolve('done'), 20); }), {onCancel: () => { cancelled2++; }});
 gate2.cancelActive();
 await popup2;
 assert.equal(cancelled2, 1);

 const auth = read('src/auth.js');
 const copy = read('src/auth-copy.js');
 const feedback = read('src/auth-feedback.js');
 assert.match(auth, /function createPopupTracker\(\)/);
 assert.match(auth, /win\.open=function\(\.\.\.args\)/);
 assert.match(auth, /tracker\.close\(\)/);
 assert.match(auth, /cancelKinds:\['google','link-google'\]/);
 assert.match(copy, /close it, then try again/);
 assert.match(feedback, /If a Google sign-in window is open, close it, then try again/);
});

// ---------- A49-06: real-SDK verification replaces mocks ----------

test('A49-06 authentication browser verification no longer mocks src/auth.js and uses the real emulator SDK', () => {
 for (const path of ['verification/auth-linking-browser.mjs', 'verification/auth-feedback-browser.mjs', 'verification/mission50-auth-emulator-browser.mjs']) {
  assert.ok(existsSync(join(root, path)), `${path} exists`);
  const source = read(path);
  assert.doesNotMatch(source, /\*\*\/src\/auth\.js/, `${path} does not intercept src/auth.js`);
  assert.doesNotMatch(source, /route\('.*auth\.js'/, `${path} does not stub auth.js`);
  assert.match(source, /__EMULATOR|VITE_FIREBASE_AUTH_EMULATOR|firebase\.emulator\.json|FIREBASE_AUTH_EMULATOR_HOST|Auth emulator/, `${path} uses the Auth emulator`);
  assert.match(source, /firebase\/auth|src\/auth\.js|from 'firebase/, `${path} uses the real Firebase SDK or real auth module`);
 }
 const workflow = read('.github/workflows/web-checks.yml');
 assert.match(workflow, /npm run test:mission50/);
 assert.match(workflow, /npm run test:mission50-auth/);
 assert.match(workflow, /npm run test:mission50-csp/);
 assert.match(workflow, /npm run test:auth-linking/);
 assert.match(workflow, /npm run test:auth-feedback/);
 assert.match(workflow, /BROWSER: webkit/);
 assert.doesNotMatch(workflow, /node verification\/auth-feedback-browser\.mjs/);
 assert.doesNotMatch(workflow, /node verification\/auth-linking-browser\.mjs/);
 const cspScript = read('verification/mission50-csp-browser.mjs');
 assert.match(cspScript, /vercel\.json/);
 assert.match(cspScript, /Content-Security-Policy/);
 assert.match(cspScript, /vite/);
});

// ---------- A49-16: verified email for every provider ----------

test('A49-16 every provider needs email_verified true at the backend', async () => {
 const googleUnverified = claims({email_verified: false, bursyarDemo: true});
 const identity = await identify('Bearer t', async () => googleUnverified, project);
 assert.deepEqual([identity.enrolled, identity.emailUnverified], [false, true]);
 await assert.rejects(authenticate('Bearer t', async () => googleUnverified, project), error => error.status === 403 && error.code === 'email_not_verified');
 const missingClaim = claims({bursyarDemo: true});
 delete missingClaim.email_verified;
 await assert.rejects(authenticate('Bearer t', async () => missingClaim, project), {code: 'email_not_verified'});
 assert.equal(await authenticate('Bearer t', async () => claims({bursyarDemo: true}), project), 'student-1');
 const passwordUnverified = claims({email_verified: false, bursyarDemo: true, firebase: {sign_in_provider: 'password'}});
 await assert.rejects(authenticate('Bearer t', async () => passwordUnverified, project), {code: 'email_not_verified'});
 assert.equal(await authenticate('Bearer t', async () => claims({bursyarDemo: true, firebase: {sign_in_provider: 'password'}}), project), 'student-1');
 assert.match(read('engine/auth.js'), /const emailUnverified = user\.email_verified !== true;/);
 const check = read('engine/firebase-account-check.js');
 assert.match(check, /const signInProvider=claims\.firebase\?\.sign_in_provider/);
 assert.match(check, /activeProviders\.includes\(signInProvider\)/);
 assert.match(check, /reject\('lookup_provider_mismatch'\)/);
});

test('A49-14 successful-send cooldown hides resend without misreporting a failed verification check as rate limiting', () => {
 const retryAfter = Date.now() + 60_000;
 const account = {uid: 'account-A', email: 'a@example.test', usesPassword: true, emailVerified: false};
 resetAuthStatus();
 setAuthNotice({kind: 'verificationSent', uid: account.uid, email: account.email, retryAfter});
 setAuthNotice({kind: 'verificationSent', uid: account.uid, email: account.email, retryAfter});
 const sent = describeAuthOutcome(authState(), 'en', account);
 assert.equal(sent.actions.includes('resendVerification'), false);
 assert.equal(sent.actions.includes('checkVerification'), true);
 setAuthNotice({kind: 'verificationSent', uid: account.uid, email: account.email, retryAfter});
 setAuthActionMessage({uid: account.uid, key: 'stillUnverified'});
 const checked = describeAuthOutcome(authState(), 'en', account);
 assert.equal(checked.title, authStatusCopy.en.verificationRequiredTitle);
 assert.match(checked.body, /Email verification required|Open the verification link/);
 assert.equal(checked.actions.includes('resendVerification'), false);
 assert.equal(checked.actions.includes('checkVerification'), true);
 resetAuthStatus();
});

test('A49-09 backend verification fails closed when FIREBASE_WEB_API_KEY is missing', async () => {
 const verify = createFirebaseVerifier({projectId: project, credential: {getAccessToken: async () => { throw Error('No live credentials in test'); }}});
 await assert.rejects(verify('unused'), /Firebase account check is not configured/);
 assert.match(read('engine/auth.js'), /if\(webApiKey===undefined\)return async \(\) => \{ throw new Error\('Firebase account check is not configured'\); \};/);
 assert.match(read('src/auth.js'), /getPopupAuth\(sdk\)/);
 assert.match(read('src/auth.js'), /signInWithPopup\(popupAuth,provider\)/);
});

// ---------- A49-20: privacy-preserving registration feedback ----------

test('A49-20 duplicate-address registration feedback is neutral and localized in EN, FA and PS', () => {
 for (const language of ['en', 'fa', 'ps']) {
  const text = authCopy[language].emailInUse;
  assert.ok(text.length > 30, language);
  assert.doesNotMatch(text, /already (uses|has|exists|registered)/i, language);
  assert.doesNotMatch(text, /وجود دارد|شته/i, language);
 }
 for (const word of ['sign in', 'password', 'Google']) assert.match(authCopy.en.emailInUse, new RegExp(word, 'i'));
 assert.match(authCopy.fa.emailInUse, /وارد شوید/);
 assert.match(authCopy.fa.emailInUse, /گوگل/);
 assert.match(authCopy.ps.emailInUse, /ننوځئ/);
 assert.match(authCopy.ps.emailInUse, /ګو.ل/);
 const panel = read('src/account-panel.js');
 assert.match(panel, /say\(t\[key\] \?\? t\.retry\)/);
 assert.match(panel, /if \(key === 'emailInUse'\)/);
});

// ---------- Deliverables ----------

test('Mission 50 deliverables and owner-dependent findings are documented', () => {
 const required = [
  'audit/mission50/DEFECT-CLOSURE-MATRIX.md',
  'audit/mission50/AUTHENTICATION-REGRESSION-RESULTS.md',
  'audit/mission50/SECURITY-VALIDATION.md',
  'audit/mission50/HOSTED-CONFIGURATION-REQUIREMENTS.md',
  'audit/mission50/INDEPENDENT-RECHECK-HANDOFF.md'
 ];
 for (const path of required) assert.ok(existsSync(join(root, path)), path);
 const closure = read('audit/mission50/DEFECT-CLOSURE-MATRIX.md');
 for (const id of ['A49-01', 'A49-02', 'A49-03', 'A49-04', 'A49-05', 'A49-06', 'A49-09', 'A49-12', 'A49-13', 'A49-14', 'A49-15', 'A49-16', 'A49-17', 'A49-20']) {
  assert.ok(closure.includes(id), `${id} recorded`);
 }
 for (const id of ['A49-07', 'A49-08', 'A49-10', 'A49-11', 'A49-18', 'A49-19']) {
  assert.match(closure, new RegExp(`${id}[^\\n]*(owner|infrastructure)`, 'i'), `${id} stays owner/infrastructure dependent`);
 }
});
