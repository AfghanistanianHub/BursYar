// Mission 42: does an accepted uncertain reading reach a scholarship result without a warning? Uses the real catalogue.
// Usage: node uncertain-to-result.mjs <candidate root> [ISO time]
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';
const imp=p=>import(pathToFileURL(resolve(process.argv[2],p)).href);
const NOW=process.argv[3]??'2026-12-26T00:00:00Z';console.log('evaluation date',NOW);
const {DocumentStore}=await imp('engine/documents.js');const {evaluateReviewedScholarship,createScholarshipCatalog}=await imp('engine/deterministic.js');const {defaultCatalog}=await imp('engine/default-catalog.js');
const dir=mkdtempSync(join(tmpdir(),'m42-'));const db=new DocumentStore(join(dir,'d.db'));const cat=createScholarshipCatalog(defaultCatalog,{now:()=>Date.parse(NOW)});
let n=0;for(const [label,text,action] of [['none','x',null],['uncertain master','Degree: Master of Arts','accept'],['uncertain master left undecided','Degree: Master of Arts',null],['uncertain master rejected','Degree: Master of Arts','reject'],['uncertain bachelor','Degree: Bachelor of Science','accept'],['uncertain GPA','Cumulative GPA: 3.8 / 4.0','accept'],['inconsistent IELTS','IELTS Academic: overall=9.0; listening=4.0; reading=4.0; writing=4.0; speaking=4.0','accept'],['uncertain but consistent IELTS','IELTS Academic: overall 7.5; listening 7.5; reading 7.5; writing 7.5; speaking 7.5','accept']]){
 const u='s'+n++;const d=db.upload(u,{consent:true,mime:'text/plain',text,extractionMethod:'local_image_ocr'});
 if(action&&d.pending.length)db.review(u,d.id,Object.fromEntries(d.pending.map(c=>[c.id,{action}])));
 console.log(`\n# ${label} (pending uncertain: ${d.pending.map(c=>!!c.uncertain)}; stored fact keeps the flag: ${/"uncertain":true/.test(JSON.stringify(db.profile(u)))})`);
 for(const p of defaultCatalog){let r;try{r=evaluateReviewedScholarship(cat.get(p.id),db.profile(u),{evaluationNow:NOW});}catch(e){continue;}
  const decided=r.results.filter(x=>x.status!=='unknown').map(x=>x.requirementId+'='+x.status);
  if(r.language?.status&&r.language.status!=='unknown')decided.push('language policy '+r.language.policyId+'='+r.language.status);
  if(decided.length||r.summary!=='unknown')console.log(' ',p.id,'summary='+r.summary,'enumerated='+r.enumeratedSummary,decided.join(', '),'| response mentions uncertainty flag:',/"uncertain":true/.test(JSON.stringify(r)),'| human review:',r.requiresHumanReview);}
}
db.close();rmSync(dir,{recursive:true,force:true});
