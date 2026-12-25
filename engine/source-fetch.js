import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {gunzipSync,inflateSync,brotliDecompressSync} from 'node:zlib';
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import ipaddr from 'ipaddr.js';
import {parse} from 'parse5';
import {createTrafilaturaExtractor} from './trafilatura.js';
export class SourceFailure extends Error {constructor(code){super('Source unavailable');this.code=code;}}
const fail=code=>{throw new SourceFailure(code);};
export function sourceURL(value){
 let u;try{u=new URL(value);}catch{fail('invalid_url');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>2048||u.hostname.endsWith('.')||u.hostname.includes('%'))fail('blocked_url');
 u.hash='';return u;
}
// Some sites answer a missing page with a redirect to an error page that still
// says 200. Refuse it like any other missing page instead of reading it as a source.
export function softNotFound(url,text){
 const path=new URL(url).pathname.toLowerCase();
 if(/(?:^|\/)(?:not-?found|page-?not-?found|404)(?:\.html?)?\/?$/.test(path))return true;
 const first=String(text).split('\n',1)[0].trim();
 return /^(?:error\s*)?404\b|^page not found\b|^(?:sorry,? )?(?:we|this page) (?:can(?:no|'|’)?t|could ?n[o'’]t) (?:find|be found)/i.test(first);
}
export function publicAddress(value){try{const ip=ipaddr.process(value);return ip.range()==='unicast';}catch{return false;}}
export async function resolvePublic(host,resolve=lookup){
 const addresses=await resolve(host,{all:true,verbatim:true});
 if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))fail('blocked_address');
 return addresses[0];
}
export function extractArticle(html,url,{maxLength=12000}={}){
 if(/<title[^>]*>\s*Just a moment/i.test(html)&&/cf-chl-|cdn-cgi\/challenge-platform/i.test(html))fail('challenge');
 const root=parse(html),blocked=new Set(['script','style','noscript','template','nav','header','footer','aside','form','svg','iframe','object','embed','meta','link','base','button']);
 const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value;
 const ignored=n=>blocked.has(n.tagName)||attr(n,'hidden')!==undefined||attr(n,'aria-hidden')==='true'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(attr(n,'style')??'');
 const candidates=[];function find(n){if(ignored(n))return;if(n.tagName==='main'||n.tagName==='article'||attr(n,'role')==='main')candidates.push(n);for(const c of n.childNodes??[])find(c);}find(root);
 // Prefer the main page region; absent semantic landmarks, use body with chrome removed.
 const chosen=candidates.find(n=>n.tagName==='main'||attr(n,'role')==='main')??candidates[0];
 function body(n){if(n.tagName==='body')return n;for(const c of n.childNodes??[]){const b=body(c);if(b)return b;}}
 const scope=chosen??body(root)??root,links=[];
 const boundaries=new Set(['p','div','section','article','main','li','h1','h2','h3','h4','tr','br']);
 function read(n){if(ignored(n))return '';if(n.nodeName==='#text')return n.value;if(n.tagName==='a'){try{const u=sourceURL(new URL(attr(n,'href'),url).href);if(u.origin===new URL(url).origin&&!links.includes(u.href)&&links.length<20)links.push(u.href);}catch{}}
 const value=(n.childNodes??[]).map(read).join('');return boundaries.has(n.tagName)?`\n${value}\n`:value;}
 const text=read(scope).split('\n').map(s=>s.replace(/\s+/gu,' ').trim()).filter(Boolean).join('\n');
 if(text.length<30)fail('empty_content');if(text.length>maxLength)fail('content_too_large');
 return {text,links,extraction:chosen?'semantic_article':'body_without_navigation'};
}
export function createSourceTransport(requestImpl=request,{maxBytes=512*1024,userAgent='BursYar-SourcePreview/1.0',allowCompression=false}={}){return (url,address,signal)=>new Promise((resolve,reject)=>{
 const req=requestImpl(url,{method:'GET',agent:false,autoSelectFamily:false,signal,lookup:(_host,_options,cb)=>cb(null,address.address,address.family),headers:{accept:'text/html, text/plain;q=0.8','accept-encoding':allowCompression?'gzip, deflate, br':'identity','user-agent':userAgent}},res=>{
  if(!publicAddress(res.socket.remoteAddress)||ipaddr.process(res.socket.remoteAddress).toString()!==ipaddr.process(address.address).toString()){res.destroy();return reject(new SourceFailure('connection_denied'));}
  if([301,302,303,307,308].includes(res.statusCode)){res.destroy();return typeof res.headers.location==='string'&&res.headers.location?resolve({redirect:res.headers.location}):reject(new SourceFailure('redirect_limit'));}
  if(res.headers['cf-mitigated']==='challenge'||res.statusCode!==200){res.destroy();return reject(new SourceFailure(res.headers['cf-mitigated']==='challenge'?'challenge':'inaccessible'));}
  const encoding=String(res.headers['content-encoding']??'identity').toLowerCase().trim();
  if(encoding!=='identity'&&(!allowCompression||!['gzip','deflate','br'].includes(encoding))){res.destroy();return reject(new SourceFailure('unsupported_encoding'));}
  const type=res.headers['content-type']??'';if(!/^(text\/html|text\/plain)(?:;|$)/i.test(type)||(/charset=/i.test(type)&&!/charset=["']?utf-8\b/i.test(type))){res.destroy();return reject(new SourceFailure('unsupported_content'));}
  let size=0;const chunks=[];res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes)res.destroy(new SourceFailure('response_too_large'));else chunks.push(chunk);});
  res.on('error',reject);res.on('end',()=>{try{
   const wire=Buffer.concat(chunks);
   const decompress={gzip:gunzipSync,deflate:inflateSync,br:brotliDecompressSync}[encoding];
   const bytes=encoding==='identity'?wire:decompress(wire,{maxOutputLength:maxBytes});
   resolve({rawDigest:createHash('sha256').update(wire).digest('hex'),body:new TextDecoder('utf-8',{fatal:true}).decode(bytes),plain:/^text\/plain/i.test(type)});
  }catch(error){reject(new SourceFailure(error?.code==='ERR_BUFFER_TOO_LARGE'?'response_too_large':'unsupported_encoding'));}});
 });req.on('error',reject);req.end();
});}
const retrieve=createSourceTransport();
// Shared network boundary for previews and operator-driven research. Validate
// every hop, pin each connection and preserve the final URL and redirect history.
export async function retrievePublicPage(value,{resolve=lookup,transport=retrieve,signal}={}){
 const original=sourceURL(value).href;let url=sourceURL(value);const visited=[];
 for(let hops=0;hops<=3;hops++){
  if(signal?.aborted)fail('timeout');visited.push(url.href);
  const address=await resolvePublic(url.hostname,resolve);if(signal?.aborted)fail('timeout');
  const response=await transport(url,address,signal);
  if(signal?.aborted)fail('timeout');
  if(response.redirect!==undefined){
   if(hops===3||!response.redirect)fail('redirect_limit');
   url=sourceURL(new URL(response.redirect,url).href);
   if(visited.includes(url.href))fail('redirect_loop');
   continue;
  }
  return {response,original,url,redirects:visited.slice(0,-1)};
 }
 fail('redirect_limit');
}
export function createSourceFetcher({resolve=lookup,transport=retrieve,now=()=>Date.now(),timeoutMs=12000,extractFallback=createTrafilaturaExtractor()}={}){
 const key=randomBytes(32),rate=new Map(),importRate=new Map();let active=0;
 const sign=r=>createHmac('sha256',key).update(JSON.stringify(r)).digest('hex');
 const owner=uid=>createHmac('sha256',key).update(String(uid??'')).digest('hex');
 function verify(receipt,text,url,uid){
  if(!receipt||typeof receipt.signature!=='string')fail('invalid_receipt');
  const {signature,...record}=receipt;const expected=sign(record);
  if(signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected))||record.owner!==owner(uid)||record.sourceUrl!==url||record.digest!==createHash('sha256').update(text).digest('hex')||now()-Date.parse(record.retrievedAt??record.suppliedAt)>30*60*1000)fail('invalid_receipt');
  const {owner:binding,...provenance}=record;return provenance;
 }
 function admit(map,uid){const current=now();for(const [id,r]of map)if(current-r.start>=60000)map.delete(id);const entry=map.get(uid)??{start:current,count:0};if(entry.count>=5||map.size>=10000&&!map.has(uid))fail('busy');entry.count++;map.set(uid,entry);}
 async function fetchSource(value,{signal,uid}={}){
  if(active>=2)fail('busy');admit(rate,uid);active++;
  const timeout=AbortSignal.timeout(timeoutMs),cancel=signal?AbortSignal.any([signal,timeout]):timeout;
  const abort=new Promise((_,reject)=>{if(cancel.aborted)reject(new SourceFailure('timeout'));else cancel.addEventListener('abort',()=>reject(new SourceFailure('timeout')),{once:true});});
  try{return await Promise.race([(async()=>{try{
   const {original,url,response,redirects}=await retrievePublicPage(value,{resolve,transport,signal:cancel});
    const extracted=response.plain?{text:response.body.trim(),links:[],extraction:'plain_text'}:extractArticle(response.body,url.href);
    if(extractFallback && extracted.extraction==='body_without_navigation'){
     const text=await extractFallback(response.body,cancel);
     if(cancel.aborted)fail('timeout');
     // Require the same visible text before accepting different article formatting.
     const normalize=value=>value.replace(/\s+/gu,' ').trim();
     if(text && normalize(text)===normalize(extracted.text)){
      extracted.text=text;
      extracted.extraction='trafilatura_article';
     }
    }
    if(extracted.text.length<30)fail('empty_content');if(extracted.text.length>12000)fail('content_too_large');
    if(softNotFound(url,extracted.text))fail('not_found');
    const record={kind:'server_fetched',owner:owner(uid),rawDigest:response.rawDigest??createHash('sha256').update(response.body).digest('hex'),requestedUrl:original,sourceUrl:url.href,retrievedAt:new Date(now()).toISOString(),digest:createHash('sha256').update(extracted.text).digest('hex'),extraction:extracted.extraction,redirects,trust:'public_web_unverified'};
    return {...extracted,receipt:{...record,signature:sign(record)}};
  }finally{active--;}})(),abort]);}catch(error){if(error instanceof SourceFailure)throw error;throw new SourceFailure('inaccessible');}
 }
 function importSource(input,{uid}={}){
  admit(importRate,uid);
  const url=sourceURL(input?.url).href;
  if(!['html','text'].includes(input?.format)||typeof input.contentBase64!=='string'||input.contentBase64.length>349528||!input.contentBase64.length||!(/^[A-Za-z0-9+/]*={0,2}$/.test(input.contentBase64)&&input.contentBase64.length%4===0))fail('invalid_import');
  const bytes=Buffer.from(input.contentBase64,'base64');if(bytes.length>256*1024||bytes.toString('base64')!==input.contentBase64)fail('invalid_import');
  let content;try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('unsupported_encoding');}
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(content))fail('invalid_import');
  const extracted=input.format==='html'?extractArticle(content,url):{text:content.trim(),links:[],extraction:'supplied_plain_text'};
  if(extracted.text.length<30)fail('empty_content');if(extracted.text.length>12000)fail('content_too_large');
  const record={kind:input.format==='html'?'user_supplied_html':'user_supplied_text',owner:owner(uid),sourceUrl:url,requestedUrl:url,retrievedAt:null,suppliedAt:new Date(now()).toISOString(),rawDigest:createHash('sha256').update(bytes).digest('hex'),digest:createHash('sha256').update(extracted.text).digest('hex'),extraction:extracted.extraction,redirects:[],trust:'user_supplied_unverified'};
  return {...extracted,receipt:{...record,signature:sign(record)}};
 }
 return {fetchSource,importSource,verify};
}
