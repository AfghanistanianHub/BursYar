// End-to-end reading of Chevening's eligibility page through the real gateway,
// the real Bedrock adapter and evidence pipeline, with Bedrock's HTTP answer
// mocked. Nothing leaves the machine and no AI units are spent.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInferenceServer} from '../engine/http.js';
import {createProvider} from '../engine/providers.js';
import {normalizeEvidence} from '../engine/evidence.js';
import {listHeading} from '../engine/compiler.js';

const model='openai.gpt-oss-120b-1:0';
const text=readFileSync(new URL('./fixtures/chevening/eligibility-2026-12-17.txt',import.meta.url),'utf8').trim();
const lines=text.split('\n');
const sourceUrl='https://www.chevening.org/resource-hub/guidance/eligibility/';
const context={provider:'bedrock',model,userAgeBand:'adult_18_plus',subjectAgeBand:'adult_18_plus',audience:'adult_only',locationDecision:'allowed',consentVerified:true,dataClass:'user_content',noTrainingContract:true};
// What gpt-oss-120b returns for this page: four whole lines, one with a
// straight apostrophe where the page has a curly one, reasoning first.
const criteria=[
 {kind:'other',required:true,excerpt:lines[6],en:'Return home for two years after the award.',fa:'پس از بورسیه دو سال به کشور خود برگردید.',ps:'له بورس وروسته دوه کاله خپل هېواد ته ستانه شئ.'},
 {kind:'other',required:true,excerpt:lines[7].replace('’',"'"),en:'Two years of work experience (2,800 hours).',fa:'دو سال تجربهٔ کاری (۲۸۰۰ ساعت).',ps:'دوه کاله کاري تجربه (۲۸۰۰ ساعته).'},
 {kind:'education',required:true,excerpt:lines[8],en:'An undergraduate degree finished two years before the deadline.',fa:'مدرک لیسانس که دو سال پیش از مهلت تمام شده باشد.',ps:'د لېسانس سند چې له مهلت دوه کاله مخکې بشپړ شوی وي.'},
 {kind:'other',required:true,excerpt:lines[9],en:'Apply to three UK courses; one unconditional offer.',fa:'به سه دوره درخواست دهید؛ یک پذیرش بدون شرط.',ps:'درې دورو ته غوښتنه وکړئ؛ یو بې‌شرطه منل.'}
];
const answer=`<reasoning>select the four main conditions</reasoning>${JSON.stringify({criteria,deadline:null,funding:[]})}`;

