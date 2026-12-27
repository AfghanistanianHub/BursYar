// Mission 37 measurement-script tests. Loopback stub servers only; synthetic
// addresses and secrets only. No hosted service is contacted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const TOKEN='synthetic-measure-test-token-0123456789abcdef';
const COOKIE='session=synthetic-preview-cookie';
const BYPASS='synthetic-preview-bypass';
const BUCKET_A='aaaaaaaaaaaa',BUCKET_B='bbbbbbbbbbbb';

function diagnosticBody({mode='off',spoof=false,cleanResolved=mode!=='off',spoofResolved=mode!=='off',cleanBucket=BUCKET_A,spoofBucket=cleanBucket}={}){
 const resolved=spoof?spoofResolved:cleanResolved;
 const entries=[];
 if(spoof)entries.push({valid:true,family:'ipv4',scope:'reserved',trustedProxy:false,bucket:'cccccccccccc'});
 if(resolved)entries.push({valid:true,family:'ipv4',scope:'public',trustedProxy:false,bucket:spoof?spoofBucket:cleanBucket});
 return {
  mode,
  client:resolved?{resolved:true,family:'ipv4',scope:'public',trustedProxy:false,bucket:spoof?spoofBucket:cleanBucket}:{resolved:false},
  peer:{present:true,family:'ipv4',scope:'loopback',trustedProxy:false,bucket:'dddddddddddd'},
  forwardedFor:{present:entries.length>0,malformed:false,truncated:false,entries}
 };
}
function startStub(options){
 const requests=[];
 const server=createServer((req,res)=>{
  requests.push({url:req.url,headers:req.headers});
  const spoof=Boolean(req.headers['x-forwarded-for']);
  res.writeHead(200,{'content-type':'application/json'});
  res.end(JSON.stringify(diagnosticBody({...options,spoof})));
 });
 return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve({
  url:`http://127.0.0.1:${server.address().port}`,
  requests,
  close:()=>new Promise(done=>{server.closeAllConnections?.();server.close(done);})
 })));
}
function runScript(args,env={}){
 return new Promise(resolve=>{
  const child=spawn(process.execPath,['scripts/mission37-proxy-measure.mjs',...args],{cwd:root,env:{PATH:process.env.PATH,...env}});
  let stdout='',stderr='';
  child.stdout.on('data',chunk=>{stdout+=chunk.toString('utf8');});
  child.stderr.on('data',chunk=>{stderr+=chunk.toString('utf8');});
  child.on('close',code=>resolve({code,stdout,stderr}));
 });
}
const envFor=(extra={})=>({BURSYAR_PROXY_DIAGNOSTIC_TOKEN:TOKEN,...extra});

test('preview credentials go only to the rewritten path and output contains no address, secret or bucket',async()=>{
 const direct=await startStub({mode:'off'}),rewritten=await startStub({mode:'off'});
 try{
  const result=await runScript([
   `--direct=${direct.url}`,`--rewritten=${rewritten.url}`,
   '--cookie-env=MEASURE_COOKIE','--bypass-env=MEASURE_BYPASS','--label=operator-test'
  ],envFor({MEASURE_COOKIE:COOKIE,MEASURE_BYPASS:BYPASS}));
  assert.equal(result.code,0,result.stderr);
  assert.equal(result.stderr,'');
  assert.equal(direct.requests.length,2);assert.equal(rewritten.requests.length,2);
  for(const request of direct.requests){
   assert.equal(request.headers['x-bursyar-diagnostic-token'],TOKEN);
   assert.equal(request.headers.cookie,undefined,'the preview cookie is not sent to the direct origin');
   assert.equal(request.headers['x-vercel-protection-bypass'],undefined,'the preview bypass is not sent to the direct origin');
  }
  for(const request of rewritten.requests){
   assert.equal(request.headers['x-bursyar-diagnostic-token'],TOKEN);
   assert.equal(request.headers.cookie,COOKIE);
   assert.equal(request.headers['x-vercel-protection-bypass'],BYPASS);
  }
  const spoofProbe=direct.requests.find(request=>request.headers['x-forwarded-for']==='203.0.113.250');
  assert.ok(spoofProbe,'the spoof probe uses only the documented synthetic address');
  for(const value of [TOKEN,COOKIE,BYPASS,'203.0.113','127.0.0.1',BUCKET_A,'aaaaaaaaaaaa'])assert.equal(result.stdout.includes(value),false,`output leaked ${value}`);
  const report=JSON.parse(result.stdout);
  assert.equal(report.paths.length,2);
  assert.ok(report.paths.every(path=>path.host==='loopback'),'IP-literal hosts are redacted');
  assert.deepEqual(report.checks,{allProbesOk:true,spoofChecksOk:true,resolvedClientsOk:true,crossPathOk:true,passed:true});
  assert.equal(report.paths[0].probes.clean.client.resolved,false);
  assert.equal(report.paths[0].probes.spoof.client.resolved,false);
 }finally{await direct.close();await rewritten.close();}
});

