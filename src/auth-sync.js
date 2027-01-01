// Cross-tab identity coordination for sign-out and account switches.
//
// Firebase attaches its own cross-tab listener to the persistence registered
// when Auth starts. \"Keep me signed in\" can change persistence afterwards, so
// this small BroadcastChannel/storage channel carries explicit identity
// changes to every tab of the origin. Messages contain only a type, a uid and
// a sender id; no credential, token or email is broadcast.
export const AUTH_SYNC_CHANNEL = 'bursyar-auth-sync';
export const AUTH_SYNC_KEY = 'bursyar:auth-sync:v1';

// A tab signs out on a remote sign-out only for the same account it shows.
// Independent (non-persisted) sessions in other tabs stay untouched.
export function remoteSignOutApplies(message, currentUid) {
 if (!message || message.type !== 'signout') return false;
 if (typeof currentUid !== 'string' || !currentUid) return false;
 return typeof message.uid === 'string' && message.uid === currentUid;
}

// When the shared persistent session changes account, a tab that shows a
// different account reloads so it starts from the newly persisted identity
// instead of keeping the previous person's private screens.
export function remoteSignInRequiresReload(message, {currentUid = null, keepSignedIn = false} = {}) {
 if (!message || message.type !== 'signin') return false;
 if (!keepSignedIn) return false;
 return typeof message.uid === 'string' && Boolean(message.uid) && message.uid !== currentUid;
}

export function createIdentityBroadcaster({BroadcastChannelImpl, storage, target, randomId} = {}) {
 const id = typeof randomId === 'function' ? String(randomId()) : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
 let channel = null;
 try { if (typeof BroadcastChannelImpl === 'function') channel = new BroadcastChannelImpl(AUTH_SYNC_CHANNEL); } catch { channel = null; }
 function emit(message) {
  const payload = {...message, from: id, at: Date.now()};
  try { channel?.postMessage(payload); } catch { /* channel closed or unsupported */ }
  try { storage?.setItem(AUTH_SYNC_KEY, JSON.stringify(payload)); } catch { /* storage blocked */ }
 }
 function subscribe(handler) {
  let seen = '';
  const deliver = payload => {
   if (!payload || typeof payload !== 'object' || payload.from === id || typeof handler !== 'function') return;
   const key = `${payload.from}:${payload.at}:${payload.type}:${payload.uid ?? ''}`;
   if (key === seen) return;
   seen = key;
   handler(payload);
  };
  const onMessage = event => deliver(event?.data);
  const onStorage = event => {
   if (event?.key !== AUTH_SYNC_KEY || !event.newValue) return;
   try { deliver(JSON.parse(event.newValue)); } catch { /* ignore malformed payload */ }
  };
  try { channel?.addEventListener('message', onMessage); } catch { /* unsupported listener */ }
  try { target?.addEventListener?.('storage', onStorage); } catch { /* no window target */ }
  return () => {
   try { channel?.removeEventListener('message', onMessage); } catch { /* unsupported listener */ }
   try { target?.removeEventListener?.('storage', onStorage); } catch { /* no window target */ }
   try { channel?.close?.(); } catch { /* already closed */ }
  };
 }
 return {id, emit, subscribe};
}
