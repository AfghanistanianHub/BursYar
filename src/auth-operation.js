// Operation identity and account binding for asynchronous authentication work.
//
// Firebase calls have no AbortSignal: a timed-out sign-in or verification mail
// request can still settle later. One identity operation runs at a time, and a
// notice or capability answer belongs only to the account that produced it.
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export function createOperationGate() {
 let active = null;
 return {
  get activeKind() { return active?.kind ?? null; },
  // Close a harmless abandoned popup (for example a forgotten Google window)
  // so the next identity action is not blocked by a window the student left
  // open. The cancelled operation still settles and releases its own token.
  cancelActive() {
   try { active?.cancel?.(); } catch { /* closing a stale popup must not throw */ }
  },
  async run(kind, work, {cancelKinds = [], cancelWaitMs = 4000, onCancel = null} = {}) {
   if (active) {
    // Email sign-in or registration may cancel an abandoned Google popup
    // before it starts. Any other overlap still fails closed.
    if (Array.isArray(cancelKinds) && cancelKinds.includes(active.kind) && typeof active.cancel === 'function') {
     try { active.cancel(); } catch { /* the popup was already closed */ }
     await Promise.race([active.finished, delay(Number.isFinite(cancelWaitMs) && cancelWaitMs > 0 ? cancelWaitMs : 4000)]);
    }
    if (active) throw Object.assign(Error('Another sign-in is still finishing'), {code: 'auth/operation-in-progress'});
   }
   let finish;
   const token = {
    kind,
    id: Symbol('auth-operation'),
    cancel: typeof onCancel === 'function' ? onCancel : null,
    finished: new Promise(resolve => { finish = resolve; })
   };
   active = token;
   try { return await work(); }
   finally {
    if (active === token) active = null;
    finish();
   }
  }
 };
}

// A notice without an account id is a general page outcome. A notice with an id
// never paints on a different account, signed-out state or partial account
// object after a switch or a late response.
export function noticeBelongsToAccount(notice, account) {
 if (!notice) return false;
 if (!notice.uid) return true;
 return Boolean(account && account.uid === notice.uid);
}

export function capabilityBelongsToAccount(capability, account) {
 // No server answer yet is normal (for example an unverified password account).
 if (!capability) return true;
 if (!capability.uid) return true;
 return Boolean(account && account.uid === capability.uid);
}
