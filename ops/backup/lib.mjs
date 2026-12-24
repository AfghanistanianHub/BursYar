import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
export const FORMAT='bursyar-backup-1';
export const sha256=data=>createHash('sha256').update(data).digest('hex');

/** Turn a postgres:// address into PG* variables, so no password is ever a
 * command argument. TLS is required unless the address says otherwise. */
export function pgEnvironment(address){
 const url=new URL(address);
 if(!['postgres:','postgresql:'].includes(url.protocol))throw Error('The database address must start with postgresql://');
 const value={PATH:process.env.PATH,LANG:'C.UTF-8',PGHOST:url.searchParams.get('host')??decodeURIComponent(url.hostname),PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:decodeURIComponent(url.pathname.slice(1))||'postgres',PGSSLMODE:url.searchParams.get('sslmode')??'require',PGCONNECT_TIMEOUT:'20',PGAPPNAME:'bursyar-backup'};
 const root=url.searchParams.get('sslrootcert');if(root)value.PGSSLROOTCERT=root;
 return value;
}
/** Run a program and return its output. Error text names the program and its own
 * message; the environment, which holds the password, is never included. */
export function run(command,args,{env={PATH:process.env.PATH},input}={}){
 const result=spawnSync(command,args,{env,input,maxBuffer:512*1024*1024});
 if(result.error)throw Error(`${command}: ${result.error.code??'could not start'}`);
 if(result.status!==0)throw Error(`${command} failed: ${String(result.stderr).trim().slice(0,600)}`);
 return result.stdout;
}
/** Encrypted files start with one line of facts, so a file explains itself. */
export const pack=(facts,data)=>Buffer.concat([Buffer.from(JSON.stringify({format:FORMAT,...facts,sha256:sha256(data)})+'\n'),data]);
export function unpack(buffer,kind){
 const end=buffer.indexOf(10);let facts;
 try{facts=JSON.parse(buffer.subarray(0,end));}catch{throw Error('This is not a BursYar backup file');}
 const data=buffer.subarray(end+1);
 if(facts?.format!==FORMAT||facts.kind!==kind)throw Error(`This is not a BursYar ${kind} file`);
 if(sha256(data)!==facts.sha256)throw Error('The backup file is damaged');
 return {facts,data};
}
/** Rows per table inside a dump, read from the dump itself. */
export function countRows(dump){
 const sql=run('pg_restore',['--data-only','--file=-'],{input:dump}).toString(),rows={};let table=null;
 for(const line of sql.split('\n')){
  if(table){if(line==='\\.')table=null;else rows[table]++;}
  else{const match=/^COPY ([\w.]+) \(.*\) FROM stdin;$/.exec(line);if(match)rows[table=match[1]]=0;}
 }
 return rows;
}
/** Join deletion lists; the latest deletion time wins for each account. */
export function mergeLedgers(lists){
 const all=new Map();
 for(const row of lists.flat()){
  if(!/^[a-f0-9]{64}$/.test(row?.owner??'')||Number.isNaN(Date.parse(row.erasedAt)))throw Error('A deletion list is damaged');
  if(!all.has(row.owner)||Date.parse(row.erasedAt)>Date.parse(all.get(row.owner)))all.set(row.owner,row.erasedAt);
 }
 return [...all].map(([owner,erasedAt])=>({owner,erasedAt}));
}
