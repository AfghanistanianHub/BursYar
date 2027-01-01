// Mission 22: persistent, localized auth outcomes shared by the account dialog
// and the dashboard. These tests pin the copy contract, the timeout bound and
// the rule that sign-in success never claims pilot enrolment before the server
// answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {authCopy} from '../src/auth-copy.js';
import {emailAuthProblem} from '../src/auth-email.js';
import {
 AUTH_ACTION_TIMEOUT_MS,
 AUTH_SLOW_MS,
 actionLabel,
 authState,
 authStatusCopy,
 capabilityOutcome,
 clearAuthNotice,
 describeAuthOutcome,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthBusy,
 setAuthCapability,
 setAuthNotice,
 setAuthSlow,
 subscribeAuthStatus,
 withTimeout
} from '../src/auth-status.js';

const unverified = {uid: 'u-unverified', email: 'student@example.test', emailVerified: false, displayName: 'Synthetic Student', usesPassword: true, usesGoogle: false, providers: ['password']};
const verified = {...unverified, uid: 'u-verified', emailVerified: true};
const google = {uid: 'u-google', email: 'google@example.test', emailVerified: true, displayName: '', usesPassword: false, usesGoogle: true, providers: ['google.com']};
const newKeys = ['createdEmailFailed', 'signedIn', 'verifySendFailed', 'timeout', 'hostNote', 'retryAction'];

test('every new auth copy key exists in English, Farsi and Pashto with the same shape', () => {
 const keys = Object.keys(authCopy.en).sort();
 for (const language of ['fa', 'ps']) assert.deepEqual(Object.keys(authCopy[language]).sort(), keys, language);
 for (const key of newKeys) {
  for (const language of ['en', 'fa', 'ps']) {
   const value = authCopy[language][key];
   assert.equal(typeof value, 'string', `${language}.${key}`);
   assert.ok(value.trim().length > 0, `${language}.${key}`);
   assert.doesNotMatch(value, /auth\/|Firebase/, `${language}.${key} leaks provider text`);
  }
  for (const language of ['fa', 'ps']) assert.match(authCopy[language][key], /[\u0600-\u06ff]/, `${language}.${key} is localized`);
 }
});

test('the shared outcome copy has matching keys, real translations and safe functions', () => {
 const shape = value => {
  if (typeof value === 'function') return 'function';
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, shape(item)]));
  return 'string';
 };
 const expected = shape(authStatusCopy.en);
 for (const language of ['fa', 'ps']) {
  assert.deepEqual(shape(authStatusCopy[language]), expected, language);
  for (const [key, value] of Object.entries(authStatusCopy[language])) {
   if (key === 'actions' || key === 'regionLabel' || typeof value === 'function') continue;
   assert.match(value, /[\u0600-\u06ff]/, `${language}.${key} is localized`);
  }
 }
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authStatusCopy[language];
  for (const [key, value] of Object.entries(copy)) {
   if (key === 'actions' || key === 'regionLabel') continue;
   if (typeof value === 'function') {
    const text = value('student@example.test');
    assert.match(text, /student@example\.test/, `${language}.${key} names the address`);
    assert.doesNotMatch(text, /auth\/|sensitive-diagnostic-marker/, `${language}.${key}`);
   } else assert.ok(value.trim().length > 0, `${language}.${key}`);
  }
  for (const action of ['dismiss', 'resendVerification', 'checkVerification', 'checkEnrollment', 'retryCapability', 'signOut']) {
   assert.equal(typeof copy.actions[action], 'string', `${language}.actions.${action}`);
   assert.equal(actionLabel(language, action), copy.actions[action]);
  }
 }
 assert.equal(actionLabel('xx', 'signOut'), authStatusCopy.en.actions.signOut);
});

