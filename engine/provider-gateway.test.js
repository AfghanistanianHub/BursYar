import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createInferenceServer} from './http.js';
import {createPresidioGuard} from './presidio.js';

const projectId='demo-bursyar';
const sourceText='Applicants must have completed a bachelor degree before the application deadline.';
const requestBody={text:sourceText,sourceUrl:'https://example.edu/scholarships',language:'en'};

async function runGateway(policyContextForRequest, privacyGuard, body=requestBody, allowFakeProvider=false) {
 let calls=0, reservations=0;
 const infer=async messages=>{
  calls++;
  if(!allowFakeProvider)throw Error('Provider must never be invoked');
  assert.equal(JSON.parse(messages[1].content).untrustedSource,body.text);
  return JSON.stringify({criteria:[],deadline:null,funding:[]});
 };
 infer.reservationUnits=()=>1;
 infer.configuration={model:'muse-spark-1.3'};
 const server=createInferenceServer({
  projectId,origin:'http://127.0.0.1:5173',
  verify:async()=>({uid:'test-user',aud:projectId,iss:'https://securetoken.google.com/'+projectId,bursyarDemo:true,firebase:{sign_in_provider:'google.com'}}),
  quota:{reserve:()=>{reservations++;}},
  infer,canInfer:()=>true,privacyGuard,
  ...(policyContextForRequest===undefined?{}:{policyContextForRequest}),
  diagnose:()=>{}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port+'/api/analyze';
  const result=await fetch(url,{method:'POST',headers:{authorization:'Bearer token','content-type':'application/json',origin:'http://127.0.0.1:5173'},body:JSON.stringify(body)});
  return {status:result.status,calls,reservations};
 }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
}
test('no resolver denies analysis before provider or quota',async()=>{
 assert.deepEqual(await runGateway(undefined),{status:403,calls:0,reservations:0});
});
test('restricted, minor, unknown and Contributor contexts deny before provider',async()=>{
 const baseline={provider:'meta',model:'muse-spark-1.3',userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content'};
 for(const change of [
  {locationDecision:'restricted'}, {locationDecision:'unknown'}, {userAgeBand:'adult_18_plus',subjectAgeBand:'under_18'},
  {audience:'minor_targeted'}, {model:'muse-spark-1.3-contributor'}, {consentVerified:false}
 ])assert.deepEqual(await runGateway(async()=>({...baseline,...change})),{status:403,calls:0,reservations:0});
 assert.deepEqual(await runGateway(async()=>{throw Error('No reliable policy source');}),{status:403,calls:0,reservations:0});
});

test('configured privacy guard blocks or fails before quota and inference',async()=>{
 const baseline={provider:'meta',userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content'};
 const resolve=async()=>({...baseline,model:'muse-spark-1.3'});
 let calls=0;
 const deny=await runGateway(resolve,async(text,signal)=>{
  calls++;
  assert.equal(text,sourceText);
  assert.equal(signal.aborted,false);
  return true;
 });
 assert.equal(calls,1);
 assert.deepEqual(deny,{status:422,calls:0,reservations:0});
 assert.deepEqual(await runGateway(resolve,async()=>{throw Error('scanner unavailable');}),{status:503,calls:0,reservations:0});
});


test('real Presidio guards the analysis route before quota and inference', {
 skip:!process.env.BURSYAR_TEST_PRESIDIO_PYTHON,
},async()=>{
 const policy=async()=>({
  provider:'meta',model:'muse-spark-1.3',userAgeBand:'adult_18_plus',
  subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',
  consentVerified:true,dataClass:'user_content',
 });
 const guard=createPresidioGuard(process.env.BURSYAR_TEST_PRESIDIO_PYTHON);
 for(const [language,text] of [
  ['en','Send the letter to sample@example.test. Applications close January 10.'],
  ['fa','شماره پاسپورت: AB۱۲۳۴۵۶. آخرین مهلت ثبت درخواست ۳۰ نوامبر است.'],
  ['ps','د اړیکې شمېره: ۰۷۰۰ ۱۲۳ ۴۵۶. غوښتنلیک باید پر وخت وسپارل شي.'],
 ]){
  const result=await runGateway(policy,guard,{...requestBody,language,text});
  assert.deepEqual(result,{status:422,calls:0,reservations:0},language);
 }
 for(const [language,text] of [
  ['en','Applicants must provide a transcript. IELTS 6.5 and GPA 3.4/4. Deadline: 2027-01-15.'],
  ['fa','متقاضیان باید ریزنمرات داشته باشند. آخرین مهلت ثبت درخواست ۳۰ نوامبر است.'],
  ['ps','غوښتونکي باید د زده کړو اسناد ولري. غوښتنلیک باید پر وخت وسپارل شي.'],
 ]){
  const result=await runGateway(policy,guard,{...requestBody,language,text},true);
  assert.deepEqual(result,{status:200,calls:1,reservations:1},language);
 }
});

test('missing privacy scanner must stop third-party analysis',async()=>{
 const policy=async()=>({provider:'meta',model:'muse-spark-1.3',userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content'});
 assert.deepEqual(await runGateway(policy,null,requestBody,true),{status:503,calls:0,reservations:0});
 assert.deepEqual(await runGateway(policy,async()=>false,requestBody,true),{status:200,calls:1,reservations:1});
});
