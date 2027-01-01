import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,readdirSync,statSync,openSync,writeSync,closeSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {VerificationStore} from '../engine/verification.js';
import {createDocumentStorage} from '../engine/document-storage.js';
import {sqliteCapacity,storageProblem} from '../engine/sqlite-guard.js';
import {backupDatabase,verifyBackup,restoreDatabase,readErasures,pruneBackups} from '../engine/storage-backup.js';
const text=(uid,n=0)=>({mime:'text/plain',consent:true,text:`SYNTHETIC ${uid} ${n}\nDegree: bachelor\n${'x'.repeat(8000)}`});
function scratch(t){const dir=mkdtempSync(join(tmpdir(),'bursyar-m34-storage-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}

test('capacity settings are validated and startup stops on a bad one',async t=>{
 const dir=scratch(t);
 assert.equal(sqliteCapacity(undefined),400*1024*1024);
 for(const bad of ['0','-5','1GB','1e9','99','9999999999999'])await assert.rejects(createDocumentStorage({BURSYAR_DOCUMENT_DB:join(dir,'a.sqlite'),BURSYAR_DOCUMENT_DB_MAX_BYTES:bad}),/BURSYAR_DOCUMENT_DB_MAX_BYTES/);
});
test('a full database refuses new records clearly, keeps old ones and still deletes',t=>{
 const store=new DocumentStore(join(scratch(t),'d.sqlite'),{maxBytes:1024*1024});
 let failure,saved=0;const owners=[];
 for(let i=0;i<400&&!failure;i++){const uid='u'+i;try{store.upload(uid,text(uid));owners.push(uid);saved++;}catch(error){failure=error;}}
 assert.equal(storageProblem(failure),'storage_capacity_reached');
 assert.ok(saved>20);
 assert.equal(store.list(owners[0]).length,1);
 for(const uid of owners.slice(0,10))store.eraseOwner(uid);
 store.upload('later',text('later'));
 assert.equal(store.list('later').length,1);
 store.close();
});
test('a damaged database is refused, never served or overwritten',t=>{
 const file=join(scratch(t),'d.sqlite');
 const store=new DocumentStore(file);for(let i=0;i<30;i++)store.upload('u'+i,text('u'+i));store.close();
 const fd=openSync(file,'r+');writeSync(fd,Buffer.alloc(4096*6,0x5a),0,4096*6,4096*8);closeSync(fd);
 const before=readFileSync(file);
 assert.throws(()=>new DocumentStore(file),/integrity check|malformed/);
 assert.ok(readFileSync(file).equals(before));
});
test('backup, verify and restore keep every record and every private permission',async t=>{
 const dir=scratch(t),file=join(dir,'d.sqlite'),store=new DocumentStore(file);
 for(const uid of ['alice','bob'])for(let i=0;i<3;i++)store.upload(uid,text(uid,i));
 const {path,manifest}=await backupDatabase({source:file,directory:join(dir,'backups'),kind:'documents'});
 assert.equal(manifest.tables.documents,6);
 assert.equal(statSync(path).mode&0o777,0o600);assert.equal(statSync(join(dir,'backups')).mode&0o777,0o700);
 assert.ok(!readdirSync(join(dir,'backups')).some(name=>name.endsWith('.partial')));
 assert.deepEqual(await verifyBackup(path),manifest);
 const target=join(dir,'restored.sqlite');
 await restoreDatabase({backup:path,target,erasures:readErasures(file)});
 const restored=new DocumentStore(target);
 assert.deepEqual(restored.snapshot('alice'),store.snapshot('alice'));
 assert.deepEqual(restored.snapshot('bob'),store.snapshot('bob'));
 restored.close();store.close();
});
test('restore never overwrites, never accepts an altered backup and demands the erasure ledger',async t=>{
 const dir=scratch(t),file=join(dir,'d.sqlite'),store=new DocumentStore(file);store.upload('alice',text('alice'));store.close();
 const {path}=await backupDatabase({source:file,directory:join(dir,'b'),kind:'documents'});
 await assert.rejects(restoreDatabase({backup:path,target:file,erasures:[]}),/already exists/);
 await assert.rejects(restoreDatabase({backup:path,target:join(dir,'n.sqlite')}),/Erasure ledger required/);
 await assert.rejects(restoreDatabase({backup:path,target:join(dir,'n.sqlite'),erasures:[{owner:'alice',erasedAt:'x'}]}),/ledger invalid/);
 const bytes=readFileSync(path);bytes[bytes.length-10]^=1;writeFileSync(path,bytes);
 await assert.rejects(restoreDatabase({backup:path,target:join(dir,'n.sqlite'),erasures:[]}),/does not match/);
 assert.ok(!readdirSync(dir).some(name=>name.startsWith('n.sqlite')));
});
test('an account deleted after the backup stays deleted, and later use of an account survives',async t=>{
 const dir=scratch(t),file=join(dir,'d.sqlite'),store=new DocumentStore(file);
 store.upload('returned',text('returned',1));store.eraseOwner('returned');store.upload('returned',text('returned',2));
 store.upload('leaver',text('leaver'));store.upload('stayer',text('stayer'));
 const {path}=await backupDatabase({source:file,directory:join(dir,'b'),kind:'documents'});
 store.eraseOwner('leaver');
 const target=join(dir,'restored.sqlite');
 const result=await restoreDatabase({backup:path,target,erasures:readErasures(file)});
 assert.equal(result.erasuresApplied,1);
 const restored=new DocumentStore(target);
 assert.equal(restored.list('leaver').length,0);
 assert.equal(restored.listPlanMeta('leaver').erasedAt,store.listPlanMeta('leaver').erasedAt,'other devices still learn of the deletion');
 assert.equal(restored.list('returned').length,1);assert.equal(restored.list('stayer').length,1);
 restored.close();store.close();
 assert.ok(!readFileSync(target).includes('SYNTHETIC leaver'),'no text is left in free pages');
});
test('verification requests follow the same deletion rule by their own dates',async t=>{
 const dir=scratch(t),documents=join(dir,'d.sqlite'),file=join(dir,'v.sqlite'),docs=new DocumentStore(documents),store=new VerificationStore(file);
 const add=(uid,id,at)=>store.db.prepare('INSERT INTO verification_requests VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,store.owner(uid),'doc','provider',null,'PENDING',1,at,at,at,null);
 add('leaver','1','2026-01-01T00:00:00.000Z');add('stayer','2','2026-01-01T00:00:00.000Z');add('leaver','3','2999-01-01T00:00:00.000Z');
 const {path}=await backupDatabase({source:file,directory:join(dir,'b'),kind:'verifications'});
 docs.eraseOwner('leaver');
 await restoreDatabase({backup:path,target:join(dir,'r.sqlite'),erasures:readErasures(documents)});
 const restored=new DatabaseSync(join(dir,'r.sqlite'),{readOnly:true});
 assert.deepEqual(restored.prepare('SELECT id FROM verification_requests ORDER BY id').all().map(r=>r.id),['2','3']);
 restored.close();store.close();docs.close();
});
test('pruning removes only old finished backups of its kind and always keeps the newest',async t=>{
 const dir=scratch(t),file=join(dir,'d.sqlite'),directory=join(dir,'b');new DocumentStore(file).close();
 for(const day of [1,5,20])await backupDatabase({source:file,directory,kind:'documents',now:new Date(Date.UTC(2026,0,day))});
 mkdirSync(join(directory,'other'));writeFileSync(join(directory,'notes.txt'),'keep');
 const now=new Date(Date.UTC(2026,5,1));
 assert.throws(()=>pruneBackups({directory,kind:'documents',now}),/Retention/);
 assert.throws(()=>pruneBackups({directory,kind:'documents',maxAgeDays:1,keepAtLeast:0,now}),/kept/);
 assert.equal(pruneBackups({directory,kind:'quota',maxAgeDays:1,now}).removed.length,0);
 const result=pruneBackups({directory,kind:'documents',maxAgeDays:7,now});
 assert.equal(result.removed.length,2);assert.equal(result.kept,1);
 assert.ok(readdirSync(directory).some(name=>name.startsWith('documents-20260120')));
 assert.ok(readdirSync(directory).includes('notes.txt'));
});
