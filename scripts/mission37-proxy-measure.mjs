#!/usr/bin/env node
// Hosted proxy-topology measurement (Mission 37). Read-only.
//
// Sends synthetic requests (RFC 5737 documentation addresses only) to the
// token-gated review diagnostic route on the isolated review service. The
// output contains classifications, counts and equality results only: no raw
// client or peer IP address, IP-literal host value, token, cookie or bypass
// secret is printed or saved. See docs/mission37/HOSTED-VALIDATION-PROCEDURE.md
// before running it.

const USAGE=`Usage: node scripts/mission37-proxy-measure.mjs --direct=<url> [--rewritten=<url>] [options]

Sends synthetic requests to GET /api/proxy-diagnostic on the isolated review
service and prints a redacted JSON summary. No client IP address, IP-literal
host value, token, cookie or bypass secret is printed or saved.

Required (one path is enough, both are recommended):
  --direct=<url>       Isolated review backend origin (https://bursyar-release-review.onrender.com)
  --rewritten=<url>    Protected preview origin routed to the same review backend
Options:
  --token-env=NAME     Environment variable holding the diagnostic token (default BURSYAR_PROXY_DIAGNOSTIC_TOKEN)
  --cookie-env=NAME    Environment variable holding a Cookie header for the protected preview. Sent only to --rewritten.
  --bypass-env=NAME    Environment variable holding an x-vercel-protection-bypass value. Sent only to --rewritten.
  --out=<path>         Also write the redacted JSON summary to this file
  --label=<text>       Neutral label for this client network (for example operator-home; at most 64 printable characters)
  --help               Show this help

Origins must use https. Plain http is accepted only for loopback local tests.
Do not use real student accounts or addresses. Do not disable Vercel SSO.
`;
const SPOOF_HEADERS=Object.freeze({
 'x-forwarded-for':'203.0.113.250',
 'true-client-ip':'203.0.113.251',
 'x-real-ip':'203.0.113.252',
 'x-vercel-forwarded-for':'203.0.113.253',
 forwarded:'for=203.0.113.254'
});
const args=new Map();
for(const raw of process.argv.slice(2)){
 if(!raw.startsWith('--'))continue;
 const at=raw.indexOf('=');
 if(at<0)args.set(raw.slice(2),'');
 else args.set(raw.slice(2,at),raw.slice(at+1));
}
if(args.has('help')){process.stdout.write(USAGE);process.exit(0);}
const directArg=args.get('direct'),rewrittenArg=args.get('rewritten');
if(!directArg&&!rewrittenArg){process.stderr.write('Give --direct=<url> and/or --rewritten=<url>. Use --help for usage.\n');process.exit(2);}
function bareHost(hostname){return hostname.toLowerCase().replace(/^\[|\]$/g,'');}
function isLoopbackHost(hostname){const host=bareHost(hostname);return host==='localhost'||host==='127.0.0.1'||host==='::1';}
function parseBase(value,label){
 let url;
 try{url=new URL(value);}catch{process.stderr.write(`Invalid ${label} URL.\n`);process.exit(2);}
 if(!['https:','http:'].includes(url.protocol)){process.stderr.write(`Invalid ${label} URL scheme.\n`);process.exit(2);}
 if(url.protocol==='http:'&&!isLoopbackHost(url.hostname)){process.stderr.write(`The ${label} origin must use https (plain http is allowed only for loopback tests).\n`);process.exit(2);}
 if(!url.hostname){process.stderr.write(`The ${label} origin needs a host name.\n`);process.exit(2);}
 if(url.username||url.password){process.stderr.write(`Remove credentials from the ${label} URL; pass secrets only through environment variables.\n`);process.exit(2);}
 return url;
}
const direct=directArg?parseBase(directArg,'direct'):null;
const rewritten=rewrittenArg?parseBase(rewrittenArg,'rewritten'):null;
if(!rewritten&&(args.has('cookie-env')||args.has('bypass-env'))){process.stderr.write('--cookie-env and --bypass-env apply only to --rewritten.\n');process.exit(2);}
const tokenEnv=args.get('token-env')||'BURSYAR_PROXY_DIAGNOSTIC_TOKEN';
const token=process.env[tokenEnv];
if(typeof token!=='string'||token.length===0){process.stderr.write(`Set the diagnostic token in ${tokenEnv}; it is never accepted from the command line.\n`);process.exit(2);}
const readOptionalEnv=flag=>{
 if(!args.has(flag))return undefined;
 const name=args.get(flag);
 const value=name?process.env[name]:undefined;
 if(typeof value!=='string'||value.length===0){process.stderr.write(`Set the header value in the environment variable named by --${flag}.\n`);process.exit(2);}
 return value;
};
// Preview credentials are read only for the rewritten path and are never sent
// to the direct backend origin.
const cookie=rewritten?readOptionalEnv('cookie-env'):undefined;
const bypass=rewritten?readOptionalEnv('bypass-env'):undefined;
const label=args.get('label')||'operator-client';
if(label.length>64||!/^[\x20-\x7e]+$/.test(label)){process.stderr.write('--label must be at most 64 printable characters.\n');process.exit(2);}
// A domain name is kept; an IP-literal host (including loopback) is replaced,
// so a report can never contain a raw IP address.
function originLabel(url){
 const host=bareHost(url.hostname);
 if(isLoopbackHost(url.hostname))return 'loopback';
 if(/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||host.includes(':'))return 'ip-literal';
 return host;
}

