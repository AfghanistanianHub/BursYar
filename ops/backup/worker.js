// Cloudflare Worker for the off-provider backup. It does two things:
//  1. accepts encrypted files from the backup job and adds them to a private R2
//     bucket. It cannot overwrite, delete or return a file.
//  2. every five minutes checks that backups are fresh and the site answers, and
//     emails the owner when that changes.
// Setup and restore: ops/backup/README.md
const KINDS={dump:{prefix:'dumps/',maxAgeMs:26*3600e3},ledger:{prefix:'ledgers/',maxAgeMs:3*3600e3}};
const MAX_BYTES=50*1024*1024,STATE_KEY='state/monitor.json',REMIND_MS=6*3600e3,REPORT_MS=7*86400e3,LOOKBACK_MS=3*86400e3;
const AGE_HEADER='age-encryption.org/v1\n';
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const hex=buffer=>[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
const digest=text=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
const stamp=ms=>new Date(ms).toISOString().replace(/[:.]/g,'-');

async function authorized(request,env){
 // A missing or short secret must never mean "open".
 if(typeof env.UPLOAD_TOKEN!=='string'||env.UPLOAD_TOKEN.length<32)return false;
 const [a,b]=await Promise.all([digest(request.headers.get('authorization')??''),digest('Bearer '+env.UPLOAD_TOKEN)]);
 const x=new Uint8Array(a),y=new Uint8Array(b);let different=0;
 for(let i=0;i<x.length;i++)different|=x[i]^y[i];
 return different===0;
}

/** Newest file of a kind in the last three days, by the time R2 received it. */
export async function newest(bucket,kind,now){
 const {prefix}=KINDS[kind];let found=null,cursor;
 do{
  const page=await bucket.list({prefix,startAfter:prefix+stamp(now-LOOKBACK_MS),include:['customMetadata'],cursor});
  for(const object of page.objects)if(!found||object.uploaded>found.uploaded)found=object;
  cursor=page.truncated?page.cursor:undefined;
 }while(cursor);
 return found;
}

async function upload(request,env,kind,now){
 const claimed=request.headers.get('x-content-sha256')??'',owners=request.headers.get('x-owners')??'';
 if(!/^[a-f0-9]{64}$/.test(claimed)||!/^\d{1,9}$/.test(owners))return json(400,{error:'invalid_headers'});
 if(Number(request.headers.get('content-length')??0)>MAX_BYTES)return json(413,{error:'too_large'});
 const body=await request.arrayBuffer();
 if(body.byteLength>MAX_BYTES)return json(413,{error:'too_large'});
 // Refuse anything that was not encrypted first, whatever the job believes.
 if(new TextDecoder().decode(body.slice(0,AGE_HEADER.length))!==AGE_HEADER)return json(415,{error:'not_encrypted'});
 if(hex(await crypto.subtle.digest('SHA-256',body))!==claimed)return json(422,{error:'checksum_mismatch'});
 const key=`${KINDS[kind].prefix}${stamp(now)}-${claimed.slice(0,12)}.age`;
 const stored=await env.BACKUPS.put(key,body,{sha256:claimed,onlyIf:new Headers({'if-none-match':'*'}),customMetadata:{owners,sha256:claimed}});
 return stored?json(201,{key}):json(409,{error:'exists'});
}

async function siteProblem(env){
 if(!env.HEALTH_URL)return null;
 try{
  const response=await fetch(env.HEALTH_URL,{signal:AbortSignal.timeout(15_000),redirect:'manual',headers:{'cache-control':'no-cache'}});
  if(response.status!==200)return `answered with status ${response.status}`;
  return (await response.json())?.ok===true?null:'did not report ok';
 }catch{return 'did not answer';}
}

/** One check. Returns the emails to send and the state to keep. */
export async function check(env,now){
 const saved=await env.BACKUPS.get(STATE_KEY);
 let state={};try{state=saved?JSON.parse(await saved.text()):{};}catch{state={};}
 const problems=[],latest={};
 for(const kind of ['dump','ledger']){
  const name=kind==='dump'?'Daily backup':'Hourly deletion list',file=latest[kind]=await newest(env.BACKUPS,kind,now);
  if(!file)problems.push(`${name}: nothing received in the last 3 days.`);
  else if(now-file.uploaded.getTime()>KINDS[kind].maxAgeMs)problems.push(`${name}: the last one arrived at ${file.uploaded.toISOString()}.`);
 }
 const owners=Number(latest.dump?.customMetadata?.owners??0),before=state.owners??0;
 // An empty or wrong database still produces a "successful" backup.
 if(latest.dump&&before>=10&&owners<before/2)problems.push(`Daily backup: it holds ${owners} accounts, the earlier one held ${before}.`);
 const site=await siteProblem(env);
 const siteFailures=site?Math.min((state.siteFailures??0)+1,2):0;
 if(siteFailures>=2)problems.push(`Website server: ${site}, twice in a row.`);
 // Compare the kind of problem, so that a changing time does not send a new email.
 const signature=problems.map(p=>p.split(':')[0]).join('|');
 const next={...state,siteFailures,signature};
 if(latest.dump&&!problems.some(p=>p.startsWith('Daily backup')))next.owners=owners;
 let mail=null;
 if(signature&&(signature!==(state.signature??'')||now-(state.alertedAt??0)>=REMIND_MS)){
  mail={subject:'BursYar needs attention',text:problems.join('\n')+'\n\nWhat to do: ops/backup/README.md, section "When an alert arrives".'};
  next.alertedAt=now;
 }else if(!signature&&state.signature){
  mail={subject:'BursYar is back to normal',text:'All backup and website checks pass again.'};
 }else if(!signature&&now-(state.reportedAt??0)>=REPORT_MS){
  mail={subject:'BursYar weekly check: all well',text:`Backups and checks are running.\nLast daily backup: ${latest.dump.uploaded.toISOString()}\nLast deletion list: ${latest.ledger.uploaded.toISOString()}\n${env.HEALTH_URL?'The website server answers.':'Website checks are switched off.'}\n\nIf this weekly email ever stops, the alarm itself is broken.`};
  next.reportedAt=now;
 }
 return {mail,next,changed:JSON.stringify(next)!==JSON.stringify(state)};
}

export async function runCheck(env,now){
 const {mail,next,changed}=await check(env,now);
 // Send first: if email fails, the state is unchanged and the next run tries again.
 if(mail)await env.EMAIL.send({from:env.ALERT_FROM,to:env.ALERT_TO,...mail});
 if(changed)await env.BACKUPS.put(STATE_KEY,JSON.stringify(next));
 return mail;
}

export default {
 async fetch(request,env){
  if(!(await authorized(request,env)))return json(404,{error:'not_found'});
  const now=Date.now(),{pathname}=new URL(request.url);
  if(request.method==='GET'&&pathname==='/v1/status'){
   const dump=await newest(env.BACKUPS,'dump',now);
   return json(200,{lastDumpAt:dump?.uploaded.toISOString()??null});
  }
  const kind=/^\/v1\/(dump|ledger)$/.exec(pathname)?.[1];
  if(request.method==='POST'&&kind)return upload(request,env,kind,now);
  return json(404,{error:'not_found'});
 },
 async scheduled(event,env){await runCheck(env,Date.now());}
};
