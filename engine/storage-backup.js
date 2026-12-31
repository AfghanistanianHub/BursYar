// Backup and restore for the private SQLite databases (documents, verifications,
// quota). Everything here works on files named by the caller; nothing reads the
// server's environment, so a command can never pick up a live database by itself.
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {createReadStream,chmodSync,closeSync,constants,existsSync,fsyncSync,linkSync,lstatSync,mkdirSync,openSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,isAbsolute,join} from 'node:path';
import {assertIntact,rollBack} from './sqlite-guard.js';
const KINDS=Object.freeze({
 documents:['documents','profiles','personal_details','profile_history','majority_transfers','ai_consent','plans','plan_meta','saved_scholarships'],
 verifications:['verification_requests','verification_events'],
 quota:['quota']
});
const OWNED=['documents','profiles','personal_details','ai_consent','profile_history','plans','saved_scholarships'];
const FORMAT=1,HASH=/^[a-f0-9]{64}$/,NAME=/^(documents|verifications|quota)-(\d{8}T\d{9}Z)-[a-f0-9]{8}\.sqlite$/;
export const STORAGE_KINDS=Object.freeze(Object.keys(KINDS));
function tablesFor(kind){if(!Object.hasOwn(KINDS,kind))throw Error('Unknown storage kind');return KINDS[kind];}
function privateDirectory(path,{create=false}={}){
 if(typeof path!=='string'||!isAbsolute(path))throw Error('Absolute directory path required');
 if(create&&!existsSync(path))mkdirSync(path,{mode:0o700});
 const stat=lstatSync(path);
 if(!stat.isDirectory()||stat.isSymbolicLink()||stat.uid!==process.getuid()||(stat.mode&0o077))throw Error('Private directory (owner only) required');
}
function privateFile(path){
 if(typeof path!=='string'||!isAbsolute(path))throw Error('Absolute file path required');
 const stat=lstatSync(path);
 if(!stat.isFile()||stat.uid!==process.getuid()||(stat.mode&0o077))throw Error('Private file (owner only) required');
 return stat;
}
function sync(path){const fd=openSync(path,constants.O_RDONLY);try{fsyncSync(fd);}finally{closeSync(fd);}}
async function digest(path){const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);return hash.digest('hex');}
function counts(db,kind){return Object.fromEntries(tablesFor(kind).map(table=>[table,db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n]));}
const isStamp=value=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value));

// VACUUM INTO takes one read transaction, so the copy is consistent while the
// server keeps running. A plain file copy is not.
export async function backupDatabase({source,directory,kind,now=new Date()}){
 tablesFor(kind);privateFile(source);privateDirectory(directory,{create:true});
 const name=`${kind}-${now.toISOString().replace(/[-:.]/g,'')}-${randomBytes(4).toString('hex')}.sqlite`;
 const file=join(directory,name),partial=file+'.partial';
 try{
  const db=new DatabaseSync(source,{readOnly:true});
  try{db.exec('PRAGMA busy_timeout=5000');db.prepare('VACUUM INTO ?').run(partial);}finally{db.close();}
  chmodSync(partial,0o600);
  const copy=new DatabaseSync(partial,{readOnly:true});
  let tables;
  try{assertIntact(copy,{full:true});tables=counts(copy,kind);}finally{copy.close();}
  sync(partial);
  const manifest={format:FORMAT,kind,file:name,createdAt:now.toISOString(),bytes:lstatSync(partial).size,sha256:await digest(partial),tables};
  linkSync(partial,file);
  // The manifest is written last: a backup without one is incomplete.
  writeFileSync(file+'.json',JSON.stringify(manifest,null,1)+'\n',{mode:0o600,flag:'wx'});
  sync(file+'.json');sync(directory);
  return {path:file,manifest};
 }finally{rmSync(partial,{force:true});}
}
export async function verifyBackup(file){
 const stat=privateFile(file);privateFile(file+'.json');
 const manifest=JSON.parse(readFileSync(file+'.json','utf8'));
 if(manifest?.format!==FORMAT||!Object.hasOwn(KINDS,manifest.kind)||!HASH.test(manifest.sha256??'')||!isStamp(manifest.createdAt))throw Error('Backup manifest invalid');
 if(stat.size!==manifest.bytes||await digest(file)!==manifest.sha256)throw Error('Backup does not match its manifest');
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  assertIntact(db,{full:true});
  if(JSON.stringify(counts(db,manifest.kind))!==JSON.stringify(manifest.tables))throw Error('Backup row counts do not match its manifest');
 }finally{db.close();}
 return manifest;
}

