// Offline-first synchronization for saved scholarship references.
//
// Order matches plan-sync.js: pull first, then three-way merge (last-synced
// ancestor, this device, the account), then push with optimistic version CAS
// and a stable requestId. Network or storage outages leave local edits queued
// rather than dropping them or claiming they synced.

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
//   saved on either device is lost on first sync.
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

function cleanAddedAt(value) {
 const out = {};
 if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
 for (const [id, at] of Object.entries(value)) {
  if (typeof id === 'string' && SCHOLARSHIP_ID.test(id) && typeof at === 'string' && Number.isFinite(Date.parse(at))) out[id] = at;
 }
 return out;
}

function keepAddedAt(addedAt, ids) {
 const keep = new Set(ids);
 const out = {};
 for (const [id, at] of Object.entries(cleanAddedAt(addedAt))) if (keep.has(id)) out[id] = at;
 return out;
}

export function loadSavedSyncMeta(storage, accountId) {
 const fallback = {base: null, version: 0, updatedAt: null, dirty: false, requestId: null, erasedAt: null, addedAt: {}};
 if (!storage || typeof accountId !== 'string' || !accountId) return fallback;
 try {
  const raw = storage.getItem(syncKey(accountId));
  if (!raw) return fallback;
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
  return {
   base: Array.isArray(parsed.base) ? cleanSavedIds(parsed.base) : null,
   version: Number.isSafeInteger(parsed.version) && parsed.version >= 0 ? parsed.version : 0,
   updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
   erasedAt: typeof parsed.erasedAt === 'string' ? parsed.erasedAt : null,
   dirty: parsed.dirty === true,
   requestId: typeof parsed.requestId === 'string' && parsed.requestId ? parsed.requestId : null,
   addedAt: cleanAddedAt(parsed.addedAt)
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
 const next = {...meta, dirty: true, requestId: makeRequestId(), addedAt: {...meta.addedAt}};
 saveSyncMeta(storage, accountId, next);
 return next;
}

// Record when individual saves and removals happened on this device. A stale
// device that has not yet observed an account erasure needs this local
// attribution to separate pre-erasure records (which must never be restored)
// from legitimate saves made after the erasure. `now` is injectable for tests.
export function recordSavedLocalChange(storage, accountId, {added = [], removed = [], now = new Date().toISOString()} = {}) {
 if (!storage || typeof accountId !== 'string' || !accountId) return null;
 const meta = loadSavedSyncMeta(storage, accountId);
 const parsedNow = typeof now === 'string' ? Date.parse(now) : NaN;
 const stamp = new Date(Number.isFinite(parsedNow) ? parsedNow : Date.now()).toISOString();
 const addedAt = {...meta.addedAt};
 for (const id of cleanSavedIds(added)) addedAt[id] = stamp;
 for (const id of cleanSavedIds(removed)) delete addedAt[id];
 const next = {...meta, dirty: true, requestId: makeRequestId(), addedAt};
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
async function syncOnce({storage,accountId,request,allowedIds=null,readLocal,writeLocal,isCurrent=()=>true},epoch) {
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
 const settle=(remote,ids,dirty=false,requestId=null,addedAt={})=>{
  if(!current())return stopped();
  if(!sameList(local(),ids)&&writeLocal?.(ids)===false)return {status:'partial',ids:local(),pushed:false,pulled:true};
  const saved=saveSyncMeta(storage,accountId,{base:cleanSavedIds(remote.ids,allowedIds),version:remote.version,updatedAt:remote.updatedAt??null,erasedAt:remote.erasedAt??null,dirty,requestId,addedAt:dirty?keepAddedAt(addedAt,ids):{}});
  return {status:dirty||!saved?'partial':'synced',ids,pushed:false,pulled:true,version:remote.version};
 };
 for(let attempt=0;attempt<2;attempt++){
  try{
   const remote=await readRemote();
   if(!current())return stopped();
   // Re-read local changes and their marker AFTER the network response.
   let ids=local();
   const meta=loadSavedSyncMeta(storage,accountId),visible=cleanSavedIds(remote.ids,allowedIds);
   // An erase is authoritative. A device that has not acknowledged this
   // erasure may keep only saves attributed after the erasure watermark; older
   // records were deleted by the student and must never be restored or pushed.
   // Once this device has acknowledged the watermark, later local saves are
   // legitimate new records and merge normally.
   const unacknowledgedErase=!!remote.erasedAt&&meta.erasedAt!==remote.erasedAt;
   if(unacknowledgedErase){
    const erasedAtMs=Date.parse(remote.erasedAt);
    const kept=ids.filter(id=>{
     if(!Number.isFinite(erasedAtMs))return false;
     const added=Date.parse(meta.addedAt?.[id]??'');
     return Number.isFinite(added)&&added>erasedAtMs;
    });
    if(!sameList(kept,ids)){
     if(writeLocal?.(kept)===false)return {status:'partial',ids:local(),pushed:false,pulled:true};
     ids=writeLocal?local():kept;
    }
    if(!kept.length)return settle(remote,visible);
   }
   if(!unacknowledgedErase&&!meta.dirty&&meta.base!==null)return settle(remote,visible);
   const mergeBase=unacknowledgedErase?null:meta.base;
   const targetVisible=mergeSavedIds(mergeBase,ids,visible,allowedIds);
   const hidden=remote.ids.filter(id=>!visible.includes(id));
   const target=[...targetVisible,...hidden];
   if(target.length>MAX_SAVED_IDS)return {status:'partial',ids,pushed:false,pulled:true,error:'limitError'};
   if(sameList(target,remote.ids))return settle(remote,visible);
   const requestId=makeRequestId();
   // Keep the old erasedAt acknowledgement in storage until the server accepts
   // the write: a retry must re-check attribution, never treat pre-erasure
   // records as acknowledged new saves.
   if(!saveSyncMeta(storage,accountId,{...meta,dirty:true,requestId}))return {status:'partial',ids,pushed:false,pulled:true};
   const result=await request('/api/saved-scholarships',{method:'PUT',body:{version:remote.version,requestId,ids:target,...(remote.erasedAt?{erasedAt:remote.erasedAt}:{})}});
   if(!current())return stopped();
   if(!result||result.ok!==true||!Array.isArray(result.ids)||!Number.isSafeInteger(result.version))throw Object.assign(Error('Invalid response'),{code:'unsupported'});
   const fresh=local(), marker=loadSavedSyncMeta(storage,accountId);
   const committed=cleanSavedIds(result.ids,allowedIds);
   const changed=marker.requestId!==requestId||!sameList(fresh,ids);
   const next=changed?mergeSavedIds(ids,fresh,committed,allowedIds):committed;
   const outcome=settle({...result,erasedAt:result.erasedAt??remote.erasedAt??null},next,changed,changed?(marker.requestId??makeRequestId()):null,marker.addedAt);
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
