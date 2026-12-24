// Offline-first synchronization for saved scholarship references.
//
// Order matches plan-sync.js: pull first, then three-way merge (last-synced
// ancestor, this device, the account), then push with optimistic version CAS
// and a stable requestId. Network or storage outages leave local edits queued
// rather than dropping them or claiming they synced.
//
// Account erasure is a server-authoritative generation watermark (`erasedAt`).
// This client never uses device wall-clock timestamps to decide whether a
// local save came before or after an erasure. When a device sees an erasure it
// has not acknowledged and still holds saved ids that are not on the server,
// automatic synchronization stops and asks the student to keep/sync those
// saves or discard them from this device. An explicit "keep" decision is
// remembered only for that exact server watermark; a newer erasure asks again.

const SYNC_KEY_PREFIX = 'bursyar:research-saved-sync:v1:account:';
const MAX_SAVED_IDS = 100;
const SCHOLARSHIP_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

const OFFLINE_CODES = new Set(['requestNetworkError', 'requestTimedOut', 'mutationUncertain']);
const UNSUPPORTED_CODES = new Set(['unavailableError']);

function syncKey(accountId) {
 return SYNC_KEY_PREFIX + encodeURIComponent(accountId);
}

function makeRequestId() {
 try { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); } catch { /* non-secure context */ }
 return '00000000-0000-4000-8000-' + Math.random().toString(16).slice(2, 14).padEnd(12, '0');
}

export function cleanSavedIds(ids, allowedIds = null, limit = MAX_SAVED_IDS) {
 if (!Array.isArray(ids)) return [];
 const allowed = allowedIds ? new Set(allowedIds) : null;
 const out = [];
 const seen = new Set();
 for (const id of ids) {
  if (typeof id !== 'string' || !SCHOLARSHIP_ID.test(id)) continue;
  if (allowed && !allowed.has(id)) continue;
  if (!seen.has(id)) {
   seen.add(id);
   out.push(id);
   if (out.length >= limit) break;
  }
 }
 return out;
}

function sameList(a, b) {
 if (a.length !== b.length) return false;
 for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
 return true;
}

// Three-way set merge preserving ordering:
// - Without an ancestor (`base === null`), union remote + local so nothing
//   saved on either side is lost on first sync.
// - With an ancestor, an addition on either side is kept, and a removal on one
//   side removes the item unless it was newly added on the other side.
export function mergeSavedIds(base, local, remote, allowedIds = null) {
 const localClean = cleanSavedIds(local, allowedIds);
 const remoteClean = cleanSavedIds(remote, allowedIds);
 if (!Array.isArray(base)) {
  return cleanSavedIds([...remoteClean, ...localClean], allowedIds, Infinity);
 }
 const baseSet = new Set(cleanSavedIds(base, allowedIds));
 const localSet = new Set(localClean);
 const remoteSet = new Set(remoteClean);
 const merged = [];
 const seen = new Set();
 for (const id of localClean) {
  if (!baseSet.has(id) || remoteSet.has(id)) {
   if (!seen.has(id)) { seen.add(id); merged.push(id); }
  }
 }
 for (const id of remoteClean) {
  if (!seen.has(id) && (!baseSet.has(id) || localSet.has(id))) {
   seen.add(id);
   merged.push(id);
  }
 }
 return cleanSavedIds(merged, allowedIds, Infinity);
}

function cleanReconcile(value) {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
 if (value.action !== 'keep') return null;
 if (typeof value.erasedAt !== 'string' || !Number.isFinite(Date.parse(value.erasedAt))) return null;
 if (!Array.isArray(value.ids)) return null;
 return {action: 'keep', erasedAt: value.erasedAt, ids: cleanSavedIds(value.ids)};
}

export function loadSavedSyncMeta(storage, accountId) {
 const fallback = {base: null, version: 0, updatedAt: null, dirty: false, requestId: null, erasedAt: null, reconcile: null};
 if (!storage || typeof accountId !== 'string' || !accountId) return fallback;
 try {
  const raw = storage.getItem(syncKey(accountId));
  if (!raw) return fallback;
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
  // Older metadata may contain device-clock timestamps. They are ignored:
  // only the server erasure acknowledgement and explicit user choice are used.
  return {
   base: Array.isArray(parsed.base) ? cleanSavedIds(parsed.base) : null,
   version: Number.isSafeInteger(parsed.version) && parsed.version >= 0 ? parsed.version : 0,
   updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
   erasedAt: typeof parsed.erasedAt === 'string' ? parsed.erasedAt : null,
   dirty: parsed.dirty === true,
   requestId: typeof parsed.requestId === 'string' && parsed.requestId ? parsed.requestId : null,
   reconcile: cleanReconcile(parsed.reconcile)
  };
 } catch {
  return fallback;
 }
}

