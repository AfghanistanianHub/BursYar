import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import worker,{runCheck} from './worker.js';
import {mergeLedgers,pack,pgEnvironment,unpack} from './lib.mjs';
const TOKEN='t'.repeat(40),HOUR=3600e3,NOW=Date.parse('2026-12-28T12:00:00Z');
const name=ms=>new Date(ms).toISOString().replace(/[:.]/g,'-');
class Bucket{
 files=new Map();pageSize=2;
 add(key,at,meta={}){this.files.set(key,{body:'x',uploaded:new Date(at),customMetadata:meta});}
 async list({prefix,startAfter='',cursor}){
  const keys=[...this.files.keys()].filter(k=>k.startsWith(prefix)&&k>(cursor??startAfter)).sort(),page=keys.slice(0,this.pageSize);
  return {objects:page.map(key=>({key,...this.files.get(key)})),truncated:keys.length>page.length,cursor:page.at(-1)};
 }
 async get(key){const f=this.files.get(key);return f?{text:async()=>f.body}:null;}
 async put(key,body,options={}){if(options.onlyIf&&this.files.has(key))return null;this.files.set(key,{body,uploaded:new Date(),customMetadata:options.customMetadata});return {key};}
}
const setup=(extra={})=>{const sent=[];return {sent,env:{BACKUPS:new Bucket(),EMAIL:{send:async m=>{sent.push(m);}},ALERT_FROM:'a@example.com',ALERT_TO:'b@example.com',UPLOAD_TOKEN:TOKEN,...extra}};};
const fresh=(env,at,owners='20')=>{env.BACKUPS.add(`dumps/${name(at)}-a.age`,at,{owners});env.BACKUPS.add(`ledgers/${name(at)}-a.age`,at,{owners});};
const post=(env,{path='/v1/dump',token=TOKEN,body='age-encryption.org/v1\nsecret',sum}={})=>worker.fetch(new Request('https://w.example'+path,{method:'POST',body,headers:{authorization:'Bearer '+token,'x-owners':'3','x-content-sha256':sum??createHash('sha256').update(body).digest('hex')}}),env);

test('only an encrypted file with the right key and checksum is stored',async()=>{
 const {env}=setup();
 assert.equal((await post(env,{token:'wrong'})).status,404);
 assert.equal((await post(env,{body:'{"profile":"plain"}'})).status,415);
 assert.equal((await post(env,{sum:'0'.repeat(64)})).status,422);
 assert.equal(env.BACKUPS.files.size,0);
 assert.equal((await post(env)).status,201);
 assert.match([...env.BACKUPS.files.keys()][0],/^dumps\/2\d{3}-/);
});
test('a missing or short server secret closes the door',async()=>{
 for(const UPLOAD_TOKEN of [undefined,'','short']){const {env}=setup({UPLOAD_TOKEN});assert.equal((await post(env,{token:String(UPLOAD_TOKEN??'')})).status,404);}
});
test('no request can read, replace or delete a file',async()=>{
 const {env}=setup();await post(env);const key=[...env.BACKUPS.files.keys()][0];
 for(const method of ['GET','PUT','DELETE'])assert.equal((await worker.fetch(new Request('https://w.example/'+key,{method,headers:{authorization:'Bearer '+TOKEN}}),env)).status,404);
 assert.equal(env.BACKUPS.files.size,1);
});
test('a stopped backup raises one alert, a reminder after six hours, then an all-clear',async()=>{
 const {env,sent}=setup();fresh(env,NOW-27*HOUR);
 await runCheck(env,NOW);await runCheck(env,NOW+300e3);assert.equal(sent.length,1);
 assert.match(sent[0].text,/Daily backup/);assert.match(sent[0].text,/deletion list/);
 await runCheck(env,NOW+6*HOUR);assert.equal(sent.length,2);
 fresh(env,NOW+6*HOUR);await runCheck(env,NOW+6*HOUR+300e3);assert.match(sent[2].subject,/back to normal/);
});
test('nothing at all in storage is a problem, not silence',async()=>{
 const {env,sent}=setup();await runCheck(env,NOW);assert.match(sent[0].text,/nothing received/);
});
test('healthy storage sends one weekly report, across list pages',async()=>{
 const {env,sent}=setup();for(let i=0;i<7;i++)fresh(env,NOW-i*HOUR);
 await runCheck(env,NOW);await runCheck(env,NOW+300e3);assert.equal(sent.length,1);assert.match(sent[0].subject,/all well/);
 fresh(env,NOW+7*24*HOUR);await runCheck(env,NOW+7*24*HOUR);assert.equal(sent.length,2);
});
test('a backup that lost most accounts is reported and does not become normal',async()=>{
 const {env,sent}=setup();fresh(env,NOW-HOUR,'100');await runCheck(env,NOW-HOUR+1);
 fresh(env,NOW,'0');await runCheck(env,NOW+1);await runCheck(env,NOW+7*HOUR/7);
 assert.match(sent.at(-1).text,/holds 0 accounts, the earlier one held 100/);
});
test('if email fails, the next run tries again',async()=>{
 const {env,sent}=setup();const good=env.EMAIL;env.EMAIL={send:async()=>{throw Error('down');}};
 await assert.rejects(runCheck(env,NOW));env.EMAIL=good;await runCheck(env,NOW+300e3);assert.equal(sent.length,1);
});
test('the website must fail twice before an alert',async t=>{
 const {env,sent}=setup({HEALTH_URL:'https://site.example/health'});fresh(env,NOW);
 let reply=()=>Response.json({ok:true});t.mock.method(globalThis,'fetch',async()=>reply());
 await runCheck(env,NOW);sent.length=0;
 reply=()=>new Response('no',{status:503});await runCheck(env,NOW+1);assert.equal(sent.length,0);
 await runCheck(env,NOW+2);assert.match(sent[0].text,/status 503/);
 reply=()=>Response.json({ok:true});await runCheck(env,NOW+3);assert.match(sent[1].subject,/back to normal/);
});
test('files explain themselves and damage is noticed',()=>{
 const file=pack({kind:'dump',owners:1},Buffer.from('data\nmore'));
 assert.equal(unpack(file,'dump').data.toString(),'data\nmore');
 assert.throws(()=>unpack(file,'ledger'));const bad=Buffer.from(file);bad[bad.length-1]^=1;assert.throws(()=>unpack(bad,'dump'),/damaged/);
});
test('deletion lists merge to the latest time and refuse damage',()=>{
 const owner='a'.repeat(64);
 assert.deepEqual(mergeLedgers([[{owner,erasedAt:'2026-12-02T00:00:00.000Z'}],[{owner,erasedAt:'2026-12-01T00:00:00.000Z'}]]),[{owner,erasedAt:'2026-12-02T00:00:00.000Z'}]);
 assert.throws(()=>mergeLedgers([[{owner:'x',erasedAt:'2026-12-01'}]]));
});
test('the database address requires TLS by default',()=>{
 const env=pgEnvironment('postgresql://u:p%40ss@db.example:6543/postgres');
 assert.equal(env.PGSSLMODE,'require');assert.equal(env.PGPASSWORD,'p@ss');
});
