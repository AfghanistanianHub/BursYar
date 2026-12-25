// Can an uncertain or misread document value change an eligibility result? Usage: node eligibility-safety.mjs <root>
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';
const imp=p=>import(pathToFileURL(resolve(process.argv[2],p)).href);
const {DocumentStore}=await imp('engine/documents.js');const {evaluateReviewedScholarship}=await imp('engine/deterministic.js');
const db=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m39e-')),'d.db'));
const src={sourceExcerpt:'x',};
const prog={id:'synthetic',sourceUrl:'https://example.org/',sourceDigest:'0',coverageComplete:true,review:{},rules:[{id:'gpa',type:'minimum_gpa',gpaMin:3.5,scale:4,...src},{id:'degree',type:'minimum_degree',minimum:'bachelor',...src},{id:'ielts',type:'ielts_academic',test:'IELTS Academic',overallMin:6.5,eachBandMin:6,...src}]};
const ev=u=>{const r=evaluateReviewedScholarship(prog,db.profile(u),{evaluationNow:'2026-12-25T00:00:00Z'});return {summary:r.summary,human:r.requiresHumanReview,...Object.fromEntries(r.results.map(x=>[x.requirementId,x.status+(x.status==='unknown'?`(${x.reason})`:'')]))};};
let n=0;
function run(label,text,decide){const u='s'+n++;const rec=db.upload(u,{consent:true,mime:'text/plain',text,extractionMethod:'local_image_ocr'});
 console.log(`\n# ${label}\n  text: ${JSON.stringify(text)}\n  staged: ${rec.pending.map(c=>c.field+(c.uncertain?'[uncertain]':'')).join(', ')||'none'}; consistency ${rec.consistency}`);
 console.log('  before any student decision:',JSON.stringify(ev(u)));
 if(rec.pending.length){for(const bad of [{},Object.fromEntries(rec.pending.map(c=>[c.id,{action:'maybe'}]))]){try{db.review(u,rec.id,bad);console.log('  !! review without explicit decision succeeded');}catch(e){console.log('  review without a valid decision refused',e.status);}}
  db.review(u,rec.id,Object.fromEntries(rec.pending.map(c=>[c.id,{action:decide}])));console.log(`  after student chose "${decide}":`,JSON.stringify(ev(u)));
  const p=db.profile(u);console.log('  stored facts:',JSON.stringify(p));console.log('  uncertainty kept on stored fact:',/uncertain/.test(JSON.stringify(p)));}}
run('misread exact GPA (true 3.30, read 3.80)','GPA: 3.80/4.0','accept');
run('uncertain GPA + degree','Degree: Bachelor of Science\nCumulative GPA: 3.80 / 4.0','accept');
run('same, rejected','Degree: Bachelor of Science\nCumulative GPA: 3.80 / 4.0','reject');
run('requirement line mistaken for the student value','GPA: 3.80/4.0 (minimum required)','accept');
run('impossible IELTS (overall 9 from bands 6)','IELTS Academic: overall=9.0; listening=6.0; reading=6.0; writing=6.0; speaking=6.0','accept');
run('conflicting pages','GPA: 3.2/4.0\nCumulative GPA: 3.8 / 4.0','accept');
run('dates only','Award Date: 2026-07-15\nTest Date: 2026-03-21\nValid Until: 2028-03-20','accept');
