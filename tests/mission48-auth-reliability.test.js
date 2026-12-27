import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createEmailAccount} from '../src/auth-registration.js';
import {createPendingGoogleLinkStore, PENDING_GOOGLE_LINK_TTL_MS} from '../src/auth-linking.js';
import {createOperationGate, noticeBelongsToAccount, capabilityBelongsToAccount} from '../src/auth-operation.js';
import {createEmailDeliveryGuard, emailAuthProblem, EMAIL_DELIVERY_KEY, EMAIL_LEASE_MS} from '../src/auth-email.js';
import {
 authStatusCopy,
 authState,
 capabilityOutcome,
 clearAuthNotice,
 describeAuthOutcome,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthCapability,
 setAuthNotice,
 withTimeout
} from '../src/auth-status.js';
import {authCopy, authText} from '../src/auth-copy.js';
import {authHostCopy, authHostNotice, authHostStatus, configuredHosts, isAuthorizedHost, resolveAuthDomain} from '../src/auth-host.js';
import {signInFailureMessage, signInFeedback} from '../src/auth-feedback.js';
import {signInActionCopy} from '../src/sign-in-action.js';
import {identify, authenticate, AuthError, SUPPORTED_SIGN_IN_PROVIDERS} from '../engine/auth.js';
import {createPilotEnrollmentPolicy, REVIEW_EXTERNAL_URL} from '../engine/pilot-enrollment.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const project = 'demo-bursyar';
const base = {aud: project, iss: `https://securetoken.google.com/${project}`, email_verified: true};
const googleClaims = (extra = {}) => ({...base, uid: 'google-user', email_verified: true, firebase: {sign_in_provider: 'google.com'}, ...extra});
const passwordClaims = (extra = {}) => ({...base, uid: 'password-user', firebase: {sign_in_provider: 'password'}, ...extra});
const unverifiedAccount = {uid: 'account-A', email: 'a@example.test', usesPassword: true, emailVerified: false};
const otherAccount = {uid: 'account-B', email: 'b@example.test', usesGoogle: true, usesPassword: false, emailVerified: true};
const memoryStorage = () => {
 const data = new Map();
 return {getItem: key => data.has(key) ? data.get(key) : null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key)};
};

// ---------- Backend provider allowlist ----------

test('backend accepts only google.com and password, in every enrollment mode, including a missing claim', async () => {
 assert.deepEqual([...SUPPORTED_SIGN_IN_PROVIDERS], ['google.com', 'password']);
 assert.ok(Object.isFrozen(SUPPORTED_SIGN_IN_PROVIDERS));
 const review = createPilotEnrollmentPolicy({RENDER_EXTERNAL_URL: REVIEW_EXTERNAL_URL, BURSYAR_STORAGE_SCOPE: 'review', BURSYAR_REVIEW_PILOT_UIDS_JSON: '["google-user"]'});
 const {firebase, ...noFirebase} = googleClaims();
 for (const policy of [undefined, review]) {
  for (const provider of ['github.com', 'anonymous', 'phone', 'custom', 'GOOGLE.COM', '', null, 7]) {
   const claims = provider === null ? noFirebase : {...googleClaims(), firebase: {sign_in_provider: provider}};
   await assert.rejects(identify('Bearer t', async () => claims, project, policy), error => error instanceof AuthError && error.status === 401 && error.code === 'unauthorized', `provider ${String(provider)}`);
   await assert.rejects(authenticate('Bearer t', async () => claims, project, policy), error => error.status === 401 && error.code === 'unauthorized');
  }
  // A token with no firebase object at all is refused, never treated as Google.
  await assert.rejects(identify('Bearer t', async () => noFirebase, project, policy), {code: 'unauthorized'});
 }
 assert.equal((await identify('Bearer t', async () => googleClaims(), project)).enrolled, false);
 assert.equal((await identify('Bearer t', async () => googleClaims({bursyarDemo: true}), project)).enrolled, true);
 assert.equal((await identify('Bearer t', async () => googleClaims(), project, review)).enrolled, true);
});

test('verified email and review enrollment never bypass provider policy or production isolation', async () => {
 const review = createPilotEnrollmentPolicy({RENDER_EXTERNAL_URL: REVIEW_EXTERNAL_URL, BURSYAR_STORAGE_SCOPE: 'review', BURSYAR_REVIEW_PILOT_UIDS_JSON: '["synthetic-A"]'});
 const production = createPilotEnrollmentPolicy({});
 const reviewGoogle = {aud: project, iss: `https://securetoken.google.com/${project}`, uid: 'synthetic-A', email_verified: true, firebase: {sign_in_provider: 'google.com'}};
 assert.equal((await identify('Bearer t', async () => reviewGoogle, project, review)).enrolled, true);
 assert.equal((await identify('Bearer t', async () => reviewGoogle, project, production)).enrolled, false);
 await assert.rejects(identify('Bearer t', async () => ({...reviewGoogle, firebase: {sign_in_provider: 'github.com'}}), project, review), {code: 'unauthorized'});
 assert.equal((await identify('Bearer t', async () => passwordClaims(), project, production)).enrolled, false);
 await assert.rejects(authenticate('Bearer t', async () => passwordClaims(), project, production), error => error.status === 403 && error.code === 'account_not_enrolled');
});

