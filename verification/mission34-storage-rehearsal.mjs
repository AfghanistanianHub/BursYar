// Backup and restore rehearsal on synthetic databases only. Nothing here reads
// the server's environment or a hosted address, and every file lives in a new
// temporary directory that is removed at the end.
//   npm run test:mission34-storage
// The Postgres part runs when PostgreSQL server programs are installed
// (PG_BIN, default /usr/lib/postgresql/16/bin); otherwise it is reported as
// skipped, never as passed.
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,existsSync,statSync,chmodSync,writeFileSync,readFileSync,chownSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DocumentStore} from '../engine/documents.js';
import {RemoteDocumentStore} from '../engine/remote-documents.js';
import {backupDatabase,readErasures,restoreDatabase,verifyBackup} from '../engine/storage-backup.js';

const ACCOUNTS=Number(process.env.REHEARSAL_ACCOUNTS??1500);
const root=mkdtempSync(join(tmpdir(),'bursyar-m34-rehearsal-'));
const report={accounts:ACCOUNTS};const say=(name,value)=>{report[name]=value;console.log(`${name}: ${typeof value==='object'?JSON.stringify(value):value}`);};
const timed=async work=>{const start=performance.now();const value=await work();return [value,Math.round(performance.now()-start)];};
const input=(uid,n)=>({mime:'text/plain',consent:true,text:`SYNTHETIC ${uid} ${n}\nDegree: bachelor\n${'Synthetic transcript line. '.repeat(300)}`.slice(0,11500)});

