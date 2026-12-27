// A Google credential kept in memory only after an account collision. The
// credential is never written to storage. It expires, and it is cleared by
// cancellation, sign-out, linking, or a sign-in for a different address so a
// later attempt can never link the wrong Google account.
export const PENDING_GOOGLE_LINK_TTL_MS = 10 * 60_000;

export function createPendingGoogleLinkStore({now = () => Date.now(), ttlMs = PENDING_GOOGLE_LINK_TTL_MS} = {}) {
 const lifetime = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : PENDING_GOOGLE_LINK_TTL_MS;
 let entry = null;
 const active = () => {
  if (!entry) return null;
  if (!Number.isFinite(entry.expiresAt) || entry.expiresAt <= now()) { entry = null; return null; }
  return entry;
 };
 return {
  set(email, credential) {
   const address = String(email ?? '').trim();
   if (!address || !credential) { entry = null; return; }
   entry = {email: address, credential, expiresAt: now() + lifetime};
  },
  peek() {
   const current = active();
   return current ? {email: current.email} : null;
  },
  // Firebase can fire onAuthStateChanged with the new UID before
  // signInWithEmailAndPassword resolves, and it always sends an initial
  // signed-out event at page load. Keep the pending credential through that
  // initial signed-out event while nobody was signed in before, keep it while
  // the matching-address password sign-in completes, and clear it only on a
  // genuine sign-out (someone was signed in before), cancellation,
  // expiration or when a different account appears.
  accountChanged(user, previousUid = null) {
   const current = active();
   if (!current) return;
   const uid = user?.uid ?? null;
   const previous = previousUid ?? null;
   if (!uid) { if (previous !== null) entry = null; return; }
   if (previous !== null && previous === uid) return;
   const email = String(user?.email ?? '').trim().toLowerCase();
   if (!email || email !== current.email.toLowerCase()) entry = null;
  },
  // Consume only for the same address. Any other address clears the pending
  // credential because this is an unrelated account change.
  consume(email) {
   const current = active();
   if (!current) return null;
   const wanted = String(email ?? '').trim().toLowerCase();
   if (!wanted || current.email.toLowerCase() !== wanted) { entry = null; return null; }
   entry = null;
   return current.credential;
  },
  clear() { entry = null; }
 };
}
