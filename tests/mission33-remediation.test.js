// Mission 33 regression tests for the two confirmed Mission 28 defects:
// M28-D02 (cross-tab saved-scholarship data loss) and M28-D01 (email delivery
// fallback that burned the live sendOobCode quota). The browser-level two-tab
// reproduction is verification/mission33-two-tab-browser.mjs; this file pins
// the pure contracts and the source wiring in node.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 actionCodeSettings,
 createEmailDeliveryGuard,
 emailAuthProblem,
 EMAIL_COOLDOWN_MS,
 EMAIL_DELIVERY_KEY
} from '../src/auth-email.js';
import {
 authState,
 authStatusCopy,
 clearAuthNotice,
 describeAuthOutcome,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthCapability,
 setAuthNotice,
 subscribeAuthStatus
} from '../src/auth-status.js';
import {authCopy} from '../src/auth-copy.js';
import {setCurrentAccountId} from '../src/research-account.js';
import {recordSavedLocalChange} from '../src/saved-sync.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const unverified = {uid: 'm33-unverified', email: 'student@example.test', emailVerified: false, displayName: 'Synthetic Student', usesPassword: true, usesGoogle: false, providers: ['password']};

function memoryStorage() {
 const map = new Map();
 return {
  getItem: key => (map.has(key) ? map.get(key) : null),
  setItem: (key, value) => map.set(key, String(value)),
  removeItem: key => map.delete(key),
  map
 };
}

function eventTarget() {
 const listeners = new Map();
 return {
  addEventListener(type, listener) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(listener); },
  removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
  dispatchEvent(event) { for (const listener of [...(listeners.get(event?.type) ?? [])]) listener(event); return true; }
 };
}

// research-explorer.js registers module-level document/window listeners. Give it
// a minimal shared-storage browser double before importing the real module.
const fakeDocument = eventTarget();
const fakeWindow = eventTarget();
const rawMap = new Map();
const sharedStorage = {
 getItem: key => (rawMap.has(key) ? rawMap.get(key) : null),
 setItem: (key, value) => rawMap.set(key, String(value)),
 removeItem: key => rawMap.delete(key)
};
globalThis.document = fakeDocument;
globalThis.window = fakeWindow;
globalThis.localStorage = sharedStorage;
const explorer = await import('../src/research-explorer.js');
const savedRawKey = uid => 'bursyar:research-saved:v1:account:' + encodeURIComponent(uid);
const syncRawKey = uid => 'bursyar:research-saved-sync:v1:account:' + encodeURIComponent(uid);
const externalEvents = [];
fakeDocument.addEventListener('bursyar:research-saved-external', event => externalEvents.push(event.detail));

function savedServer(erasedAt = null) {
 let state = {ids: [], version: 0, updatedAt: null, erasedAt};
 const puts = [];
 return {
  puts,
  get state() { return structuredClone(state); },
  async request(path, {method = 'GET', body} = {}) {
   assert.equal(path, '/api/saved-scholarships');
   if (method === 'GET') return structuredClone(state);
   if (method !== 'PUT') throw Error('Unexpected method');
   puts.push(structuredClone(body));
   if ((body.erasedAt ?? null) !== (state.erasedAt ?? null) || body.version !== state.version) {
    throw Object.assign(Error('conflict'), {code: 'conflictError'});
   }
   state = {ids: [...body.ids], version: state.version + 1, updatedAt: '2026-12-24T00:00:00.000Z', erasedAt: state.erasedAt};
   return {ok: true, ids: [...state.ids], version: state.version, updatedAt: state.updatedAt};
  }
 };
}

// ---------- M28-D02: authoritative local state and cross-tab events ----------

test('M28-D02 getSavedResearchIds always re-reads the account-scoped shared storage', () => {
 const uid = 'm33-rc-read';
 setCurrentAccountId(uid);
 explorer.setSavedResearchIds(['chevening-2027', 'gates-cambridge-2027']);
 // Another tab saves a third record without touching this module's memory.
 sharedStorage.setItem(savedRawKey(uid), JSON.stringify(['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']));
 assert.deepEqual(explorer.getSavedResearchIds(), ['chevening-2027', 'gates-cambridge-2027', 'kaust-2027']);
});