async function sqlite(){
 const dir=join(root,'sqlite');mkdirSync(dir,{mode:0o700});const file=join(dir,'documents.sqlite');
 let store=new DocumentStore(file);
 const [,fillMs]=await timed(async()=>{for(let i=0;i<ACCOUNTS;i++)for(let n=0;n<3;n++)store.upload('student-'+i,input('student-'+i,n));});
 store.close();
 const bytes=statSync(file).size;say('sqlite_file_mib',+(bytes/1048576).toFixed(1));say('sqlite_kib_per_account_3_documents',+(bytes/1024/ACCOUNTS).toFixed(1));say('sqlite_write_ms_each',+(fillMs/ACCOUNTS/3).toFixed(2));

 // Another process keeps writing while the backup is taken, as the server would.
 const writer=join(root,'writer.mjs');
 writeFileSync(writer,`import {DocumentStore} from ${JSON.stringify(new URL('../engine/documents.js',import.meta.url).href)};
const s=new DocumentStore(process.argv[2]);let n=0,slowest=0;process.on('SIGTERM',()=>{console.log(JSON.stringify({n,slowest}));process.exit(0);});
console.log('ready');setInterval(()=>{const t=performance.now();s.upload('writer-'+n++,{mime:'text/plain',consent:true,text:'SYNTHETIC writer\\nDegree: master'});slowest=Math.max(slowest,performance.now()-t);},5);`);
 const child=spawn(process.execPath,[writer,file],{stdio:['ignore','pipe','inherit']});let output='';child.stdout.on('data',data=>{output+=data;});
 while(!output.includes('ready'))await new Promise(resolve=>setTimeout(resolve,20));
 await new Promise(resolve=>setTimeout(resolve,200));
 const [made,backupMs]=await timed(()=>backupDatabase({source:file,directory:join(dir,'backups'),kind:'documents'}));
 await new Promise(resolve=>setTimeout(resolve,200));
 const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill('SIGTERM');await stopped;
 const wrote=JSON.parse(output.trim().split('\n').at(-1));
 say('sqlite_backup_ms_while_writing',backupMs);say('sqlite_writes_during_backup_window',wrote.n);say('sqlite_slowest_write_ms',Math.round(wrote.slowest));
 assert.ok(wrote.n>10);assert.ok(made.manifest.tables.documents>=ACCOUNTS*3);
 await verifyBackup(made.path);

 // Accounts deleted after the backup must stay deleted after the restore.
 store=new DocumentStore(file);store.eraseOwner('student-1');store.eraseOwner('student-2');store.close();
 const ledger=readErasures(file),target=join(dir,'restored.sqlite');
 const [result,restoreMs]=await timed(()=>restoreDatabase({backup:made.path,target,erasures:ledger}));
 say('sqlite_restore_ms',restoreMs);assert.equal(result.erasuresApplied,2);
 const live=new DocumentStore(file),restored=new DocumentStore(target);
 assert.equal(restored.list('student-1').length,0);assert.equal(restored.list('student-2').length,0);
 for(const id of [0,3,Math.floor(ACCOUNTS/2),ACCOUNTS-1])assert.deepEqual(restored.snapshot('student-'+id),live.snapshot('student-'+id));
 live.close();restored.close();say('sqlite_restore','every sampled account identical; 2 later deletions kept');

 // The process is killed in the middle of writing; the next start must be clean.
 const crash=spawn(process.execPath,[writer,target],{stdio:['ignore','pipe','inherit']});
 await new Promise(resolve=>crash.stdout.once('data',resolve));await new Promise(resolve=>setTimeout(resolve,300));
 const gone=new Promise(resolve=>crash.once('exit',resolve));crash.kill('SIGKILL');await gone;
 const after=new DocumentStore(target);assert.equal(after.list('student-0').length,3);assert.ok(after.list('writer-0').length>=1);after.close();
 say('sqlite_restart_after_kill','opened, integrity check passed, committed records kept');

 // Rollback: the closed-pilot candidate opens the same file and reads it.
 const old=join(root,'pr194');
 const archive=spawnSync('git',['archive','2155bf5d822421fb51ae90271925c981f10d651c','engine','src','package.json'],{maxBuffer:1<<28,cwd:new URL('..',import.meta.url)});
 if(archive.status!==0){say('rollback_to_pr194','SKIPPED: commit 2155bf5 is not in this checkout');return;}
 mkdirSync(old);execFileSync('tar',['-x','-C',old],{input:archive.stdout});
 const previous=await import(pathToFileURL(join(old,'engine/documents.js')).href);
 const back=new previous.DocumentStore(target);assert.equal(back.list('student-0').length,3);back.upload('student-0',input('student-0',9));back.close();
 const forward=new DocumentStore(target);assert.equal(forward.list('student-0').length,4);forward.close();
 say('rollback_to_pr194','2155bf5 reads and writes the same file; this version reads it again');
}