test('timeouts are bounded and the mapped message exists', async () => {
 assert.ok(AUTH_ACTION_TIMEOUT_MS > 0 && AUTH_ACTION_TIMEOUT_MS <= 30000);
 assert.ok(AUTH_SLOW_MS > 0 && AUTH_SLOW_MS < AUTH_ACTION_TIMEOUT_MS);
 assert.equal(await withTimeout(Promise.resolve('ok'), 50), 'ok');
 const started = Date.now();
 await assert.rejects(withTimeout(new Promise(() => {}), 20), error => error.code === 'timeout' && error.retryable === true);
 assert.ok(Date.now() - started < 1000);
 assert.equal(emailAuthProblem(Object.assign(Error('Request timed out'), {code: 'timeout'})), 'timeout');
 assert.equal(emailAuthProblem(Object.assign(Error('Request timed out'), {code: 'auth/timeout'})), 'timeout');
 assert.equal(typeof authCopy.fa.timeout, 'string');
 assert.equal(typeof authCopy.ps.timeout, 'string');
});

test('the store keeps notices, capability and action messages across subscribers', () => {
 resetAuthStatus();
 let calls = 0;
 const unsubscribe = subscribeAuthStatus(() => { calls++; });
 setAuthNotice({kind: 'createdSent', email: unverified.email, uid: unverified.uid});
 setAuthBusy('capability');
 setAuthCapability({state: 'checking'});
 setAuthSlow(true);
 setAuthActionMessage({key: 'stillUnverified'});
 assert.equal(typeof authState, 'function');
 assert.ok(calls >= 5);
 assert.equal(authState().notice.kind, 'createdSent');
 assert.equal(authState().busy, 'capability');
 assert.equal(authState().capability.state, 'checking');
 assert.equal(authState().slow, true);
 assert.equal(authState().actionMessage.key, 'stillUnverified');
 unsubscribe();
 clearAuthNotice();
 setAuthBusy(null);
 resetAuthStatus();
 assert.equal(authState().notice, null);
 assert.equal(authState().capability, null);
 assert.equal(calls, 5, 'unsubscribed listeners are not called again');
});

test('registration outcomes are visible, actionable and preserved as codes', () => {
 const copy = authStatusCopy.en;
 const t = authCopy.en;
 resetAuthStatus();
 setAuthCapability({state: 'unverified'});
 setAuthNotice({kind: 'createdSent', email: unverified.email, uid: unverified.uid});
 let view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.kind, 'unverified');
 assert.equal(view.tone, 'success');
 assert.equal(view.title, copy.createdSentTitle);
 assert.match(view.body, /student@example\.test/);
 assert.equal(view.statusText, t.created);
 assert.deepEqual(view.actions, ['resendVerification', 'checkVerification']);

 setAuthNotice({kind: 'createdEmailFailed', email: unverified.email, uid: unverified.uid});
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.createdEmailFailedTitle);
 assert.match(view.body, /could not send the verification link/);
 assert.equal(view.statusText, t.createdEmailFailed);
 assert.deepEqual(view.actions, ['resendVerification', 'checkVerification']);

 setAuthNotice({kind: 'verificationSendFailed', email: unverified.email, uid: unverified.uid});
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.verificationSendFailedTitle);
 assert.equal(view.statusText, t.verifySendFailed);
 assert.deepEqual(view.tone, 'error');

 setAuthNotice({kind: 'verificationSent', email: unverified.email, uid: unverified.uid});
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.verificationSentTitle);
 assert.equal(view.statusText, t.verifySent);

 // Loading states replace the body while the buttons are disabled by the view.
 setAuthBusy('verificationSend');
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.sendingVerificationTitle);
 assert.equal(view.body, copy.sendingVerification);
 assert.equal(view.statusText, copy.sendingVerification);
 assert.equal(view.busy, true);
 setAuthBusy('verificationCheck');
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.checkingVerificationTitle);
 assert.equal(view.body, copy.checkingVerification);
 assert.equal(view.busy, true);
 setAuthBusy(null);

 // Checking too early must visibly say the address is still unverified.
 setAuthActionMessage({key: 'stillUnverified'});
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.verificationRequiredTitle);
 assert.match(view.body, new RegExp(t.stillUnverified.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.equal(view.statusText, t.stillUnverified);
 assert.deepEqual(view.actions, ['resendVerification', 'checkVerification']);
 assert.equal(describeAuthOutcome(authState(), 'fa', unverified).title, authStatusCopy.fa.verificationRequiredTitle);
 assert.equal(describeAuthOutcome(authState(), 'ps', unverified).statusText, authCopy.ps.stillUnverified);

 // A fresh unverified account with no action history still explains the next step.
 setAuthActionMessage(null);
 clearAuthNotice();
 setAuthCapability(null);
 view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.title, copy.verificationRequiredTitle);
 assert.match(view.body, /student@example\.test/);
 assert.deepEqual(view.actions, ['resendVerification', 'checkVerification']);
 assert.equal(describeAuthOutcome(authState(), 'en', null), null);
});

