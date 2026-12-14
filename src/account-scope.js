// One memoized account identity for device-scoped state. `onAuthChange` is the
// only dependency, so a build without Firebase settles to "signed out" instead
// of throwing, and a panel never waits on an identity that will not arrive.
import {onAuthChange} from './auth.js';

let ready = false;
let uid = null;
let started = false;
const waiting = new Set();
const listeners = new Set();

function apply(user) {
 const next = typeof user?.uid === 'string' && user.uid ? user.uid : null;
 if (ready && next === uid) return;
 ready = true;
 uid = next;
 for (const done of waiting) done(uid);
 waiting.clear();
 for (const listener of listeners) {
  try { listener(uid); } catch { /* a detached view must not break the scope */ }
 }
}

function start() {
 if (started) return;
 started = true;
 try {
  const subscription = onAuthChange(apply);
  // A rejected session is a signed-out browser, not a crash.
  if (subscription && typeof subscription.catch === 'function') subscription.catch(() => apply(null));
 } catch {
  apply(null);
 }
}

export function accountId() {
 return ready ? uid : null;
}

export function onAccountChange(listener) {
 if (typeof listener !== 'function') return () => {};
 listeners.add(listener);
 return () => listeners.delete(listener);
}

// Resolves once the first identity answer arrives. A provider that never calls
// back yields null after the budget so the interface degrades instead of
// hanging; a later answer still updates the scope.
export function awaitAccount(timeoutMs = 3000) {
 if (ready) return Promise.resolve(uid);
 start();
 return new Promise(resolve => {
  let timer;
  const done = value => {
   clearTimeout(timer);
   waiting.delete(done);
   resolve(value);
  };
  waiting.add(done);
  timer = setTimeout(() => { if (!ready) done(null); }, Number.isFinite(timeoutMs) ? timeoutMs : 3000);
 });
}
