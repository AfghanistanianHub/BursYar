import test from 'node:test';
import assert from 'node:assert/strict';
import {emailProblem, passwordProblem, emailAuthProblem, displayNameFrom, collisionEmail, actionCodeSettings, sendWithContinueFallback, accountSummary, PASSWORD_MIN} from '../src/auth-email.js';
import {authCopy} from '../src/auth-copy.js';
import {readFileSync} from 'node:fs';

test('email checks catch only undeliverable input and never echo it', () => {
 assert.equal(emailProblem(''), 'emailRequired');
 assert.equal(emailProblem('   '), 'emailRequired');
 for (const bad of ['name', 'name@', '@example.com', 'name@example', 'na me@example.com', 'a@b@example.com']) assert.equal(emailProblem(bad), 'emailInvalid', bad);
 for (const good of ['student@example.test', ' student@example.test ', 'نام@example.test', 'a.b+c@sub.example.org']) assert.equal(emailProblem(good), null, good);
});

test('password rules apply only when creating, counted in characters not bytes', () => {
 assert.equal(passwordProblem('', {creating: false}), 'passwordRequired');
 assert.equal(passwordProblem('x', {creating: false}), null, 'sign-in never second-guesses an existing password');
 assert.equal(passwordProblem('a'.repeat(PASSWORD_MIN - 1), {creating: true}), 'passwordShort');
 assert.equal(passwordProblem('۱۲۳۴۵۶۷۸', {creating: true}), null, 'eight Persian digits are eight characters');
 assert.equal(passwordProblem('a'.repeat(129), {creating: true}), 'passwordLong');
});

test('Firebase outcomes map to copy keys; unknown address and wrong password are indistinguishable', () => {
 const map = code => emailAuthProblem(Object.assign(Error('raw provider text'), {code}));
 assert.equal(map('auth/invalid-credential'), 'wrongCredentials');
 assert.equal(map('auth/user-not-found'), 'wrongCredentials');
 assert.equal(map('auth/wrong-password'), 'wrongCredentials');
 assert.equal(map('auth/email-already-in-use'), 'emailInUse');
 assert.equal(map('auth/weak-password'), 'weakPassword');
 assert.equal(map('auth/password-does-not-meet-requirements'), 'weakPassword');
 assert.equal(map('auth/too-many-requests'), 'tooMany');
 assert.equal(map('auth/network-request-failed'), 'network');
 assert.equal(map('auth/operation-not-allowed'), 'emailProviderOff');
 assert.equal(map('auth/credential-already-in-use'), 'credentialInUse');
 assert.equal(map('auth/popup-closed-by-user'), 'cancelled');
 assert.equal(map('auth/something-new'), 'retry');
 assert.equal(emailAuthProblem(Error('Firebase sign-in is not configured')), 'configuration');
});

test('every mapped key has copy in all three languages with the same keys', () => {
 const keys = Object.keys(authCopy.en).sort();
 for (const language of ['fa', 'ps']) assert.deepEqual(Object.keys(authCopy[language]).sort(), keys, language);
 const codes = ['auth/invalid-credential', 'auth/email-already-in-use', 'auth/weak-password', 'auth/too-many-requests', 'auth/network-request-failed', 'auth/user-disabled', 'auth/operation-not-allowed', 'auth/credential-already-in-use', 'auth/provider-already-linked', 'auth/requires-recent-login', 'auth/expired-action-code', 'auth/popup-closed-by-user', 'auth/invalid-email', 'auth/missing-password', 'x'];
 for (const language of ['en', 'fa', 'ps']) {
  for (const code of codes) {
   const value = authCopy[language][emailAuthProblem({code})];
   assert.equal(typeof value, 'string', `${language} ${code}`);
   assert.doesNotMatch(value, /auth\/|Firebase/, `${language} ${code} leaks provider text`);
  }
  for (const [key, value] of Object.entries(authCopy[language])) {
   if (typeof value === 'function') assert.match(value('student@example.test'), /student@example\.test/, `${language}.${key}`);
   else assert.ok(value.trim().length > 0, `${language}.${key}`);
  }
 }
 for (const key of ['emailRequired', 'emailInvalid', 'passwordRequired', 'passwordShort', 'passwordLong']) assert.ok(authCopy.en[key]);
});