test('sign-in success never implies pilot authorization before the server answers', () => {
 const copy = authStatusCopy.en;
 const t = authCopy.en;
 resetAuthStatus();
 setAuthNotice({kind: 'signedIn', email: verified.email, uid: verified.uid});

 // Firebase accepted the sign-in, but the server has not answered yet.
 setAuthCapability({state: 'checking'});
 let view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'checking');
 assert.equal(view.title, copy.signedInTitle);
 assert.match(view.body, new RegExp(copy.checkingPilot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.ok(!view.body.includes(copy.enrolledBody), 'no enrolment claim before /api/me answers');
 assert.ok(!view.body.includes(copy.notEnrolledBody));
 assert.equal(view.statusText, t.signedIn);
 assert.equal(view.busy, true);

 // A closed pilot account is a successful sign-in without pilot access.
 setAuthCapability({state: 'not_enrolled'});
 view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'not_enrolled');
 assert.equal(view.title, copy.signedInTitle);
 assert.match(view.body, new RegExp(copy.notEnrolledBody.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.ok(!view.body.includes(copy.enrolledBody));
 assert.deepEqual(view.actions, ['checkEnrollment', 'signOut']);
 assert.equal(view.tone, 'warning');

 // Backend failure is not a closed pilot account and offers a retry.
 setAuthCapability({state: 'error'});
 view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'error');
 assert.equal(view.tone, 'error');
 assert.equal(view.title, copy.signedInTitle);
 assert.match(view.body, new RegExp(copy.backendErrorBody.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.deepEqual(view.actions, ['retryCapability', 'signOut']);
 assert.ok(!view.body.includes(copy.notEnrolledBody));
 assert.ok(!view.body.includes(copy.enrolledBody));

 // A rejected session asks for sign-in again rather than claiming anything.
 setAuthCapability({state: 'session_expired'});
 view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'session_expired');
 assert.match(view.body, new RegExp(copy.sessionExpiredBody.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.deepEqual(view.actions, ['retryCapability', 'signOut']);

 // Only the server's enrolled answer shows the enrolled confirmation.
 setAuthCapability({state: 'enrolled'});
 view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'enrolled');
 assert.equal(view.tone, 'success');
 assert.equal(view.title, copy.signedInTitle);
 assert.match(view.body, new RegExp(copy.enrolledBody.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
 assert.equal(view.statusText, t.signedIn);
 assert.deepEqual(view.actions, ['dismiss']);
 assert.equal(describeAuthOutcome(authState(), 'fa', verified).title, authStatusCopy.fa.signedInTitle);
 assert.equal(describeAuthOutcome(authState(), 'ps', verified).title, authStatusCopy.ps.signedInTitle);

 // A restored enrolled session with no fresh action shows no banner.
 clearAuthNotice();
 assert.equal(describeAuthOutcome(authState(), 'en', verified), null);
 // A restored closed-pilot session still explains itself.
 setAuthCapability({state: 'not_enrolled'});
 view = describeAuthOutcome(authState(), 'en', google);
 assert.equal(view.title, copy.notEnrolledTitle);
 assert.equal(view.statusText, copy.notEnrolledTitle);
 assert.deepEqual(view.actions, ['checkEnrollment', 'signOut']);
 // A failed sign-out on an otherwise quiet enrolled account is visible.
 setAuthCapability({state: 'enrolled'});
 setAuthActionMessage({key: 'network'});
 view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.kind, 'action');
 assert.equal(view.title, copy.actionErrorTitle);
 assert.match(view.body, /No connection/);
 assert.equal(view.statusText, authCopy.en.network);
});

test('a slow capability probe explains the wait and offers a retry', () => {
 resetAuthStatus();
 setAuthCapability({state: 'checking'});
 setAuthSlow(true);
 const view = describeAuthOutcome(authState(), 'en', verified);
 assert.equal(view.title, authStatusCopy.en.checkingTitle);
 assert.equal(view.body, authStatusCopy.en.slowCheck);
 assert.equal(view.busy, true);
 assert.deepEqual(view.actions, ['retryCapability', 'signOut']);
});

test('email verification state always outranks a stale server answer', () => {
 assert.equal(capabilityOutcome({state: 'enrolled'}, unverified), 'unverified');
 assert.equal(capabilityOutcome({state: 'checking'}, null), 'checking');
 assert.equal(capabilityOutcome({state: 'unverified'}, verified), 'unverified');
 assert.equal(capabilityOutcome({state: 'not_enrolled'}, verified), 'not_enrolled');
 assert.equal(capabilityOutcome(undefined, verified), 'checking');
});

test('the surfaces use the shared store, timeouts and banner contracts', () => {
 const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
 const panel = read('src/account-panel.js');
 const main = read('src/main.js');
 const dashboard = read('src/student-dashboard.js');
 const security = read('src/account-security.js');
 const auth = read('src/auth.js');
 assert.doesNotMatch(panel, /memory\.flash/, 'the one-shot flash that vanished on remount is gone');
 assert.match(panel, /const registration = accountAction\('create'/);
 assert.match(panel, /withTimeout\(registration, AUTH_ACTION_TIMEOUT_MS\)/);
 assert.match(panel, /withTimeout\(accountAction\('signIn'/);
 assert.match(panel, /withTimeout\(accountAction\('resetPassword'/);
 assert.match(panel, /kind: sent \? 'createdSent' : 'createdEmailFailed'/);
 assert.match(panel, /kind: result\?\.linkProblem \? 'linkedFailed' : \(result\?\.linked \? 'linked' : 'signedIn'\)/);
 assert.match(panel, /describeAuthOutcome\(/);
 assert.match(panel, /showUnavailable\(false\)/, 'the preview host note stays inline without overwriting the action status');
 assert.match(main, /async function refreshPilotAccess\(/);
 assert.match(main, /async function runAuthAction\(action\)/);
 assert.match(main, /withTimeout\(accountAction\('sendVerification'\)/);
 assert.match(main, /withTimeout\(accountAction\('refreshVerification'\)/);
 assert.match(main, /withTimeout\(signOut\(\)/);
 assert.match(main, /const pending=authState\(\)\.notice/);
 assert.match(main, /pending\.uid!==user\.uid/);
 assert.match(main, /AUTH_SLOW_MS/);
 assert.match(dashboard, /id="auth-banner" class="auth-banner" role="status" aria-live="polite" hidden/);
 assert.match(dashboard, /renderAuthBanner\(\);/);
 assert.match(dashboard, /describeAuthOutcome\(authState\(\), language, account\)/);
 assert.match(dashboard, /onAuthAction\(action\)/);
 assert.match(dashboard, /subscribeAuthStatus\(/);
 assert.match(security, /withTimeout\(accountAction\('sendVerification'\)/);
 assert.match(security, /withTimeout\(accountAction\('refreshVerification'\)/);
 assert.match(security, /withTimeout\(signOut\(\)/);
 assert.match(auth, /reason:response\.status===401\?'unauthorized':'backend'/);
 assert.match(auth, /enrollment:response\.status===401\?'unknown':'unreachable'/);
});