async function probe(base,spoof,withPreviewCredentials){
 const headers={'x-bursyar-diagnostic-token':token};
 if(withPreviewCredentials){
  if(cookie!==undefined)headers.cookie=cookie;
  if(bypass!==undefined)headers['x-vercel-protection-bypass']=bypass;
 }
 if(spoof)Object.assign(headers,SPOOF_HEADERS);
 let response;
 try{
  response=await fetch(new URL('/api/proxy-diagnostic',base),{method:'GET',headers,redirect:'manual',signal:AbortSignal.timeout(30000)});
 }catch{return {status:0,error:'request_failed'};}
 if(response.status!==200){
  let error='non_200';
  if(response.status>=300&&response.status<400)error='redirected_or_protected';
  else if(response.status===404)error='not_enabled_or_wrong_token';
  else if(response.status===429)error='rate_limited';
  return {status:response.status,error};
 }
 let body;
 try{body=await response.json();}catch{return {status:response.status,error:'invalid_json'};}
 if(!body||typeof body!=='object'||!body.forwardedFor||typeof body.mode!=='string')return {status:response.status,error:'unexpected_shape'};
 return {status:200,body};
}
const entryView=entry=>entry&&entry.valid!==false
 ?{valid:true,family:entry.family??null,scope:entry.scope??null,trustedProxy:entry.trustedProxy===true}
 :{valid:false};
