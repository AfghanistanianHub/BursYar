// The account dialog's contents: Google and email sign-in, account creation,
// password recovery, Google linking and, once signed in, verification and
// sign-out. A Firebase account alone never unlocks a private feature; the
// server decides enrolment on every request (engine/auth.js).
//
// Everything here is rebuilt by main.js on every auth change or language
// switch, so the little state that must survive a rebuild (the chosen mode and
// the typed email address) lives in this module. Action outcomes live in the
// shared auth-status store instead of a one-shot flash, so opening the
// dashboard or remounting this panel cannot hide the confirmation. A password
// is never kept outside its input.
import './mission52b-auth.css';
import {signIn,keepSignedIn,setKeepSignedIn,accountAction} from './auth.js';
import {betaText} from './public-beta-copy.js';
import {learnEnrollmentMode} from './enrollment-mode.js';
import {setGoogleButtonContent} from './google-mark.js';
import {legalRoutes,legalLinkCopy} from './legal-routes.js';
import {isLegalTextApproved} from '../engine/legal-status.js';
import {signInFailureMessage} from './auth-feedback.js';
import {signInDisabled} from './auth-host.js';
import {isolateLtr} from './ltr-isolate.js';
import {authText} from './auth-copy.js';
import {emailProblem,passwordProblem,emailAuthProblem} from './auth-email.js';
import {
 AUTH_ACTION_TIMEOUT_MS,
 actionLabel,
 authState,
 describeAuthOutcome,
 setAuthNotice,
 subscribeAuthStatus,
 withTimeout
} from './auth-status.js';

const memory = {mode: 'signIn', email: '', redirectIssue: null};
let sequence = 0;
let renderSequence = 0;
let mountSequence = 0;

export function resetAccountPanelMemory() { memory.mode = 'signIn'; memory.email = ''; memory.redirectIssue = null; }

// Report the three registration outcomes separately: account created and mail
// accepted, account created and mail rejected, and account created with only
// the optional display name rejected. The account always exists here.
function applyCreateOutcome(result, fallbackEmail) {
 const sent = result?.verificationSent !== false;
 const rawReason = result?.verificationReason;
 const reason = rawReason === 'tooMany' || rawReason === 'emailOriginNotAuthorized' ? rawReason : 'delivery';
 const retryAfter = Number.isFinite(result?.verificationRetryAfter) ? result.verificationRetryAfter : undefined;
 setAuthNotice({
  kind: sent ? 'createdSent' : 'createdEmailFailed',
  uid: result?.account?.uid,
  email: result?.account?.email || fallbackEmail,
  ...(sent ? {} : {reason}),
  ...(retryAfter !== undefined ? {retryAfter} : {}),
  ...(result?.profileUpdated === false ? {profileUpdateFailed: true} : {})
 });
}

function element(tag, props = {}, ...children) {
 const node = document.createElement(tag);
 for (const [key, value] of Object.entries(props)) {
  if (value === undefined || value === null || value === false) continue;
  if (key === 'class') node.className = value;
  else if (key === 'text') node.textContent = value;
  else if (key in node && typeof value !== 'string') node[key] = value;
  else node.setAttribute(key, value === true ? '' : String(value));
 }
 node.append(...children.filter(Boolean));
 return node;
}

function passwordField({id, label, autocomplete, t, describedBy}) {
 const input = element('input', {id, name: 'password', type: 'password', autocomplete, dir: 'ltr', autocapitalize: 'off', spellcheck: 'false', required: true, 'aria-describedby': describedBy});
 const toggle = element('button', {type: 'button', class: 'bx-password-toggle', 'aria-controls': id, 'aria-pressed': 'false', 'aria-label': t.showLabel, text: t.show});
 toggle.addEventListener('click', () => {
  const showing = input.type === 'text';
  input.type = showing ? 'password' : 'text';
  toggle.setAttribute('aria-pressed', String(!showing));
  toggle.setAttribute('aria-label', showing ? t.showLabel : t.hideLabel);
  toggle.textContent = showing ? t.show : t.hide;
 });
 return {input, toggle, wrap: element('div', {class: 'bx-password'}, input, toggle), label: element('label', {for: id, text: label})};
}

function fieldError(id) { return element('p', {id, class: 'bx-field-error', hidden: true}); }

