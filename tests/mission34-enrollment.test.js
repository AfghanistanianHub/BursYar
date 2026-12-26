import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createEnrollmentPolicy,describeEnrollment} from '../engine/enrollment-policy.js';
import {legalStatus,isLegalTextApproved} from '../engine/legal-status.js';
import {createInferenceServer} from '../engine/http.js';
import {DocumentStore} from '../engine/documents.js';

const legal={approved:true,version:'synthetic-1.0',approvedBy:'Synthetic Test Approver',approvedAt:'2026-01-01'};
const betaEnv={BURSYAR_ENROLLMENT_MODE:'public_beta',BURSYAR_PUBLIC_BETA_POLICY_VERSION:'synthetic-1.0'};
const REVIEW='https://bursyar-release-review.onrender.com';
const projectId='demo-bursyar',origin='http://localhost:5173';
const user=(uid,extra={})=>({uid,aud:projectId,iss:`https://securetoken.google.com/${projectId}`,email:`${uid}@example.test`,email_verified:true,firebase:{sign_in_provider:'password'},...extra});
const accounts={
 alice:user('alice'),bob:user('bob',{firebase:{sign_in_provider:'google.com'}}),
 unverified:user('unverified',{email_verified:false}),
 googleUnverified:user('googleUnverified',{email_verified:false,firebase:{sign_in_provider:'google.com'}}),
 github:user('github',{firebase:{sign_in_provider:'github.com'}}),
 anonymous:user('anonymous',{firebase:{sign_in_provider:'anonymous'}}),
 noEmail:user('noEmail',{email:undefined}),
 pilot:user('pilot',{bursyarDemo:true}),
 foreign:user('foreign',{aud:'another-project'})
};
// A disabled or revoked account makes Firebase verification itself fail.
const verify=async token=>{if(!Object.hasOwn(accounts,token))throw Error('auth/user-disabled');return accounts[token];};

