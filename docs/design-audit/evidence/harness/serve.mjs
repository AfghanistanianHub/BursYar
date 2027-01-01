// Runs from the candidate tree: built SPA :4300, dev SPA :4301 (auth mocked), synthetic API :8080
import {createServer,preview} from 'vite';import {mkdtempSync} from 'fs';import {tmpdir} from 'os';import {join} from 'path';
const C=process.cwd();const {DocumentStore}=await import(C+'/engine/documents.js');const {createInferenceServer}=await import(C+'/engine/http.js');
const {createScholarshipCatalog}=await import(C+'/engine/deterministic.js');const {defaultCatalog}=await import(C+'/engine/default-catalog.js');
await preview({preview:{host:'127.0.0.1',port:4300,strictPort:true},logLevel:'error'});
const d=await createServer({server:{host:'127.0.0.1',port:4301,strictPort:true,hmr:false},logLevel:'error'});await d.listen();
const documents=new DocumentStore(join(mkdtempSync(join(tmpdir(),'by-audit-')),'d.db'));
const l1='Degree: bachelor',l2='GPA: 3.5/4',text=l1+'\n'+l2;
documents.upload('audit-student',{text,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',pageProvenance:{pageCount:2,selectedPages:[1,2],partial:false,pages:[{page:1,method:'text',chars:l1.length,start:0,end:l1.length},{page:2,method:'text',chars:l2.length,start:l1.length+1,end:text.length}]}});
documents.updateProfile('audit-student',{consent:true,values:{degree:'master'}});
const api=createInferenceServer({projectId:'demo-bursyar',origin:'http://127.0.0.1:4301',documents,catalog:createScholarshipCatalog(defaultCatalog),quota:{reserve(){throw Error('no inference')}},infer:async()=>{throw Error('no inference')},verify:async t=>({uid:t,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true})});
api.listen(8080,'127.0.0.1',()=>console.log('READY'));
