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
 bodyBytes:['BURSYAR_LIMIT_BODY_BYTES',48*1024*1024,1024*1024,1024*1024*1024],
 // 0 = the address is not known, so no per-address decision is made. Counting
 // the proxy's own address would put every student in one bucket.
 trustedProxyHops:['BURSYAR_TRUSTED_PROXY_HOPS',0,0,5]
};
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

// The client address is only believed at the exact position the deployment's own
// proxies write it. Anything a caller prepends sits further left and is ignored.
export function clientAddress(req,hops){
 if(!hops)return null;
 const chain=String(req.headers['x-forwarded-for']??'').split(',').map(part=>part.trim()).filter(Boolean);
 const value=chain[chain.length-hops];
 return value&&value.length<=64&&/^[0-9a-f.:]+$/i.test(value)?value.toLowerCase():null;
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