test('optional names are trimmed and joined; empty names stay empty', () => {
 assert.equal(displayNameFrom('  Mariam ', ' Ahmadi'), 'Mariam Ahmadi');
 assert.equal(displayNameFrom('', ''), '');
 assert.equal(displayNameFrom('مریم', ''), 'مریم');
 assert.equal(displayNameFrom('x'.repeat(200), '').length, 120);
});

test('a Google collision carries only a deliverable address', () => {
 const error = (code, email) => ({code, customData: {email}});
 assert.equal(collisionEmail(error('auth/account-exists-with-different-credential', ' student@example.test ')), 'student@example.test');
 assert.equal(collisionEmail(error('auth/account-exists-with-different-credential', 'not-an-email')), null);
 assert.equal(collisionEmail(error('auth/account-exists-with-different-credential', '')), null);
 assert.equal(collisionEmail(error('auth/other', 'student@example.test')), null);
 assert.equal(collisionEmail({}), null);
});

test('verification and reset emails return only to a registered address', () => {
 const hosts = ['bursyar.vercel.app', 'bursyar.firebaseapp.com', 'localhost', '127.0.0.1'];
 assert.deepEqual(actionCodeSettings({origin: 'https://bursyar.vercel.app', authorized: true, hosts}), {url: 'https://bursyar.vercel.app/#dashboard/account'});
 assert.deepEqual(actionCodeSettings({origin: 'http://localhost:5173', authorized: true, hosts}), {url: 'http://localhost:5173/#dashboard/account'});
 assert.deepEqual(actionCodeSettings({origin: 'http://127.0.0.1:4173', authorized: true, hosts}), {url: 'http://127.0.0.1:4173/#dashboard/account'});
 assert.equal(actionCodeSettings({origin: 'https://bursyar-git-x.vercel.app', authorized: false, hosts}), undefined);
 // An authorized flag alone never authorizes a host outside the registered list.
 assert.equal(actionCodeSettings({origin: 'https://bursyar-git-x.vercel.app', authorized: true, hosts}), undefined);
 assert.equal(actionCodeSettings({origin: 'https://bursyar.vercel.app', authorized: true}), undefined);
 assert.equal(actionCodeSettings({origin: 'https://localhost', authorized: true, hosts: ['bursyar.vercel.app']}), undefined);
 assert.equal(actionCodeSettings({origin: 'http://127.0.0.1:5173', authorized: true, hosts: ['bursyar.vercel.app']}), undefined);
 assert.equal(actionCodeSettings({origin: 'https://user:pass@bursyar.vercel.app', authorized: true, hosts}), undefined);
 assert.equal(actionCodeSettings({origin: 'http://bursyar.vercel.app', authorized: true, hosts}), undefined);
 assert.equal(actionCodeSettings({origin: 'https://evil.example', authorized: true, hosts}), undefined);
 assert.equal(actionCodeSettings({origin: 'javascript:alert(1)', authorized: true, hosts}), undefined);
 assert.equal(actionCodeSettings({origin: '', authorized: true, hosts}), undefined);
});