async function withServer(pilotEnrollment,run,existing){
 const dir=existing??mkdtempSync(join(tmpdir(),'bursyar-m34-'));
 const documents=new DocumentStore(join(dir,'documents.sqlite'));
 const server=createInferenceServer({verify,projectId,pilotEnrollment,documents,origin,quota:{reserve(){throw Error('no inference');}},infer:async()=>{throw Error('no model');},diagnose(){}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const call=(token,path,method='GET',body)=>fetch(`http://127.0.0.1:${server.address().port}${path}`,{method,headers:{...(token?{authorization:`Bearer ${token}`}:{}),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 try{await run(call);}finally{await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});documents.close();if(!existing)rmSync(dir,{recursive:true,force:true});}
}

test('closed pilot is the default and every missing or invalid setting stays closed',()=>{
 const cases=[
  [{},legal,'default',true],
  [{BURSYAR_ENROLLMENT_MODE:'closed_pilot'},legal,'configured',true],
  ...['','PUBLIC_BETA','public-beta','true','open',' public_beta'].map(mode=>[{...betaEnv,BURSYAR_ENROLLMENT_MODE:mode},legal,'invalid_mode',false]),
  [{BURSYAR_ENROLLMENT_MODE:'public_beta'},legal,'policy_version_not_confirmed',false],
  [{...betaEnv,BURSYAR_PUBLIC_BETA_POLICY_VERSION:'synthetic-0.9'},legal,'policy_version_not_confirmed',false],
  [betaEnv,undefined,'policy_text_not_approved',false],
  [{...betaEnv,RENDER_EXTERNAL_URL:REVIEW,BURSYAR_STORAGE_SCOPE:'review'},legal,'review_environment',false],
  [{...betaEnv,BURSYAR_STORAGE_SCOPE:'review'},legal,'review_environment',false]
 ];
 for(const [env,text,reason,valid] of cases){
  const policy=createEnrollmentPolicy(env,text?{legal:text}:{});
  assert.deepEqual(describeEnrollment(policy),{mode:'closed_pilot',reason,configurationValid:valid},JSON.stringify(env));
  assert.equal(policy(accounts.alice),false,'a verified account without the claim stays out');
 }
 assert.equal(createEnrollmentPolicy({})(accounts.pilot),true,'the pilot claim still works');
});

test('the build carries no approval of the policy text, so public beta cannot start from it',()=>{
 assert.equal(legalStatus.approved,false);
 assert.equal(isLegalTextApproved(),false);
 for(const broken of [{approved:'true'},{version:'review-draft-1'},{approvedBy:null},{approvedBy:' '},{approvedAt:null},{approvedAt:'soon'}])assert.equal(isLegalTextApproved({...legal,...broken}),false,JSON.stringify(broken));
 assert.equal(createEnrollmentPolicy({...betaEnv,BURSYAR_PUBLIC_BETA_POLICY_VERSION:legalStatus.version}).mode,'closed_pilot');
});

test('public beta admits only verified accounts of approved providers and reads no custom claim',()=>{
 const policy=createEnrollmentPolicy(betaEnv,{legal});
 assert.equal(policy.mode,'public_beta');
 assert.deepEqual(Object.fromEntries(Object.entries(accounts).map(([name,value])=>[name,policy(value)])),{alice:true,bob:true,unverified:false,googleUnverified:false,github:false,anonymous:false,noEmail:false,pilot:true,foreign:true});
 assert.equal(policy({...accounts.unverified,bursyarDemo:true}),false,'the pilot claim does not replace a verified address');
 assert.equal(policy(undefined),false);
});

test('the review UID list stays inside the review service and never opens it to the public',()=>{
 const list=JSON.stringify(['reviewer00000000000000000001']);
 assert.throws(()=>createEnrollmentPolicy({...betaEnv,BURSYAR_REVIEW_PILOT_UIDS_JSON:list},{legal}),'outside the review service the list stops startup');
 const review=createEnrollmentPolicy({...betaEnv,BURSYAR_REVIEW_PILOT_UIDS_JSON:list,RENDER_EXTERNAL_URL:REVIEW,BURSYAR_STORAGE_SCOPE:'review'},{legal});
 assert.equal(review.mode,'closed_pilot');
 assert.equal(review(accounts.alice),false);
 assert.equal(review(accounts.pilot),false,'the production claim is not accepted on review');
 assert.equal(review(user('reviewer00000000000000000001')),true);
});

test('public beta over HTTP: access, refusals and account isolation',async()=>{
 await withServer(createEnrollmentPolicy(betaEnv,{legal}),async call=>{
  for(const token of ['alice','bob']){
   const me=await (await call(token,'/api/me')).json();
   assert.deepEqual([me.enrolled,me.enrollment,me.enrollmentMode],[true,'public_beta','public_beta']);
  }
  const me=await (await call('unverified','/api/me')).json();
  assert.deepEqual([me.enrolled,me.enrollment],[false,'email_unverified']);
  // Every private route decides on the server, not only the account probe.
  const routes=[['/api/profile'],['/api/profile/personal'],['/api/documents'],['/api/plans'],['/api/saved-scholarships'],['/api/export'],['/api/erase','DELETE'],['/api/evaluate','POST',{}],['/api/analyze','POST',{}],['/api/source','POST',{}],['/api/verifications'],['/api/qualification'],['/api/language'],['/api/ai-consent','PUT',{}],['/api/privacy/scanner']];
  for(const [path,method,body] of routes){
   for(const [token,status,code] of [[null,401,'unauthorized'],['disabled',401,'unauthorized'],['foreign',401,'unauthorized'],['anonymous',401,'unauthorized'],['unverified',403,'email_not_verified'],['googleUnverified',403,'email_not_verified'],['github',403,'account_not_enrolled'],['noEmail',403,'account_not_enrolled']]){
    const response=await call(token,path,method,body);
    assert.equal(response.status,status,`${token} ${method??'GET'} ${path}`);
    assert.equal((await response.json()).code,code,`${token} ${path}`);
   }
  }
  const uploaded=await call('alice','/api/documents','POST',{mime:'text/plain',consent:true,text:'SYNTHETIC ONLY\nDegree: bachelor'});
  assert.equal(uploaded.status,201);
  const {id}=await uploaded.json();
  assert.equal((await call('bob',`/api/documents/${id}`)).status,404);
  assert.equal((await call('bob',`/api/documents/${id}`,'DELETE')).status,404);
  assert.deepEqual((await (await call('bob','/api/export')).json()).documents,[]);
  assert.equal((await call('alice','/api/family/child/documents')).status,403,'family scope still needs its own grant');
  assert.equal((await call('bob','/api/erase','DELETE')).status,200);
  assert.equal((await call('alice',`/api/documents/${id}`)).status,200,'one student cannot erase another');
 });
});

test('returning to the closed pilot shuts out beta accounts and keeps their records',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m34-revert-'));
 try{
  let id;
  await withServer(createEnrollmentPolicy(betaEnv,{legal}),async call=>{id=(await (await call('alice','/api/documents','POST',{mime:'text/plain',consent:true,text:'SYNTHETIC ONLY\nDegree: bachelor'})).json()).id;},dir);
  await withServer(createEnrollmentPolicy({}),async call=>{
   assert.equal((await call('alice',`/api/documents/${id}`)).status,403);
   const me=await (await call('alice','/api/me')).json();
   assert.deepEqual([me.enrolled,me.enrollment,me.enrollmentMode],[false,'closed_pilot',undefined]);
   assert.equal((await call('pilot','/api/documents')).status,200,'pilot students keep working');
  },dir);
  await withServer(createEnrollmentPolicy(betaEnv,{legal}),async call=>assert.equal((await call('alice',`/api/documents/${id}`)).status,200),dir);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('the real server executable refuses public beta while the text is a draft',async()=>{
 const port=20000+Math.floor(Math.random()*20000);
 const child=spawn(process.execPath,['engine/server.js'],{env:{PATH:process.env.PATH,PORT:String(port),BURSYAR_ORIGIN:origin,FIREBASE_PROJECT_ID:projectId,...betaEnv,BURSYAR_PUBLIC_BETA_POLICY_VERSION:legalStatus.version,BURSYAR_LIMIT_USER_PER_MINUTE:'unlimited'}});
 let output='';child.stdout.on('data',chunk=>{output+=chunk;});child.stderr.on('data',chunk=>{output+=chunk;});
 try{
  const deadline=Date.now()+20000;
  while(!/Enrollment mode:/.test(output)&&child.exitCode===null&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
  assert.match(output,/Enrollment stays closed_pilot: policy_text_not_approved/);
  assert.match(output,/Enrollment mode: closed_pilot/);
  assert.match(output,/Invalid request limits ignored, reviewed defaults kept: BURSYAR_LIMIT_USER_PER_MINUTE/);
  // server.listen() is asynchronous: the startup line can arrive before the
  // socket accepts connections. Retry until ready instead of racing it.
  let health;
  for(let n=0;n<100&&!health;n++){
   try{health=await (await fetch(`http://127.0.0.1:${port}/health`)).json();}
   catch(error){
    if(child.exitCode!==null)throw Error('Server exited before readiness: '+output);
    await new Promise(resolve=>setTimeout(resolve,50));
   }
  }
  assert.ok(health,'server did not become ready within 5 seconds');
  assert.deepEqual(health.capabilities.enrollment,{mode:'closed_pilot',reason:'policy_text_not_approved',configurationValid:false});
 }finally{child.kill();}
});
