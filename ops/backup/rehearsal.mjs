// Full loss and restore with made-up accounts, on temporary local programs only:
// PostgreSQL, age, and the real Worker in Cloudflare's local runtime.
//   npm install --no-save miniflare@5 (or set MINIFLARE to an installed copy)
//   node ops/backup/rehearsal.mjs
import assert from 'node:assert/strict';
import {execFileSync,spawnSync,spawn} from 'node:child_process';
import {chownSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const BIN=process.env.PG_BIN??'/usr/lib/postgresql/16/bin',PORT=process.env.PG_PORT??'55436',here=fileURLToPath(new URL('.',import.meta.url));
const {Miniflare,convertV4MiniflareOptions}=createRequire(import.meta.url)(process.env.MINIFLARE??'miniflare');
const root=mkdtempSync(join(tmpdir(),'bursyar-backup-rehearsal-')),TOKEN='rehearsal-'.repeat(5);
const id=n=>String(n).padStart(64,'0'),pass=text=>console.log('PASS '+text);
const asPg=process.getuid()===0?{uid:Number(execFileSync('id',['-u','postgres'])),gid:Number(execFileSync('id',['-g','postgres']))}:{};
const pg=(db,sql,user='postgres')=>execFileSync('psql',['-XqAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',PORT,'-U',user,'-d',db,'-c',sql],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const file=(db,path,user,...args)=>execFileSync('psql',['-Xq','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',PORT,'-U',user,'-d',db,...args,'-f',path],{stdio:['ignore','ignore','pipe']});
const node=(script,args,env)=>new Promise(resolve=>{const p=spawn(process.execPath,[join(here,script),...args],{env:{PATH:process.env.PATH,...env}});let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('close',code=>resolve({code,out,err}));});
const account=text=>JSON.stringify({documents:[{id:text}],profile:text,history:[]}).replaceAll("'","''");
const url=(user,db)=>`postgresql://${user}:made-up@127.0.0.1:${PORT}/${db}?sslmode=disable`;
let started=false,mf;
try{
 const data=join(root,'pg');if(asPg.uid)chownSync(root,asPg.uid,asPg.gid);
 execFileSync(join(BIN,'initdb'),['-D',data,'-U','postgres','-A','trust'],{...asPg,stdio:'ignore'});
 execFileSync(join(BIN,'pg_ctl'),['-D',data,'-w','-l',join(root,'log'),'-o',`-p ${PORT} -c listen_addresses=127.0.0.1 -c unix_socket_directories=`,'start'],{...asPg,stdio:'ignore'});started=true;
 // A hosted project owner is not a superuser, so nothing here may need one.
 pg('postgres','CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE ROLE owner LOGIN CREATEROLE CREATEDB BYPASSRLS;GRANT service_role TO owner');
 for(const db of ['live','restored','unsafe'])pg('postgres',`CREATE DATABASE ${db} OWNER owner`);
 for(const db of ['live','restored','unsafe'])pg(db,'ALTER SCHEMA public OWNER TO owner');
 const sql=name=>join(here,'../../database',name);
 for(const name of ['durable-documents.sql','durable-quota.sql'])file('live',sql(name),'owner');
 file('live',join(here,'role.sql'),'owner','-v','password=made-up');
 pg('live',`INSERT INTO bursyar_documents.owner_state SELECT lpad(g::text,64,'0'),1,jsonb_build_object('documents',jsonb_build_array('doc '||g),'profile','synthetic '||g,'history','[]'::jsonb) FROM generate_series(1,2000) g;
  INSERT INTO bursyar_quota.budgets VALUES('bedrock','{}',7);INSERT INTO bursyar_quota.buckets VALUES('bedrock','g:d:1',1,9999999999);CREATE TABLE public.other_product(secret text)`,'owner');
 const before=pg('live',"SELECT md5(string_agg(owner_hash||state::text,'' ORDER BY owner_hash)) FROM bursyar_documents.owner_state WHERE owner_hash NOT IN (lpad('2',64,'0'))");
 for(const denied of ["UPDATE bursyar_documents.owner_state SET revision=2","SELECT * FROM public.other_product"])assert.throws(()=>pg('live','SET transaction_read_only=off;'+denied,'bursyar_backup'),/permission denied/);
 pass('the backup user can read only BursYar tables and change nothing');

 mf=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:join(here,'worker.js'),compatibilityDate:'2026-12-17',r2Buckets:['BACKUPS'],bindings:{UPLOAD_TOKEN:TOKEN,ALERT_FROM:'a@example.com',ALERT_TO:'b@example.com'}}));
 const address=String(await mf.ready),bucket=await mf.getR2Bucket('BACKUPS');
 const identity=join(root,'key.txt');execFileSync('age-keygen',['-o',identity],{stdio:'ignore'});
 const recipient=/age1\w+/.exec(readFileSync(identity,'utf8'))[0];
 const job={BACKUP_DATABASE_URL:url('bursyar_backup','live'),BACKUP_AGE_RECIPIENT:recipient,BACKUP_WORKER_URL:address,BACKUP_UPLOAD_TOKEN:TOKEN};
 const keys=async()=>(await bucket.list()).objects.map(o=>o.key);
 const first=await node('backup.mjs',[],job);assert.equal(first.code,0,first.err);
 assert.equal((await keys()).length,2);assert.match(first.out,/"owners":2000/);assert.doesNotMatch(first.out+first.err,/synthetic|made-up|rehearsal-/);
 pass('first run stored one dump and one deletion list, and printed no record or password');

 // After the backup: account 2 is deleted, account 1 changes, 3,000 more deletions.
 pg('live',`UPDATE bursyar_documents.owner_state SET revision=2,state='{"documents":[],"profile":null,"history":[],"planMeta":{"erasedAt":"2099-01-01T00:00:00.000Z","prunedThrough":"2099-01-01T00:00:00.000Z"}}' WHERE owner_hash='${id(2)}';
  UPDATE bursyar_documents.owner_state SET revision=2,state='${account('changed later')}' WHERE owner_hash='${id(1)}';
  INSERT INTO bursyar_documents.owner_state SELECT lpad(g::text,64,'0'),1,'{"documents":[],"profile":null,"history":[],"planMeta":{"erasedAt":"2099-01-01T00:00:00.000Z"}}' FROM generate_series(5001,8000) g`);
 const second=await node('backup.mjs',[],job);assert.equal(second.code,0,second.err);
 assert.equal((await keys()).filter(k=>k.startsWith('dumps/')).length,1);assert.match(second.out,/"erasures":3001/);
 pass('one hour later only the deletion list was sent, with the new deletion in it');

 pg('live','ALTER ROLE bursyar_backup NOBYPASSRLS');
 const blind=await node('backup.mjs',[],{...job,BACKUP_FORCE_DUMP:'1'});assert.equal(blind.code,1);assert.match(blind.err,/row-level security/);
 pg('live','ALTER ROLE bursyar_backup BYPASSRLS');
 const refused=await node('backup.mjs',[],{...job,BACKUP_UPLOAD_TOKEN:'wrong'.repeat(10)});assert.equal(refused.code,1);
 assert.equal((await keys()).length,3);pass('a user that cannot see the rows, and a wrong upload key, fail loudly and store nothing');

 // The source is lost. Only the bucket and the private key remain.
 pg('postgres','DROP DATABASE live WITH (FORCE)');const began=Date.now(),args=['--identity',identity];
 for(const key of await keys()){
  const path=join(root,key.replace('/','-')),bytes=Buffer.from(await (await bucket.get(key)).arrayBuffer());
  assert.ok(!bytes.includes('synthetic'));writeFileSync(path,bytes,{mode:0o600});args.push(key.startsWith('dumps/')?'--dump':'--ledger',path);
 }
 const dump=args[args.indexOf('--dump')+1];
 const target={RESTORE_DATABASE_URL:url('owner','restored')};
 const forgot=await node('restore.mjs',['--identity',identity,'--dump',dump],target);assert.equal(forgot.code,1);assert.match(forgot.err,/Usage/);
 const damaged=join(root,'damaged.age'),bytes=readFileSync(dump);bytes[bytes.length>>1]^=1;writeFileSync(damaged,bytes);
 const broken=await node('restore.mjs',['--identity',identity,'--dump',damaged,'--accept-missing-ledger'],target);assert.equal(broken.code,1);
 const other=join(root,'other.txt');execFileSync('age-keygen',['-o',other],{stdio:'ignore'});
 assert.equal((await node('restore.mjs',['--identity',other,'--dump',dump,'--accept-missing-ledger'],target)).code,1);
 pass('restore refuses a missing deletion list, a damaged file and the wrong private key');
 const done=await node('restore.mjs',args,target);assert.equal(done.code,0,done.err);
 const after=pg('restored',"SELECT md5(string_agg(owner_hash||state::text,'' ORDER BY owner_hash)) FROM bursyar_documents.owner_state WHERE owner_hash NOT IN (lpad('2',64,'0'))");
 assert.equal(after,before);pass('1,999 accounts are identical to the moment of the backup');
 assert.equal(pg('restored',`SELECT state->>'profile' IS NULL AND state->'documents'='[]' AND state->'planMeta'->>'erasedAt' LIKE '2099%' FROM bursyar_documents.owner_state WHERE owner_hash='${id(2)}'`),'t');
 pass('the account deleted after the backup is still deleted');
 assert.equal(pg('restored','SELECT lifetime_used FROM bursyar_quota.budgets')+pg('restored','SELECT count(*) FROM bursyar_quota.buckets'),'71');
 for(const role of ['anon','authenticated'])assert.throws(()=>pg('restored',`SET ROLE ${role};SELECT public.bursyar_document_read('${id(1)}')`),/permission denied/);
 assert.equal(pg('restored',`SET ROLE service_role;SELECT public.bursyar_document_compare('${id(1)}',1,'${account('saved after restore')}')`),'t');
 pass('the server role can read and save, public roles cannot');
 assert.equal((await node('restore.mjs',args,target)).code,1);pass('a second restore into the same database is refused');
 console.log(`Restore and checks took ${((Date.now()-began)/1000).toFixed(1)} seconds with 2,000 accounts.`);
}finally{
 await mf?.dispose();if(started)spawnSync(join(BIN,'pg_ctl'),['-D',join(root,'pg'),'-m','immediate','stop'],{...asPg,stdio:'ignore'});
 rmSync(root,{recursive:true,force:true});
}
