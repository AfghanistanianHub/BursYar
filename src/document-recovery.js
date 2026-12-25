// Session-scoped idempotency ledger for document upload recovery.
//
// Stores ONLY a non-reversible SHA-256 digest of the upload text, the
// extraction method, and the client-generated UUID requestId in sessionStorage
// (scoped to the signed-in account). Raw document text and PII are NEVER
// written to browser storage. If a network drop triggers `mutationUncertain`
// and the panel remounts or the tab reloads, retrying the same upload reuses
// the original requestId so the backend returns the committed document
// idempotently instead of creating a duplicate.

const KEY_PREFIX = 'bursyar:doc-upload-recovery:v1:account:';
const UUID = /^[a-f0-9-]{36}$/;

function storageKey(accountId) {
 return KEY_PREFIX + encodeURIComponent(accountId);
}

function makeUuid() {
 try { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); } catch { /* non-secure context */ }
 return '00000000-0000-4000-8000-' + Math.random().toString(16).slice(2, 14).padEnd(12, '0');
}

// Compute a hex digest using Web Crypto when available, falling back to a
// deterministic non-reversible 64-bit FNV-1a hex fingerprint in environments
// without SubtleCrypto (never stores raw text).
export async function fingerprintUpload(text, method) {
 const payload = `${String(method ?? '')}\0${String(text ?? '')}`;
 try {
  if (globalThis.crypto?.subtle?.digest) {
   const bytes = new TextEncoder().encode(payload);
   const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
   return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  }
 } catch { /* fallback below */ }
 let h1 = 0x811c9dc5;
 let h2 = 0x01000193;
 for (let i = 0; i < payload.length; i++) {
  const code = payload.charCodeAt(i);
  h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
  h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b) >>> 0;
 }
 return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}:${payload.length}`;
}

export async function resolveUploadRequestId({storage, accountId, text, method}) {
 const fingerprint = await fingerprintUpload(text, method);
 if (storage && typeof accountId === 'string' && accountId) {
  try {
   const raw = storage.getItem(storageKey(accountId));
   if (raw) {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.fingerprint === fingerprint && typeof parsed.requestId === 'string' && UUID.test(parsed.requestId)) {
     return parsed.requestId;
    }
   }
  } catch { /* blocked or corrupt storage falls through */ }
 }
 const requestId = makeUuid();
 if (storage && typeof accountId === 'string' && accountId) {
  try {
   storage.setItem(storageKey(accountId), JSON.stringify({fingerprint, requestId}));
  } catch { /* ignore blocked storage */ }
 }
 return requestId;
}

export function clearUploadRequestId({storage, accountId}) {
 if (!storage || typeof accountId !== 'string' || !accountId) return;
 try { storage.removeItem?.(storageKey(accountId)); } catch { /* ignore blocked storage */ }
}
