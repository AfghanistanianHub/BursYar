// One page-level copy of the signed-in profile. The profile form owns editing
// and announces every load or save with `bursyar:profile`; the dashboard reads
// that announcement instead of holding a second, drifting copy or fetching the
// same private data again. Nothing is stored beyond this page.
let profile = null;
let state = 'idle'; // idle | loading | ready | unavailable | error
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
 profile = null;
 state = 'idle';
 notify();
}
export function subscribeProfile(listener) {
 listeners.add(listener);
 return () => listeners.delete(listener);
}
// One shared load: concurrent views await the same request, and a signed-out or
// unavailable account is recorded as such rather than retried in a loop.
export function loadProfile(loader) {
 if (state === 'ready' || state === 'loading') return Promise.resolve(profile);
 state = 'loading';
 return Promise.resolve()
  .then(loader)
  .then(data => {
   profile = data && typeof data === 'object' ? data : {};
   state = 'ready';
   notify();
   return profile;
  })
  .catch(error => {
   state = error?.code === 'accountNotEnrolled' ? 'unavailable' : 'error';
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
