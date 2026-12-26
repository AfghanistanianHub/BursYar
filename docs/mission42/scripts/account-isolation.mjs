// Mission 42: two invented accounts, review enrolment rules, erase and stale saved-list replay over HTTP. Usage: node account-isolation.mjs <candidate root>
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const imp=p=>import(pathToFileURL(resolve(process.argv[2],p)).href);
const {createInferenceServer}=await imp('engine/http.js');const {DocumentStore}=await imp('engine/documents.js');const {createEnrollmentPolicy}=await imp('engine/enrollment-policy.js');
let bad=0;const check=(id,ok,d='')=>{if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'} ${id} ${d}`);};
const projectId='demo-bursyar',origin='https://staging.example.test',review={RENDER_EXTERNAL_URL:'https://bursyar-release-review.onrender.com',BURSYAR_STORAGE_SCOPE:'review',BURSYAR_REVIEW_PILOT_UIDS_JSON:'["alice","bob","carla"]'};
// Even if every public switch is set, the review service must stay closed.
const pilotEnrollment=createEnrollmentPolicy({...review,BURSYAR_ENROLLMENT_MODE:'public_beta',BURSYAR_PUBLIC_BETA_POLICY_VERSION:'x'},{legal:{approved:true,version:'x'}});
check('review service never becomes public beta',pilotEnrollment.mode!=='public_beta',pilotEnrollment.mode+' '+pilotEnrollment.reason);
check('production without approved text never becomes public beta',createEnrollmentPolicy({BURSYAR_ENROLLMENT_MODE:'public_beta',BURSYAR_PUBLIC_BETA_POLICY_VERSION:'x'}).mode!=='public_beta');
const user={alice:{email_verified:true,p:'password'},bob:{email_verified:true,p:'google.com'},carla:{email_verified:false,p:'password'},mallory:{email_verified:true,p:'password',bursyarDemo:true},anon:{p:'anonymous'}};
const verify=async t=>{const u=user[t];if(!u)throw Error('x');return {uid:t,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:t+'@example.test',email_verified:u.email_verified,...(u.bursyarDemo?{bursyarDemo:true}:{}),firebase:{sign_in_provider:u.p}};};
const documents=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m42-')),'d.db'));
const s=createInferenceServer({verify,projectId,origin,pilotEnrollment,documents,quota:{reserve(){throw Error();}},infer:async()=>{throw Error();}});await new Promise(q=>s.listen(0,'127.0.0.1',q));const base=`http://127.0.0.1:${s.address().port}`;
const call=async(u,m,p,b,o=origin)=>{const r=await fetch(base+p,{method:m,headers:{...(u?{authorization:'Bearer '+u}:{}),...(o?{origin:o}:{}),...(b?{'content-type':'application/json'}:{})},...(b?{body:JSON.stringify(b)}:{})});let j=null;try{j=await r.json();}catch{}return {s:r.status,j};};
const doc=t=>({consent:true,mime:'text/plain',text:t,requestId:randomUUID()});
const a=await call('alice','POST','/api/documents',doc('GPA: 3.60/4.0'));check('enrolled verified student can save',a.s===201,String(a.s));const id=a.j.id;
for(const [m,p,b] of [['GET',`/api/documents/${id}`],['DELETE',`/api/documents/${id}`],['POST',`/api/documents/${id}/review`,{decisions:{[a.j.pending[0].id]:{action:'accept'}}}],['POST',`/api/documents/${id}/map`,{}],['GET',`/api/family/alice/documents/${id}`],['GET','/api/family/alice/profile'],['GET','/api/family/alice/plans'],['GET','/api/family/alice/saved-scholarships']]){const r=await call('bob',m,p,b);check(`other student ${m} ${p.replace(id,'<id>')} refused`,r.s>=400&&!JSON.stringify(r.j).includes('3.6'),String(r.s));}
check('other student list and export are empty',(await call('bob','GET','/api/documents')).j.length===0&&!JSON.stringify((await call('bob','GET','/api/export')).j).includes('3.60'));
for(const u of ['carla','mallory','anon','nobody',null]){const r=[];for(const p of ['/api/documents','/api/profile','/api/plans','/api/saved-scholarships','/api/export','/api/language'])r.push((await call(u,'GET',p)).s);check(`${u??'signed out'} has no private access`,r.every(x=>x===401||x===403),r.join());}
check('wrong origin refused',(await call('alice','GET','/api/documents',null,'https://evil.example')).s===403);
check('nothing reaches the profile before a decision',JSON.stringify((await call('alice','GET','/api/profile')).j)==='{}');
await call('alice','POST',`/api/documents/${id}/review`,{decisions:{[a.j.pending[0].id]:{action:'accept'}}});const p=(await call('alice','GET','/api/profile')).j;check('accepted value is never verified',p.gpa?.verificationStatus!=='verified'&&p.gpa?.origin==='document_extracted',JSON.stringify(p.gpa).slice(0,220));
const forged=await call('alice','PUT','/api/profile',{gpa:{gpa:4,scale:4,origin:'issuer_verified',verificationStatus:'verified'}});const p2=(await call('alice','GET','/api/profile')).j;check('student cannot mark a value as verified',!/"issuer_verified"|"verificationStatus":"verified"/.test(JSON.stringify(p2)),'update '+forged.s);
const before=(await call('alice','GET','/api/saved-scholarships')).j;console.log('NOTE saved list shape',JSON.stringify(before));
const e=await call('alice','DELETE','/api/erase');check('erase succeeds',e.s===200);
check('erased documents, profile and plans are gone',(await call('alice','GET','/api/documents')).j.length===0&&JSON.stringify((await call('alice','GET','/api/profile')).j)==='{}');
const replay=await call('alice','PUT','/api/saved-scholarships',{version:before.version,erasedAt:before.erasedAt??null,ids:['oxford-clarendon-exclusions'],requestId:randomUUID()});check('a stale device cannot bring back a saved list after erase',replay.s===409&&(await call('alice','GET','/api/saved-scholarships')).j.ids.length===0,replay.s+' '+JSON.stringify(replay.j).slice(0,160));
s.close();s.closeAllConnections();documents.close();console.log('failures',bad);process.exit(bad?1:0);
