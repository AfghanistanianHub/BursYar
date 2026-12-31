import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {RemoteDocumentStore,rpcNamesForScope} from '../engine/remote-documents.js';
import {createDocumentStorage,classifySqlitePersistence} from '../engine/document-storage.js';
const url='https://abcdefghijklmnopqrst.supabase.co';
const key='sb_secret_SYNTHETIC_TEST_KEY_ONLY_123456';
const input={consent:true,mime:'text/plain',text:'SYNTHETIC REVIEW TEST ONLY\nDegree: bachelor'};
const PRODUCTION_RPC={read:'bursyar_document_read',compare:'bursyar_document_compare'};
const REVIEW_RPC={read:'bursyar_review_document_read',compare:'bursyar_review_document_compare'};
const REVIEW_URL='https://bursyar-release-review.onrender.com';
function database(names=PRODUCTION_RPC){
 const rows=new Map();let calls=0;const endpoints=[];
 return {rows,endpoints,get calls(){return calls;},async fetch(endpoint,options){
  calls++;endpoints.push(endpoint);
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.headers.apikey,key);
  const prefix=url+'/rest/v1/rpc/';
  if(!endpoint.startsWith(prefix))throw Error('unexpected storage endpoint');
  const name=endpoint.slice(prefix.length);
  if(name!==names.read&&name!==names.compare)throw Error(`unexpected RPC ${name}`);
  const body=JSON.parse(options.body);assert.match(body.p_owner,/^[a-f0-9]{64}$/);
  const current=rows.get(body.p_owner)??{revision:0,state:null};
  if(name===names.read)return Response.json(structuredClone(current));
  if(current.revision!==body.p_revision)return Response.json(false);
  rows.set(body.p_owner,{revision:current.revision+1,state:structuredClone(body.p_state)});return Response.json(true);
 }};
}
test('review scope uses isolated review RPCs and reports review persistence',async()=>{
 assert.deepEqual(rpcNamesForScope('review'),REVIEW_RPC);
 assert.deepEqual(rpcNamesForScope('production'),PRODUCTION_RPC);
 assert.throws(()=>rpcNamesForScope('staging'),/Invalid storage scope/);
 const db=database(REVIEW_RPC);
 const store=new RemoteDocumentStore({url,key,fetchImpl:db.fetch.bind(db),scope:'review'});
 assert.equal(store.persistence,'supabase_review');
 assert.equal(store.isolatedReview,true);
 const doc=await store.upload('review-alice',input);
 assert.equal(doc.authenticity,'not_verified');
 assert.equal(doc.pending.length,1);
 const second=new RemoteDocumentStore({url,key,fetchImpl:db.fetch.bind(db),scope:'review'});
 assert.equal((await second.get('review-alice',doc.id)).text,input.text);
 await assert.rejects(second.get('review-bob',doc.id),e=>e.status===404);
 await second.delete('review-alice',doc.id);
 assert.equal((await second.list('review-alice')).length,0);
 assert.ok(db.endpoints.length>=4);
 assert.ok(db.endpoints.every(endpoint=>endpoint.endsWith('/rest/v1/rpc/'+REVIEW_RPC.read)||endpoint.endsWith('/rest/v1/rpc/'+REVIEW_RPC.compare)));
 assert.ok(!db.endpoints.some(endpoint=>endpoint.endsWith('/bursyar_document_read')||endpoint.endsWith('/bursyar_document_compare')));
});
test('default and production scopes keep the production RPC names and metadata',async()=>{
 for(const scope of [undefined,'production']){
  const db=database(PRODUCTION_RPC);
  const store=new RemoteDocumentStore({url,key,fetchImpl:db.fetch.bind(db),...(scope?{scope}:{})});
  assert.equal(store.persistence,'supabase');
  assert.equal(store.isolatedReview,false);
  await store.profile('prod-alice');
  assert.equal(db.calls,1);
  assert.ok(db.endpoints[0].endsWith('/rest/v1/rpc/bursyar_document_read'));
 }
 assert.throws(()=>new RemoteDocumentStore({url,key,scope:'other'}),/Invalid storage scope/);
});
test('createDocumentStorage selects review RPCs, rejects invalid scopes and never mixes review with production RPCs',async()=>{
 const db=database(REVIEW_RPC);
 const store=await createDocumentStorage({BURSYAR_STORAGE_SCOPE:'review',BURSYAR_DOCUMENT_SUPABASE_URL:url,BURSYAR_DOCUMENT_SUPABASE_KEY:key},{fetchImpl:db.fetch.bind(db)});
 assert.equal(store.persistence,'supabase_review');
 assert.equal(store.isolatedReview,true);
 assert.equal(db.calls,1,'startup probe uses the review read RPC');
 assert.ok(db.endpoints[0].endsWith('/rest/v1/rpc/bursyar_review_document_read'));
 store.close();
 await assert.rejects(createDocumentStorage({BURSYAR_STORAGE_SCOPE:'staging'},{fetchImpl:db.fetch.bind(db)}),/Invalid storage scope/);
 await assert.rejects(createDocumentStorage({RENDER_EXTERNAL_URL:REVIEW_URL,BURSYAR_DOCUMENT_SUPABASE_URL:url,BURSYAR_DOCUMENT_SUPABASE_KEY:key},{fetchImpl:db.fetch.bind(db)}),/BURSYAR_STORAGE_SCOPE=review/);
 const prodDb=database(PRODUCTION_RPC);
 const prod=await createDocumentStorage({BURSYAR_DOCUMENT_SUPABASE_URL:url,BURSYAR_DOCUMENT_SUPABASE_KEY:key},{fetchImpl:prodDb.fetch.bind(prodDb)});
 assert.equal(prod.persistence,'supabase');
 assert.ok(prodDb.endpoints[0].endsWith('/rest/v1/rpc/bursyar_document_read'));
 prod.close();
});
test('ephemeral SQLite persistence is classified and blocked for review storage',async()=>{
 assert.equal(classifySqlitePersistence(join(tmpdir(),'bursyar-x','docs.db')),'ephemeral');
 assert.equal(classifySqlitePersistence('/tmp/bursyar-x/DOCS.db'),'ephemeral');
 assert.equal(classifySqlitePersistence('/var/tmp/bursyar-x/docs.db'),'ephemeral');
 assert.equal(classifySqlitePersistence(join(process.cwd(),'private-data','docs.db')),'persistent');
 assert.equal(classifySqlitePersistence(`${tmpdir()}evil/docs.db`),'persistent');
 const dir=mkdtempSync(join(tmpdir(),'bursyar-review-storage-'));
 const path=join(dir,'docs.db');
 try{
  await assert.rejects(createDocumentStorage({BURSYAR_STORAGE_SCOPE:'review',BURSYAR_DOCUMENT_DB:path}),/Review storage must be persistent/);
  await assert.rejects(createDocumentStorage({RENDER_EXTERNAL_URL:REVIEW_URL,BURSYAR_DOCUMENT_DB:path}),/Review storage must be persistent/);
  const allowed=await createDocumentStorage({BURSYAR_STORAGE_SCOPE:'review',BURSYAR_DOCUMENT_DB:path,BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE:'1'});
  assert.equal(allowed.persistence,'sqlite_ephemeral');
  const doc=allowed.upload('review-alice',input);
  assert.equal(doc.authenticity,'not_verified');
  allowed.close();
  const localDir=mkdtempSync(join(tmpdir(),'bursyar-local-storage-'));
  try{
   const local=await createDocumentStorage({BURSYAR_DOCUMENT_DB:join(localDir,'docs.db')});
   assert.equal(local.persistence,'sqlite_ephemeral');
   local.close();
  }finally{rmSync(localDir,{recursive:true,force:true});}
  assert.equal(await createDocumentStorage({BURSYAR_STORAGE_SCOPE:'review'}),null);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('isolated review storage migration is additive and service_role only',()=>{
 const sql=readFileSync(new URL('../database/durable-review-documents.sql',import.meta.url),'utf8');
 assert.match(sql,/CREATE SCHEMA bursyar_review_documents;/);
 assert.match(sql,/CREATE TABLE bursyar_review_documents\.owner_state/);
 assert.match(sql,/jsonb_array_length\(state->'documents'\) <= 10/);
 assert.match(sql,/jsonb_array_length\(state->'history'\) <= 20/);
 assert.match(sql,/octet_length\(state::text\) <= 1048576/);
 assert.match(sql,/ALTER TABLE bursyar_review_documents\.owner_state ENABLE ROW LEVEL SECURITY;/);
 assert.match(sql,/REVOKE ALL ON SCHEMA bursyar_review_documents FROM PUBLIC, anon, authenticated;/);
 assert.match(sql,/GRANT USAGE ON SCHEMA bursyar_review_documents TO service_role;/);
 assert.match(sql,/REVOKE ALL ON bursyar_review_documents\.owner_state FROM PUBLIC, anon, authenticated;/);
 assert.match(sql,/GRANT SELECT, INSERT, UPDATE ON bursyar_review_documents\.owner_state TO service_role;/);
 assert.match(sql,/CREATE FUNCTION public\.bursyar_review_document_read\(p_owner text\)/);
 assert.match(sql,/CREATE FUNCTION public\.bursyar_review_document_compare\(p_owner text,p_revision bigint,p_state jsonb\)/);
 assert.equal((sql.match(/SECURITY INVOKER SET search_path = ''/g)??[]).length,2);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.bursyar_review_document_read\(text\) FROM PUBLIC, anon, authenticated;/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.bursyar_review_document_compare\(text,bigint,jsonb\) FROM PUBLIC, anon, authenticated;/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.bursyar_review_document_read\(text\) TO service_role;/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.bursyar_review_document_compare\(text,bigint,jsonb\) TO service_role;/);
 assert.match(sql,/^\s*BEGIN;/m);
 assert.match(sql,/^\s*COMMIT;\s*$/m);
 assert.doesNotMatch(sql,/CREATE SCHEMA bursyar_documents\b/);
 assert.doesNotMatch(sql,/CREATE TABLE bursyar_documents\./);
 assert.doesNotMatch(sql,/CREATE (?:OR REPLACE )?FUNCTION public\.bursyar_document_(?:read|compare)\b/);
 assert.doesNotMatch(sql,/\b(?:ALTER|DROP|TRUNCATE)\s+(?:TABLE|SCHEMA|FUNCTION)\s+(?:public\.)?bursyar_documents\b/);
 for(const line of sql.split('\n').filter(line=>!line.trim().startsWith('--')))assert.doesNotMatch(line,/GRANT\b.*\b(?:PUBLIC|anon|authenticated)\b/);
 assert.doesNotMatch(sql,/CREATE POLICY/i);
});
