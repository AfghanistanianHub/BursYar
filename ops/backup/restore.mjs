#!/usr/bin/env node
// Restore into a NEW, empty database. Follow ops/backup/README.md.
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {countRows,mergeLedgers,pgEnvironment,run,unpack} from './lib.mjs';
const usage=`Usage (the target address is read from RESTORE_DATABASE_URL):
  restore.mjs --identity PRIVATE_KEY_FILE --dump FILE.age --ledger FILE.age [--ledger FILE.age ...] [--live-ledger FILE.json]
  restore.mjs --identity PRIVATE_KEY_FILE --dump FILE.age --accept-missing-ledger
The second form can bring deleted accounts back. It needs the owner's written agreement.`;
// Budgets come before buckets, which refer to them.
const TABLES=['bursyar_documents.owner_state','bursyar_quota.budgets','bursyar_quota.buckets'];
const sqlFile=name=>fileURLToPath(new URL('../../database/'+name,import.meta.url));

function main(){
 const {values:o}=parseArgs({options:{identity:{type:'string'},dump:{type:'string'},ledger:{type:'string',multiple:true},'live-ledger':{type:'string'},'accept-missing-ledger':{type:'boolean'}}});
 const listed=Boolean(o.ledger?.length||o['live-ledger']);
 if(!o.identity||!o.dump||!process.env.RESTORE_DATABASE_URL||listed===(o['accept-missing-ledger']===true))throw Error(usage);
 const env=pgEnvironment(process.env.RESTORE_DATABASE_URL);
 const psql=(...args)=>run('psql',['--no-psqlrc','--quiet','--tuples-only','--no-align','--set=ON_ERROR_STOP=1',...args],{env}).toString().trim();
 const open=(file,kind)=>unpack(run('age',['--decrypt','--identity',o.identity,file]),kind);

 // Read and check every file before touching the database.
 const {facts,data}=open(o.dump,'dump'),rows=countRows(data);
 if(JSON.stringify(rows)!==JSON.stringify(facts.rows))throw Error('The dump does not hold the rows it says it holds');
 const unknown=Object.keys(rows).filter(table=>!TABLES.includes(table));
 if(unknown.length)throw Error(`This script does not know how to restore ${unknown.join(', ')}. Update it first.`);
 const lists=(o.ledger??[]).map(file=>JSON.parse(open(file,'ledger').data));
 if(o['live-ledger'])lists.push(JSON.parse(readFileSync(o['live-ledger'],'utf8')));
 const ledger=mergeLedgers(lists);
 if(psql('--command',"SELECT count(*) FROM pg_namespace WHERE nspname IN ('bursyar_documents','bursyar_quota')")!=='0')throw Error('The target already has BursYar tables. Restore only into a new database.');

 // Tables, rules and permissions come from the reviewed SQL; only rows come from the dump.
 psql('--file',sqlFile('durable-documents.sql'));psql('--file',sqlFile('durable-quota.sql'));
 for(const name of TABLES){
  const [schema,table]=name.split('.');
  run('pg_restore',['--data-only','--single-transaction','--exit-on-error','--no-owner','--schema',schema,'--table',table,'--dbname',env.PGDATABASE],{env,input:data});
 }
 for(const [table,count] of Object.entries(rows))if(psql('--command',`SELECT count(*) FROM ${table}`)!==String(count))throw Error(`${table} was not restored completely`);
 if(listed){
  // Through a private file: a long list does not fit in a command argument.
  const directory=mkdtempSync(join(tmpdir(),'bursyar-restore-'));
  try{
   const list=join(directory,'erasures.json'),script=join(directory,'replay.sql');
   writeFileSync(list,JSON.stringify(ledger),{mode:0o600});
   writeFileSync(script,`\\set ledger \`cat '${list}'\`\n`+readFileSync(sqlFile('replay-erasures-after-restore.sql'),'utf8'),{mode:0o600});
   psql('--file',script);
  }finally{rmSync(directory,{recursive:true,force:true});}
 }
 const reachable=psql('--command',"SELECT count(*) FROM (VALUES('anon'),('authenticated')) r(name) WHERE has_schema_privilege(name,'bursyar_documents','USAGE') OR has_function_privilege(name,'public.bursyar_document_read(text)','EXECUTE') OR has_function_privilege(name,'public.bursyar_document_compare(text,bigint,jsonb)','EXECUTE')");
 if(reachable!=='0')throw Error('Public roles can reach the records. Do not use this database.');
 console.log(JSON.stringify({restoredFrom:facts.createdAt,commit:facts.commit,rows,deletionsInList:listed?ledger.length:'none: deleted accounts may have returned'},null,1));
}
try{main();}catch(error){console.error(error.message);process.exitCode=1;}