// Who asked for deletion, and when. Owners are SHA-256 hashes of account ids. The
// ledger is taken from the newest database that can still be read, so that a
// restore cannot bring back an account deleted after the backup was made.
export function readErasures(source){
 privateFile(source);
 const db=new DatabaseSync(source,{readOnly:true});
 try{return db.prepare('SELECT owner,erased_at AS erasedAt FROM plan_meta WHERE erased_at IS NOT NULL ORDER BY owner').all().map(row=>({...row}));}
 finally{db.close();}
}
export function parseErasures(value){
 if(!Array.isArray(value))throw Error('Erasure ledger invalid');
 const newest=new Map();
 for(const entry of value){
  if(!entry||!HASH.test(entry.owner??'')||!isStamp(entry.erasedAt))throw Error('Erasure ledger invalid');
  if(!(newest.get(entry.owner)>=entry.erasedAt))newest.set(entry.owner,entry.erasedAt);
 }
 return [...newest].map(([owner,erasedAt])=>({owner,erasedAt}));
}
function replayErasures(db,kind,erasures){
 let applied=0;
 db.exec('PRAGMA secure_delete=ON; BEGIN IMMEDIATE');
 try{
  for(const {owner,erasedAt} of erasures){
   if(kind==='documents'){
    const known=db.prepare('SELECT erased_at FROM plan_meta WHERE owner=?').get(owner)?.erased_at;
    // The backup already contains this deletion; what is stored came later.
    if(known&&Date.parse(known)>=Date.parse(erasedAt))continue;
    for(const table of OWNED)db.prepare(`DELETE FROM ${table} WHERE owner=?`).run(owner);
    db.prepare('INSERT INTO plan_meta VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET pruned_through=excluded.pruned_through,erased_at=excluded.erased_at').run(owner,erasedAt,erasedAt);
    applied++;
   }else if(kind==='verifications'){
    // This database has no deletion mark, so each row is judged by its own time.
    const requests=db.prepare('DELETE FROM verification_requests WHERE owner=? AND julianday(created_at)<=julianday(?)').run(owner,erasedAt).changes;
    const events=db.prepare('DELETE FROM verification_events WHERE owner=? AND julianday(at)<=julianday(?)').run(owner,erasedAt).changes;
    if(requests+events)applied++;
   }
  }
  db.exec('COMMIT');
 }catch(error){rollBack(db);throw error;}
 return applied;
}
// Restores into a new file only. The caller must pass the ledger, or say in so
// many words that none could be recovered.
export async function restoreDatabase({backup,target,erasures,acceptMissingErasures=false}){
 const manifest=await verifyBackup(backup);
 if(typeof target!=='string'||!isAbsolute(target))throw Error('Absolute file path required');
 privateDirectory(dirname(target));
 for(const suffix of ['','-journal','-wal','-shm'])if(existsSync(target+suffix))throw Error('Restore target already exists; nothing was overwritten');
 if(erasures===undefined&&manifest.kind!=='quota'&&!acceptMissingErasures)throw Error('Erasure ledger required: without it, accounts deleted after this backup would come back');
 const ledger=erasures===undefined?[]:parseErasures(erasures);
 const partial=`${target}.${randomBytes(4).toString('hex')}.partial`;
 try{
  const source=new DatabaseSync(backup,{readOnly:true});
  try{source.prepare('VACUUM INTO ?').run(partial);}finally{source.close();}
  chmodSync(partial,0o600);
  const db=new DatabaseSync(partial);let erasuresApplied,tables;
  try{erasuresApplied=replayErasures(db,manifest.kind,ledger);assertIntact(db,{full:true});tables=counts(db,manifest.kind);}finally{db.close();}
  sync(partial);
  // link fails if the target appeared meanwhile; rename would replace it.
  linkSync(partial,target);sync(dirname(target));
  return {kind:manifest.kind,createdAt:manifest.createdAt,erasuresApplied,tables};
 }finally{for(const suffix of ['','-journal'])rmSync(partial+suffix,{force:true});}
}

// Deletes only finished backups of one kind, by the age in their own name. The
// newest `keepAtLeast` always stay, so a stopped schedule cannot remove the last.
export function pruneBackups({directory,kind,maxAgeDays,keepAtLeast=1,now=new Date()}){
 tablesFor(kind);privateDirectory(directory);
 if(!(Number.isFinite(maxAgeDays)&&maxAgeDays>0))throw Error('Retention in days required');
 if(!(Number.isInteger(keepAtLeast)&&keepAtLeast>=1))throw Error('At least one backup must be kept');
 const at=stamp=>Date.parse(stamp.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(\d{3})Z$/,'$1-$2-$3T$4:$5:$6.$7Z'));
 const found=readdirSync(directory).map(name=>[name,NAME.exec(name)]).filter(([name,match])=>match?.[1]===kind&&existsSync(join(directory,name+'.json')))
  .map(([name,match])=>({name,at:at(match[2])})).sort((a,b)=>b.at-a.at);
 const removed=[];
 for(const {name,at:made} of found.slice(keepAtLeast)){
  if(now.getTime()-made<=maxAgeDays*86400000)continue;
  rmSync(join(directory,name));rmSync(join(directory,name+'.json'));removed.push(name);
 }
 return {removed,kept:found.length-removed.length};
}