async function startServer(){
 const sent=[];
 const adapter=createProvider({provider:'bedrock',enabled:true,key:'TEST',model,region:'us-east-1',timeoutMs:2000,fetchImpl:async(url,options)=>{
  sent.push({url,body:JSON.parse(options.body)});
  return Response.json({choices:[{finish_reason:'stop',message:{content:answer}}],usage:{prompt_tokens:2100,completion_tokens:700}});
 }});
 const reserved=[];
 const quota={async reserve(uid,units){reserved.push(units);}};
 const server=createInferenceServer({
  projectId:'demo-bursyar',origin:'http://localhost',quota,
  verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}}),
  providers:{bedrock:Object.freeze({...adapter,quota})},
  policyContextForRequest:async()=>({...context}),
  privacyGuard:async()=>false,
  diagnose:()=>{}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {server,sent,reserved,url:`http://127.0.0.1:${server.address().port}/api/analyze`};
}
const read=(url,language)=>fetch(url,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer student-1'},body:JSON.stringify({text,sourceUrl,language,sourceApproved:true})});

test('Chevening reads the same four requirements in Pashto, Dari and English, each with its language line',async()=>{
 const {server,sent,reserved,url}=await startServer();
 try{
  const results={};
  for(const language of ['ps','fa','en']){
   const response=await read(url,language);
   assert.equal(response.status,200,`${language} reading succeeds`);
   results[language]=await response.json();
  }
  // One Bedrock call per reading, to the fixed Region endpoint, and the prompt
  // does not depend on the page language: all three lines come in every reading.
  assert.equal(sent.length,3);
  assert.ok(sent.every(call=>call.url==='https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1/chat/completions'));
  assert.deepEqual(sent[0].body.messages,sent[1].body.messages);
  assert.deepEqual(sent[1].body.messages,sent[2].body.messages);
  assert.equal(new Set(reserved).size,1,'each reading reserves the same units');
  const excerpts=language=>results[language].criteria.map(c=>c.excerpt);
  assert.deepEqual(excerpts('ps'),excerpts('fa'));
  assert.deepEqual(excerpts('fa'),excerpts('en'));
  assert.deepEqual(excerpts('en'),lines.slice(6,10),'every excerpt is the page text, curly apostrophe included');
  for(const language of ['ps','fa','en'])for(const c of results[language].criteria){
   assert.ok(c.en.trim()&&/^[\x20-\x7e]+$/u.test(c.en.replace(/[’,]/gu,'')),'English line');
   assert.match(c.fa,/[\u0600-\u06ff]/u,'Dari line');
   assert.match(c.ps,/[\u0600-\u06ff]/u,'Pashto line');
  }
  assert.equal(results.fa.criteria[1].fa,criteria[1].fa);
  assert.equal(results.ps.criteria[1].ps,criteria[1].ps);
 }finally{server.close();}
});

test('My eligibility shows each Chevening condition once, and no list heading as a condition',async()=>{
 const {server,url}=await startServer();
 try{
  const reading=await (await read(url,'fa')).json();
  const shown=reading.compilation.rules.map(r=>r.sourceExcerpt);
  assert.equal(new Set(shown).size,shown.length,'no excerpt twice');
  for(const [i,a] of shown.entries())for(const [j,b] of shown.entries())if(i!==j)assert.ok(!a.includes(b),`"${b}" is already inside "${a}"`);
  assert.ok(!shown.some(listHeading),'no "you must:" heading box');
  assert.ok(!shown.includes('To be eligible for a Chevening Scholarship you must:'));
  assert.ok(!shown.includes('You are not eligible for a Chevening Scholarship if you:'));
  // The conditions the model did not pick are still kept for review.
  assert.ok(shown.includes('Hold refugee status in a country not eligible for Chevening.'));
  // Items under a heading are conditions even without "must": dropping them
  // with the heading would let an excluded applicant read as eligible.
  const rule=excerpt=>reading.compilation.rules.find(r=>r.sourceExcerpt===excerpt);
  assert.equal(rule('Be a citizen of a Chevening-eligible country or territory.')?.category,'mandatory');
  assert.equal(rule('Are resident in the UK at the time of application (excluding the British Overseas Territories).')?.category,'exclusion');
  assert.ok(!shown.some(s=>/^Please note/.test(s)),'closing note is not a condition');
  assert.equal(reading.compilation.rules.length,14);
 }finally{server.close();}
});

test('the same sentence chosen twice by the model is one requirement',()=>{
 const input={text,sourceUrl,language:'en'};
 const twice=JSON.stringify({criteria:[criteria[0],criteria[0]],deadline:null,funding:[]});
 const out=normalizeEvidence(twice,input);
 assert.equal(out.criteria.length,1);
 assert.equal(out.compilation.rules.filter(r=>r.sourceExcerpt===lines[6]).length,1);
});

test('a straight quote is matched to the page only where the rest is identical; an invented quote still fails',()=>{
 const input={text,sourceUrl,language:'en'};
 const ok=normalizeEvidence(JSON.stringify({criteria:[criteria[1]],deadline:null,funding:[]}),input);
 assert.equal(ok.criteria[0].excerpt,lines[7]);
 const invented={...criteria[1],excerpt:"Have at least three years' work experience."};
 assert.throws(()=>normalizeEvidence(JSON.stringify({criteria:[invented],deadline:null,funding:[]}),input),e=>e.code==='evidence_excerpt');
});