function saveSyncMeta(storage, accountId, meta) {
 if (!storage || typeof accountId !== 'string' || !accountId) return false;
 try {
  storage.setItem(syncKey(accountId), JSON.stringify(meta));
  return true;
 } catch {
  return false;
 }
}

export function markSavedDirty(storage, accountId) {
 if (!storage || typeof accountId !== 'string' || !accountId) return null;
 const meta = loadSavedSyncMeta(storage, accountId);
 const next = {...meta, dirty: true, requestId: makeRequestId()};
 saveSyncMeta(storage, accountId, next);
 return next;
}

// Record local saves/removals as dirty. This intentionally stores no device
// timestamp: whether a record predates an erasure is decided from the server
// erasure watermark plus an explicit student decision when it is ambiguous.
export function recordSavedLocalChange(storage, accountId, {added: _added = [], removed: _removed = []} = {}) {
 if (!storage || typeof accountId !== 'string' || !accountId) return null;
 const meta = loadSavedSyncMeta(storage, accountId);
 // `added`/`removed` are accepted for caller compatibility; the local list
 // itself is the source of truth and is passed in through readLocal.
 const next = {...meta, dirty: true, requestId: makeRequestId()};
 saveSyncMeta(storage, accountId, next);
 return next;
}

const active = new Map();
const epochs = new Map();
export function clearSavedSyncMeta(storage, accountId) {
 epochs.set(accountId, (epochs.get(accountId) ?? 0) + 1);
 if (!storage || typeof accountId !== 'string' || !accountId) return;
 try { storage.removeItem?.(syncKey(accountId)); } catch { /* ignore blocked storage */ }
}

