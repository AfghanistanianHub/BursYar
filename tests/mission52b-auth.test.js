// Mission 52B authentication UX regression tests (M52-03, 05, 07, 08, 14, 23).
// These are fast Node checks for the shared status model, localized copy and
// source ordering. The browser suite verification/mission52b-auth-browser.mjs
// measures the real mobile layout and live-region placement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 authState,
 clearAuthNotice,
 clearTransientAuthNotice,
 describeAuthOutcome,
 navigationClearsTransientNotice,
 resetAuthStatus,
 setAuthActionMessage,
 setAuthCapability,
 setAuthNotice
} from '../src/auth-status.js';
import {authStatusCopy} from '../src/auth-status.js';
import {authCopy} from '../src/auth-copy.js';
import {signInFailureMessage, signInFeedback} from '../src/auth-feedback.js';
import {emailAuthProblem, emailProblem, passwordProblem} from '../src/auth-email.js';
import {isolateLtr, LRI, PDI} from '../src/ltr-isolate.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const panel = read('src/account-panel.js');
const statusSource = read('src/auth-status.js');
const copySource = read('src/auth-copy.js');
const css = read('src/mission52b-auth.css');
const languages = ['en', 'fa', 'ps'];
const verified = {uid: 'm52-verified', email: 'verified@example.test', usesPassword: false, emailVerified: true};
const unverified = {uid: 'm52-unverified', email: 'unverified@example.test', usesPassword: true, emailVerified: false};

