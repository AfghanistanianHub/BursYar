// Operation identity and account binding for asynchronous authentication work.
//
// Firebase calls have no AbortSignal: a timed-out sign-in or verification mail
// request can still settle later. One identity operation runs at a time, and a
// notice or capability answer belongs only to the account that produced it.
export function createOperationGate() {
 let active = null;
 return {
  get activeKind() { return active?.kind ?? null; },
  async run(kind, work) {
   if (active) throw Object.assign(Error('Another sign-in is still finishing'), {code: 'auth/operation-in-progress'});
   const token = {kind, id: Symbol('auth-operation')};
   active = token;
   try { return await work(); }
   finally { if (active === token) active = null; }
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