async function postgres(){
 const bin=process.env.PG_BIN??'/usr/lib/postgresql/16/bin';
 if(!existsSync(join(bin,'initdb'))){say('postgres','SKIPPED: PostgreSQL server programs not installed');return;}
 const asRoot=process.getuid?.()===0,ids=asRoot?{uid:Number(execFileSync('id',['-u','postgres'])),gid:Number(execFileSync('id',['-g','postgres']))}:{};
 const dir=join(root,'pg');mkdirSync(dir,{mode:0o700});if(asRoot){chownSync(dir,ids.uid,ids.gid);chmodSync(root,0o711);}
 const run=(name,args,options={})=>{const out=spawnSync(join(bin,name),args,{...ids,cwd:dir,maxBuffer:1<<28,encoding:'utf8',env:{PATH:process.env.PATH,PGHOST:dir,PGUSER:'owner',LC_ALL:'C'},...options});if(out.status!==0)throw Error(`${name}: ${out.stderr||out.error}`);return out.stdout;};
 run('initdb',['-D',join(dir,'data'),'-U','owner','--auth=trust','--no-locale','-E','UTF8']);
 run('pg_ctl',['-D',join(dir,'data'),'-o',`-k ${dir} -c listen_addresses=''`,'-l',join(dir,'log'),'-w','start'],{stdio:'ignore'});
 try{
  const sql=(db,text,vars=[])=>run('psql',['-X','-q','-At','-v','ON_ERROR_STOP=1',...vars,'-d',db,'-f','-'],{input:text});
  const file=name=>readFileSync(new URL('../database/'+name,import.meta.url),'utf8');
  sql('postgres','CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  run('createdb',['live']);
  sql('live',file('durable-documents.sql'));sql('live',file('durable-review-documents.sql'));sql('live',file('durable-quota.sql'));
  sql('live',file('test-durable-documents.sql'));say('postgres_schema','production, review and quota SQL applied; storage self-test passed');
  // Stands in for Supabase's HTTP layer: the same function names, run as the
  // same restricted role.
  const quote=value=>value===null||value===undefined?'NULL':`$q$${typeof value==='object'?JSON.stringify(value):value}$q$`;
  const rpc=db=>async(url,{body})=>{
   const name=new URL(url).pathname.split('/').at(-1),args=JSON.parse(body);
   assert.match(name,/^bursyar_(review_)?document_(read|compare)$/);
   const call=Object.entries(args).map(([key,value])=>`${key}=>${quote(value)}${key==='p_state'?'::jsonb':''}`).join(',');
   const value=sql(db,`SET ROLE service_role; SELECT to_jsonb(public.${name}(${call}));`).trim();
   return new Response(value,{status:200,headers:{'content-type':'application/json'}});
  };
  const remote=(db,scope='production')=>new RemoteDocumentStore({url:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',key:'sb_secret_'+'synthetic'.repeat(4),fetchImpl:rpc(db),scope});
  const live=remote('live');
  for(const uid of ['alice','bob','carol'])for(let n=0;n<2;n++)await live.upload(uid,input(uid,n));
  await remote('live','review').upload('reviewer',input('reviewer',0));
  await live.eraseOwner('carol');await live.upload('carol',input('carol',5));
  const [,dumpMs]=await timed(async()=>run('pg_dump',['-Fc','-f',join(dir,'live.dump'),'live']));
  await live.eraseOwner('bob');await live.upload('alice',input('alice',7));
  const ledger=sql('live',"SELECT coalesce(jsonb_agg(jsonb_build_object('owner',owner_hash,'erasedAt',state->'planMeta'->>'erasedAt')),'[]') FROM bursyar_documents.owner_state WHERE state->'planMeta'->>'erasedAt' IS NOT NULL;").trim();
  run('createdb',['restored']);
  const [,restoreMs]=await timed(async()=>run('pg_restore',['--exit-on-error','-d','restored',join(dir,'live.dump')]));
  const restored=remote('restored');
  assert.equal((await restored.list('bob')).length,2,'before the replay the deleted account is back');
  sql('restored',file('replay-erasures-after-restore.sql'),['-v','ledger='+ledger]);
  assert.equal((await restored.list('bob')).length,0);
  assert.equal((await restored.list('alice')).length,2);
  assert.equal((await restored.list('carol')).length,1,'data added after an earlier deletion is kept');
  assert.equal((await remote('restored','review').list('reviewer')).length,1);
  assert.equal((await restored.list('reviewer')).length,0,'review and production stay apart');
  sql('restored',file('test-durable-documents.sql'));
  await restored.upload('bob',input('bob',8));assert.equal((await restored.list('bob')).length,1);
  const bytes=Number(sql('live','SELECT avg(pg_column_size(state)) FROM bursyar_documents.owner_state;'));
  say('postgres_backup_restore',{dumpMs,restoreMs,averageStoredRowBytes:Math.round(bytes),result:'restored, later deletion replayed, privileges intact'});
 }finally{run('pg_ctl',['-D',join(dir,'data'),'-m','immediate','stop'],{stdio:'ignore'});}
}
try{await sqlite();await postgres();console.log('REHEARSAL PASSED '+JSON.stringify(report));}
finally{rmSync(root,{recursive:true,force:true});}