// Serialize requests per account. A queued request reads the latest edits, not a
// snapshot captured before another request completes.
export function syncSavedScholarships(options = {}) {
 const uid = options.accountId;
 if (!uid) return Promise.resolve({status:'signedOut', ids:[], pushed:false,pulled:false});
 const epoch=epochs.get(uid)??0;
 const prior=active.get(uid)??Promise.resolve();
 const task=prior.catch(()=>{}).then(()=>syncOnce(options,epoch));
 active.set(uid,task);
 return task.finally(()=>{if(active.get(uid)===task)active.delete(uid);});
}
async function syncOnce({storage,accountId,request,allowedIds=null,readLocal,writeLocal,isCurrent=()=>true,reconcile:confirmation=null},epoch) {
 const current=()=>isCurrent()&&(epochs.get(accountId)??0)===epoch;
 const local=()=>cleanSavedIds(readLocal?.()??[],allowedIds);
 const stopped=()=>({status:'signedOut',ids:[],pushed:false,pulled:false});
 if(!current())return stopped();
 if(typeof request!=='function'||!storage)return {status:'unavailable',ids:local(),pushed:false,pulled:false};
 const readRemote=async()=>{
  const x=await request('/api/saved-scholarships',{method:'GET'});
  if(!x||!Array.isArray(x.ids)||!Number.isSafeInteger(x.version)||x.version<0)throw Object.assign(Error('Invalid response'),{code:'unsupported'});
  return {...x,ids:cleanSavedIds(x.ids),erasedAt:x.erasedAt??null};
 };
 const settle=(remote,ids,dirty=false,requestId=null)=>{
  if(!current())return stopped();
  if(!sameList(local(),ids)&&writeLocal?.(ids)===false)return {status:'partial',ids:local(),pushed:false,pulled:true};
  const saved=saveSyncMeta(storage,accountId,{base:cleanSavedIds(remote.ids,allowedIds),version:remote.version,updatedAt:remote.updatedAt??null,erasedAt:remote.erasedAt??null,dirty,requestId,reconcile:null});
  return {status:dirty||!saved?'partial':'synced',ids,pushed:false,pulled:true,version:remote.version};
 };
 for(let attempt=0;attempt<2;attempt++){
  try{
   const remote=await readRemote();
   if(!current())return stopped();
   // Re-read local changes and their marker AFTER the network response.
   let ids=local();
   let meta=loadSavedSyncMeta(storage,accountId),visible=cleanSavedIds(remote.ids,allowedIds);
   // The server erasure watermark is authoritative. A device that has not
   // acknowledged this exact erasure generation cannot automatically push or
   // delete local records that are not already visible on the server.
   const unacknowledgedErase=!!remote.erasedAt&&meta.erasedAt!==remote.erasedAt;
   if(unacknowledgedErase){
    const prompt=()=>({status:'needsConfirmation',reason:'erasure',ids:local(),erasedAt:remote.erasedAt,remoteIds:visible,pushed:false,pulled:false});
    // Explicit choices are valid only for the exact server watermark and the
    // exact local list the student was shown. A local save made between the
    // prompt and the click, or while the request is in flight, re-prompts with
    // the new list instead of being silently discarded or pushed unreviewed.
    const requested=confirmation&&confirmation.erasedAt===remote.erasedAt
     &&(confirmation.choice==='keep'||confirmation.choice==='discard')
     &&Array.isArray(confirmation.ids)&&sameList(cleanSavedIds(confirmation.ids,allowedIds),ids)
     ?confirmation:null;
    if(requested?.choice==='discard'){
     const settled=settle(remote,visible);
     // If local storage rejected the write, keep the prompt and the pending
     // local records instead of showing a generic partial state.
     if(settled.status==='partial'&&!sameList(local(),visible))return prompt();
     return settled;
    }
    const ambiguous=ids.filter(id=>!visible.includes(id));
    if(ambiguous.length){
     const keepMarker=meta.reconcile?.action==='keep'&&meta.reconcile.erasedAt===remote.erasedAt&&sameList(meta.reconcile.ids,ids);
     const confirmedKeep=requested?.choice==='keep'||keepMarker;
     if(!confirmedKeep)return prompt();
     if(!keepMarker){
      meta={...meta,reconcile:{action:'keep',erasedAt:remote.erasedAt,ids:[...ids]}};
      if(!saveSyncMeta(storage,accountId,meta))return {status:'partial',ids,pushed:false,pulled:true};
     }
    } else {
     // Nothing local is missing from the server, so settling cannot discard a
     // local-only save or resurrect an erased record.
     return settle(remote,visible);
    }
   }
   if(!unacknowledgedErase&&!meta.dirty&&meta.base!==null)return settle(remote,visible);
   const mergeBase=unacknowledgedErase?null:meta.base;
   const targetVisible=mergeSavedIds(mergeBase,ids,visible,allowedIds);
   const hidden=remote.ids.filter(id=>!visible.includes(id));
   const target=[...targetVisible,...hidden];
   if(target.length>MAX_SAVED_IDS)return {status:'partial',ids,pushed:false,pulled:true,error:'limitError'};
   if(sameList(target,remote.ids))return settle(remote,visible);
   const requestId=makeRequestId();
   // Keep the erasure acknowledgement and any explicit keep choice in storage
   // until the server accepts the write. A retry then either re-checks the same
   // generation, or asks again when the watermark changed.
   if(!saveSyncMeta(storage,accountId,{...meta,dirty:true,requestId}))return {status:'partial',ids,pushed:false,pulled:true};
   const result=await request('/api/saved-scholarships',{method:'PUT',body:{version:remote.version,requestId,ids:target,...(remote.erasedAt?{erasedAt:remote.erasedAt}:{})}});
   if(!current())return stopped();
   if(!result||result.ok!==true||!Array.isArray(result.ids)||!Number.isSafeInteger(result.version))throw Object.assign(Error('Invalid response'),{code:'unsupported'});
   const fresh=local(), marker=loadSavedSyncMeta(storage,accountId);
   const committed=cleanSavedIds(result.ids,allowedIds);
   const changed=marker.requestId!==requestId||!sameList(fresh,ids);
   const next=changed?mergeSavedIds(ids,fresh,committed,allowedIds):committed;
   const outcome=settle({...result,erasedAt:result.erasedAt??remote.erasedAt??null},next,changed,changed?(marker.requestId??makeRequestId()):null);
   return {...outcome,pushed:true};
  }catch(error){
   if(!current())return stopped();
   const code=error?.code??'error';
   if(code==='conflictError'&&attempt===0)continue;
   return {status:['signInRequired','accountNotEnrolled','emailNotVerified'].includes(code)?'signedOut':UNSUPPORTED_CODES.has(code)||code==='unsupported'?'unsupported':OFFLINE_CODES.has(code)?'offline':'partial',ids:local(),pushed:false,pulled:false,error:code};
  }
 }
 return {status:'partial',ids:local(),pushed:false,pulled:false,error:'conflictError'};
}
