// Hosted proxy-topology measurement (Mission 37).
//
// Enabled only on the isolated review service with an operator-provided token.
// It reports classifications and keyed bucket identifiers derived from that
// token. It never returns an IP address, request header, cookie or secret in
// clear text, so a saved measurement contains no student or operator address.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import ipaddr from 'ipaddr.js';
import {clientAddress,normalizeClientAddress} from './request-limits.js';
export const PROXY_DIAGNOSTIC_PATH='/api/proxy-diagnostic';
const TOKEN_MIN_LENGTH=32,TOKEN_MAX_LENGTH=512,MAX_DIAGNOSTIC_ENTRIES=32;
const digest=value=>createHash('sha256').update(value,'utf8').digest();

export function createProxyDiagnostic(env={},{isolatedReview=false}={}){
 if(!isolatedReview)return null;
 const token=env.BURSYAR_PROXY_DIAGNOSTIC_TOKEN;
 if(typeof token!=='string'||token.length<TOKEN_MIN_LENGTH||token.length>TOKEN_MAX_LENGTH||!/^[\x21-\x7e]+$/.test(token))return null;
 return Object.freeze({
  tokenDigest:digest(token),
  bucketKey:createHmac('sha256',token).update('bursyar-proxy-diagnostic-entry-v1').digest()
 });
}

export function diagnosticAuthorized(value,diagnostic){
 if(!diagnostic||!Buffer.isBuffer(diagnostic.tokenDigest)||typeof value!=='string'||value.length>TOKEN_MAX_LENGTH)return false;
 return timingSafeEqual(digest(value),diagnostic.tokenDigest);
}

function scopeOf(ip){
 const range=ip.range();
 if(range==='loopback')return 'loopback';
 if(['private','uniqueLocal','linkLocal','carrierGradeNat'].includes(range))return 'private';
 if(range==='unicast')return 'public';
 return 'reserved';
}
function bucketFor(ip,diagnostic){
 return createHmac('sha256',diagnostic.bucketKey).update(`${ip.kind()}:${ip.toString().toLowerCase()}`).digest('hex').slice(0,12);
}
function describeParsed(ip,diagnostic,proxies){
 const kind=ip.kind();
 return Object.freeze({
  family:kind,
  scope:scopeOf(ip),
  trustedProxy:proxies.some(range=>range.kind===kind&&ip.match(range.network,range.prefix)),
  bucket:bucketFor(ip,diagnostic)
 });
}
function parseCanonical(text){
 try{return ipaddr.parse(text);}catch{return null;}
}

// Redacted view of the request topology. Bucket values are short keyed hashes:
// equal values mean equal addresses and nothing more. Raw addresses never leave
// this function and are never logged.
export function describeRequestTopology(req,limits,diagnostic){
 const active=limits?.clientAddress&&typeof limits.clientAddress==='object'?limits.clientAddress:{mode:'off'};
 const proxies=active.mode==='proxied'&&Array.isArray(active.proxies)?active.proxies:[];
 const resolved=clientAddress(req,active);
 const resolvedIp=resolved?parseCanonical(resolved):null;
 const client=resolvedIp?Object.freeze({resolved:true,...describeParsed(resolvedIp,diagnostic,proxies)}):Object.freeze({resolved:false});
 const peerText=normalizeClientAddress(req?.socket?.remoteAddress);
 const peerIp=peerText?parseCanonical(peerText):null;
 const peer=peerIp?Object.freeze({present:true,...describeParsed(peerIp,diagnostic,proxies)}):Object.freeze({present:false});
 const raw=req?.headers?.['x-forwarded-for'];
 const forwardedFor={present:typeof raw==='string'&&raw.length>0,malformed:false,truncated:false,entries:[]};
 if(typeof raw==='string'&&raw.length>0){
  const parts=raw.split(',');
  forwardedFor.truncated=parts.length>MAX_DIAGNOSTIC_ENTRIES;
  for(const part of parts.slice(0,MAX_DIAGNOSTIC_ENTRIES)){
   const canonical=normalizeClientAddress(part);
   const ip=canonical?parseCanonical(canonical):null;
   if(!ip){forwardedFor.malformed=true;forwardedFor.entries.push(Object.freeze({valid:false}));continue;}
   forwardedFor.entries.push(Object.freeze({valid:true,...describeParsed(ip,diagnostic,proxies)}));
  }
 }else if(raw!==undefined){forwardedFor.malformed=true;}
 return Object.freeze({
  mode:typeof active.mode==='string'?active.mode:'off',
  client,
  peer,
  forwardedFor:Object.freeze({...forwardedFor,entries:Object.freeze(forwardedFor.entries)})
 });
}
