// Mission 42: what happens to a document that repeats the same value on two pages? Usage: node repeated-fields.mjs <candidate root>
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';
const {DocumentStore}=await import(pathToFileURL(resolve(process.argv[2],'engine/documents.js')).href);
const p='Degree: Bachelor of Engineering\nGPA: 3.60/4.0\nIELTS Academic: overall=7.5; listening=7.5; reading=8.0; writing=7.5; speaking=6.5';
const db=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m42-')),'d.db'));let i=0;
for(const [n,t] of [['one page',p],['same page twice',p+'\n'+p],['two different records',p+'\n'+p.replace('3.60','2.60')],['same GPA repeated, one degree','Degree: Bachelor of Arts\nGPA: 3.60/4.0\nGPA: 3.60/4.0']]){
 const d=db.upload('u'+i++,{consent:true,mime:'text/plain',text:t,extractionMethod:'local_pdf_text_or_ocr'});console.log(n,'| claims offered',d.pending.length,'|',d.consistency);}
db.close();