test('cleartext non-loopback origins, missing tokens and preview credential flags without a rewritten path are refused',async()=>{
 const noToken=await runScript(['--direct=https://bursyar-release-review.onrender.com'],{});
 assert.equal(noToken.code,2);assert.match(noToken.stderr,/diagnostic token/);
 const cleartext=await runScript(['--direct=http://example.test'],envFor());
 assert.equal(cleartext.code,2);assert.match(cleartext.stderr,/must use https/);
 assert.equal(cleartext.stdout,'');
 const wrongScope=await runScript(['--direct=http://127.0.0.1:1','--cookie-env=MEASURE_COOKIE'],envFor({MEASURE_COOKIE:COOKIE}));
 assert.equal(wrongScope.code,2);assert.match(wrongScope.stderr,/apply only to --rewritten/);
 for(const result of [noToken,cleartext,wrongScope])assert.equal(result.stdout.includes(TOKEN),false);
});

test('a non-off mode that resolves no client fails closed',async()=>{
 const direct=await startStub({mode:'proxied',cleanResolved:false,spoofResolved:false});
 try{
  const result=await runScript([`--direct=${direct.url}`],envFor());
  assert.equal(result.code,1);
  const report=JSON.parse(result.stdout);
  assert.equal(report.checks.allProbesOk,true);
  assert.equal(report.checks.resolvedClientsOk,false);
  assert.equal(report.checks.passed,false);
  assert.equal(report.paths[0].probes.clean.client.resolved,false);
 }finally{await direct.close();}
});

test('a spoof header that changes the resolved client bucket fails',async()=>{
 const direct=await startStub({mode:'proxied',cleanBucket:BUCKET_A,spoofBucket:BUCKET_B});
 try{
  const result=await runScript([`--direct=${direct.url}`],envFor());
  assert.equal(result.code,1);
  const report=JSON.parse(result.stdout);
  assert.equal(report.paths[0].comparisons.resolvedBucketStable,false);
  assert.equal(report.checks.spoofChecksOk,false);
  assert.equal(report.checks.resolvedClientsOk,false);
  assert.equal(report.checks.passed,false);
  for(const value of [BUCKET_A,BUCKET_B,'203.0.113'])assert.equal(result.stdout.includes(value),false,`output leaked ${value}`);
 }finally{await direct.close();}
});

test('candidate mode passes only when both paths resolve the same stable client bucket',async()=>{
 const direct=await startStub({mode:'proxied',cleanBucket:BUCKET_A,spoofBucket:BUCKET_A});
 const rewrittenOther=await startStub({mode:'proxied',cleanBucket:BUCKET_B,spoofBucket:BUCKET_B});
 const rewrittenSame=await startStub({mode:'proxied',cleanBucket:BUCKET_A,spoofBucket:BUCKET_A});
 try{
  const mismatch=await runScript([`--direct=${direct.url}`,`--rewritten=${rewrittenOther.url}`],envFor());
  assert.equal(mismatch.code,1);
  const mismatchReport=JSON.parse(mismatch.stdout);
  assert.equal(mismatchReport.crossPath.resolvedBucketSameBetweenPaths,false);
  assert.equal(mismatchReport.checks.crossPathOk,false);
  assert.equal(mismatchReport.checks.passed,false);

  const same=await runScript([`--direct=${direct.url}`,`--rewritten=${rewrittenSame.url}`],envFor());
  assert.equal(same.code,0,same.stderr);
  const sameReport=JSON.parse(same.stdout);
  assert.equal(sameReport.crossPath.resolvedBucketSameBetweenPaths,true);
  assert.equal(sameReport.crossPath.commonRightmostEntries,1);
  assert.deepEqual(sameReport.checks,{allProbesOk:true,spoofChecksOk:true,resolvedClientsOk:true,crossPathOk:true,passed:true});
  for(const value of [BUCKET_A,BUCKET_B,TOKEN,'127.0.0.1'])assert.equal(same.stdout.includes(value),false,`output leaked ${value}`);
 }finally{await direct.close();await rewrittenOther.close();await rewrittenSame.close();}
});