test('email actions fall back to Firebase default handling when a continue URL is rejected', async () => {
 for (const code of ['auth/unauthorized-continue-uri', 'auth/unauthorized-domain']) {
  const calls = [];
  const delivered = await sendWithContinueFallback(async settings => {
   calls.push(settings);
   if (calls.length === 1) throw Object.assign(Error('rejected'), {code});
   return 'sent-default';
  }, {url: 'http://127.0.0.1:4173/#dashboard/account'});
  assert.equal(delivered, 'sent-default');
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], {url: 'http://127.0.0.1:4173/#dashboard/account'});
  assert.equal(calls[1], undefined);
 }
 let deliveredCalls = 0;
 assert.equal(await sendWithContinueFallback(async settings => { deliveredCalls++; return settings ? 'custom' : 'default'; }, {url: 'https://bursyar.vercel.app/#dashboard/account'}), 'custom');
 assert.equal(deliveredCalls, 1);
 let noSettingsCalls = 0;
 assert.equal(await sendWithContinueFallback(async () => { noSettingsCalls++; return 'default'; }, undefined), 'default');
 assert.equal(noSettingsCalls, 1);
 await assert.rejects(() => sendWithContinueFallback(async () => {
  throw Object.assign(Error('network'), {code: 'auth/network-request-failed'});
 }, {url: 'https://bursyar.vercel.app/#dashboard/account'}), error => error.code === 'auth/network-request-failed');
 const authSource = readFileSync(new URL('../src/auth.js', import.meta.url), 'utf8');
 assert.equal((authSource.match(/sendWithContinueFallback\(/g) ?? []).length, 3, 'create, resend verification and password reset use the fallback helper');
 assert.match(authSource, /sendWithContinueFallback\(settings=>settings\?sdk\.sendPasswordResetEmail\(auth,normalizeEmail\(input\.email\),settings\):sdk\.sendPasswordResetEmail\(auth,normalizeEmail\(input\.email\)\),settingsForEmail\(\)\)/);
});

test('account summary reports linked providers and verification without trusting shape', () => {
 assert.equal(accountSummary(null), null);
 const summary = accountSummary({uid: 'u1', email: 'student@example.test', emailVerified: false, displayName: ' Mariam ', providerData: [{providerId: 'password'}, {providerId: 'google.com'}, null]});
 assert.deepEqual(summary, {uid: 'u1', email: 'student@example.test', emailVerified: false, displayName: 'Mariam', providers: ['password', 'google.com'], usesPassword: true, usesGoogle: true});
 assert.equal(accountSummary({uid: 'u2', emailVerified: 'yes'}).emailVerified, false);
});

test('the account dialog keeps password-manager and accessibility contracts in source', () => {
 const panel = readFileSync(new URL('../src/account-panel.js', import.meta.url), 'utf8');
 for (const token of ["autocomplete: 'username'", "'current-password'", "'new-password'", "'given-name'", "'family-name'", "'aria-pressed'", "'aria-controls'", "'aria-invalid'", "role: 'status'", 'novalidate']) assert.ok(panel.includes(token), token);
 // A password must never be kept outside its own input.
 assert.doesNotMatch(panel, /memory\.password|localStorage|sessionStorage/);
});

test('mode-specific email hints are localized and registered as pending without changing the reset flow', () => {
 const registry = JSON.parse(readFileSync(new URL('../docs/TRANSLATION-REVIEW.json', import.meta.url), 'utf8'));
 for (const language of ['en', 'fa', 'ps']) {
  const copy = authCopy[language];
  assert.ok(copy.emailHintSignIn && copy.emailHintCreate);
  assert.notEqual(copy.emailHintSignIn, copy.emailHintCreate);
  assert.ok(copy.emailHintSignIn.includes(copy.forgot));
  assert.doesNotMatch(copy.emailHintSignIn + ' ' + copy.emailHintCreate, /magic\s*link/i);
  for (const key of ['emailHintSignIn','emailHintCreate']) {
   const row = registry.pendingStrings.find(x => x.source === 'src/auth-copy.js' && x.key === key);
   assert.equal(row?.status, 'PENDING');
   assert.equal(row[language], copy[key]);
  }
 }
 const panel = readFileSync(new URL('../src/account-panel.js', import.meta.url), 'utf8');
 assert.match(panel, /mode === 'signIn' \? t.emailHintSignIn : mode === 'create' \? t.emailHintCreate : ''/);
 assert.ok(panel.includes('aria-describedby') && panel.includes('email-hint'));
});