function summary(result){
 if(result.status!==200)return {status:result.status,error:result.error??null};
 const body=result.body;
 return {
  status:200,
  mode:body.mode,
  client:body.client?.resolved===true
   ?{resolved:true,family:body.client.family??null,scope:body.client.scope??null}
   :{resolved:false},
  peer:body.peer?.present===true
   ?{present:true,family:body.peer.family??null,scope:body.peer.scope??null,trustedProxy:body.peer.trustedProxy===true}
   :{present:false},
  forwardedFor:{
   present:body.forwardedFor?.present===true,
   malformed:body.forwardedFor?.malformed===true,
   truncated:body.forwardedFor?.truncated===true,
   entries:Array.isArray(body.forwardedFor?.entries)?body.forwardedFor.entries.map(entryView):[]
  }
 };
}
const chainBuckets=result=>(result.body?.forwardedFor?.entries??[]).map(entry=>entry?.valid===false||typeof entry?.bucket!=='string'?null:entry.bucket);
function compareSpoof(clean,spoof){
 const out={};
 if(clean.status!==200||spoof.status!==200)return out;
 const cleanBuckets=chainBuckets(clean),spoofBuckets=chainBuckets(spoof);
 const cleanResolved=clean.body.client?.resolved===true,spoofResolved=spoof.body.client?.resolved===true;
 if(cleanResolved||spoofResolved)out.resolvedBucketStable=cleanResolved&&spoofResolved&&clean.body.client.bucket===spoof.body.client.bucket;
 const shorter=cleanBuckets.length<=spoofBuckets.length?cleanBuckets:spoofBuckets;
 const longer=cleanBuckets.length<=spoofBuckets.length?spoofBuckets:cleanBuckets;
 const start=longer.length-shorter.length;
 out.spoofKeepsCleanRightmost=start>=0&&cleanResolved===spoofResolved&&shorter.every((value,index)=>value!==null&&value===longer[start+index]);
 out.spoofAddedLeftEntries=Math.abs(spoofBuckets.length-cleanBuckets.length);
 if(cleanResolved){const index=cleanBuckets.findIndex(value=>value===clean.body.client.bucket);if(index>=0)out.resolvedEntryIndexFromLeft=index;}
 return out;
}
function comparePaths(first,second){
 if(first.status!==200||second.status!==200)return null;
 const a=chainBuckets(first),b=chainBuckets(second);
 let commonRightmostEntries=0;
 while(commonRightmostEntries<a.length&&commonRightmostEntries<b.length&&a[a.length-1-commonRightmostEntries]!==null&&a[a.length-1-commonRightmostEntries]===b[b.length-1-commonRightmostEntries])commonRightmostEntries++;
 const bothResolved=first.body.client?.resolved===true&&second.body.client?.resolved===true;
 return {
  directChainEntries:a.length,
  rewrittenChainEntries:b.length,
  commonRightmostEntries,
  ...(bothResolved?{resolvedBucketSameBetweenPaths:first.body.client.bucket===second.body.client.bucket}:{})
 };
}
// Pass rules are explicit:
// - every clean and spoof probe returned 200 with the same mode;
// - spoof entries only add to the left and never change a resolved client bucket;
// - mode off resolves no client; any other mode resolves a client for both clean
//   and spoof probes and keeps its bucket stable;
// - when both paths are probed and any path uses a non-off mode, both paths must
//   resolve the same client bucket.
function evaluateReport(report){
 const allProbesOk=report.paths.length>0&&report.paths.every(path=>path.probes.clean.status===200&&path.probes.spoof.status===200);
 const spoofChecksOk=allProbesOk&&report.paths.every(path=>{
  const clean=path.probes.clean,spoof=path.probes.spoof;
  if(clean.mode!==spoof.mode)return false;
  if(path.comparisons.spoofKeepsCleanRightmost!==true)return false;
  if(path.comparisons.resolvedBucketStable===false)return false;
  return true;
 });
 const resolvedClientsOk=allProbesOk&&report.paths.every(path=>{
  const clean=path.probes.clean,spoof=path.probes.spoof;
  if(clean.mode==='off')return clean.client.resolved===false&&spoof.client.resolved===false;
  return clean.client.resolved===true&&spoof.client.resolved===true&&path.comparisons.resolvedBucketStable===true;
 });
 const allOff=report.paths.every(path=>path.probes.clean.mode==='off');
 const crossPathOk=!report.crossPath?true:allOff?true:report.crossPath.resolvedBucketSameBetweenPaths===true;
 return {allProbesOk,spoofChecksOk,resolvedClientsOk,crossPathOk,passed:allProbesOk&&spoofChecksOk&&resolvedClientsOk&&crossPathOk};
}

const report={
 tool:'mission37-proxy-measure',
 generatedAt:new Date().toISOString(),
 label,
 notice:'No raw client or peer IP addresses, IP-literal host values, tokens, cookies or bypass secrets are included. Bucket comparisons were made in memory and are reported as booleans only.',
 paths:[],
 crossPath:null
};
const raw={};
for(const spec of [
 {label:'direct',base:direct,previewCredentials:false},
 {label:'rewritten',base:rewritten,previewCredentials:true}
]){
 if(!spec.base)continue;
 const clean=await probe(spec.base,false,spec.previewCredentials),spoof=await probe(spec.base,true,spec.previewCredentials);
 raw[spec.label]={clean,spoof};
 report.paths.push({label:spec.label,host:originLabel(spec.base),probes:{clean:summary(clean),spoof:summary(spoof)},comparisons:compareSpoof(clean,spoof)});
}
if(raw.direct&&raw.rewritten)report.crossPath=comparePaths(raw.direct.clean,raw.rewritten.clean);
report.checks=evaluateReport(report);
const text=JSON.stringify(report,null,2);
if(args.has('out')){
 const destination=args.get('out');
 if(!destination){process.stderr.write('--out requires a path.\n');process.exit(2);}
 try{const {writeFileSync}=await import('node:fs');writeFileSync(destination,`${text}\n`,'utf8');}catch{process.stderr.write('The output file could not be written.\n');process.exit(2);}
}
process.stdout.write(`${text}\n`);
process.exit(report.checks.passed?0:1);