test('M52-03 error feedback is placed beside the form, announced assertively and keeps generic wording', () => {
 // The single status node moves into the rendered form, directly before submit.
 assert.match(panel, /form\.append\(element\('p', \{dir: 'auto', text: t\.resetIntro\}\), \.\.\.emailRow, status, submit\)/);
 assert.match(panel, /form\.append\(\.\.\.\[\.\.\.emailRow, password\.label, password\.wrap, hint, passwordError, optionalNames, keepLabel, status, submit\]\.filter\(Boolean\)\)/);
 assert.match(panel, /role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true'/);
 assert.match(panel, /function setStatusTone\(tone\)/);
 assert.match(panel, /status\.classList\.toggle\('is-error', tone === 'error'\)/);
 assert.match(panel, /status\.setAttribute\('aria-live', tone === 'error' \? 'assertive' : 'polite'\)/);
 assert.match(panel, /status\.scrollIntoView\(\{block: 'nearest'\}\)/);
 // Every failed attempt path uses error tone: form submit, reset, Google/redirect.
 assert.match(panel, /say\(t\[key\] \?\? t\.retry\);\s*\n\s*markStatusError\(\);/);
 assert.match(panel, /say\(signInFailureMessage\(error, language\), \{tone: quiet \? 'info' : 'error'\}\)/);
 assert.match(panel, /say\(signInFailureMessage\(\{code: 'auth\/unauthorized-domain'\}, language\), \{tone: 'error'\}\)/);
 // Entered email is preserved on errors; the password is cleared and focus returns
 // to it only for a wrong credential or an invalid email address.
 const submitCatch = panel.slice(panel.lastIndexOf("if (key === 'wrongCredentials' || key === 'emailInvalid')"));
 assert.match(submitCatch, /password\.input\.value = '';/);
 assert.match(submitCatch, /password\.input\.focus\(\);/);
 assert.doesNotMatch(submitCatch, /email\.value = ''/);
 assert.doesNotMatch(panel, /memory\.email\s*=\s*password|localStorage|sessionStorage/);
 // The four failure classes have distinct, localized messages and do not reveal
 // whether an address has an account.
 assert.equal(emailAuthProblem({code: 'auth/invalid-credential'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/wrong-password'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/user-not-found'}), 'wrongCredentials');
 assert.equal(emailAuthProblem({code: 'auth/too-many-requests'}), 'tooMany');
 assert.equal(emailAuthProblem({code: 'auth/network-request-failed'}), 'network');
 assert.equal(emailAuthProblem({code: 'auth/unauthorized-domain'}), 'emailOriginNotAuthorized');
 assert.equal(emailProblem(''), 'emailRequired');
 assert.equal(passwordProblem('short', {creating: true}), 'passwordShort');
 for (const language of languages) {
  const copy = authCopy[language];
  const keys = ['wrongCredentials', 'tooMany', 'network', 'emailOriginNotAuthorized', 'disabled'];
  for (const key of keys) {
   assert.ok(copy[key]?.length > 10, `${language} ${key}`);
   assert.equal(new Set(keys.map(k => copy[k])).size, keys.length, `${language} error messages are distinct`);
  }
  assert.doesNotMatch(copy.wrongCredentials, /no account|not found|does not exist|وجود ندارد|نشته/i, `${language} is generic`);
  assert.equal(signInFailureMessage({code: 'auth/network-request-failed'}, language), signInFeedback[language].network);
  assert.equal(signInFailureMessage({code: 'auth/too-many-requests'}, language), signInFailureMessage({code: 'auth/quota-exceeded'}, language));
  assert.equal(signInFailureMessage({code: 'auth/unauthorized-domain'}, language), signInFeedback[language].host);
  assert.notEqual(signInFailureMessage({code: 'auth/network-request-failed'}, language), signInFailureMessage({code: 'auth/unauthorized-domain'}, language));
 }
 // CSS gives errors strong error styling and keeps the status inside narrow phones.
 assert.match(css, /\.bx-auth-status\.is-error/);
 assert.match(css, /border-inline-start: 4px solid var\(--bad/);
 assert.match(css, /@media \(max-width: 430px\)/);
 assert.match(css, /\.bx-auth-status \{[\s\S]*overflow-wrap: anywhere/);
});

test('M52-05 transient success banners clear after later navigation, actionable states stay', () => {
 resetAuthStatus();
 setAuthCapability({state: 'enrolled', uid: verified.uid});
 setAuthNotice({kind: 'signedIn', uid: verified.uid, email: verified.email});
 assert.equal(describeAuthOutcome(authState(), 'en', verified).kind, 'enrolled');
 assert.equal(clearTransientAuthNotice(), true);
 assert.equal(authState().notice, null);
 assert.equal(describeAuthOutcome(authState(), 'en', verified), null, 'enrolled account has no persistent success banner');

 for (const kind of ['linked', 'emailVerified']) {
  setAuthNotice({kind, uid: verified.uid, email: verified.email});
  assert.equal(clearTransientAuthNotice(), true, `${kind} is transient`);
  assert.equal(authState().notice, null);
 }
 // Verification and blocked/enrolment states are actionable and must stay.
 for (const [kind, account, expected] of [
  ['createdSent', unverified, 'unverified'],
  ['verificationSent', unverified, 'unverified'],
  ['createdEmailFailed', unverified, 'unverified'],
  ['linkedFailed', verified, 'enrolled'],
 ]) {
  resetAuthStatus();
  setAuthCapability({state: expected === 'unverified' ? 'unverified' : 'enrolled', uid: account.uid});
  setAuthNotice({kind, uid: account.uid, email: account.email});
  assert.equal(clearTransientAuthNotice(), false, `${kind} stays until the student acts`);
  assert.ok(describeAuthOutcome(authState(), 'en', account), `${kind} remains visible`);
 }
 resetAuthStatus();
 setAuthCapability({state: 'not_enrolled', uid: verified.uid});
 assert.ok(describeAuthOutcome(authState(), 'en', verified), 'not-enrolled state remains without a notice');
 // The automatic sign-in landing is not a later navigation; moving between
 // pages after that clears the transient confirmation.
 assert.equal(navigationClearsTransientNotice('#top', '#dashboard'), false);
 assert.equal(navigationClearsTransientNotice('', '#dashboard'), false);
 assert.equal(navigationClearsTransientNotice('#dashboard', '#dashboard/saved'), true);
 assert.equal(navigationClearsTransientNotice('#dashboard/saved', '#dashboard/account'), true);
 assert.equal(navigationClearsTransientNotice('#prepare', '#top'), true);
 assert.equal(navigationClearsTransientNotice('#dashboard/saved', '#dashboard/saved'), false);
 assert.match(statusSource, /window\.addEventListener\('hashchange', \(\) => \{/);
 assert.match(statusSource, /if \(navigationClearsTransientNotice\(previousHash, nextHash\)\) clearTransientAuthNotice\(\)/);
 resetAuthStatus();
 clearAuthNotice();
});

test('M52-07 blocked-account messages are consolidated and keep the denial reason and actions', () => {
 for (const language of languages) {
  const copy = authStatusCopy[language];
  // The title carries any success/summary wording; the body explains next steps
  // once instead of repeating "sign-in succeeded" and the denial in the same block.
  assert.doesNotMatch(copy.signedInBody, /sign-in successful|sign-in was accepted|ورود موفق|ورود شما پذیرفته|ننوتل بریالی|ننوتل ومنل/i, language);
  assert.doesNotMatch(copy.linkedBody, /sign-in successful|ورود موفق|ننوتل بریالی/i, language);
  assert.doesNotMatch(copy.notEnrolledBody, /^sign-in succeeded|^ورود موفق بود|^ننوتل بریالی شو/i, language);
  for (const text of [copy.signedInBody, copy.linkedBody, copy.enrolledBody, copy.notEnrolledBody, copy.notEnrolledActionBody, copy.sessionExpiredBody]) {
   assert.ok(text.length > 20, language);
  }
  resetAuthStatus();
  setAuthCapability({state: 'not_enrolled', uid: verified.uid});
  const quiet = describeAuthOutcome(authState(), language, verified);
  assert.equal(quiet.kind, 'not_enrolled');
  assert.equal(quiet.title, copy.notEnrolledTitle);
  assert.equal(quiet.body, copy.notEnrolledActionBody);
  assert.ok(!quiet.body.includes(copy.notEnrolledTitle), `${language} does not repeat the title inside the denial body`);
  assert.match(`${quiet.title} ${quiet.body}`, /not enrolled|ثبت نشده|نه دی ثبت/i, `${language} keeps the access-denial reason`);
  assert.ok(quiet.body.length > 20, `${language} keeps the useful next step`);
  assert.deepEqual(quiet.actions, ['checkEnrollment', 'signOut']);

  // After a sign-in notice, one denial sentence follows the notice. No phrase
  // is repeated word for word in the combined body.
  setAuthNotice({kind: 'signedIn', uid: verified.uid, email: verified.email});
  const afterSignIn = describeAuthOutcome(authState(), language, verified);
  assert.equal(afterSignIn.kind, 'not_enrolled');
  assert.ok(afterSignIn.body.includes(copy.signedInBody), `${language} keeps the sign-in outcome`);
  assert.ok(afterSignIn.body.includes(copy.notEnrolledBody), `${language} keeps the denial reason`);
  assert.equal((afterSignIn.body.match(new RegExp(escapeRegExp(copy.signedInBody), 'g')) ?? []).length, 1, `${language} notice sentence appears once`);
  assert.deepEqual(afterSignIn.actions, ['checkEnrollment', 'signOut']);
  resetAuthStatus();
 }
});

test('M52-08 registration puts email and password before the optional name group', () => {
 const order = ["...emailRow, password.label, password.wrap, hint, passwordError, optionalNames, keepLabel, status, submit"];
 for (const fragment of order) assert.ok(panel.includes(fragment), `create form order includes ${fragment}`);
 assert.match(panel, /const optionalNames = creating\s*\n\s*\? element\('fieldset', \{class: 'bx-auth-optional'\}/);
 assert.ok(panel.indexOf('const optionalNames = creating') > panel.indexOf('const password = passwordField('), 'optional names are built after password');
 // Password-manager and accessibility contracts stay intact.
 for (const token of ["autocomplete: 'username'", "'current-password'", "'new-password'", "'given-name'", "'family-name'", "role: 'status'", 'aria-invalid', 'novalidate']) {
  assert.ok(panel.includes(token), token);
 }
});

test('M52-14 duplicate verification errors are suppressed and account headings have spacing', () => {
 assert.match(panel, /verifyFeedback = element\('p', \{class: 'bx-auth-verify-feedback', hidden: true, dir: 'auto'\}\)/);
 assert.match(panel, /const hasActionMessage = Boolean\(current\.actionMessage\)/);
 assert.match(panel, /const actionText = hasActionMessage \? \(view\.statusText \?\? ''\) : ''/);
 assert.match(panel, /const showActionFeedback = view\.kind === 'unverified' && Boolean\(actionText\)/);
 assert.match(panel, /verifyFeedback\.hidden = !showActionFeedback/);
 assert.match(panel, /verifyFeedback\.textContent = showActionFeedback \? actionText : ''/);
 assert.match(panel, /const showBlock = view\.kind === 'unverified'\s*\n\s*\? \(hasActionMessage \? !showActionFeedback : Boolean\(current\.notice\)\)\s*\n\s*: true/);
 assert.match(panel, /outcome\.hidden = !showBlock/);
 assert.match(panel, /status\.classList\.add\('bx-auth-status-sr'\)/);
 assert.match(css, /\.site \.account-dialog \.bx-auth-body > h3 \{[\s\S]*margin-block: 2px 4px/);
 assert.match(css, /\.site \.account-dialog \.bx-auth-tabs \{ margin-block-end: 12px; \}/);
 assert.match(css, /\.bx-auth-status-sr,[\s\S]*clip-path: inset\(50%\)/);
 // The shared status view still gives the dashboard banner full guidance.
 resetAuthStatus();
 setAuthCapability({state: 'unverified', uid: unverified.uid});
 setAuthNotice({kind: 'verificationSent', uid: unverified.uid, email: unverified.email});
 const view = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(view.kind, 'unverified');
 assert.match(view.body, /verification/i);
 // M52-03/M52-14: an action error on an unverified account has a specific
 // visible message that the verification box can show once.
 setAuthActionMessage({key: 'stillUnverified', uid: unverified.uid});
 const actionView = describeAuthOutcome(authState(), 'en', unverified);
 assert.equal(actionView.kind, 'unverified');
 assert.ok(actionView.statusText && actionView.statusText.length > 0, 'action error text is available for visible feedback');
 assert.match(panel, /bx-auth-verify-feedback/);
 assert.match(css, /\.bx-auth-verify-feedback \{[\s\S]*font-weight: 600/);
 resetAuthStatus();
});

test('M52-23 email addresses are isolated LTR and long addresses wrap without changing characters', () => {
 const longEmail = `student.${'very-long-segment-'.repeat(8)}address@example.test`;
 const isolated = isolateLtr(longEmail);
 assert.equal(isolated, `${LRI}${longEmail}${PDI}`);
 assert.equal(isolateLtr(isolated), isolated, 'isolating twice is stable');
 assert.equal(isolated.slice(1, -1), longEmail, 'no character is lost');
 assert.equal(isolateLtr(''), '');
 for (const language of languages) {
  const copy = authCopy[language];
  const statusCopy = authStatusCopy[language];
  const copyFns = [copy.linkBody, copy.verifyBody, copy.passwordLinkSent];
  const statusFns = [statusCopy.createdSentBody, statusCopy.verificationOriginBody, statusCopy.createdEmailFailedBody, statusCopy.verificationRequiredBody, statusCopy.emailVerifiedBody, statusCopy.verificationSentBody, statusCopy.verificationSendFailedBody, statusCopy.verificationTooManyBody];
  for (const fn of [...copyFns, ...statusFns]) {
   const text = fn(longEmail);
   assert.ok(text.includes(isolated), `${language} isolates the email`);
   assert.equal(text.split(LRI).length - 1, 1, `${language} has one LRI`);
   assert.equal(text.split(PDI).length - 1, 1, `${language} has one PDI`);
   assert.ok(text.replaceAll(LRI, '').replaceAll(PDI, '').includes(longEmail), `${language} preserves every character`);
  }
 }
 // Template source uses the helper, not raw interpolation of an email.
 assert.doesNotMatch(copySource, /\$\{email\}/);
 assert.doesNotMatch(statusSource, /\$\{email\}/);
 assert.match(copySource, /import \{isolateLtr\} from '\.\/ltr-isolate\.js'/);
 assert.match(css, /\.ltr-isolate \{[\s\S]*direction: ltr;[\s\S]*unicode-bidi: isolate;[\s\S]*overflow-wrap: anywhere/);
 assert.match(css, /\.auth-banner-body,[\s\S]*overflow-wrap: anywhere/);
 assert.match(css, /\.site \.account-dialog \.bx-auth-verify p,[\s\S]*unicode-bidi: plaintext/);
});

function escapeRegExp(value) {
 return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