function setFieldError(input, errorNode, message) {
 errorNode.textContent = message ?? '';
 errorNode.hidden = !message;
 if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

/**
 * @param {HTMLElement} root  #account-controls
 * @param {object} options
 *   language, signedIn, account (summary from currentAccount or null),
 *   hostNotice (authHostNotice), dialog (the account <dialog> or null),
 *   onIdentity() after a sign-in or sign-out (a different person may be here),
 *   onAccountChanged() when the same account changed (address verified),
 *   onAuthAction(action) for status-owned actions (resend/check/sign out/...),
 *   onError(stage, error) for logging.
 * @returns {() => void} cleanup for the store subscription
 */
export function mountAccountPanel(root, {language = 'en', signedIn = false, account = null, displayName = '', hostNotice = {available: true}, dialog, onIdentity = () => {}, onAccountChanged = () => {}, onAuthAction = () => {}, onError = () => {}}) {
 const t = authText(language);
 const id = `bx-auth-${++sequence}`;
 const mountId = ++mountSequence;
 renderSequence++;
 root.dataset.accountPanelMount = String(mountId);
 const status = element('p', {class: 'bx-auth-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true'});
 const identity = element('p', {class: 'bx-account-identity', dir: 'auto'});
 root.replaceChildren();

 // Error messages use the live status region and move beside the form controls.
 // role=status stays for the existing live-region contract; assertive live
 // announcements and error styling make a failed attempt immediately clear.
 function setStatusTone(tone) {
  if (!status.textContent) return;
  status.dataset.tone = tone;
  status.classList.toggle('is-error', tone === 'error');
  status.classList.toggle('is-success', tone === 'success');
  status.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite');
  if (tone === 'error' && status.isConnected) {
   try { status.scrollIntoView({block: 'nearest'}); } catch { /* older browsers */ }
  }
 }
 function say(message, {tone = 'info'} = {}) {
  const text = message ?? '';
  status.textContent = text;
  if (!text) {
   status.removeAttribute('data-tone');
   status.classList.remove('is-error', 'is-success');
   status.setAttribute('aria-live', 'polite');
   return;
  }
  setStatusTone(tone);
 }
 function markStatusError() { setStatusTone('error'); }

 if (signedIn) {
  // The visible outcome block already carries the message; keep the live region
  // for assistive technology without drawing the same sentence twice.
  status.classList.add('bx-auth-status-sr');
  const name = account?.displayName || displayName || account?.email || '';
  const shownName = account?.email && name === account.email ? isolateLtr(name) : name;
  identity.textContent = shownName ? `${t.signedInAs}: ${shownName}` : '';
  const outcome = element('div', {class: 'bx-auth-outcome', hidden: true});
  const parts = [identity];
  let resend = null, check = null, out = null, verifyBox = null, verifyFeedback = null;
  if (account?.usesPassword && account.emailVerified === false) {
   resend = element('button', {type: 'button', class: 'bx-auth-secondary', 'data-action': 'resend-verification', text: actionLabel(language, 'resendVerification')});
   check = element('button', {type: 'button', class: 'bx-auth-secondary', 'data-action': 'check-verification', text: actionLabel(language, 'checkVerification')});
   resend.addEventListener('click', () => { void onAuthAction('resendVerification'); });
   check.addEventListener('click', () => { void onAuthAction('checkVerification'); });
   verifyFeedback = element('p', {class: 'bx-auth-verify-feedback', hidden: true, dir: 'auto'});
   verifyBox = element('div', {class: 'bx-auth-verify', role: 'group', 'aria-labelledby': `${id}-verify`},
    element('strong', {id: `${id}-verify`, text: t.unverified}),
    element('p', {dir: 'auto', text: t.verifyBody(account.email)}),
    verifyFeedback,
    resend, check);
   parts.push(outcome, verifyBox);
  } else {
   if (account?.usesPassword) parts.push(element('p', {class: 'bx-auth-badge', text: t.verified}));
   parts.push(outcome);
  }
  const settings = element('a', {class: 'bx-auth-settings', href: '#dashboard/account', text: t.settings});
  // Leave whichever menu holds these controls (the site dialog or the
  // dashboard's account menu) so the settings page is not covered.
  settings.addEventListener('click', () => { if (dialog?.open) dialog.close(); root.closest('details')?.removeAttribute('open'); });
  out = element('button', {type: 'button', class: 'bx-auth-primary', text: t.signOut});
  out.addEventListener('click', () => { void onAuthAction('signOut'); });
  parts.push(settings, out, status);
  root.append(...parts);

  outcome.addEventListener('click', event => {
   const action = event.target.closest?.('button[data-auth-action]')?.dataset.authAction;
   if (action) { event.preventDefault(); void onAuthAction(action); }
  });

  function syncOutcome() {
   const current = authState();
   const view = describeAuthOutcome(current, language, account);
   const busy = current.busy === 'verificationSend' || current.busy === 'verificationCheck' || current.busy === 'capability';
   const resendCooling = view?.kind === 'unverified' && Array.isArray(view.actions) && !view.actions.includes('resendVerification');
   if (resend) resend.disabled = busy || resendCooling;
   if (check) check.disabled = busy;
   out.disabled = busy;
   identity.textContent = shownName ? `${t.signedInAs}: ${shownName}` : '';
   if (!view) {
    outcome.hidden = true; outcome.replaceChildren();
    status.textContent = '';
    return;
   }
   // M52-14: the verification box already states the required step and offers
   // resend/check. Do not repeat the same verification error in a second block;
   // show the specific action message visibly inside the verification box (M52-03)
   // and keep the outcome only for a distinct notice (created/sent/failure).
   const hasActionMessage = Boolean(current.actionMessage);
   const actionText = hasActionMessage ? (view.statusText ?? '') : '';
   const showActionFeedback = view.kind === 'unverified' && Boolean(actionText);
   if (verifyFeedback) {
    verifyFeedback.hidden = !showActionFeedback;
    verifyFeedback.textContent = showActionFeedback ? actionText : '';
    if (showActionFeedback) verifyFeedback.dataset.tone = view.tone ?? 'info';
    else verifyFeedback.removeAttribute('data-tone');
   }
   const showBlock = view.kind === 'unverified'
    ? (hasActionMessage ? !showActionFeedback : Boolean(current.notice))
    : true;
   outcome.hidden = !showBlock;
   outcome.dataset.tone = view.tone;
   outcome.replaceChildren();
   if (showBlock) {
    if (view.title) outcome.append(element('strong', {text: view.title}));
    if (view.body) outcome.append(element('p', {dir: 'auto', text: view.body}));
    const actions = (view.actions ?? []).filter(action => action !== 'signOut' && action !== 'resendVerification' && action !== 'checkVerification');
    if (actions.length) {
     const row = element('div', {class: 'bx-auth-outcome-actions'});
     for (const action of actions) {
      const button = element('button', {
       type: 'button',
       class: action === 'dismiss' ? 'bx-auth-text' : 'bx-auth-secondary',
       'data-auth-action': action,
       disabled: busy,
       text: actionLabel(language, action)
      });
      row.append(button);
     }
     outcome.append(row);
    }
   }
   // Keep the status text for the live-region and test contract without
   // drawing a duplicate line under the visible outcome or verification box.
   status.textContent = view.statusText ?? '';
   status.classList.add('bx-auth-status-sr');
  }
  const unsubscribe = subscribeAuthStatus(() => { if (root.contains(status)) syncOutcome(); });
  syncOutcome();
  return unsubscribe;
 }

 // ---------- Signed out ----------
 if (signInDisabled()) {
  // Sign-in is off for this whole version, so no form is offered.
  root.append(status);
  say(t.configuration);
  return () => {};
 }
 const tabs = element('div', {class: 'bx-auth-tabs', role: 'group', 'aria-label': t.modeLabel});
 const tabSignIn = element('button', {type: 'button', 'data-mode': 'signIn', text: t.signInTab});
 const tabCreate = element('button', {type: 'button', 'data-mode': 'create', text: t.createTab});
 tabs.append(tabSignIn, tabCreate);
 const body = element('div', {class: 'bx-auth-body'});
 const google = setGoogleButtonContent(element('button', {type: 'button', class: 'bx-auth-primary'}), t.google);
 const keep = element('input', {type: 'checkbox', id: `${id}-keep`, checked: keepSignedIn()});
 keep.addEventListener('change', () => setKeepSignedIn(keep.checked));
 const keepLabel = element('label', {class: 'sign-in-keep', for: `${id}-keep`}, keep, element('span', {text: t.keep}), element('small', {text: t.keepNote}));
 // Follow-up actions for a message (for example "Sign in" after a duplicate
 // address) sit beside the live region, not inside it, so they are not re-read.
 const after = element('div', {class: 'bx-auth-after'});
 root.append(identity, tabs, body, status, after);

 function showUnavailable(announce = true) {
  google.hidden = true;
  // "or use your email" only makes sense under a visible Google button.
  for (const divider of body.querySelectorAll('.bx-auth-or')) divider.hidden = true;
  if (!body.querySelector('.bx-auth-host-note')) {
   const note = element('p', {class: 'bx-auth-host-note', dir: 'auto', text: t.hostNote});
   google.after(note);
  }
  if (announce) say(signInFailureMessage({code: 'auth/unauthorized-domain'}, language), {tone: 'error'});
  // Only a same-environment stable recovery URL is offered; staging and
  // preview hosts never send a student to production to finish sign-in.
  const recovery = hostNotice?.recoveryUrl;
  if (!recovery || !hostNotice?.action) return;
  if (root.querySelector('.bx-auth-main-site')) return;
  let target;
  try { target = new URL(recovery); if (target.protocol !== 'https:') return; } catch { return; }
  const link = element('a', {class: 'primary-link bx-auth-main-site', href: target.href + (location.hash.startsWith('#dashboard') ? location.hash : ''), text: hostNotice.action});
  if (location.origin !== link.origin) status.after(link);
 }

 function showRetry(label = t.retryAction) {
  const retry = element('button', {type: 'button', class: 'bx-auth-text', 'data-action': 'retry', text: label});
  retry.addEventListener('click', () => { after.replaceChildren(); say(''); retryForm?.(); });
  after.replaceChildren(retry);
 }
 let retryForm = null;

 google.addEventListener('click', async () => {
  google.disabled = true; memory.redirectIssue = null; say(t.googleBusy);
  try {
   setKeepSignedIn(keep.checked);
   const mode = await withTimeout(signIn(), AUTH_ACTION_TIMEOUT_MS);
   say('');
   // A redirect leaves the page; onAuthChange restores the account on return.
   if (mode === 'redirect') return;
   onIdentity();
  } catch (error) {
   if (error?.code === 'auth/unauthorized-domain') { showUnavailable(); dialog?.querySelector('.bx-auth-browse')?.focus(); }
   else if (error?.code === 'auth/account-exists-with-different-credential' && error.linkEmail) {
    memory.mode = 'signIn'; memory.email = error.linkEmail; render({focus: 'password'});
   } else {
    const quiet = ['auth/operation-in-progress', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error?.code);
    say(signInFailureMessage(error, language), {tone: quiet ? 'info' : 'error'});
    if (error?.message !== 'Firebase sign-in is not configured' && !quiet) onError('account_action', error);
   }
  } finally { google.disabled = false; }
 });

 function setMode(mode, {focus} = {}) { memory.mode = mode; memory.redirectIssue = null; after.replaceChildren(); say(''); retryForm = null; render({focus}); }
 tabSignIn.addEventListener('click', () => setMode('signIn'));
 tabCreate.addEventListener('click', () => setMode('create'));

 function legalNote() {
  const legal = legalLinkCopy[language] ?? legalLinkCopy.en;
  const draft = isLegalTextApproved() ? '' : ` (${legal.draft})`;
  const links = ['privacy', 'terms'].map(page => {
   const link = element('a', {href: legalRoutes[page], text: legal[page] + draft});
   // The page opens behind the dialog, so the dialog steps aside.
   link.addEventListener('click', () => { if (dialog?.open) dialog.close(); });
   return element('li', {}, link);
  });
  return element('div', {class: 'bx-auth-legal'}, element('p', {id: `${id}-legal`, text: legal.before}), element('ul', {'aria-labelledby': `${id}-legal`}, ...links));
 }

 const isCurrentMount = () => root.dataset.accountPanelMount === String(mountId);

 async function render({focus} = {}) {
  // A stale mount must never bump renderSequence and cancel the live panel.
  if (!isCurrentMount()) return;
  const token = ++renderSequence;
  const mode = memory.mode;
  tabs.hidden = mode === 'reset';
  for (const tab of [tabSignIn, tabCreate]) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
  const pending = mode === 'signIn' ? await accountAction('pendingLink').catch(() => null) : null;
  // A newer render or a newer mount wins. Without this check a slow pendingLink
  // answer could replace the form the student is already typing into.
  if (token !== renderSequence || root.dataset.accountPanelMount !== String(mountId)) return;
  if (!root.isConnected && !root.querySelector('.bx-auth-body')) return;
  body.replaceChildren();
  const heading = element('h3', {id: `${id}-title`, tabindex: '-1', text: mode === 'create' ? t.createTitle : mode === 'reset' ? t.resetTitle : t.signInTitle});
  const form = element('form', {class: 'bx-auth-form', novalidate: true, 'aria-labelledby': `${id}-title`, 'data-mode': mode});
  // The reset form already has an introduction. Do not duplicate it.
  const emailHintText = mode === 'signIn' ? t.emailHintSignIn : mode === 'create' ? t.emailHintCreate : '';
  const emailHint = emailHintText ? element('p', {id: `${id}-email-hint`, class: 'bx-auth-hint', text: emailHintText}) : null;
  const email = element('input', {id: `${id}-email`, name: 'email', type: 'email', autocomplete: 'username', inputmode: 'email', dir: 'ltr', autocapitalize: 'off', spellcheck: 'false', required: true, value: memory.email, 'aria-describedby': [emailHint?.id, `${id}-email-error`].filter(Boolean).join(' ')});
  const emailError = fieldError(`${id}-email-error`);
  email.addEventListener('input', () => { memory.email = email.value; setFieldError(email, emailError, null); });
  const emailRow = [element('label', {for: `${id}-email`, text: t.email}), email, emailHint, emailError].filter(Boolean);

  if (mode === 'reset') {
   const submit = element('button', {type: 'submit', class: 'bx-auth-submit', text: t.resetSubmit});
   const back = element('button', {type: 'button', class: 'bx-auth-text', text: t.back});
   back.addEventListener('click', () => setMode('signIn', {focus: 'email'}));
   form.append(element('p', {dir: 'auto', text: t.resetIntro}), ...emailRow, status, submit);
   retryForm = () => { if (form.isConnected) form.requestSubmit(); };
   form.addEventListener('submit', async event => {
    event.preventDefault();
    const problem = emailProblem(email.value);
    if (problem) { setFieldError(email, emailError, t[problem]); email.focus(); return; }
    after.replaceChildren();
    submit.disabled = true; form.setAttribute('aria-busy', 'true'); say(t.sending);
    try {
     await withTimeout(accountAction('resetPassword', {email: email.value}), AUTH_ACTION_TIMEOUT_MS);
     say(t.resetSent, {tone: 'success'});
    } catch (error) {
     const key = emailAuthProblem(error);
     // An unknown address is not revealed: it reads exactly like success.
     say(key === 'wrongCredentials' ? t.resetSent : (t[key] ?? t.retry), {tone: key === 'wrongCredentials' ? 'success' : 'error'});
     if (!['wrongCredentials', 'timeout', 'tooMany', 'emailInFlight', 'operationInProgress', 'emailOriginNotAuthorized'].includes(key)) onError('password_reset', error);
     if (['network', 'timeout', 'retry'].includes(key)) showRetry();
    } finally {
     if (form.isConnected) { submit.disabled = false; form.removeAttribute('aria-busy'); }
    }
   });
   body.append(heading, form, back);
   if (focus === 'email') email.focus();
   return;
  }

  const creating = mode === 'create';
  const parts = [heading];
  if (pending) {
   const cancel = element('button', {type: 'button', class: 'bx-auth-text', text: t.linkCancel});
   cancel.addEventListener('click', async () => { await accountAction('cancelLink').catch(() => {}); render({focus: 'email'}); });
   parts.push(element('div', {class: 'bx-auth-link-note', role: 'note'}, element('strong', {text: t.linkTitle}), element('p', {dir: 'auto', text: t.linkBody(pending.email)}), cancel));
   memory.email = pending.email; email.value = pending.email;
  }
  parts.push(google, element('p', {class: 'bx-auth-or', text: t.or}));

  const names = creating ? ['givenName', 'familyName'].map(key => element('input', {id: `${id}-${key}`, name: key, dir: 'auto', maxlength: '120', autocomplete: key === 'givenName' ? 'given-name' : 'family-name'})) : [];
  const passwordError = fieldError(`${id}-password-error`);
  const hint = creating ? element('p', {id: `${id}-password-hint`, class: 'bx-auth-hint', text: t.passwordHint}) : null;
  const password = passwordField({id: `${id}-password`, label: creating ? t.newPassword : t.password, autocomplete: creating ? 'new-password' : 'current-password', t, describedBy: [hint && hint.id, passwordError.id].filter(Boolean).join(' ')});
  password.input.addEventListener('input', () => setFieldError(password.input, passwordError, null));
  const submit = element('button', {type: 'submit', class: 'bx-auth-submit', text: creating ? t.createSubmit : t.signInSubmit});
  // M52-08: email and password are the required steps and come first. The
  // optional name group follows them, so it never pushes the required fields
  // below the phone fold or changes focus order ahead of them.
  const optionalNames = creating
   ? element('fieldset', {class: 'bx-auth-optional'},
     element('legend', {text: t.optional}),
     element('label', {for: names[0].id, text: t.givenName}), names[0],
     element('label', {for: names[1].id, text: t.familyName}), names[1],
     element('p', {class: 'bx-auth-hint', text: t.optionalNote}))
   : null;
  form.append(...[...emailRow, password.label, password.wrap, hint, passwordError, optionalNames, keepLabel, status, submit].filter(Boolean));
  parts.push(form);
  if (!creating) {
   const forgot = element('button', {type: 'button', class: 'bx-auth-text', 'data-action': 'forgot', text: t.forgot});
   forgot.addEventListener('click', () => setMode('reset', {focus: 'email'}));
   parts.push(forgot);
  } else {
   const access = element('p', {class: 'bx-auth-hint', text: betaText(language, 'registration') ?? t.access});
   // Only the server knows whether registration is open; until it answers, the
   // form keeps the invitation-only wording.
   void learnEnrollmentMode().then(() => { if (access.isConnected) access.textContent = betaText(language, 'registration') ?? t.access; });
   parts.push(access, legalNote());
  }
  body.append(...parts);
  if (!hostNotice.available) showUnavailable(false);
  else if (memory.redirectIssue && memory.redirectIssue !== 'link' && mode !== 'reset') {
   // Keep a redirect sign-in error visible across panel remounts and language
   // switches until the student starts a new attempt (A49-03).
   if (memory.redirectIssue === 'auth/unauthorized-domain') showUnavailable(false);
   say(signInFailureMessage({code: memory.redirectIssue}, language), {tone: 'error'});
  }

  retryForm = () => { if (form.isConnected) form.requestSubmit(); };
  form.addEventListener('submit', async event => {
   event.preventDefault();
   const emailIssue = emailProblem(email.value);
   const passwordIssue = passwordProblem(password.input.value, {creating});
   setFieldError(email, emailError, emailIssue ? t[emailIssue] : null);
   setFieldError(password.input, passwordError, passwordIssue ? t[passwordIssue] : null);
   after.replaceChildren();
   if (emailIssue || passwordIssue) { say(t.fixFields, {tone: 'error'}); (emailIssue ? email : password.input).focus(); return; }
   for (const control of [submit, google, tabSignIn, tabCreate]) control.disabled = true;
   memory.redirectIssue = null;
   form.setAttribute('aria-busy', 'true');
   say(creating ? t.creating : t.signingIn);
   try {
    setKeepSignedIn(keep.checked);
    if (creating) {
     const registration = accountAction('create', {email: email.value, password: password.input.value, givenName: names[0].value, familyName: names[1].value});
     try {
      const result = await withTimeout(registration, AUTH_ACTION_TIMEOUT_MS);
      applyCreateOutcome(result, email.value);
      memory.email = ''; memory.mode = 'signIn';
      onIdentity();
     } catch (error) {
      if (error?.code === 'timeout') {
       // Firebase has no cancel. If the account is created after the visible
       // timeout, report the real outcome instead of losing it.
       registration.then(result => {
        if (!result?.account?.uid) return;
        applyCreateOutcome(result, email.value);
        document.dispatchEvent(new Event('bursyar:account-updated'));
       }, () => {});
      }
      throw error;
     }
    } else {
     const result = await withTimeout(accountAction('signIn', {email: email.value, password: password.input.value}), AUTH_ACTION_TIMEOUT_MS);
     // Signing in and linking Google are two results. A refused or interrupted
     // link keeps the password sign-in and reports the link problem separately
     // instead of showing "Sign-in successful" as if Google had linked (A49-12).
     setAuthNotice({
      kind: result?.linkProblem ? 'linkedFailed' : (result?.linked ? 'linked' : 'signedIn'),
      ...(result?.linkProblem ? {reason: result.linkProblem, linkRetryable: result.linkRetryable === true} : {}),
      uid: result?.account?.uid,
      email: result?.account?.email || email.value
     });
     memory.email = ''; memory.mode = 'signIn'; memory.redirectIssue = null;
     onIdentity();
    }
   } catch (error) {
    const key = emailAuthProblem(error);
    say(t[key] ?? t.retry);
    markStatusError();
    if (key === 'emailInUse') {
     const instead = element('button', {type: 'button', class: 'bx-auth-text', 'data-action': 'sign-in-instead', text: t.signInTab});
     instead.addEventListener('click', () => { after.replaceChildren(); say(''); setMode('signIn', {focus: 'password'}); });
     after.replaceChildren(instead);
    } else if (['network', 'timeout', 'retry'].includes(key)) showRetry();
    if (key === 'wrongCredentials' || key === 'emailInvalid') { password.input.value = ''; password.input.focus(); }
    if (!['wrongCredentials', 'emailInUse', 'emailInvalid', 'weakPassword', 'tooMany', 'network', 'timeout', 'operationInProgress', 'emailInFlight', 'emailOriginNotAuthorized'].includes(key)) onError(creating ? 'account_create' : 'email_sign_in', error);
   } finally {
    if (form.isConnected) {
     for (const control of [submit, google, tabSignIn, tabCreate]) control.disabled = false;
     form.removeAttribute('aria-busy');
    }
   }
  });
  if (focus === 'email') email.focus();
  if (focus === 'password' || (pending && !creating)) password.input.focus();
  if (pending && !creating && dialog) {
   // If the dialog opens after this render, its first-control focus must not
   // replace the collision password prompt.
   const focusPassword = () => {
    if (!dialog.open) { requestAnimationFrame(focusPassword); return; }
    requestAnimationFrame(() => { if (dialog.open) password.input.focus(); });
   };
   requestAnimationFrame(focusPassword);
  }
 }

 async function firstRender() {
  // Let synchronous startup remounts settle, then wait for the initial Firebase
  // auth event and the panel rebuild it causes. Taking the one-shot redirect
  // issue before that rebuild let the first panel swallow the error (A49-02/03).
  await Promise.resolve();
  if (!isCurrentMount()) return;
  await Promise.race([
   accountAction('waitForFirstAuthEvent').catch(() => null),
   new Promise(resolve => setTimeout(resolve, 5000))
  ]);
  if (!isCurrentMount()) return;
  const issue = await accountAction('takeRedirectIssue').catch(() => null);
  if (issue) {
   const account = root.closest('details');
   // Any redirect error must be visible after returning from Google, so open
   // the account dialog for every issue, not only for account linking (C50-01).
   if (dialog && !dialog.open && account && !account.open) account.open = true;
   if (issue === 'link') {
    memory.mode = 'signIn';
   } else {
    // Keep non-link redirect errors in the panel memory too, so a language
    // switch or another remount shows the same message instead of losing it.
    memory.redirectIssue = issue;
   }
  }
  if (!isCurrentMount()) return;
  // Do not rebuild a form the student has already started to fill in (C50-02).
  if (!issue && [...body.querySelectorAll('.bx-auth-form input:not([type="checkbox"])')].some(input => input.value)) return;
  await render({focus: issue === 'link' ? 'password' : undefined});
  if (issue === 'link' && dialog) {
   // Wait for the modal dialog to open, then take focus after the header's
   // initial focus lands, so the password prompt is the active control.
   const focusPassword = () => {
    if (!dialog.open) { requestAnimationFrame(focusPassword); return; }
    requestAnimationFrame(() => {
     if (dialog.open) root.querySelector('input[autocomplete="current-password"]')?.focus();
    });
   };
   requestAnimationFrame(focusPassword);
  } else if (issue === 'auth/unauthorized-domain') showUnavailable(true);
  else if (issue && issue !== 'link') say(signInFailureMessage({code: issue}, language), {tone: 'error'});
 }
 void firstRender();
 return () => {};
}
