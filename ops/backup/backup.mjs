#!/usr/bin/env node
// Backup job. Run it every hour. Each run sends the deletion list; it also sends
// a full dump when the last one is 23 hours old, so a missed run repairs itself.
// Files are encrypted here, before they leave. It prints counts, never records.
import {FORMAT,countRows,pack,pgEnvironment,run,sha256} from './lib.mjs';
// row_security=off turns "this user may not see the rows" into an error instead of a
// silent, empty list. pg_dump sets it by itself. It is in the query, not in the
// connection options, because a connection pooler may drop those.
const LEDGER_SQL=`SET row_security=off;SELECT json_build_object('owners',(SELECT count(*) FROM bursyar_documents.owner_state),'erasures',(SELECT coalesce(json_agg(json_build_object('owner',owner_hash,'erasedAt',state->'planMeta'->>'erasedAt')),'[]') FROM bursyar_documents.owner_state WHERE state->'planMeta'->>'erasedAt' IS NOT NULL))`;
const need=name=>{const value=process.env[name];if(!value)throw Error(`${name} is not set`);return value;};

async function main(){
 const recipient=need('BACKUP_AGE_RECIPIENT'),token=need('BACKUP_UPLOAD_TOKEN'),base=new URL(need('BACKUP_WORKER_URL'));
 if(!/^age1[0-9a-z]{58}$/.test(recipient))throw Error('BACKUP_AGE_RECIPIENT must be a public key that starts with age1');
 if(base.protocol!=='https:'&&base.hostname!=='127.0.0.1')throw Error('BACKUP_WORKER_URL must use https');
 const env=pgEnvironment(need('BACKUP_DATABASE_URL'));
 const call=async(path,init={})=>{
  const response=await fetch(new URL(path,base),{...init,redirect:'error',signal:AbortSignal.timeout(120_000),headers:{...init.headers,authorization:'Bearer '+token}});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(`Upload service answered ${response.status} ${body.error??''}`.trim());
  return body;
 };
 const send=async(kind,facts,data)=>{
  const file=run('age',['--encrypt','--recipient',recipient],{input:pack({kind,createdAt:new Date().toISOString(),...facts},data)});
  const {key}=await call('/v1/'+kind,{method:'POST',body:file,headers:{'content-type':'application/octet-stream','x-content-sha256':sha256(file),'x-owners':String(facts.owners)}});
  console.log(JSON.stringify({kind,key,bytes:file.length,...facts}));
 };
 const live=JSON.parse(run('psql',['--no-psqlrc','--quiet','--tuples-only','--no-align','--set=ON_ERROR_STOP=1','--command',LEDGER_SQL],{env}));
 await send('ledger',{owners:live.owners,erasures:live.erasures.length},Buffer.from(JSON.stringify(live.erasures)));

 const {lastDumpAt}=await call('/v1/status');
 if(lastDumpAt&&Date.now()-Date.parse(lastDumpAt)<23*3600e3&&process.env.BACKUP_FORCE_DUMP!=='1')return;
 const dump=run('pg_dump',['--format=custom','--no-owner','--schema=bursyar_documents','--schema=bursyar_quota'],{env});
 const rows=countRows(dump),owners=rows['bursyar_documents.owner_state'];
 if(owners===undefined)throw Error('The dump has no student records table');
 await send('dump',{owners,rows,commit:process.env.RENDER_GIT_COMMIT??'unknown'},dump);
}
main().catch(error=>{console.error(`${FORMAT} failed: ${error.message}`);process.exitCode=1;});
