import {createHash} from 'node:crypto';
import {createSourceTransport,extractArticle,retrievePublicPage,softNotFound,SourceFailure} from '../engine/source-fetch.js';

const sha256=value=>createHash('sha256').update(value).digest('hex');

// Operator research permits larger scholarship pages than interactive previews,
// but still bounds wire bytes, extraction length, redirects and total time.
const transport=createSourceTransport(undefined,{maxBytes:2*1024*1024,allowCompression:true,userAgent:'BursYar-ResearchRecheck/1.0 (+https://github.com/AfghanistanianHub/BursYar)'});
export async function fetchResearchPage(value,{resolve,transport:retrieve=transport,timeoutMs=20000}={}){
 const signal=AbortSignal.timeout(timeoutMs);
 const abort=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new SourceFailure('timeout')),{once:true}));
 const {response,url}=await Promise.race([retrievePublicPage(value,{resolve,transport:retrieve,signal}),abort]);
 const extracted=response.plain?{text:response.body.trim()}:extractArticle(response.body,url.href,{maxLength:200000});
 if(extracted.text.length>200000)throw new SourceFailure('content_too_large');
 if(softNotFound(url,extracted.text))throw new SourceFailure('not_found');
 return {text:extracted.text,finalUrl:url.href,rawDigest:response.rawDigest??sha256(response.body)};
}

export async function readResearchPage(value,options){
 try{
  const {text,finalUrl}=await fetchResearchPage(value,options);
  return {text,finalUrl};
 }catch(error){
  return {error:error instanceof SourceFailure?`page unavailable (${error.code})`:`fetch failed (${error.name??'error'})`};
 }
}

// Keep the interactive extractor (including its fallback) for normal pages.
// Retry only bounded size/encoding failures through the operator reader; never
// retry policy denials, challenges, or blocked destinations with another path.
export async function fetchResearchPageForMonitor(value,fetchPreview,options){
 try{return await fetchPreview(value);}
 catch(error){
  if(!(error instanceof SourceFailure)||!['response_too_large','content_too_large','unsupported_encoding'].includes(error.code))throw error;
  return fetchResearchPage(value,options);
 }
}
