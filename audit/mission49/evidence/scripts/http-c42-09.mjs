const R=process.argv[2]+'/engine/';const {DocumentStore}=await import(R+'documents.js');const {createInferenceServer}=await import(R+'http.js');const {defaultCatalog,reviewedExpansion}=await import(R+'default-catalog.js');const D=await import(R+'deterministic.js');
const documents=DocumentStore.memory();const origin='http://127.0.0.1:1';
for(const [label,now] of [['27 Dec 2026',Date.parse('2026-12-27T12:00:00Z')],['29 Nov 2026 (window open)',Date.parse('2026-11-29T12:00:00Z')]]){
 let scholarships;try{scholarships=D.createScholarshipCatalog(defaultCatalog,{now:()=>now});}catch(e){console.log(e);}
 const api=createInferenceServer({projectId:'demo-bursyar',origin,documents,catalog:scholarships,evaluationClock:()=>now,quota:{reserve(){}},infer:async()=>{throw 1},verify:async t=>({uid:t,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,firebase:{sign_in_provider:'google.com'}})});
 await new Promise(r=>api.listen(0,'127.0.0.1',r));const u=`http://127.0.0.1:${api.address().port}`;const uid='s'+now;
 const c=async(m,p,b)=>{const r=await fetch(u+p,{method:m,headers:{authorization:'Bearer '+uid,origin,'content-type':'application/json'},...(b?{body:JSON.stringify(b)}:{})});return [r.status,await r.json().catch(()=>null)];};
 const [s1,doc]=await c('POST','/api/documents',{consent:true,mime:'text/plain',text:'HERAT INVENTED UNIVERSITY\nDegree: Master of Science\n',extractionMethod:'local_image_ocr'});
 const [s2,p]=await c('POST',`/api/documents/${doc.id}/review`,{decisions:Object.fromEntries(doc.pending.map(x=>[x.id,{action:'accept'}]))});
 const [s3,list]=await c('GET','/api/scholarships');
 const [s4,e]=await c('POST','/api/evaluate',{scholarshipId:'eth-zurich-esop-2027'});
 console.log(label,s1,s2,s3,JSON.stringify(p)?.slice(0,200),'\n list',JSON.stringify(list).slice(0,600),'\n evaluate',s4,JSON.stringify({summary:e?.summary,row:e?.results?.find(r=>r.type==='prior_master_exclusion'),err:e?.error}));api.close();api.closeAllConnections();}
