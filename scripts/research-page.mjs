import {createSourceTransport,extractArticle,retrievePublicPage,SourceFailure} from '../engine/source-fetch.js';

// Operator research permits larger scholarship pages than interactive previews,
// but still bounds wire bytes, extraction length, redirects and total time.
const transport=createSourceTransport(undefined,{maxBytes:2*1024*1024,allowCompression:true,userAgent:'BursYar-ResearchRecheck/1.0 (+https://github.com/AfghanistanianHub/BursYar)'});
export async function readResearchPage(value,{resolve,transport:retrieve=transport,timeoutMs=20000}={}){
 const signal=AbortSignal.timeout(timeoutMs);
 const abort=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new SourceFailure('timeout')),{once:true}));
 try{
  const {response,url}=await Promise.race([retrievePublicPage(value,{resolve,transport:retrieve,signal}),abort]);
  const extracted=response.plain?{text:response.body.trim()}:extractArticle(response.body,url.href,{maxLength:200000});
  if(extracted.text.length>200000)throw new SourceFailure('content_too_large');
  return {text:extracted.text,finalUrl:url.href};
 }catch(error){
  return {error:error instanceof SourceFailure?`page unavailable (${error.code})`:`fetch failed (${error.name??'error'})`};
 }
}