test('M28-D02 storage events refresh the matching account and ignore other identities', () => {
 const uid = 'm33-rc-storage';
 setCurrentAccountId(uid);
 explorer.setSavedResearchIds(['chevening-2027']);
 externalEvents.length = 0;
 sharedStorage.setItem(savedRawKey('another-account'), JSON.stringify(['kaust-2027']));
 fakeWindow.dispatchEvent({type: 'storage', key: savedRawKey('another-account')});
 assert.equal(externalEvents.length, 0, 'another account key is ignored');
 assert.deepEqual(explorer.getSavedResearchIds(), ['chevening-2027']);
 sharedStorage.setItem(savedRawKey(uid), JSON.stringify(['chevening-2027', 'gates-cambridge-2027']));
 fakeWindow.dispatchEvent({type: 'storage', key: savedRawKey(uid)});
 assert.deepEqual(explorer.getSavedResearchIds(), ['chevening-2027', 'gates-cambridge-2027']);
 assert.deepEqual(externalEvents, [{accountId: uid, key: savedRawKey(uid)}]);
 externalEvents.length = 0;
 sharedStorage.setItem(syncRawKey(uid), JSON.stringify({dirty: true, base: null, version: 0, updatedAt: null, requestId: 'r1', erasedAt: null, reconcile: null}));
 fakeWindow.dispatchEvent({type: 'storage', key: syncRawKey(uid)});
 assert.deepEqual(externalEvents, [{accountId: uid, key: syncRawKey(uid)}]);
});

test('M28-D02 account switching reads each identity scoped copy and keeps events isolated', () => {
 const a = 'm33-rc-account-a', b = 'm33-rc-account-b';
 setCurrentAccountId(a);
 explorer.setSavedResearchIds(['chevening-2027']);
 setCurrentAccountId(b);
 explorer.setSavedResearchIds(['gates-cambridge-2027']);
 assert.deepEqual(explorer.getSavedResearchIds(), ['gates-cambridge-2027']);
 setCurrentAccountId(a);
 assert.deepEqual(explorer.getSavedResearchIds(), ['chevening-2027']);
 externalEvents.length = 0;
 sharedStorage.setItem(savedRawKey(b), JSON.stringify(['chevening-2027', 'gates-cambridge-2027']));
 fakeWindow.dispatchEvent({type: 'storage', key: savedRawKey(b)});
 assert.equal(externalEvents.length, 0);
 assert.deepEqual(explorer.getSavedResearchIds(), ['chevening-2027']);
});

test('M28-D02 stale Discard after another tab save is rejected, preserved and re-prompted', async () => {
 const uid = 'm33-rc-discard';
 setCurrentAccountId(uid);
 const base = ['chevening-2027', 'gates-cambridge-2027'];
 const grown = [...base, 'kaust-2027'];
 const erasedAt = '2026-12-24T01:00:00.000Z';
 explorer.setSavedResearchIds(base);
 recordSavedLocalChange(sharedStorage, uid);
 const server = savedServer(erasedAt);
 let result = await explorer.syncResearchSaved({accountId: uid, request: server.request});
 assert.equal(result.status, 'needsConfirmation');
 assert.deepEqual(result.ids, base);
 // Tab 2 saves kaust while Tab 1 is showing the two-item prompt.
 sharedStorage.setItem(savedRawKey(uid), JSON.stringify(grown));
 fakeWindow.dispatchEvent({type: 'storage', key: savedRawKey(uid)});
 recordSavedLocalChange(sharedStorage, uid);
 result = await explorer.syncResearchSaved({
  accountId: uid,
  request: server.request,
  reconcile: {choice: 'discard', erasedAt, ids: base}
 });
 assert.equal(result.status, 'needsConfirmation', 'stale Discard must not be accepted');
 assert.deepEqual(result.ids, grown);
 assert.equal(result.erasedAt, erasedAt);
 assert.deepEqual(explorer.getSavedResearchIds(), grown, 'kaust is not silently deleted');
 assert.equal(server.puts.length, 0, 'no server write happens for a stale discard');
 // Only a fresh Discard bound to the new snapshot clears this device.
 result = await explorer.syncResearchSaved({
  accountId: uid,
  request: server.request,
  reconcile: {choice: 'discard', erasedAt, ids: grown}
 });
 assert.equal(result.status, 'synced');
 assert.deepEqual(explorer.getSavedResearchIds(), []);
 assert.equal(server.puts.length, 0);
 assert.equal(server.state.erasedAt, erasedAt);
});

