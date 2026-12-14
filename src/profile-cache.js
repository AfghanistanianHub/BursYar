// One page-level copy of the signed-in profile. The profile form owns editing
// and announces every load or save with `bursyar:profile`; the dashboard reads
// that announcement instead of holding a second, drifting copy or fetching the
// same private data again. Nothing is stored beyond this page.
let profile = null;
let state = 'idle'; // idle | loading | ready | unavailable | error
// Bumped on every identity change, so a request started for an earlier account
// can never write that account's profile into the next account's cache.
let generation = 0;
let failedAt = 0;
const RETRY_AFTER_MS = 15000;
const listeners = new Set();
const notify = () => {
 for (const listener of listeners) {
  try { listener(); } catch { /* a detached view must not break the cache */ }
 }
};

export function profileSnapshot() {
 return {profile, state};
}
export function rememberProfile(next) {
 profile = next && typeof next === 'object' ? next : {};
 state = 'ready';
 notify();
}
export function forgetProfile() {
 generation += 1;
 profile = null;
 state = 'idle';
 notify();
}
export function subscribeProfile(listener) {
 listeners.add(listener);
 return () => listeners.delete(listener);
}
// One shared load: concurrent views await the same request, and a signed-out or
// unavailable account is recorded as such rather than retried in a loop. A
// failed load is retried only when `retry` is passed (an explicit student
// action), so a subscriber that re-renders on failure cannot loop.
export function loadProfile(loader, {retry = false} = {}) {
 if (state === 'ready' || state === 'loading') return Promise.resolve(profile);
 // An account that is not enrolled stays so until the identity changes; a
 // transient error may be retried after a pause, never in a tight loop.
 if (!retry && (state === 'unavailable' || (state === 'error' && Date.now() - failedAt < RETRY_AFTER_MS))) return Promise.resolve(null);
 state = 'loading';
 const started = generation;
 return Promise.resolve()
  .then(loader)
  .then(data => {
   if (started !== generation) return null;
   profile = data && typeof data === 'object' ? data : {};
   state = 'ready';
   notify();
   return profile;
  })
  .catch(error => {
   if (started !== generation) return null;
   state = error?.code === 'accountNotEnrolled' ? 'unavailable' : 'error';
   failedAt = Date.now();
   notify();
   return null;
  });
}

// Registered once per page load. In a non-browser test environment there is no
// document, and importing this module must still be safe.
if (typeof document !== 'undefined') {
 document.addEventListener('bursyar:profile', event => rememberProfile(event.detail));
 document.addEventListener('bursyar:identity', () => forgetProfile());
}
