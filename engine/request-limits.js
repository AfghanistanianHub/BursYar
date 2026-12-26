import {createHash,timingSafeEqual} from 'node:crypto';
import ipaddr from 'ipaddr.js';
// In-process request limits (M30-PUB-04). One Node process serves the API, so a
// bounded in-memory limiter needs no Redis and no paid service. State is lost on
// restart and is per process: see docs/mission34/SECURITY-AND-RATE-LIMITS.md for
// what that means before a second instance is ever added. The durable AI quota is
// separate and unaffected.
const BOUNDS={
 userPerMinute:['BURSYAR_LIMIT_USER_PER_MINUTE',240,30,6000],
 writePerMinute:['BURSYAR_LIMIT_WRITES_PER_MINUTE',90,10,3000],
 assessPerMinute:['BURSYAR_LIMIT_ASSESSMENTS_PER_MINUTE',60,6,3000],
 heavyPerMinute:['BURSYAR_LIMIT_HEAVY_PER_MINUTE',20,5,600],
 userInFlight:['BURSYAR_LIMIT_USER_IN_FLIGHT',16,4,128],
 anonymousPerMinute:['BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE',600,60,60000],
 addressFailuresPerMinute:['BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE',60,10,6000],
 authConcurrency:['BURSYAR_LIMIT_AUTH_CONCURRENCY',16,2,128],
 queue:['BURSYAR_LIMIT_QUEUE',32,4,512],
 connections:['BURSYAR_LIMIT_CONNECTIONS',2048,32,10000],
 // Request bodies held in memory at the same time, over all accounts.
 bodyBytes:['BURSYAR_LIMIT_BODY_BYTES',48*1024*1024,1024*1024,1024*1024*1024]
};
// Client-address trust (Mission 37, M35-DEF-01). A hop count is not a trust
// input: one count cannot fit both a direct request to Render and one rewritten
// through Vercel. The default is off, so per-address decisions stay disabled
// until a deployment configures a source that can be verified.
export const CLIENT_ADDRESS_MODES=Object.freeze(['off','socket','proxied','ingress']);
export const INGRESS_CLIENT_HEADER='x-bursyar-client-ip';
export const INGRESS_SECRET_HEADER='x-bursyar-ingress-secret';
const INGRESS_SECRET_MIN_LENGTH=32,INGRESS_SECRET_MAX_LENGTH=512;
const MAX_TRUSTED_PROXY_CIDRS=64,MAX_TRUSTED_PROXY_DEPTH=16;
const MIN_IPV4_PREFIX=8,MIN_IPV6_PREFIX=16;
const RETIRED_HOPS_SETTING='BURSYAR_TRUSTED_PROXY_HOPS';
const flagInvalid=(invalid,name)=>{if(!invalid.includes(name))invalid.push(name);};