test('M28-D02 stale Keep after another tab save is rejected and a fresh Keep syncs the full snapshot', async () => {
 const uid = 'm33-rc-keep';
 setCurrentAccountId(uid);
 const base = ['chevening-2027', 'gates-cambridge-2027'];
 const grown = [...base, 'kaust-2027'];
 const erasedAt = '2026-12-24T01:05:00.000Z';
 explorer.setSavedResearchIds(base);
 recordSavedLocalChange(sharedStorage, uid);
 const server = savedServer(erasedAt);
 let result = await explorer.syncResearchSaved({accountId: uid, request: server.request});
 assert.equal(result.status, 'needsConfirmation');
 sharedStorage.setItem(savedRawKey(uid), JSON.stringify(grown));
 fakeWindow.dispatchEvent({type: 'storage', key: savedRawKey(uid)});
 recordSavedLocalChange(sharedStorage, uid);
 result = await explorer.syncResearchSaved({
  accountId: uid,
  request: server.request,
  reconcile: {choice: 'keep', erasedAt, ids: base}
 });
 assert.equal(result.status, 'needsConfirmation', 'stale Keep must not overwrite with the old snapshot');
 assert.deepEqual(result.ids, grown);
 assert.equal(server.puts.length, 0);
 assert.deepEqual(explorer.getSavedResearchIds(), grown);
 result = await explorer.syncResearchSaved({
  accountId: uid,
  request: server.request,
  reconcile: {choice: 'keep', erasedAt, ids: grown}
 });
 assert.equal(result.status, 'synced');
 assert.deepEqual(server.state.ids, grown);
 assert.equal(server.puts.length, 1);
 assert.equal(server.puts[0].erasedAt, erasedAt, 'the explicit Keep still carries the server erasure watermark');
 assert.deepEqual(explorer.getSavedResearchIds(), grown);
});

// ---------- M28-D01: bounded email delivery recovery ----------

test('M28-D01 loopback continue URLs are omitted outside emulator mode while registered HTTPS hosts stay allowed', () => {
 const hosts = ['bursyar.vercel.app', 'localhost', '127.0.0.1', 'bursyar.firebaseapp.com'];
 assert.equal(actionCodeSettings({origin: 'http://localhost:5173', authorized: true, hosts, allowLoopback: false}), undefined);
 assert.equal(actionCodeSettings({origin: 'http://127.0.0.1:4173', authorized: true, hosts, allowLoopback: false}), undefined);
 assert.deepEqual(actionCodeSettings({origin: 'https://bursyar.vercel.app', authorized: true, hosts, allowLoopback: false}), {url: 'https://bursyar.vercel.app/#dashboard/account'});
 assert.equal(actionCodeSettings({origin: 'https://evil.example', authorized: true, hosts, allowLoopback: false}), undefined);
 assert.equal(actionCodeSettings({origin: 'https://bursyar.vercel.app', authorized: false, hosts, allowLoopback: false}), undefined);
 // Default behavior for existing callers remains loopback-compatible.
 assert.deepEqual(actionCodeSettings({origin: 'http://127.0.0.1:4173', authorized: true, hosts}), {url: 'http://127.0.0.1:4173/#dashboard/account'});
});

test('M28-D01 guard makes one attempt on unauthorized domain, caches the origin, cools down and then omits the URL', async () => {
 let clock = 1_000_000;
 const storage = memoryStorage();
 const guard = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 const settings = {url: 'https://preview.example/#dashboard/account'};
 const calls = [];
 const reject = async value => {
  calls.push(value);
  if (calls.length === 1) throw Object.assign(Error('rejected'), {code: 'auth/unauthorized-domain'});
  return 'sent';
 };
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'Student@Example.test', settings, dispatch: reject}),
  error => error.code === 'auth/email-continue-unsupported' && error.causeCode === 'auth/unauthorized-domain'
   && error.retryAfter === clock + 60_000 && error.retryAfterMs === 60_000
 );
 assert.equal(calls.length, 1, 'no immediate fallback request burns the sendOobCode quota');
 assert.equal(guard.isUnsupportedOrigin('https://preview.example'), true);
 assert.equal(guard.isUnsupportedOrigin('https://other.example'), false);
 assert.equal(emailAuthProblem({code: 'auth/email-continue-unsupported'}), 'tooMany');
 assert.equal(emailAuthProblem({code: 'auth/unauthorized-domain'}), 'tooMany');
 // Immediate duplicate requests are blocked before any network call.
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'student@example.test', settings, dispatch: reject}),
  error => error.code === 'auth/email-cooldown' && error.retryAfter === clock + 60_000
 );
 assert.equal(calls.length, 1);
 // Safe resend after cooldown omits the unsupported continue URL on the first try.
 clock += 60_001;
 assert.equal(await guard.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: reject}), 'sent');
 assert.deepEqual(calls, [settings, undefined]);
 // The session copy is persisted so a reload in this tab also skips it.
 const persisted = JSON.parse(storage.getItem(EMAIL_DELIVERY_KEY));
 assert.equal(persisted.unsupportedOrigins['https://preview.example'], true);
});