test('unverified password accounts are refused before enrollment and verified ones still need the server policy', async () => {
 const unverified = passwordClaims({email_verified: false, bursyarDemo: true});
 const identity = await identify('Bearer t', async () => unverified, project);
 assert.deepEqual([identity.enrolled, identity.emailUnverified], [false, true]);
 await assert.rejects(authenticate('Bearer t', async () => unverified, project), error => error.status === 403 && error.code === 'email_not_verified');
 assert.equal(await authenticate('Bearer t', async () => passwordClaims({email_verified: true, bursyarDemo: true}), project), 'password-user');
 await assert.rejects(authenticate('Bearer t', async () => passwordClaims({email_verified: true}), project), error => error.status === 403 && error.code === 'account_not_enrolled');
});

// ---------- Email error classification ----------

test('origin and continue URL rejections are configuration faults, never rate limits', () => {
 for (const code of ['auth/unauthorized-domain', 'auth/unauthorized-continue-uri', 'auth/email-continue-unsupported']) {
  assert.equal(emailAuthProblem({code}), 'emailOriginNotAuthorized', code);
 }
 for (const code of ['auth/too-many-requests', 'auth/quota-exceeded', 'auth/email-cooldown']) {
  assert.equal(emailAuthProblem({code}), 'tooMany', code);
 }
 assert.equal(emailAuthProblem({code: 'auth/email-in-flight'}), 'emailInFlight');
 assert.equal(emailAuthProblem({code: 'auth/operation-in-progress'}), 'operationInProgress');
 assert.equal(emailAuthProblem({code: 'auth/wrong-password'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/user-not-found'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/invalid-credential'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/internal-error'}), 'retry');
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authCopy[language];
  assert.notEqual(copy.emailOriginNotAuthorized, copy.tooMany, language);
  assert.notEqual(copy.emailOriginNotAuthorized, copy.emailInFlight, language);
  assert.ok(copy.emailOriginNotAuthorized.length > 20, language);
  assert.ok(copy.operationInProgress.length > 10, language);
  if (language !== 'en') {
   assert.match(copy.emailOriginNotAuthorized, /[\u0600-\u06ff]/, language);
   assert.match(copy.operationInProgress, /[\u0600-\u06ff]/, language);
   assert.match(copy.emailInFlight, /[\u0600-\u06ff]/, language);
  }
 }
});

test('origin failure view is distinct from throttling, never offers resend during cooldown, and recovers after expiry', () => {
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authStatusCopy[language];
  const t = authCopy[language];
  for (const kind of ['createdEmailFailed', 'verificationSendFailed']) {
   resetAuthStatus();
   setAuthCapability({state: 'unverified', uid: unverifiedAccount.uid});
   setAuthNotice({kind, reason: 'emailOriginNotAuthorized', retryAfter: Date.now() + 60_000, uid: unverifiedAccount.uid, email: unverifiedAccount.email});
   const cooling = describeAuthOutcome(authState(), language, unverifiedAccount);
   assert.equal(cooling.title, copy.verificationOriginTitle, `${language} ${kind}`);
   assert.equal(cooling.body, copy.verificationOriginBody(unverifiedAccount.email), `${language} ${kind}`);
   assert.equal(cooling.statusText, t.emailOriginNotAuthorized, `${language} ${kind}`);
   assert.equal(cooling.tone, 'warning', `${language} ${kind}`);
   assert.deepEqual(cooling.actions, ['checkVerification'], `${language} ${kind}`);
   assert.notEqual(cooling.statusText, t.tooMany, `${language} ${kind}`);

   resetAuthStatus();
   setAuthCapability({state: 'unverified', uid: unverifiedAccount.uid});
   setAuthNotice({kind, reason: 'emailOriginNotAuthorized', retryAfter: Date.now() - 1, uid: unverifiedAccount.uid, email: unverifiedAccount.email});
   const expired = describeAuthOutcome(authState(), language, unverifiedAccount);
   assert.equal(expired.title, copy.verificationOriginTitle, `${language} ${kind} expired`);
   assert.equal(expired.statusText, t.emailOriginNotAuthorized, `${language} ${kind} expired`);
   assert.deepEqual(expired.actions, ['resendVerification', 'checkVerification'], `${language} ${kind} expired`);
  }
 }
 resetAuthStatus();
 clearAuthNotice();
});

test('createdSent records a failed optional display name without claiming registration failed', () => {
 resetAuthStatus();
 setAuthCapability({state: 'unverified', uid: unverifiedAccount.uid});
 setAuthNotice({kind: 'createdSent', email: unverifiedAccount.email, uid: unverifiedAccount.uid});
 const plain = describeAuthOutcome(authState(), 'en', unverifiedAccount);
 assert.ok(!plain.body.includes(authStatusCopy.en.createdProfileUpdateNote));
 setAuthNotice({kind: 'createdSent', email: unverifiedAccount.email, uid: unverifiedAccount.uid, profileUpdateFailed: true});
 const withNote = describeAuthOutcome(authState(), 'en', unverifiedAccount);
 assert.equal(withNote.kind, 'unverified');
 assert.equal(withNote.title, authStatusCopy.en.createdSentTitle);
 assert.ok(withNote.body.includes(authStatusCopy.en.createdProfileUpdateNote));
 assert.equal(withNote.statusText, authCopy.en.created);
 resetAuthStatus();
});

// ---------- Account binding and stale responses ----------

test('notices, action messages and capabilities never paint on a different account', () => {
 assert.equal(noticeBelongsToAccount({uid: 'account-A'}, otherAccount), false);
 assert.equal(noticeBelongsToAccount({uid: 'account-B'}, otherAccount), true);
 assert.equal(noticeBelongsToAccount({}, otherAccount), true);
 assert.equal(noticeBelongsToAccount({uid: 'account-A'}, null), false, 'uid-bound notice is hidden when signed out');
 assert.equal(noticeBelongsToAccount({uid: 'account-A'}, {}), false, 'uid-bound notice is hidden for a partial account');
 assert.equal(noticeBelongsToAccount({uid: 'account-A'}, undefined), false);
 assert.equal(capabilityBelongsToAccount({uid: 'account-A', state: 'enrolled'}, otherAccount), false);
 assert.equal(capabilityBelongsToAccount({uid: 'account-A', state: 'enrolled'}, null), false, 'uid-bound capability is hidden when signed out');
 assert.equal(capabilityBelongsToAccount({uid: 'account-A', state: 'enrolled'}, {}), false, 'uid-bound capability is hidden for a partial account');
 assert.equal(capabilityBelongsToAccount({}, otherAccount), true);
 assert.equal(capabilityBelongsToAccount(null, otherAccount), true);

 resetAuthStatus();
 setAuthCapability({state: 'enrolled', uid: 'account-A'});
 setAuthNotice({kind: 'createdSent', uid: 'account-A', email: unverifiedAccount.email});
 setAuthActionMessage({key: 'tooMany', uid: 'account-A', retryAfter: Date.now() + 60_000});
 assert.equal(capabilityOutcome(authState().capability, otherAccount), 'checking');
 const stale = describeAuthOutcome(authState(), 'en', otherAccount);
 assert.equal(stale.kind, 'checking');
 assert.ok(!stale.body.includes(unverifiedAccount.email));
 assert.ok(!stale.body.includes(authCopy.en.createdSent));
 assert.ok(!stale.body.includes(authCopy.en.tooMany));

  // A signed-in notice from account A is not shown to account B.
 resetAuthStatus();
 setAuthCapability({state: 'checking'});
 setAuthNotice({kind: 'signedIn', uid: 'account-A', email: unverifiedAccount.email});
 const signedInForB = describeAuthOutcome(authState(), 'en', otherAccount);
 assert.equal(signedInForB.title, authStatusCopy.en.checkingTitle);
 assert.ok(!signedInForB.body.includes(unverifiedAccount.email));
 resetAuthStatus();
});

test('late timeout success still renders and account actions bind to the account that started them', async () => {
 let release;
 const work = new Promise(resolve => { release = resolve; });
 await assert.rejects(withTimeout(work, 15), error => error.code === 'timeout' && error.retryable === true);
 release({account: {uid: 'late-user', email: 'late@example.test'}});
 const late = await work;
 assert.equal(late.account.uid, 'late-user');

 const panel = read('src/account-panel.js');
 assert.match(panel, /registration\.then\(result => \{/);
 assert.match(panel, /applyCreateOutcome\(result, email\.value\);/);
 assert.match(panel, /document\.dispatchEvent\(new Event\('bursyar:account-updated'\)\)/);
 assert.match(panel, /if \(token !== renderSequence \|\| root\.dataset\.accountPanelMount !== String\(mountId\)\) return;/);
 assert.match(panel, /const isCurrentMount = \(\) => root\.dataset\.accountPanelMount === String\(mountId\);/);
 assert.match(panel, /if \(!isCurrentMount\(\)\) return;/);
 assert.match(panel, /withTimeout\(signIn\(\), AUTH_ACTION_TIMEOUT_MS\)/);
 assert.match(panel, /if \(mode === 'redirect'\) return;/);
 assert.match(panel, /hostNotice\?\.recoveryUrl/);
 assert.doesNotMatch(panel, /hostNotice\.productionUrl/);
 const action = read('src/sign-in-action.js');
 assert.match(action, /if\(!hostStatus\.available\)showHostNotice\(\)/);
 assert.match(action, /withTimeout\(signIn\(\),AUTH_ACTION_TIMEOUT_MS\)/);
 assert.match(action, /if\(mode==='redirect'\)return;/);
 const main = read('src/main.js');
 assert.match(main, /const request=\+\+authActionRequest;/);
 assert.match(main, /request===authActionRequest&&signedInUid===uid/);
 assert.match(main, /if\(accountChanged\)authActionRequest\+\+;/);
 assert.match(main, /setAuthCapability\(\{\.\.\.result,uid\}\)/);
 const security = read('src/account-security.js');
 assert.match(security, /const stillCurrent = async uid =>/);
 assert.match(security, /if \(!\(await stillCurrent\(uid\)\)\) return;/);
 assert.match(security, /if \(await stillCurrent\(uid\)\)/);
});

// ---------- Pending Google credentials and registration outcomes ----------

test('pending Google credential expires, is single-use, and clears on mismatch or cancellation', () => {
 let now = 1_000;
 const store = createPendingGoogleLinkStore({now: () => now});
 assert.equal(PENDING_GOOGLE_LINK_TTL_MS, 10 * 60_000);
 store.set('Student@Example.test', {providerId: 'google.com', id: 'credential'});
 assert.deepEqual(store.peek(), {email: 'Student@Example.test'});
 now += PENDING_GOOGLE_LINK_TTL_MS - 1;
 assert.ok(store.peek());
 // A different address is an unrelated account change and clears the entry.
 assert.equal(store.consume('other@example.test'), null);
 assert.equal(store.peek(), null);
 store.set('student@example.test', {providerId: 'google.com'});
 const credential = store.consume('STUDENT@example.test');
 assert.deepEqual(credential, {providerId: 'google.com'});
 assert.equal(store.consume('student@example.test'), null, 'credential is single-use');
 store.set('student@example.test', {providerId: 'google.com'});
 now += PENDING_GOOGLE_LINK_TTL_MS;
 assert.equal(store.peek(), null, 'credential expired');
 assert.equal(store.consume('student@example.test'), null);
 store.set('student@example.test', {providerId: 'google.com'});
 store.clear();
 assert.equal(store.peek(), null);
 const linkingSource = read('src/auth-linking.js');
 assert.doesNotMatch(linkingSource, /localStorage|sessionStorage|indexedDB/);
 const authSource = read('src/auth.js');
 assert.match(authSource, /pendingGoogleLink\.set\(email,credential\)/);
 assert.match(authSource, /const signedEmail=result\.user\?\.email\?\?email/);
 assert.match(authSource, /const pending=pendingGoogleLink\.consume\(signedEmail\)/);
 assert.match(authSource, /await sdk\.linkWithCredential\(result\.user,pending\)/);
 assert.match(authSource, /case 'cancelLink':pendingGoogleLink\.clear\(\)/);
 assert.match(authSource, /export async function signOut\(\)\{[\s\S]*?pendingGoogleLink\.clear\(\)/);
});

test('a matching password sign-in keeps the pending Google credential through the auth listener and links one UID', async () => {
 let now = 2_000;
 const store = createPendingGoogleLinkStore({now: () => now});
 const credential = {providerId: 'google.com', id: 'google-credential'};
 store.set('Link.Student@Example.test', credential);
 // Regression: Firebase can fire onAuthStateChanged with the new UID before
 // signInWithEmailAndPassword resolves. The matching password sign-in must not
 // lose the pending credential before it is consumed and linked.
 const linkedUser = {uid: 'linked-uid', email: 'link.student@example.test'};
 store.accountChanged(linkedUser, null);
 assert.deepEqual(store.peek(), {email: 'Link.Student@Example.test'}, 'matching account keeps the pending credential');
 let linked = 0;
 const signIn = async () => linkedUser;
 const result = await signIn();
 const pending = store.consume(result.user?.email ?? result.email);
 if (pending) linked++;
 assert.deepEqual(pending, credential);
 assert.equal(linked, 1, 'the pending Google credential reaches linkWithCredential once');
 assert.equal(store.peek(), null, 'credential is single-use after linking');

 // A different account appearing clears the pending credential.
 store.set('link.student@example.test', credential);
 store.accountChanged({uid: 'other-uid', email: 'other@example.test'}, null);
 assert.equal(store.peek(), null, 'a different address clears the pending credential');
 // Switching to another account clears even when a previous UID exists.
 store.set('link.student@example.test', credential);
 store.accountChanged({uid: 'different-uid', email: 'someone@example.test'}, 'linked-uid');
 assert.equal(store.peek(), null, 'account switch clears the pending credential');
 // The initial Firebase signed-out event at page load is not a sign-out.
 store.set('link.student@example.test', credential);
 store.accountChanged(null, null);
 assert.deepEqual(store.peek(), {email: 'link.student@example.test'}, 'the initial signed-out event keeps the pending credential');
 // Genuine sign-out clears.
 store.set('link.student@example.test', credential);
 store.accountChanged(null, 'linked-uid');
 assert.equal(store.peek(), null, 'sign-out clears the pending credential');
 // A refresh of the same signed-in account keeps the pending credential.
 store.set('link.student@example.test', credential);
 store.accountChanged(linkedUser, 'linked-uid');
 assert.deepEqual(store.peek(), {email: 'link.student@example.test'});
 // A partial account object without an email cannot keep another address's credential.
 store.set('link.student@example.test', credential);
 store.accountChanged({uid: 'partial-uid'}, null);
 assert.equal(store.peek(), null, 'a partial account clears the pending credential');

 const authSource = read('src/auth.js');
 assert.ok(authSource.includes('pendingGoogleLink.accountChanged(user,lastUid)'), 'onAuthChange delegates the rule to the pending store');
 assert.ok(authSource.includes('const signedEmail=result.user?.email??email'), 'sign-in reads the signed-in account email');
 assert.ok(authSource.includes('pendingGoogleLink.consume(signedEmail)'), 'sign-in consumes only the signed-in account email');
 assert.ok(!authSource.includes('if(uid!==lastUid)pendingGoogleLink.clear()'), 'the old pre-resolve clear bug is gone');
});

test('registration separates account creation, optional profile update and verification request', async () => {
 const calls = [];
 const user = {uid: 'u-new', email: 'new@example.test'};
 const sdk = {
  createUserWithEmailAndPassword: async () => { calls.push('create'); return {user}; },
  updateProfile: async () => { calls.push('profile'); throw Object.assign(Error('profile failed'), {code: 'auth/internal-error'}); }
 };
 let verificationCalls = 0;
 const partial = await createEmailAccount({sdk, auth: {}, email: user.email, password: 'passphrase-1', displayName: 'New Student', sendVerification: async () => { verificationCalls++; calls.push('verify'); }});
 assert.deepEqual(calls, ['create', 'profile', 'verify']);
 assert.equal(partial.user, user);
 assert.equal(partial.profileUpdated, false);
 assert.equal(partial.profileUpdateProblem, 'retry');
 assert.equal(partial.verificationSent, true);
 assert.equal(partial.verificationReason, null);
 assert.equal(verificationCalls, 1);

 const rejected = await createEmailAccount({
  sdk: {createUserWithEmailAndPassword: async () => ({user}), updateProfile: async () => {}},
  auth: {}, email: user.email, password: 'passphrase-1',
  sendVerification: async () => { throw Object.assign(Error('origin'), {code: 'auth/unauthorized-domain', retryAfter: 1234}); }
 });
 assert.equal(rejected.profileUpdated, true);
 assert.equal(rejected.verificationSent, false);
 assert.equal(rejected.verificationReason, 'emailOriginNotAuthorized');
 assert.equal(rejected.verificationRetryAfter, 1234);

 const noNameCalls = [];
 const noName = await createEmailAccount({
  sdk: {createUserWithEmailAndPassword: async () => { noNameCalls.push('create'); return {user}; }, updateProfile: async () => { noNameCalls.push('profile'); }},
  auth: {}, email: user.email, password: 'passphrase-1', displayName: '',
  sendVerification: async () => { noNameCalls.push('verify'); }
 });
 assert.deepEqual(noNameCalls, ['create', 'verify']);
 assert.equal(noName.profileUpdated, true);

 let verificationAfterFailure = 0;
 await assert.rejects(() => createEmailAccount({
  sdk: {createUserWithEmailAndPassword: async () => { throw Object.assign(Error('exists'), {code: 'auth/email-already-in-use'}); }, updateProfile: async () => {}},
  auth: {}, email: user.email, password: 'passphrase-1', displayName: 'Name',
  sendVerification: async () => { verificationAfterFailure++; }
 }), error => error.code === 'auth/email-already-in-use');
 assert.equal(verificationAfterFailure, 0, 'verification must not run when creation failed');
});

// ---------- Single-flight operation gate ----------

test('one identity operation runs at a time and a timed-out call holds the gate until it settles', async () => {
 const gate = createOperationGate();
 let release;
 const first = gate.run('google', () => new Promise(resolve => { release = resolve; }));
 await assert.rejects(gate.run('email-sign-in', async () => 'second'), error => error.code === 'auth/operation-in-progress');
 await assert.rejects(gate.run('create-account', async () => 'third'), error => error.code === 'auth/operation-in-progress');
 assert.equal(gate.activeKind, 'google');
 release('first-result');
 assert.equal(await first, 'first-result');
 assert.equal(gate.activeKind, null);
 assert.equal(await gate.run('create-account', async () => 'after'), 'after');
 await assert.rejects(gate.run('link-google', async () => { throw Object.assign(Error('cancelled'), {code: 'auth/popup-closed-by-user'}); }), {code: 'auth/popup-closed-by-user'});
 assert.equal(await gate.run('google', async () => 'recovered'), 'recovered');

 const authSource = read('src/auth.js');
 assert.ok((authSource.match(/identityGate\.run\(/g) ?? []).length >= 4, 'Google, email sign-in, registration and linking use the gate');
 assert.match(authSource, /identityGate\.run\('google'/);
 assert.match(authSource, /return identityGate\.run\('email-sign-in'/);
 assert.match(authSource, /return identityGate\.run\('create-account'/);
 assert.match(authSource, /return identityGate\.run\('link-google'/);
});

// ---------- Cross-tab email delivery lease ----------

test('a second tab cannot double-send a verification or reset email while the first is on the network', async () => {
 const clock = 100_000;
 const storage = memoryStorage();
 const tabA = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 const tabB = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000});
 let release;
 let aCalls = 0;
 let bCalls = 0;
 const first = tabA.send({
  action: 'verification', email: 'Student@Example.test', settings: undefined,
  dispatch: async () => { aCalls++; await new Promise(resolve => { release = resolve; }); return 'sent'; }
 });
 await Promise.resolve();
 const leaseState = JSON.parse(storage.getItem(EMAIL_DELIVERY_KEY));
 assert.equal(typeof leaseState.inflight, 'object');
 assert.equal(EMAIL_LEASE_MS, 30_000, 'lease outlasts the visible 20-second auth action timeout');
 await assert.rejects(
  () => tabB.send({action: 'verification', email: 'student@example.test', settings: undefined, dispatch: async () => { bCalls++; return 'sent'; }}),
  error => error.code === 'auth/email-in-flight' && error.retryAfter === clock + EMAIL_LEASE_MS && error.retryAfterMs === EMAIL_LEASE_MS
 );
 assert.equal(aCalls, 1);
 assert.equal(bCalls, 0, 'the second tab made no network call');
 assert.equal(emailAuthProblem({code: 'auth/email-in-flight'}), 'emailInFlight');

 release();
 assert.equal(await first, 'sent');
 const cleared = JSON.parse(storage.getItem(EMAIL_DELIVERY_KEY));
 assert.deepEqual(cleared.inflight ?? {}, {}, 'the lease is released after settle');
 // A reset for the same address is a different action and may proceed now.
 assert.equal(await tabB.send({action: 'resetPassword', email: 'student@example.test', settings: undefined, dispatch: async () => { bCalls++; return 'reset'; }}), 'reset');
 assert.equal(bCalls, 1);
});

test('an expired cross-tab lease does not lock email forever and a new owner releases only its own lease', async () => {
 let clock = 500_000;
 const storage = memoryStorage();
 const tabA = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000, leaseMs: 2000});
 const tabB = createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000, leaseMs: 2000});
 let releaseA;
 let releaseB;
 const first = tabA.send({action: 'verification', email: 'lease@example.test', settings: undefined, dispatch: async () => { await new Promise(resolve => { releaseA = resolve; }); return 'a'; }});
 await Promise.resolve();
 clock += 2001;
 const second = tabB.send({action: 'verification', email: 'lease@example.test', settings: undefined, dispatch: async () => { await new Promise(resolve => { releaseB = resolve; }); return 'b'; }});
 await Promise.resolve();
 releaseA();
 assert.equal(await first, 'a');
 // A's finally must not delete B's newer lease.
 const stillLeased = JSON.parse(storage.getItem(EMAIL_DELIVERY_KEY)).inflight?.['verification:lease@example.test'];
 assert.ok(stillLeased, 'newer lease survives the older tab releasing');
 // The settled success also started the shared resend cooldown, so a third
 // attempt is refused before it can reach the network.
 await assert.rejects(
  () => createEmailDeliveryGuard({storage, now: () => clock, cooldownMs: 60_000, leaseMs: 2000}).send({action: 'verification', email: 'lease@example.test', settings: undefined, dispatch: async () => 'c'}),
  error => error.code === 'auth/email-cooldown' || error.code === 'auth/email-in-flight'
 );
 releaseB();
 assert.equal(await second, 'b');
});

// ---------- Sign-in failure copy and host guidance ----------

test('new sign-in failure copy exists in all languages and maps timeout and in-progress states', () => {
 const keys = Object.keys(signInFeedback.en).sort();
 for (const language of ['fa', 'ps']) {
  assert.deepEqual(Object.keys(signInFeedback[language]).sort(), keys, language);
  for (const key of ['timeout', 'busy', 'host', 'configuration', 'dismissed', 'blocked', 'browser', 'retry']) {
   assert.match(signInFeedback[language][key], /[\u0600-\u06ff]/, `${language}.${key}`);
  }
 }
 assert.equal(signInFailureMessage({code: 'timeout'}, 'en'), signInFeedback.en.timeout);
 assert.equal(signInFailureMessage({code: 'auth/timeout'}, 'fa'), signInFeedback.fa.timeout);
 assert.equal(signInFailureMessage({code: 'auth/operation-in-progress'}, 'ps'), signInFeedback.ps.busy);
 assert.equal(signInFailureMessage({code: 'auth/popup-closed-by-user'}, 'en'), signInFeedback.en.dismissed);
 assert.equal(signInFailureMessage({code: 'auth/popup-blocked'}, 'en'), signInFeedback.en.blocked);
 assert.equal(signInFailureMessage({code: 'auth/unauthorized-domain'}, 'en'), signInFeedback.en.host);
 assert.equal(signInFailureMessage({code: 'auth/invalid-api-key'}, 'en'), signInFeedback.en.configuration);
 assert.equal(signInFailureMessage({}, 'en'), signInFeedback.en.retry);
});

test('host guidance is exact-host-only, never sends staging or preview to production, and declares same-origin auth domains', () => {
 const preview = authHostStatus({hostname: 'bursyar-git-feature-abc.vercel.app', env: {}});
 assert.equal(preview.available, false);
 assert.equal(preview.environment, 'preview');
 assert.equal(preview.productionUrl, null);
 assert.equal(preview.recoveryUrl, null, 'preview has no dead-end staging link while staging is pending');
 const notice = authHostNotice('en', preview);
 assert.equal(notice.recoveryUrl, null);
 assert.ok(!notice.body.includes('https://bursyar.vercel.app'));
 assert.ok(notice.body.includes('bursyar-git-feature-abc.vercel.app'));

 const staging = authHostStatus({hostname: 'staging.borsiyeh.com', env: {VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com', VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app', VITE_AUTH_ENVIRONMENT: 'staging'}});
 assert.equal(staging.available, true);
 assert.equal(staging.siteUrl, 'https://staging.borsiyeh.com');
 assert.equal(staging.productionUrl, null);
 assert.equal(staging.recoveryUrl, null);
 const stagingUndeclared = authHostStatus({hostname: 'staging.borsiyeh.com', env: {VITE_AUTH_ENVIRONMENT: 'staging'}});
 assert.equal(stagingUndeclared.available, false);
 assert.equal(stagingUndeclared.recoveryUrl, null, 'staging drift shows owner fix, not production redirect');

 // A misconfigured temporary preview with production env values still fails
 // closed and never offers a production recovery URL.
 const misconfiguredPreview = authHostStatus({hostname: 'bursyar-git-x.vercel.app', env: {VITE_AUTH_ENVIRONMENT: 'production', VITE_PUBLIC_SITE_URL: 'https://bursyar.vercel.app', VITE_AUTH_AUTHORIZED_HOSTS: 'bursyar.vercel.app'}});
 assert.equal(misconfiguredPreview.available, false);
 assert.equal(misconfiguredPreview.environment, 'preview');
 assert.equal(misconfiguredPreview.recoveryUrl, null);
 assert.equal(misconfiguredPreview.productionUrl, null);
 const planned = ['borsiyeh.com', 'www.borsiyeh.com', 'borsiyeh.org'];
 for (const host of planned) assert.equal(authHostStatus({hostname: host, env: {}}).available, false, host);
 const activePublic = authHostStatus({hostname: 'borsiyeh.com', env: {VITE_AUTH_ENVIRONMENT: 'production', VITE_PUBLIC_SITE_URL: 'https://borsiyeh.com', VITE_AUTH_AUTHORIZED_HOSTS: 'borsiyeh.com'}});
 assert.equal(activePublic.available, true);
 assert.equal(activePublic.environment, 'production');
 for (const entry of ['*.vercel.app', 'bursyar-git-x.vercel.app', 'https://evil.test', 'bad host', 'bursyar.web.app', 'bursyar.firebaseapp.com']) {
  assert.equal(configuredHosts({VITE_AUTH_AUTHORIZED_HOSTS: entry}).includes(entry.toLowerCase()), false, entry);
 }
 assert.equal(isAuthorizedHost('bursyar.firebaseapp.com'), false);
 assert.equal(isAuthorizedHost('bursyar.vercel.app'), true);

 const sameOriginEnv = {VITE_AUTH_HANDLER_MODE: 'same-origin', VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com', VITE_FIREBASE_AUTH_DOMAIN: 'review.firebaseapp.com'};
 assert.equal(resolveAuthDomain({env: sameOriginEnv, hostname: 'staging.borsiyeh.com', origin: 'https://staging.borsiyeh.com'}), 'staging.borsiyeh.com');
 assert.equal(resolveAuthDomain({env: sameOriginEnv, hostname: 'preview.vercel.app', origin: 'https://preview.vercel.app'}), null);
 assert.equal(resolveAuthDomain({env: {...sameOriginEnv, VITE_AUTH_HANDLER_MODE: 'bogus'}, hostname: 'staging.borsiyeh.com', origin: 'https://staging.borsiyeh.com'}), null);

 const hostKeys = Object.keys(authHostCopy.en).sort();
 for (const language of ['fa', 'ps']) {
  assert.deepEqual(Object.keys(authHostCopy[language]).sort(), hostKeys, language);
  assert.match(authHostCopy[language].title, /[\u0600-\u06ff]/, language);
  assert.match(authHostCopy[language].body('example.org'), /[\u0600-\u06ff]/, language);
  assert.match(authHostCopy[language].action, /[\u0600-\u06ff]/, language);
  assert.match(authHostCopy[language].fix, /[\u0600-\u06ff]/, language);
  assert.equal(authHostNotice(language, preview).recoveryUrl, null);
 }
});

// ---------- Localized copy shape, RTL/LTR source and accessibility contracts ----------

test('auth dictionaries keep the same keys in English, Dari and Pashto with the new strings pending review', () => {
 assert.deepEqual(Object.keys(authCopy.en).sort(), Object.keys(authCopy.fa).sort());
 assert.deepEqual(Object.keys(authCopy.en).sort(), Object.keys(authCopy.ps).sort());
 assert.deepEqual(Object.keys(authStatusCopy.en).sort(), Object.keys(authStatusCopy.fa).sort());
 assert.deepEqual(Object.keys(authStatusCopy.en).sort(), Object.keys(authStatusCopy.ps).sort());
 assert.deepEqual(Object.keys(signInActionCopy.en).sort(), Object.keys(signInActionCopy.fa).sort());
 assert.deepEqual(Object.keys(signInActionCopy.en).sort(), Object.keys(signInActionCopy.ps).sort());
 for (const language of ['fa', 'ps']) {
  assert.match(signInActionCopy[language].timeout, /[\u0600-\u06ff]/, language);
  assert.match(signInActionCopy[language].busyNote, /[\u0600-\u06ff]/, language);
  const status = authStatusCopy[language];
  assert.match(status.verificationOriginTitle, /[\u0600-\u06ff]/, language);
  assert.match(status.verificationOriginBody('a@example.test'), /[\u0600-\u06ff]/, language);
  assert.match(status.createdProfileUpdateNote, /[\u0600-\u06ff]/, language);
 }
 assert.equal(authText('en').emailOriginNotAuthorized, authCopy.en.emailOriginNotAuthorized);
 assert.equal(authText('fa').emailInFlight, authCopy.fa.emailInFlight);
 assert.equal(authText('ps').operationInProgress, authCopy.ps.operationInProgress);

 const panel = read('src/account-panel.js');
 assert.match(panel, /name: 'email'[^}]*dir: 'ltr'/, 'email input is LTR');
 assert.match(panel, /name: 'password'[^}]*dir: 'ltr'/, 'password input is LTR');
 assert.match(panel, /role: 'status', 'aria-live': 'polite'/, 'live status region');
 assert.match(panel, /'aria-pressed': 'false'/, 'password visibility toggle state');
 assert.match(panel, /'aria-pressed'/, 'password visibility state');
 assert.match(panel, /'aria-busy'/, 'busy state announced on forms');
 assert.match(panel, /'aria-invalid'/, 'inline field errors set aria-invalid');
 assert.match(panel, /bx-auth-link-note', role: 'note'/, 'linking notice is a note');
 const copySource = read('src/auth-copy.js');
 assert.match(copySource, /fa:|ps:/);
 const hostSource = read('src/auth-host.js');
 assert.match(hostSource, /VITE_AUTH_ENVIRONMENT|declaredEnvironment/);
});

test('verification refresh forces a fresh token and private capability stays server-authoritative', () => {
 const authSource = read('src/auth.js');
 assert.match(authSource, /if\(auth\.currentUser\.emailVerified\)await auth\.currentUser\.getIdToken\(true\)/);
 assert.match(authSource, /return \{authenticated:true,enrolled:false,enrollment:response\.status===401\?'unknown':'unreachable'/);
 assert.match(authSource, /if\(!body\|\|typeof body!=='object'\|\|typeof body\.enrolled!=='boolean'\)/);
 assert.match(authSource, /setEnrollmentMode\(body\.enrollmentMode\)/);
 const panelSource = read('src/account-panel.js');
 const securitySource = read('src/account-security.js');
 const mainSource = read('src/main.js');
 for (const source of [panelSource, securitySource, mainSource]) {
  assert.match(source, /AUTH_ACTION_TIMEOUT_MS/);
  assert.match(source, /withTimeout\(/);
 }
});
