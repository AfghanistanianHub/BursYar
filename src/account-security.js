// Account settings → Sign-in and security. Shows how the student signs in,
// lets a password account verify its address, link Google or change its
// password, and signs out. It reads only the student's own Firebase account;
// enrolment and every private route are still decided by the server.
import {currentAccount, accountAction, signOut} from './auth.js';
import {authText} from './auth-copy.js';
import {emailAuthProblem} from './auth-email.js';
import {AUTH_ACTION_TIMEOUT_MS, setAuthNotice, withTimeout} from './auth-status.js';

function make(tag, props = {}, ...children) {
 const node = document.createElement(tag);
 for (const [key, value] of Object.entries(props)) {
  if (value === undefined || value === null || value === false) continue;
  if (key === 'class') node.className = value;
  else if (key === 'text') node.textContent = value;
  else node.setAttribute(key, value === true ? '' : value);
 }
 node.append(...children.filter(Boolean));
 return node;
}

// The header's account dialog listens for this to redraw the same account.
const announce = () => document.dispatchEvent(new Event('bursyar:account-updated'));
export async function mountAccountSecurity(root, {language = 'en', onChange = announce} = {}) {
 const t = authText(language);
 const section = make('section', {class: 'dashboard-privacy dashboard-security', 'aria-labelledby': 'account-security-title'});
 const status = make('p', {class: 'privacy-status', role: 'status'});
 root.replaceChildren(section);
 let account = null;
 try { account = await currentAccount(); } catch { account = null; }
 if (!root.isConnected || !root.contains(section)) return;
 const heading = make('h2', {id: 'account-security-title', text: t.securityTitle});
 if (!account) { section.append(heading, make('p', {text: t.retry})); return; }
 // A slow action may finish after the account changed or the panel unmounted.
 // Its outcome belongs only to the account that started it.
 const stillCurrent = async uid => {
  if (!root.isConnected || !root.contains(section)) return false;
  let now = null;
  try { now = await currentAccount(); } catch { return false; }
  return Boolean(now && now.uid === uid);
 };

 const row = (label, connected) => make('div', {}, make('dt', {text: label}), make('dd', {'data-connected': String(connected), text: connected ? t.connected : t.notConnected}));
 const methods = make('dl', {class: 'account-methods', 'aria-label': t.methods}, row(t.googleMethod, account.usesGoogle), row(t.passwordMethod, account.usesPassword));
 const nameForm = make('form', {class: 'account-name-form'});
 const nameInput = make('input', {id: 'account-display-name', name: 'displayName', dir: 'auto', maxlength: '120', autocomplete: 'name', value: account.displayName, 'data-account': 'display-name', 'aria-describedby': 'account-display-name-hint'});
 const nameSave = make('button', {type: 'submit', class: 'dashboard-action', 'data-account': 'save-display-name', text: t.saveDisplayName});
 nameForm.append(make('label', {for: 'account-display-name', text: t.displayName}), nameInput, make('p', {class: 'privacy-note', id: 'account-display-name-hint', text: t.displayNameHint}), nameSave);
 nameForm.addEventListener('submit', async event => {
  event.preventDefault();
  const uid = account.uid;
  nameSave.disabled = true; status.textContent = t.saving;
  try {
   const next = await withTimeout(accountAction('updateDisplayName', {displayName: nameInput.value}), AUTH_ACTION_TIMEOUT_MS);
   if (!(await stillCurrent(uid))) return;
   nameInput.value = next?.displayName ?? '';
   status.textContent = t.displayNameSaved;
   onChange();
  } catch (error) { if (await stillCurrent(uid)) status.textContent = t[emailAuthProblem(error)] ?? t.retry; }
  finally { nameSave.disabled = false; }
 });
 const parts = [heading, nameForm, make('h3', {text: t.methods}), methods];

 if (account.email) {
  const badge = account.usesPassword ? make('span', {class: 'account-verify-badge', 'data-verified': String(account.emailVerified), text: account.emailVerified ? t.verified : t.unverified}) : null;
  parts.push(make('p', {class: 'account-email'}, make('bdi', {dir: 'ltr', text: account.email}), badge ? ' ' : null, badge));
 }
 const actions = make('div', {class: 'privacy-actions'});
 const busy = (button, work) => async () => {
  button.disabled = true; status.textContent = t.sending;
  try { await work(); }
  catch (error) { status.textContent = t[emailAuthProblem(error)] ?? t.retry; }
  finally { button.disabled = false; }
 };
 if (account.usesPassword && !account.emailVerified) {
  parts.push(make('p', {dir: 'auto', text: t.verifyBody(account.email)}));
  const resend = make('button', {type: 'button', class: 'dashboard-action', 'data-account': 'resend-verification', text: t.resend});
  const check = make('button', {type: 'button', class: 'dashboard-action', 'data-account': 'check-verification', text: t.checkVerified});
  let resendTimer = null;
  resend.addEventListener('click', async () => {
   const uid = account.uid;
   resend.disabled = true; status.textContent = t.sending;
   let cooling = false;
   const holdResend = retryAfter => {
    if (!(Number.isFinite(retryAfter) && retryAfter > Date.now())) return;
    cooling = true;
    clearTimeout(resendTimer);
    resendTimer = setTimeout(() => {
     resendTimer = null;
     if (resend.isConnected) resend.disabled = false;
    }, Math.min(retryAfter - Date.now() + 10, 2_147_483_647));
   };
   try {
    const sent = await withTimeout(accountAction('sendVerification'), AUTH_ACTION_TIMEOUT_MS);
    if (!(await stillCurrent(uid))) return;
    status.textContent = t.verifySent;
    const sentRetryAfter = Number(sent?.retryAfter);
    setAuthNotice({kind: 'verificationSent', uid, email: account.email, ...(Number.isFinite(sentRetryAfter) ? {retryAfter: sentRetryAfter} : {})});
    holdResend(sentRetryAfter);
   } catch (error) {
    if (!(await stillCurrent(uid))) return;
    const key = emailAuthProblem(error);
    status.textContent = t[key] ?? t.retry;
    const retryAfter = Number(error?.retryAfter);
    setAuthNotice({kind: 'verificationSendFailed', uid, email: account.email, reason: key, ...(Number.isFinite(retryAfter) ? {retryAfter} : {})});
    holdResend(retryAfter);
   } finally { if (!cooling) resend.disabled = false; }
  });
  check.addEventListener('click', async () => {
   const uid = account.uid;
   check.disabled = true; status.textContent = t.sending;
   try {
    const next = await withTimeout(accountAction('refreshVerification'), AUTH_ACTION_TIMEOUT_MS);
    if (!(await stillCurrent(uid))) return;
    if (next?.emailVerified) {
     // A verified address changes what the server allows: reload private data.
     setAuthNotice({kind: 'emailVerified', uid, email: next.email || account.email});
     onChange();
     document.dispatchEvent(new Event('bursyar:account-verified'));
     await mountAccountSecurity(root, {language, onChange});
     const nextStatus = root.querySelector('.privacy-status');
     if (nextStatus) nextStatus.textContent = t.nowVerified;
    } else status.textContent = t.stillUnverified;
   } catch (error) { if (await stillCurrent(uid)) status.textContent = t[emailAuthProblem(error)] ?? t.retry; }
   finally { check.disabled = false; }
  });
  actions.append(resend, check);
 }
 if (account.usesPassword && !account.usesGoogle) {
  const link = make('button', {type: 'button', class: 'dashboard-action', 'data-account': 'link-google', text: t.linkGoogle});
  link.addEventListener('click', async () => {
   const uid = account.uid;
   link.disabled = true; status.textContent = t.linkingGoogle;
   try {
    const result = await withTimeout(accountAction('linkGoogle'), AUTH_ACTION_TIMEOUT_MS);
    if (result === 'redirect') return;
    if (!(await stillCurrent(uid))) return;
    onChange(); await mountAccountSecurity(root, {language, onChange});
    const nextStatus = root.querySelector('.privacy-status');
    if (nextStatus) nextStatus.textContent = t.linked;
   } catch (error) {
    if (await stillCurrent(uid)) status.textContent = t[emailAuthProblem(error)] ?? t.retry;
   } finally { link.disabled = false; }
  });
  actions.append(link);
 }
 if (account.usesPassword) {
  const change = make('button', {type: 'button', class: 'dashboard-action', 'data-account': 'change-password', text: t.changePassword});
  change.addEventListener('click', async () => {
   const uid = account.uid;
   change.disabled = true; status.textContent = t.sending;
   try {
    await withTimeout(accountAction('resetPassword', {email: account.email}), AUTH_ACTION_TIMEOUT_MS);
    if (await stillCurrent(uid)) status.textContent = t.passwordLinkSent(account.email);
   } catch (error) {
    if (await stillCurrent(uid)) status.textContent = t[emailAuthProblem(error)] ?? t.retry;
   } finally { change.disabled = false; }
  });
  actions.append(change);
 } else parts.push(make('p', {class: 'privacy-note', text: t.noPasswordNote}));
 const out = make('button', {type: 'button', class: 'dashboard-action', 'data-account': 'sign-out', text: t.signOut});
 out.addEventListener('click', busy(out, async () => { await withTimeout(signOut(), AUTH_ACTION_TIMEOUT_MS); status.textContent = ''; }));
 actions.append(out);
 parts.push(actions, status, make('p', {class: 'privacy-note', text: t.signOutNote}));
 section.append(...parts);
}
