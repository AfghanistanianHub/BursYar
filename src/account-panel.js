// The account dialog's contents: Google and email sign-in, account creation,
// password recovery, Google linking and, once signed in, verification and
// sign-out. A Firebase account alone never unlocks a private feature; the
// server decides enrolment on every request (engine/auth.js).
//
// Everything here is rebuilt by main.js on every auth change or language
// switch, so the little state that must survive a rebuild (the chosen mode,
// the typed email address and a one-time confirmation) lives in this module.
// A password is never kept outside its input.
import {signIn,signOut,keepSignedIn,setKeepSignedIn,accountAction} from './auth.js';
import {signInFailureMessage} from './auth-feedback.js';
import {authText} from './auth-copy.js';
import {emailProblem,passwordProblem,emailAuthProblem} from './auth-email.js';

const memory = {mode: 'signIn', email: '', flash: null};
let sequence = 0;

export function resetAccountPanelMemory() { memory.mode = 'signIn'; memory.email = ''; memory.flash = null; }

function element(tag, props = {}, ...children) {
 const node = document.createElement(tag);
 for (const [key, value] of Object.entries(props)) {
  if (value === undefined || value === null || value === false) continue;
  if (key === 'class') node.className = value;
  else if (key === 'text') node.textContent = value;
  else if (key in node && typeof value !== 'string') node[key] = value;
  else node.setAttribute(key, value === true ? '' : value);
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
 *   onError(stage, error) for logging.
 */
export function mountAccountPanel(root, {language = 'en', signedIn = false, account = null, displayName = '', hostNotice, dialog, onIdentity = () => {}, onAccountChanged = () => {}, onError = () => {}}) {
 const t = authText(language);
 const id = `bx-auth-${++sequence}`;
 const status = element('p', {role: 'status', 'aria-live': 'polite'});
 const identity = element('p', {class: 'bx-account-identity', dir: 'auto'});
 root.replaceChildren();

 function say(message) { status.textContent = message ?? ''; }
 // A confirmation belongs to the signed-in view it describes. Firebase may
 // report the new session just after the action resolves, so a signed-out
 // redraw in between must not use it up.
 function takeFlash() {
  if (!memory.flash || !signedIn) return '';
  const message = memory.flash; memory.flash = null;
  return t[message] ?? '';
 }

 if (signedIn) {
  const name = account?.displayName || displayName || account?.email || '';
  identity.textContent = name ? `${t.signedInAs}: ${name}` : '';
  const parts = [identity];
  if (account?.usesPassword && !account.emailVerified) {
   const resend = element('button', {type: 'button', class: 'bx-auth-secondary', 'data-action': 'resend-verification', text: t.resend});
   const check = element('button', {type: 'button', class: 'bx-auth-secondary', 'data-action': 'check-verification', text: t.checkVerified});
   const box = element('div', {class: 'bx-auth-verify', role: 'group', 'aria-labelledby': `${id}-verify`},
    element('strong', {id: `${id}-verify`, text: t.unverified}),
    element('p', {dir: 'auto', text: t.verifyBody(account.email)}),
    resend, check);
   resend.addEventListener('click', async () => {
    resend.disabled = true; say(t.sending);
    try { await accountAction('sendVerification'); say(t.verifySent); }
    catch (error) { say(t[emailAuthProblem(error)] ?? t.retry); onError('verification_send', error); }
    finally { resend.disabled = false; }
   });
   check.addEventListener('click', async () => {
    check.disabled = true; say(t.sending);
    try {
     const next = await accountAction('refreshVerification');
     if (next?.emailVerified) {
      // Verification changes what the server allows this account to do, so
      // every private panel reloads as for a new identity (nothing could be
      // drafted in them before, so nothing is lost).
      memory.flash = 'nowVerified'; onIdentity();
     }
     else say(t.stillUnverified);
    } catch (error) { say(t[emailAuthProblem(error)] ?? t.retry); onError('verification_refresh', error); }
    finally { check.disabled = false; }
   });
   parts.push(box);
  } else if (account?.usesPassword) {
   parts.push(element('p', {class: 'bx-auth-badge', text: t.verified}));
  }
  const settings = element('a', {class: 'bx-auth-settings', href: '#dashboard/account', text: t.settings});
  // Leave whichever menu holds these controls (the site dialog or the
  // dashboard's account menu) so the settings page is not covered.
  settings.addEventListener('click', () => { if (dialog?.open) dialog.close(); root.closest('details')?.removeAttribute('open'); });
  const out = element('button', {type: 'button', class: 'bx-auth-primary', text: t.signOut});
  out.addEventListener('click', async () => {
   out.disabled = true; say('');
   try { await signOut(); resetAccountPanelMemory(); onIdentity(); }
   catch (error) { say(t.retry); onError('account_action', error); }
   finally { out.disabled = false; }
  });
  parts.push(settings, out, status);
  root.append(...parts);
  say(takeFlash());
  return;
 }

 // ---------- Signed out ----------
 const tabs = element('div', {class: 'bx-auth-tabs', role: 'group', 'aria-label': t.modeLabel});
 const tabSignIn = element('button', {type: 'button', 'data-mode': 'signIn', text: t.signInTab});
 const tabCreate = element('button', {type: 'button', 'data-mode': 'create', text: t.createTab});
 tabs.append(tabSignIn, tabCreate);
 const body = element('div', {class: 'bx-auth-body'});
 const google = element('button', {type: 'button', class: 'bx-auth-primary', text: t.google});
 const keep = element('input', {type: 'checkbox', id: `${id}-keep`, checked: keepSignedIn()});
 keep.addEventListener('change', () => setKeepSignedIn(keep.checked));
 const keepLabel = element('label', {class: 'sign-in-keep', for: `${id}-keep`}, keep, element('span', {text: t.keep}), element('small', {text: t.keepNote}));
 // Follow-up actions for a message (for example "Sign in" after a duplicate
 // address) sit beside the live region, not inside it, so they are not re-read.
 const after = element('div', {class: 'bx-auth-after'});
 root.append(identity, tabs, body, status, after);

 function showUnavailable() {
  google.hidden = true;
  say(signInFailureMessage({code: 'auth/unauthorized-domain'}, language));
  if (root.querySelector('.bx-auth-main-site')) return;
  const link = element('a', {class: 'primary-link bx-auth-main-site', href: hostNotice.productionUrl + (location.hash.startsWith('#dashboard') ? location.hash : ''), text: hostNotice.action});
  if (location.origin !== link.origin) status.after(link);
 }

 google.addEventListener('click', async () => {
  google.disabled = true; say(t.googleBusy);
  try {
   setKeepSignedIn(keep.checked);
   await signIn();
   say('');
   onIdentity();
  } catch (error) {
   if (error?.code === 'auth/unauthorized-domain') { showUnavailable(); dialog?.querySelector('.bx-auth-browse')?.focus(); }
   else if (error?.code === 'auth/account-exists-with-different-credential' && error.linkEmail) {
    memory.mode = 'signIn'; memory.email = error.linkEmail; render({focus: 'password'});
   } else {
    say(signInFailureMessage(error, language));
    if (error?.message !== 'Firebase sign-in is not configured') onError('account_action', error);
   }
  } finally { google.disabled = false; }
 });

 function setMode(mode, {focus} = {}) { memory.mode = mode; after.replaceChildren(); render({focus}); }
 tabSignIn.addEventListener('click', () => setMode('signIn'));
 tabCreate.addEventListener('click', () => setMode('create'));

 async function render({focus} = {}) {
  const mode = memory.mode;
  tabs.hidden = mode === 'reset';
  for (const tab of [tabSignIn, tabCreate]) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
  const pending = mode === 'signIn' ? await accountAction('pendingLink').catch(() => null) : null;
  body.replaceChildren();
  const heading = element('h3', {id: `${id}-title`, tabindex: '-1', text: mode === 'create' ? t.createTitle : mode === 'reset' ? t.resetTitle : t.signInTitle});
  const form = element('form', {class: 'bx-auth-form', novalidate: true, 'aria-labelledby': `${id}-title`, 'data-mode': mode});
  const email = element('input', {id: `${id}-email`, name: 'email', type: 'email', autocomplete: 'username', inputmode: 'email', dir: 'ltr', autocapitalize: 'off', spellcheck: 'false', required: true, value: memory.email, 'aria-describedby': `${id}-email-error`});
  const emailError = fieldError(`${id}-email-error`);
  email.addEventListener('input', () => { memory.email = email.value; setFieldError(email, emailError, null); });
  const emailRow = [element('label', {for: `${id}-email`, text: t.email}), email, emailError];

  if (mode === 'reset') {
   const submit = element('button', {type: 'submit', class: 'bx-auth-submit', text: t.resetSubmit});
   const back = element('button', {type: 'button', class: 'bx-auth-text', text: t.back});
   back.addEventListener('click', () => setMode('signIn', {focus: 'email'}));
   form.append(element('p', {text: t.resetIntro}), ...emailRow, submit);
   form.addEventListener('submit', async event => {
    event.preventDefault();
    const problem = emailProblem(email.value);
    if (problem) { setFieldError(email, emailError, t[problem]); email.focus(); return; }
    submit.disabled = true; form.setAttribute('aria-busy', 'true'); say(t.sending);
    try { await accountAction('resetPassword', {email: email.value}); say(t.resetSent); }
    catch (error) {
     const key = emailAuthProblem(error);
     // An unknown address is not revealed: it reads exactly like success.
     say(key === 'wrongCredentials' ? t.resetSent : (t[key] ?? t.retry));
     if (key !== 'wrongCredentials') onError('password_reset', error);
    } finally { submit.disabled = false; form.removeAttribute('aria-busy'); }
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
  if (creating) {
   form.append(element('fieldset', {class: 'bx-auth-optional'},
    element('legend', {text: t.optional}),
    element('label', {for: names[0].id, text: t.givenName}), names[0],
    element('label', {for: names[1].id, text: t.familyName}), names[1],
    element('p', {class: 'bx-auth-hint', text: t.optionalNote})));
  }
  const passwordError = fieldError(`${id}-password-error`);
  const hint = creating ? element('p', {id: `${id}-password-hint`, class: 'bx-auth-hint', text: t.passwordHint}) : null;
  const password = passwordField({id: `${id}-password`, label: creating ? t.newPassword : t.password, autocomplete: creating ? 'new-password' : 'current-password', t, describedBy: [hint && hint.id, passwordError.id].filter(Boolean).join(' ')});
  password.input.addEventListener('input', () => setFieldError(password.input, passwordError, null));
  const submit = element('button', {type: 'submit', class: 'bx-auth-submit', text: creating ? t.createSubmit : t.signInSubmit});
  form.append(...[...emailRow, password.label, password.wrap, hint, passwordError, keepLabel, submit].filter(Boolean));
  parts.push(form);
  if (!creating) {
   const forgot = element('button', {type: 'button', class: 'bx-auth-text', 'data-action': 'forgot', text: t.forgot});
   forgot.addEventListener('click', () => setMode('reset', {focus: 'email'}));
   parts.push(forgot);
  } else parts.push(element('p', {class: 'bx-auth-hint', text: t.access}));
  body.append(...parts);
  if (!hostNotice.available) showUnavailable();

  form.addEventListener('submit', async event => {
   event.preventDefault();
   const emailIssue = emailProblem(email.value);
   const passwordIssue = passwordProblem(password.input.value, {creating});
   setFieldError(email, emailError, emailIssue ? t[emailIssue] : null);
   setFieldError(password.input, passwordError, passwordIssue ? t[passwordIssue] : null);
   after.replaceChildren();
   if (emailIssue || passwordIssue) { say(t.fixFields); (emailIssue ? email : password.input).focus(); return; }
   for (const control of [submit, google, tabSignIn, tabCreate]) control.disabled = true;
   form.setAttribute('aria-busy', 'true');
   say(creating ? t.creating : t.signingIn);
   try {
    setKeepSignedIn(keep.checked);
    if (creating) {
     const result = await accountAction('create', {email: email.value, password: password.input.value, givenName: names[0].value, familyName: names[1].value});
     memory.flash = result.verificationSent ? 'created' : null;
    } else {
     const result = await accountAction('signIn', {email: email.value, password: password.input.value});
     memory.flash = result.linked ? 'linked' : null;
    }
    memory.email = ''; memory.mode = 'signIn';
    onIdentity();
   } catch (error) {
    const key = emailAuthProblem(error);
    say(t[key] ?? t.retry);
    if (key === 'emailInUse') {
     const instead = element('button', {type: 'button', class: 'bx-auth-text', 'data-action': 'sign-in-instead', text: t.signInTab});
     instead.addEventListener('click', () => { after.replaceChildren(); say(''); setMode('signIn', {focus: 'password'}); });
     after.replaceChildren(instead);
    }
    if (key === 'wrongCredentials' || key === 'emailInvalid') { password.input.value = ''; password.input.focus(); }
    if (!['wrongCredentials', 'emailInUse', 'emailInvalid', 'weakPassword', 'tooMany', 'network'].includes(key)) onError(creating ? 'account_create' : 'email_sign_in', error);
   } finally {
    for (const control of [submit, google, tabSignIn, tabCreate]) control.disabled = false;
    form.removeAttribute('aria-busy');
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
  const issue = await accountAction('takeRedirectIssue').catch(() => null);
  if (issue) {
   const account = root.closest('details');
   if (dialog && !dialog.open && account && !account.open) account.open = true;
  }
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
  } else if (issue) say(signInFailureMessage({code: issue}, language));
 }
 void firstRender();
}