function parseClientAddress(value){
 if(typeof value!=='string')return null;
 const text=value.trim();
 if(!text||text.length>64||text.includes('%')||/\s/.test(text))return null;
 try{
  const parsed=ipaddr.process(text);
  const range=parsed.range();
  if(range==='unspecified'||range==='multicast'||range==='broadcast')return null;
  return parsed;
 }catch{return null;}
}
// Canonical text for one IPv4 or IPv6 address. IPv4-mapped IPv6 aliases become
// IPv4, so the same caller cannot hold two buckets with two spellings.
export function normalizeClientAddress(value){
 const parsed=parseClientAddress(value);
 return parsed?parsed.toString().toLowerCase():null;
}
// Limiter bucket key for one resolved address. IPv4 uses the address itself;
// IPv6 uses its /64 network, because one subscriber is commonly given a whole
// /64 and could otherwise rotate addresses to get a fresh allowance (D-18).
// Exact addresses stay available to diagnostics through clientAddress().
export function clientBucketKey(value){
 const parsed=parseClientAddress(value);
 if(!parsed)return null;
 if(parsed.kind()==='ipv4')return parsed.toString().toLowerCase();
 const prefix=parsed.parts.slice(0,4).map(part=>part.toString(16).padStart(4,'0')).join(':');
 return `${prefix}::/64`;
}
function validIngressSecret(req,policy){
 const secret=req?.headers?.[INGRESS_SECRET_HEADER];
 if(!Buffer.isBuffer(policy?.secretDigest)||policy.secretDigest.length!==32||typeof secret!=='string'||secret.length>INGRESS_SECRET_MAX_LENGTH)return false;
 return timingSafeEqual(createHash('sha256').update(secret,'utf8').digest(),policy.secretDigest);
}
// True only when the request carries the configured ingress secret. The HTTP
// handler uses this to refuse every direct request in ingress mode (D-14).
export function ingressAuthorized(req,policy){
 return policy?.mode==='ingress'&&validIngressSecret(req,policy);
}
function trustedProxy(ip,proxies){
 for(const range of proxies){if(range.kind===ip.kind()&&ip.match(range.network,range.prefix))return true;}
 return false;
}
function parseTrustedProxies(raw){
 if(typeof raw!=='string')return null;
 const entries=raw.split(',').map(part=>part.trim());
 if(entries.length===0||entries.length>MAX_TRUSTED_PROXY_CIDRS||entries.some(entry=>entry.length===0))return null;
 const ranges=[],seen=new Set();
 for(const entry of entries){
  if(entry.length>64||entry.includes('%'))return null;
  let network,prefix;
  try{
   if(entry.includes('/')){[network,prefix]=ipaddr.parseCIDR(entry);}
   else{network=ipaddr.parse(entry);prefix=network.kind()==='ipv4'?32:128;}
  }catch{return null;}
  if(network.kind()==='ipv6'&&network.isIPv4MappedAddress())return null;
  const maximum=network.kind()==='ipv4'?32:128,minimum=network.kind()==='ipv4'?MIN_IPV4_PREFIX:MIN_IPV6_PREFIX;
  if(!Number.isInteger(prefix)||prefix<minimum||prefix>maximum)return null;
  const key=`${network.kind()}:${network.toString()}/${prefix}`;
  if(seen.has(key))continue;
  seen.add(key);
  ranges.push(Object.freeze({kind:network.kind(),network,prefix}));
 }
 return Object.freeze(ranges);
}
function createClientAddressPolicy(env,invalid){
 const requested=env.BURSYAR_CLIENT_ADDRESS_MODE;
 let mode='off';
 if(requested===undefined)mode='off';
 else if(typeof requested==='string'&&CLIENT_ADDRESS_MODES.includes(requested))mode=requested;
 else flagInvalid(invalid,'BURSYAR_CLIENT_ADDRESS_MODE');
 const retired=env[RETIRED_HOPS_SETTING];
 const retiredText=retired===undefined?'':String(retired).trim();
 if(retiredText!==''&&retiredText!=='0')flagInvalid(invalid,RETIRED_HOPS_SETTING);
 if(mode==='off')return Object.freeze({mode:'off'});
 if(mode==='socket'){
  // On Render the TCP peer is Render's proxy, so a socket address would put
  // every student in one bucket. Treat that configuration as invalid.
  if(env.RENDER==='true'||env.RENDER_EXTERNAL_URL||env.RENDER_SERVICE_ID){flagInvalid(invalid,'BURSYAR_CLIENT_ADDRESS_MODE');return Object.freeze({mode:'off'});}
  return Object.freeze({mode:'socket'});
 }
 if(mode==='proxied'){
  const proxies=parseTrustedProxies(env.BURSYAR_TRUSTED_PROXY_CIDRS);
  if(!proxies){flagInvalid(invalid,'BURSYAR_TRUSTED_PROXY_CIDRS');return Object.freeze({mode:'off'});}
  return Object.freeze({mode:'proxied',proxies});
 }
 const secret=env.BURSYAR_INGRESS_SECRET;
 if(typeof secret!=='string'||secret.length<INGRESS_SECRET_MIN_LENGTH||secret.length>INGRESS_SECRET_MAX_LENGTH||!/^[\x21-\x7e]+$/.test(secret)){
  flagInvalid(invalid,'BURSYAR_INGRESS_SECRET');
  return Object.freeze({mode:'off'});
 }
 return Object.freeze({mode:'ingress',secretDigest:createHash('sha256').update(secret,'utf8').digest()});
}
// An invalid value never disables a limit: it keeps the reviewed default and is
// reported by name so the mistake is visible in the startup log.
export function createRequestLimits(env={}){
 const limits={},invalid=[];
 for(const [key,[name,fallback,min,max]] of Object.entries(BOUNDS)){
  const raw=env[name];
  if(raw===undefined){limits[key]=fallback;continue;}
  const value=/^\d{1,9}$/.test(String(raw).trim())?Number(raw):NaN;
  if(value>=min&&value<=max)limits[key]=value;
  else{limits[key]=fallback;invalid.push(name);}
 }
 limits.clientAddress=createClientAddressPolicy(env,invalid);
 return Object.freeze({...limits,invalid:Object.freeze(invalid)});
}

// Token bucket: a full minute's allowance may be used at once (a dashboard opens
// with a burst), then refills evenly.
export function createBuckets({perMinute,maxKeys=10000,now=()=>performance.now()}){
 const buckets=new Map(),rate=perMinute/60000;
 const level=(entry,at)=>Math.min(perMinute,entry.tokens+(at-entry.at)*rate);
 function makeRoom(at){
  if(buckets.size<maxKeys)return;
  // A refilled bucket carries no information. If every bucket is in use, the
  // least recently used one is dropped so memory stays bounded.
  let scanned=0;
  for(const [key,entry] of buckets){
   if(level(entry,at)>=perMinute)buckets.delete(key);
   if(++scanned>=200)break;
  }
  if(buckets.size>=maxKeys)buckets.delete(buckets.keys().next().value);
 }
 const wait=tokens=>Math.max(1,Math.ceil((1-tokens)/rate/1000));
 return {
  peek(key){const entry=buckets.get(key);if(!entry)return {ok:true};const tokens=level(entry,now());return tokens>=1?{ok:true}:{ok:false,retryAfter:wait(tokens)};},
  take(key){
   const at=now(),entry=buckets.get(key);
   const tokens=entry?level(entry,at):perMinute;
   if(entry)buckets.delete(key);else makeRoom(at);
   if(tokens<1){buckets.set(key,{tokens,at});return {ok:false,retryAfter:wait(tokens)};}
   buckets.set(key,{tokens:tokens-1,at});
   return {ok:true};
  },
  get size(){return buckets.size;}
 };
}

