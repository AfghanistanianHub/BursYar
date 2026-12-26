// Mission 42: can the rollback server (4bfdd76) still read what the candidate stored? Usage: node rollback-data.mjs <candidate root> <rollback root>
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';
const imp=(r,p)=>import(pathToFileURL(resolve(r,p)).href);const [,,N,O]=process.argv;
const New=(await imp(N,'engine/documents.js')).DocumentStore,Old=(await imp(O,'engine/documents.js')).DocumentStore;
const f=join(mkdtempSync(join(tmpdir(),'m42-')),'d.db');let bad=0;const t=async(n,fn)=>{try{const r=await fn();console.log('PASS',n,JSON.stringify(r)?.slice(0,200)??'');return r;}catch(e){bad++;console.log('FAIL',n,e.status??'',e.message);}};
let db=new New(f);const p1='GPA: 3.60/4.0',p2='Degree: Bachelor of Arts',text=p1+'\n'+p2;
const pageProvenance={pageCount:2,selectedPages:[1,2],partial:false,pages:[{page:1,method:'ocr',chars:p1.length,start:0,end:p1.length},{page:2,method:'text',chars:p2.length,start:p1.length+1,end:text.length}]};
const a=await t('candidate saves a scanned PDF record',()=>db.upload('u',{consent:true,mime:'text/plain',text,extractionMethod:'local_pdf_text_or_ocr',pageProvenance}));
const b=await t('candidate saves a photo record',()=>db.upload('v',{consent:true,mime:'text/plain',text:p1,extractionMethod:'local_image_ocr'}));
db.review('v',b.id,{[b.pending[0].id]:{action:'accept'}});db.close();db=new Old(f);
await t('rollback lists',()=>db.list('u'));const c=await t('rollback opens the pending record',()=>db.get('u',a.id));
await t('rollback reviews it',()=>db.review('u',a.id,Object.fromEntries(c.pending.map(x=>[x.id,{action:'accept'}]))));await t('rollback reads the profile',()=>db.profile('v'));await t('rollback exports',()=>db.export('v'));db.close();
db=new New(f);await t('candidate reads it again after rolling forward',()=>db.profile('u'));await t('erase works',()=>db.eraseOwner('u'));db.close();
console.log('failures',bad);process.exit(bad?1:0);
