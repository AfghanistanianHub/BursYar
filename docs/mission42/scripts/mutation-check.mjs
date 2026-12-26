// Mission 42: undo each defect fix in a scratch copy and see whether the unit tests notice.
// Usage: node mutation-check.mjs <scratch copy of the candidate with node_modules>. Never run on a working checkout.
import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {spawnSync} from 'node:child_process';
const root=process.argv[2];const T=['tests/mission41-defect-closure.test.js','tests/mission37-proxy-trust.test.js','tests/mission34-limits.test.js','tests/mission38-document-intelligence.test.js','tests/mission40-scan-reliability.test.js','tests/release-check.test.js','tests/runbook-drift.test.js'];
const M=[
 ['D-14 origin gate removed','engine/http.js',"if(limits.clientAddress.mode==='ingress'&&!ingressAuthorized(req,limits.clientAddress))","if(false)"],
 ['D-14 gate skips /health','engine/http.js',"if(limits.clientAddress.mode==='ingress'&&!ingressAuthorized(req,limits.clientAddress))","if(req.url!=='/health'&&limits.clientAddress.mode==='ingress'&&!ingressAuthorized(req,limits.clientAddress))"],
 ['D-17 fall back to X-Forwarded-For','engine/request-limits.js','if(explicit===undefined)return null;',"if(explicit===undefined)return normalizeClientAddress(String(req.headers['x-forwarded-for']??'').split(',')[0]);"],
 ['D-18 exact IPv6 buckets','engine/request-limits.js','return `${prefix}::/64`;','return parsed.toString();'],
 ['D-19 failed sign-ins not counted','engine/http.js','if(addressKey&&error?.status!==403){','if(false){'],
 ['D-19 policy refusals counted','engine/http.js','if(addressKey&&error?.status!==403){','if(addressKey){'],
 ['D-19 valid students refused again','engine/http.js','try{return {identity:await check()};}','try{const i=await check();if(addressKey&&!buckets.address.take(addressKey).ok){tooMany(res,"address",1);return null;}return {identity:i};}'],
 ['D-16 header check removed','src/document-extraction.js',"if(declared&&!validPhoto(declared.width,declared.height))fail('imageDimensions');",''],
 ['D-16 no decoded-size check','src/document-extraction.js',"if(!validPhoto(image.width,image.height))fail('imageDimensions');",''],
 ['D-20 API origin added to CSP','vercel.json',"connect-src 'self'","connect-src 'self' https://bursyar-api.onrender.com"],
 ['D-20 wildcard CSP','vercel.json',"connect-src 'self'","connect-src 'self' https:"],
 ['D-21 localized GPA not flagged','engine/academic-parser.js','uncertain: respelled || normalizedDigits !== localizedLine','uncertain: respelled'],
 ['D-21 IELTS total not checked','engine/academic-parser.js','!exact || Math.abs(values.overall - sum / 4) > 0.25','!exact'],
 ['D-21 TOEFL total not checked','engine/academic-parser.js','!exact || values.overall !== sum','!exact']];
const run=()=>spawnSync(process.execPath,['--test',...T],{cwd:root,encoding:'utf8'});
const base=run();console.log('baseline exit',base.status);if(base.status){console.log(base.stdout.slice(-3000));process.exit(1);}
for(const [name,f,a,b] of M){const p=join(root,f),o=readFileSync(p,'utf8');if(!o.includes(a)){console.log('SKIP (text not found)',name);continue;}
 writeFileSync(p,o.replace(a,()=>b));let r;try{r=run();}finally{writeFileSync(p,o);}
 console.log(r.status?'CAUGHT':'MISSED',name,r.status?`by: ${[...new Set((r.stdout.match(/^✖ .*(?= \()/gm)??[]).map(x=>x.slice(2,75)))].join(' | ')}`:'');}