test('M28-D01 guard handles unauthorized-continue-uri and explicit Firebase throttling with bounded cooldown', async () => {
 let clock = 5_000_000;
 const storage = memoryStorage();
 const guard = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 let calls = 0;
 await assert.rejects(
  () => guard.send({
   action: 'resetPassword', email: 'student@example.test', settings: {url: 'https://preview.example/#dashboard/account'},
   dispatch: async () => { calls++; throw Object.assign(Error('rejected'), {code: 'auth/unauthorized-continue-uri'}); }
  }),
  error => error.code === 'auth/email-continue-unsupported' && error.retryAfter === clock + 60_000
 );
 assert.equal(calls, 1);
 assert.equal(guard.isUnsupportedOrigin('https://preview.example'), true);
 clock += 60_001;
 let throttled;
 await assert.rejects(
  () => guard.send({
   action: 'resetPassword', email: 'student@example.test', settings: undefined,
   dispatch: async () => { calls++; throw Object.assign(Error('slow down'), {code: 'auth/too-many-requests'}); }
  }),
  error => { throttled = error; return error.code === 'auth/too-many-requests' && error.retryAfter === clock + 60_000; }
 );
 assert.equal(calls, 2);
 assert.equal(emailAuthProblem(throttled), 'tooMany');
 await assert.rejects(
  () => guard.send({action: 'resetPassword', email: 'student@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}),
  error => error.code === 'auth/email-cooldown'
 );
 assert.equal(calls, 2, 'duplicate reset within cooldown makes no request');
 clock += 60_001;
 assert.equal(await guard.send({action: 'resetPassword', email: 'student@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}), 'sent');
 assert.equal(calls, 3);
 assert.equal(EMAIL_COOLDOWN_MS, 60_000);
});

test('M28-D01 guard coalesces in-flight duplicates, isolates actions, and retries a generic failure after it settles', async () => {
 const clock = 9_000_000;
 const guard = createEmailDeliveryGuard({storage: memoryStorage(), now: () => clock, cooldownMs: 60_000});
 let release;
 const hold = new Promise(resolve => { release = resolve; });
 let calls = 0;
 const dispatch = async () => { calls++; await hold; return 'ok'; };
 const first = guard.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch});
 const second = guard.send({action: 'verification', email: 'STUDENT@example.test', settings: undefined, dispatch});
 const otherAction = guard.send({action: 'resetPassword', email: 'student@example.test', settings: undefined, dispatch: async () => 'reset'});
 await Promise.resolve();
 assert.equal(calls, 1, 'the second in-flight verification request joins the first');
 release();
 assert.deepEqual(await Promise.all([first, second, otherAction]), ['ok', 'ok', 'reset']);
 let genericCalls = 0;
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'retry@example.test', settings: undefined, dispatch: async () => { genericCalls++; throw Object.assign(Error('temporary'), {code: 'auth/internal-error'}); }}),
  error => error.code === 'auth/internal-error'
 );
 assert.equal(await guard.send({action: 'verification', email: 'retry@example.test', settings: undefined, dispatch: async () => { genericCalls++; return 'sent'; }}), 'sent');
 assert.equal(genericCalls, 2, 'a non-throttle failure does not invent a cooldown');
});

