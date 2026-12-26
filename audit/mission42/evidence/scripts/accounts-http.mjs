// Two accounts through the real HTTP server and SQLite file: isolation, unverified e-mail, export, erase, restart.
import {mkdtempSync,readFileSync,readdirSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const R=process.env.AUDIT_ROOT+'/engine/';const {DocumentStore}=await import(R+'documents.js');const {createInferenceServer}=await import(R+'http.js');
const dir=mkdtempSync(join(tmpdir(),'m42h-')),file=join(dir,'d.db');let documents=new DocumentStore(file);const origin='http://127.0.0.1:1';const P='demo-bursyar';let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'PASS':'FAIL',n,x);};
const tokens={a:{uid:'alice',email:'a@example.test',email_verified:true,firebase:{sign_in_provider:'password'}},b:{uid:'bob',email:'b@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'}},u:{uid:'unv',email:'u@example.test',email_verified:false,firebase:{sign_in_provider:'password'}},anon:{uid:'an',firebase:{sign_in_provider:'anonymous'}},wrongaud:{uid:'alice',aud:'other',email_verified:true,firebase:{sign_in_provider:'password'}}};
const make=()=>createInferenceServer({projectId:P,origin,documents,quota:{reserve(){throw Error('none')}},infer:async()=>{throw Error('none')},verify:async t=>{if(!tokens[t])throw Error('bad');return {aud:P,iss:'https://securetoken.google.com/'+P,bursyarDemo:true,...tokens[t]};}});
let api=make();const listen=()=>new Promise(r=>api.listen(0,'127.0.0.1',r));await listen();
const call=async(t,m,p,b)=>{const r=await fetch(`http://127.0.0.1:${api.address().port}${p}`,{method:m,headers:{...(t?{authorization:'Bearer '+t}:{}),origin,'content-type':'application/json'},...(b!==undefined?{body:JSON.stringify(b)}:{})});let j=null;const s=await r.text();try{j=JSON.parse(s);}catch{}return {s:r.status,j,raw:s};};
const SECRET='ZXSECRETMARK';
const up=await call('a','POST','/api/documents',{text:`Degree: bachelor\nGPA: 3.41/4.0\n${SECRET}`,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr'});ok('A uploads',up.s<300,up.s);const id=up.j.id??up.j.document?.id;
for(const [n,m,p,b] of [['read','GET','/api/documents/'+id],['review','POST',`/api/documents/${id}/review`,{decisions:{}}],['delete','DELETE','/api/documents/'+id]]){const r=await call('b',m,p,b);ok(`B cannot ${n} A's document`,r.s>=400&&!r.raw.includes(SECRET),r.s);}
const lb=await call('b','GET','/api/documents');ok("B's list has nothing of A",!lb.raw.includes(id)&&!lb.raw.includes(SECRET),lb.s);
const eb=await call('b','GET','/api/export');ok("B's export has nothing of A",!eb.raw.includes(SECRET),eb.s);
for(const t of ['u','anon','wrongaud','nope',null])for(const p of ['/api/documents','/api/export','/api/profile']){const r=await call(t,'GET',p);ok(`${t} refused ${p}`,r.s===401||r.s===403,r.s+' '+(r.raw.slice(0,90)));}
const eraseAs=await call('u','DELETE','/api/erase');ok('unverified cannot erase',eraseAs.s>=400,eraseAs.s);
const ea=await call('a','GET','/api/export');ok("A's export holds own source text",ea.raw.includes(SECRET),ea.s+' keys '+Object.keys(ea.j??{}).join(','));
ok('A document still intact after B attempts',(await call('a','GET','/api/documents/'+id)).s===200);
for(const m of ['DELETE']){const r=await call('a',m,'/api/erase');console.log('erase via',m,r.s,r.raw.slice(0,200));}
const after=await call('a','GET','/api/documents');ok('A list empty after erase',!after.raw.includes(id),after.s);
api.closeAllConnections();api.close();documents.close();const raw=Buffer.concat(readdirSync(dir).map(f=>readFileSync(join(dir,f))));ok('erased text absent from database file bytes',!raw.includes(SECRET),raw.length+' bytes');
documents=new DocumentStore(file);api=make();await listen();const r2=await call('a','GET','/api/export');ok('still absent after restart',!r2.raw.includes(SECRET),r2.s);console.log('failures',bad);process.exit(0);
