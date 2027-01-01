import {resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {DocumentStore} from './documents.js';
import {sqliteCapacity} from './sqlite-guard.js';
import {RemoteDocumentStore,rpcNamesForScope} from './remote-documents.js';
const REVIEW_SERVICE_URL='https://bursyar-release-review.onrender.com';
export function storageScope(env={}){
 const scope=env.BURSYAR_STORAGE_SCOPE??'production';
 rpcNamesForScope(scope);
 return scope;
}
// Only a durable private directory survives a restart or redeploy. The review
// service must never keep student state in ephemeral temporary storage.
export function classifySqlitePersistence(path){
 if(typeof path!=='string'||!path)return 'ephemeral';
 const target=resolve(path);
 for(const root of [tmpdir(),'/tmp','/var/tmp']){
  const base=resolve(root);
  if(target===base||target.startsWith(base+sep))return 'ephemeral';
 }
 return 'persistent';
}
export async function createDocumentStorage(env,{fetchImpl=fetch}={}){
 const scope=storageScope(env);
 const reviewEnvironment=scope==='review'||env.RENDER_EXTERNAL_URL===REVIEW_SERVICE_URL;
 const url=env.BURSYAR_DOCUMENT_SUPABASE_URL,key=env.BURSYAR_DOCUMENT_SUPABASE_KEY;
 if(url||key){
  if(!url||!key||env.BURSYAR_DOCUMENT_DB||env.BURSYAR_FAMILY_GRANTS)throw Error('Conflicting or incomplete private document storage configuration');
  // A review service configured with Supabase must use the isolated review
  // RPCs. Silently falling back to the production RPCs would mix review and
  // production owner snapshots.
  if(reviewEnvironment&&scope!=='review')throw Error('Review storage must use BURSYAR_STORAGE_SCOPE=review to isolate review data from production');
  const store=new RemoteDocumentStore({url,key,fetchImpl,scope});
  // A read-only probe must succeed before capabilities can report availability.
  await store.profile('__bursyar_storage_readiness_v1__');
  return store;
 }
 if(env.BURSYAR_DOCUMENT_DB){
  const persistence=classifySqlitePersistence(env.BURSYAR_DOCUMENT_DB);
  if(reviewEnvironment&&persistence==='ephemeral'&&env.BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE!=='1')throw Error('Review storage must be persistent: configure Supabase review storage (BURSYAR_STORAGE_SCOPE=review with server-only Supabase URL and key) or a persistent BURSYAR_DOCUMENT_DB; ephemeral review SQLite is not allowed');
  const store=new DocumentStore(env.BURSYAR_DOCUMENT_DB,{maxBytes:sqliteCapacity(env.BURSYAR_DOCUMENT_DB_MAX_BYTES)});
  Object.defineProperty(store,'persistence',{value:persistence==='ephemeral'?'sqlite_ephemeral':'sqlite',enumerable:true,configurable:true});
  return store;
 }
 return null;
}