test('M28-D01 guard keeps cooldown in memory when storage rejects writes but reads null', async () => {
 let clock = 14_000_000;
 const broken = {getItem: () => null, setItem: () => { throw Error('quota'); }};
 const guard = createEmailDeliveryGuard({storage: broken, now: () => clock, cooldownMs: 50});
 let calls = 0;
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { calls++; throw Object.assign(Error('slow'), {code: 'auth/too-many-requests'}); }}),
  error => error.code === 'auth/too-many-requests' && error.retryAfter === clock + 50
 );
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}),
  error => error.code === 'auth/email-cooldown'
 );
 assert.equal(calls, 1, 'a rejected write must not drop the in-memory cooldown');
 clock += 51;
 assert.equal(await guard.send({action: 'verification', email: 'quota@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}), 'sent');
 assert.equal(calls, 2);
});

test('M28-D01 guard state is shared across tabs using the same browser storage', async () => {
 let clock = 16_000_000;
 const storage = memoryStorage();
 const tabA = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 const tabB = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 let calls = 0;
 await assert.rejects(
  () => tabA.send({action: 'resetPassword', email: 'shared@example.test', settings: undefined, dispatch: async () => { calls++; throw Object.assign(Error('slow'), {code: 'auth/too-many-requests'}); }}),
  error => error.code === 'auth/too-many-requests'
 );
 await assert.rejects(
  () => tabB.send({action: 'resetPassword', email: 'shared@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}),
  error => error.code === 'auth/email-cooldown' && error.retryAfter === clock + 60_000
 );
 assert.equal(calls, 1, 'another tab respects the shared cooldown');
 tabB.isUnsupportedOrigin('https://preview.example');
 clock += 60_001;
 assert.equal(await tabB.send({action: 'resetPassword', email: 'shared@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}), 'sent');
 assert.equal(calls, 2);
});

test('M28-D01 guard keeps cooldown in memory when session storage is unavailable', async () => {
 let clock = 12_000_000;
 const guard = createEmailDeliveryGuard({storage: () => null, now: () => clock, cooldownMs: 50});
 let calls = 0;
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'blocked@example.test', settings: undefined, dispatch: async () => { calls++; throw Object.assign(Error('slow'), {code: 'auth/too-many-requests'}); }}),
  error => error.code === 'auth/too-many-requests' && error.retryAfter === clock + 50
 );
 await assert.rejects(
  () => guard.send({action: 'verification', email: 'blocked@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}),
  error => error.code === 'auth/email-cooldown'
 );
 assert.equal(calls, 1);
 clock += 51;
 assert.equal(await guard.send({action: 'verification', email: 'blocked@example.test', settings: undefined, dispatch: async () => { calls++; return 'sent'; }}), 'sent');
 assert.equal(calls, 2);
});

// ---------- M28-D01: localized cooldown views and expiry ----------

test('M28-D01 createdEmailFailed and verificationSendFailed expose localized cooldown guidance, then re-offer resend', () => {
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authStatusCopy[language];
  const t = authCopy[language];
  for (const kind of ['createdEmailFailed', 'verificationSendFailed']) {
   resetAuthStatus();
   setAuthCapability({state: 'unverified'});
   setAuthNotice({kind, reason: 'tooMany', retryAfter: Date.now() + 60_000, uid: unverified.uid, email: unverified.email});
   const cooling = describeAuthOutcome(authState(), language, unverified);
   assert.equal(cooling.tone, 'warning', `${language} ${kind}`);
   assert.equal(cooling.statusText, t.tooMany, `${language} ${kind}`);
   assert.equal(cooling.body, copy.verificationTooManyBody(unverified.email), `${language} ${kind}`);
   assert.equal(cooling.title, kind === 'createdEmailFailed' ? copy.createdEmailFailedTitle : copy.verificationTooManyTitle, `${language} ${kind}`);
   assert.deepEqual(cooling.actions, ['checkVerification'], `${language} ${kind} withholds resend during cooldown`);
   resetAuthStatus();
   setAuthCapability({state: 'unverified'});
   setAuthNotice({kind, reason: 'tooMany', retryAfter: Date.now() - 1, uid: unverified.uid, email: unverified.email});
   const expired = describeAuthOutcome(authState(), language, unverified);
   assert.deepEqual(expired.actions, ['resendVerification', 'checkVerification'], `${language} ${kind} re-offers resend after cooldown`);
   assert.equal(expired.title, kind === 'createdEmailFailed' ? copy.createdEmailFailedTitle : copy.verificationSendFailedTitle, `${language} ${kind}`);
   assert.equal(expired.body, kind === 'createdEmailFailed' ? copy.createdEmailFailedBody(unverified.email) : copy.verificationSendFailedBody(unverified.email), `${language} ${kind}`);
   assert.equal(expired.statusText, kind === 'createdEmailFailed' ? t.createdEmailFailed : t.verifySendFailed, `${language} ${kind}`);
  }
  // A rate-limited verification check with an expired retryAfter re-offers resend.
  resetAuthStatus();
  setAuthCapability({state: 'unverified'});
  setAuthActionMessage({key: 'tooMany', retryAfter: Date.now() - 1});
  const checkExpired = describeAuthOutcome(authState(), language, unverified);
  assert.equal(checkExpired.statusText, t.tooMany);
  assert.deepEqual(checkExpired.actions, ['resendVerification', 'checkVerification']);
 }
 resetAuthStatus();
 clearAuthNotice();
});

test('M28-D01 cooldown timer emits once at expiry so the resend action returns without a reload', async () => {
 resetAuthStatus();
 setAuthCapability({state: 'unverified'});
 setAuthNotice({kind: 'verificationSendFailed', reason: 'tooMany', retryAfter: Date.now() + 80, uid: unverified.uid, email: unverified.email});
 assert.deepEqual(describeAuthOutcome(authState(), 'en', unverified).actions, ['checkVerification']);
 let emissions = 0;
 await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => { unsubscribe(); reject(Error('cooldown timer did not emit')); }, 1500);
  const unsubscribe = subscribeAuthStatus(() => { emissions++; });
  const check = setInterval(() => {
   const view = describeAuthOutcome(authState(), 'en', unverified);
   // The cooldown timer re-emits slightly after the time expires; wait for
   // both the expired action and the subscriber notification before resolving.
   if (emissions >= 1 && view.actions.includes('resendVerification')) {
    clearInterval(check); clearTimeout(timeout); unsubscribe(); resolve();
   }
  }, 25);
 });
 assert.ok(emissions >= 1, 'subscribers are notified when the cooldown expires');
 assert.deepEqual(describeAuthOutcome(authState(), 'en', unverified).actions, ['resendVerification', 'checkVerification']);
 assert.equal(authState().notice.reason, 'tooMany', 'the notice is re-described, not overwritten with a false sent claim');
 resetAuthStatus();
});

// ---------- Source wiring pins ----------

test('M28-D02/M28-D01 source wiring keeps the guards and accessibility focus in place', () => {
 const explorerSource = read('src/research-explorer.js');
 assert.doesNotMatch(explorerSource, /if\(saved!==null&&uid===savedAccountId\)return;/);
 assert.match(explorerSource, /addEventListener\('storage',onSavedStorage\)/);
 assert.match(explorerSource, /notifySavedExternal/);
 assert.match(explorerSource, /saved=loadResearchSaved\(storage\(\)\);/);
 const dashboardSource = read('src/student-dashboard.js');
 assert.match(dashboardSource, /bursyar:research-saved-external/);
 assert.match(dashboardSource, /reconcileAppeared/);
 assert.match(dashboardSource, /panel\.querySelector\('#dashboard-saved-reconcile-title'\)\?\.focus\(\{preventScroll:true\}\)/);
 const authSource = read('src/auth.js');
 assert.match(authSource, /new Proxy\(sdk/);
 assert.match(authSource, /allowLoopback:emulator/);
 assert.match(authSource, /const emulator=Boolean\(import\.meta\.env\.DEV&&import\.meta\.env\.VITE_FIREBASE_AUTH_EMULATOR\)/);
 assert.match(authSource, /verificationReason/);
 assert.match(authSource, /verificationRetryAfter/);
 assert.equal((authSource.match(/sendWithContinueFallback\(/g) ?? []).length, 3);
 const emailSource = read('src/auth-email.js');
 assert.match(emailSource, /createEmailDeliveryGuard/);
 assert.match(emailSource, /if \(loopback && allowLoopback === false\) return undefined;/);
 assert.match(emailSource, /EMAIL_COOLDOWN_MS = 60_000/);
 assert.match(emailSource, /globalThis\.localStorage/);
 assert.match(emailSource, /storageFailed/);
 const statusSource = read('src/auth-status.js');
 assert.match(statusSource, /scheduleCooldown\(entry\); return;/);
 const panelSource = read('src/account-panel.js');
 assert.match(panelSource, /verificationReason === 'tooMany'/);
 assert.match(panelSource, /verificationRetryAfter/);
 assert.match(panelSource, /resendCooling/);
 const mainSource = read('src/main.js');
 assert.match(mainSource, /Number\.isFinite\(error\?\.retryAfter\)/);
 const securitySource = read('src/account-security.js');
 assert.match(securitySource, /Number\.isFinite\(retryAfter\)/);
 assert.match(securitySource, /if \(!cooling\) resend\.disabled = false;/);
});