// A bounded slot pool. Waiters are served first-come, except that a student who
// already holds fewer slots goes ahead of one who holds more, so one account
// cannot keep a class to itself while others wait.
export function createSlots({limit,queue}){
 let active=0;const held=new Map(),waiting=[];
 const start=owner=>{active++;held.set(owner,(held.get(owner)??0)+1);};
 const next=()=>{
  while(active<limit&&waiting.length){
   let best=0;
   for(let i=1;i<waiting.length;i++)if((held.get(waiting[i].owner)??0)<(held.get(waiting[best].owner)??0))best=i;
   const [entry]=waiting.splice(best,1);
   start(entry.owner);entry.settle(true);
  }
 };
 return {
  acquire(owner,{waitMs=2000,signal}={}){
   if(signal?.aborted)return Promise.resolve(false);
   if(active<limit&&!waiting.length){start(owner);return Promise.resolve(true);}
   if(waiting.length>=queue)return Promise.resolve(false);
   return new Promise(resolve=>{
    const entry={owner,settle:value=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve(value);}};
    const cancel=()=>{const at=waiting.indexOf(entry);if(at>=0){waiting.splice(at,1);entry.settle(false);}};
    const timer=setTimeout(cancel,waitMs);
    signal?.addEventListener('abort',cancel,{once:true});
    waiting.push(entry);
   });
  },
  release(owner){
   active=Math.max(0,active-1);
   const count=(held.get(owner)??1)-1;
   if(count>0)held.set(owner,count);else held.delete(owner);
   next();
  },
  get active(){return active;},get waiting(){return waiting.length;}
 };
}

// The client address comes only from a source the deployment explicitly trusts:
//   socket   the TCP peer itself, only where no proxy is in front (refused on Render)
//   proxied  the TCP peer must be in the trusted proxy ranges. X-Forwarded-For is
//            walked right to left, skipping trusted proxy entries; the first
//            untrusted entry is the client and entries to its left are never read.
//            A missing, malformed or all-trusted suffix returns null.
//   ingress  a valid shared secret from an authenticated ingress is required. The
//            explicit client header is required; X-Forwarded-For is never used
//            as a fallback (D-17). Without the explicit header no address is
//            resolved.
// A legacy numeric hop count, an unknown mode or an invalid policy returns null.
export function clientAddress(req,policy){
 if(!policy||typeof policy!=='object')return null;
 if(policy.mode==='socket'){
  return normalizeClientAddress(req?.socket?.remoteAddress);
 }
 if(policy.mode==='proxied'){
  if(!Array.isArray(policy.proxies)||policy.proxies.length===0)return null;
  const peer=parseClientAddress(req?.socket?.remoteAddress);
  if(!peer||!trustedProxy(peer,policy.proxies))return null;
  const raw=req?.headers?.['x-forwarded-for'];
  if(typeof raw!=='string'||raw.length===0)return null;
  let end=raw.length,skipped=0;
  while(end>0){
   const comma=raw.lastIndexOf(',',end-1);
   const entry=parseClientAddress(raw.slice(comma+1,end));
   if(!entry)return null;
   if(!trustedProxy(entry,policy.proxies))return entry.toString().toLowerCase();
   if(++skipped>MAX_TRUSTED_PROXY_DEPTH)return null;
   if(comma<0)break;
   end=comma;
  }
  return null;
 }
 if(policy.mode==='ingress'){
  if(!validIngressSecret(req,policy))return null;
  const explicit=req?.headers?.[INGRESS_CLIENT_HEADER];
  if(explicit===undefined)return null;
  return normalizeClientAddress(explicit);
 }
 return null;
}

// One log line per scope and minute, so a flood cannot become a log flood. Only
// the scope and a count are recorded, never an account or an address.
export function createLimitReporter(diagnose,now=()=>performance.now()){
 const scopes=new Map();
 return scope=>{
  const at=now(),entry=scopes.get(scope);
  if(entry&&at-entry.at<60000){entry.count++;return;}
  scopes.set(scope,{at,count:0});
  try{diagnose({event:'request_limited',scope,suppressedInPreviousWindow:entry?.count??0});}catch{/* logging must not change the response */}
 };
}
