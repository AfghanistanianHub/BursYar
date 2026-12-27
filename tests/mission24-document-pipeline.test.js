import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {extractDocumentText,parsePageSelection,progressSummary} from '../src/document-extraction.js';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const MAX_BINARY_BYTES=20*1024*1024;
const pdfFile=(bytes=null,size)=>{
 const payload=bytes??new TextEncoder().encode('%PDF-1.4 synthetic');
 return {name:'synthetic.pdf',size:size??payload.length,arrayBuffer:async()=>Uint8Array.from(payload).buffer};
};
const textPage=text=>({kind:'text',text});
const scannedPage={kind:'scanned'};
const makePdfLoader=(pages,{onGetPage}={})=>{
 const stats={requested:[],destroyed:0,cleanup:0};
 const pdfLoader=async()=>({
  GlobalWorkerOptions:{},
  getDocument:()=>({promise:Promise.resolve({
   numPages:pages.length,
   getPage:async number=>{
    stats.requested.push(number);onGetPage?.(number);
    const page=pages[number-1];
    if(page.kind==='scanned')return {
     getTextContent:async()=>({items:[]}),
     getViewport:()=>({width:500,height:700}),
     render:()=>({promise:Promise.resolve()}),
     cleanup:()=>{stats.cleanup++;}
    };
    return {getTextContent:async()=>({items:[{str:page.text}]}),cleanup:()=>{stats.cleanup++;}};
   },
   destroy:async()=>{stats.destroyed++;}
  })})
 });
 return {stats,pdfLoader};
};
const withCanvas=async fn=>{
 const prior=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({})})};
 try{return await fn();}
 finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
};
const ocrLoaderFor=texts=>{
 let index=0,terminated=0;
 return {
  get terminated(){return terminated;},
  loader:async()=>({createWorker:async()=>({
   recognize:async()=>({data:{text:texts[index++]??''}}),
   terminate:async()=>{terminated++;}
  })})
 };
};

test('parsePageSelection supports lists, ranges, Persian digits and rejects invalid input',()=>{
 assert.deepEqual(parsePageSelection(undefined,3),[1,2,3]);
 assert.deepEqual(parsePageSelection('',5),[1,2,3,4,5]);
 assert.deepEqual(parsePageSelection('1-3, 5',6),[1,2,3,5]);
 assert.deepEqual(parsePageSelection('۵-۶، ۱',6),[1,5,6]);
 assert.deepEqual(parsePageSelection('3 1 3',4),[1,3]);
 assert.deepEqual(parsePageSelection('50',50),[50]);
 for(const bad of ['0',6,'4-2',-1,'abc','1-','1--2','1,','1,,2',1.5,[0],[6],[]]){
  assert.throws(()=>parsePageSelection(bad,5),error=>error.code==='invalidPageSelection',`input ${JSON.stringify(bad)}`);
 }
 assert.throws(()=>parsePageSelection('',51),error=>error.code==='pdfPageLimit');
});

test('sparse page selection progress reports document pages against total document pages',async()=>{
 const pages=Array.from({length:10},(_,index)=>textPage(`PAGE ${index+1} SYNTHETIC ONLY`));
 const {pdfLoader}=makePdfLoader(pages);
 const views=[];
 await extractDocumentText(pdfFile(),{pdfLoader,pages:'2-4, 8',onProgress:detail=>views.push(progressSummary(detail))});
 assert.deepEqual(views.filter(Boolean),[
  {stage:'open',page:null,total:null,value:null},
  {stage:'parse',page:0,total:10,value:0},
  {stage:'text',page:2,total:10,value:1},
  {stage:'text',page:2,total:10,value:2},
  {stage:'text',page:3,total:10,value:2},
  {stage:'text',page:3,total:10,value:3},
  {stage:'text',page:4,total:10,value:3},
  {stage:'text',page:4,total:10,value:4},
  {stage:'text',page:8,total:10,value:7},
  {stage:'text',page:8,total:10,value:8},
  {stage:'done',page:null,total:null,value:null}
 ]);
 assert.deepEqual(progressSummary({stage:'ocr',page:1,completed:0,total:1,pageCount:1}),{stage:'ocr',page:1,total:1,value:1});
 assert.deepEqual(progressSummary({stage:'ocr',page:1,completed:0,total:1,pageCount:1,working:true}),{stage:'ocr',page:1,total:1,value:0});
 assert.deepEqual(progressSummary({stage:'render',page:1,completed:0,total:1,pageCount:1,working:true}),{stage:'render',page:1,total:1,value:0});
 assert.equal(progressSummary(null),null);
});

test('extracts 1, 5, 6, 10, 20 and 50 page PDFs with exact page provenance',async()=>{
 for(const count of [1,5,6,10,20,50]){
  const pages=Array.from({length:count},(_,index)=>textPage(`Page ${index+1} SYNTHETIC ONLY`));
  const {stats,pdfLoader}=makePdfLoader(pages);
  const events=[];
  const result=await extractDocumentText(pdfFile(),{pdfLoader,onProgress:event=>events.push(event)});
  const lines=pages.map(page=>page.text);
  assert.equal(result.method,'local_pdf_text_or_ocr');
  assert.equal(result.text,lines.join('\n'));
  assert.deepEqual(result.pageProvenance.pageCount,count);
  assert.deepEqual(result.pageProvenance.selectedPages,Array.from({length:count},(_,index)=>index+1));
  assert.equal(result.pageProvenance.partial,false);
  assert.deepEqual(result.pageProvenance.pages.map(page=>page.page),Array.from({length:count},(_,index)=>index+1));
  assert.ok(result.pageProvenance.pages.every(page=>page.method==='text'));
  let cursor=0;
  result.pageProvenance.pages.forEach((page,index)=>{
   assert.equal(page.chars,lines[index].length);
   assert.equal(page.start,index===0?0:cursor+1);
   assert.equal(page.end,page.start+page.chars);
   cursor=page.end;
  });
  assert.equal(cursor,result.text.length);
  assert.deepEqual(stats.requested,Array.from({length:count},(_,index)=>index+1));
  assert.equal(stats.cleanup,count);
  assert.equal(stats.destroyed,1);
  assert.equal(events[0].stage,'read');
  assert.equal(events.find(event=>event.stage==='parse').pageCount,count);
  assert.deepEqual(events.filter(event=>event.stage==='text'&&event.working!==true).map(event=>event.page),Array.from({length:count},(_,index)=>index+1));
  assert.equal(events.filter(event=>(event.stage==='page'||event.stage==='text')&&event.working===true).length,count);
  assert.equal(events.filter(event=>event.stage==='ocr'||event.stage==='render').length,0);
  assert.equal(events.at(-1).stage,'done');
 }
});

test('mixed scanned and selectable pages keep per-page method and include empty pages explicitly',()=>withCanvas(async()=>{
 const ocr=ocrLoaderFor(['GPA: 3.2/4','']);
 const {stats,pdfLoader}=makePdfLoader([textPage('Degree: bachelor'),scannedPage,scannedPage]);
 const events=[];
 const result=await extractDocumentText(pdfFile(),{pdfLoader,ocrLoader:ocr.loader,onProgress:event=>events.push(event)});
 const first='Degree: bachelor',second='GPA: 3.2/4';
 assert.equal(result.text,`${first}\n${second}\n`);
 assert.equal(result.method,'local_pdf_text_or_ocr');
 assert.deepEqual(result.pageProvenance,{
  pageCount:3,selectedPages:[1,2,3],partial:false,
  pages:[
   {page:1,method:'text',chars:first.length,start:0,end:first.length},
   {page:2,method:'ocr',chars:second.length,start:first.length+1,end:first.length+1+second.length},
   {page:3,method:'ocr',chars:0,start:first.length+1+second.length+1,end:first.length+1+second.length+1}
  ]
 });
 assert.equal(events.filter(event=>event.stage==='ocr'&&event.working!==true).length,2);
 assert.equal(events.filter(event=>event.stage==='ocr'&&event.working===true).length,2);
 assert.equal(events.filter(event=>event.stage==='render'&&event.working===true).length,2);
 assert.equal(ocr.terminated,1);
 assert.equal(stats.cleanup,3);
 assert.equal(stats.destroyed,1);
}));

test('page selection extracts only requested pages and marks partial extraction explicitly',async()=>{
 const pages=Array.from({length:10},(_,index)=>textPage(`Page ${index+1} synthetic`));
 const {stats,pdfLoader}=makePdfLoader(pages);
 const result=await extractDocumentText(pdfFile(),{pdfLoader,pages:'2-4, 8'});
 assert.equal(result.text,['Page 2 synthetic','Page 3 synthetic','Page 4 synthetic','Page 8 synthetic'].join('\n'));
 const provenance=result.pageProvenance;
 assert.equal(provenance.pageCount,10);
 assert.deepEqual(provenance.selectedPages,[2,3,4,8]);
 assert.equal(provenance.partial,true);
 assert.deepEqual(provenance.pages.map(page=>page.page),[2,3,4,8]);
 assert.deepEqual(stats.requested,[2,3,4,8]);
 const persian=await extractDocumentText(pdfFile(),{pdfLoader:makePdfLoader(pages).pdfLoader,pages:'۸-۹، ۲'});
 assert.deepEqual(persian.pageProvenance.selectedPages,[2,8,9]);
 const all=await extractDocumentText(pdfFile(),{pdfLoader:makePdfLoader(pages).pdfLoader,pages:'۱۰'});
 assert.equal(all.pageProvenance.partial,true);
 assert.equal(all.text,'Page 10 synthetic');
 await assert.rejects(()=>extractDocumentText(pdfFile(),{pdfLoader:makePdfLoader(pages).pdfLoader,pages:'11'}),error=>error.code==='invalidPageSelection');
 await assert.rejects(()=>extractDocumentText(pdfFile(),{pdfLoader:makePdfLoader(pages).pdfLoader,pages:'5-2'}),error=>error.code==='invalidPageSelection');
});

test('page, size and text limits are explicit and never cut a page',async()=>{
 const tooMany=makePdfLoader(Array.from({length:51},()=>textPage('x')));
 await assert.rejects(()=>extractDocumentText(pdfFile(),{pdfLoader:tooMany.pdfLoader}),error=>error.code==='pdfPageLimit');
 assert.equal(tooMany.stats.requested.length,0);
 assert.equal(tooMany.stats.destroyed,1);
 const fifty=makePdfLoader(Array.from({length:50},(_,index)=>textPage(`p${index+1}`)));
 const fiftyResult=await extractDocumentText(pdfFile(),{pdfLoader:fifty.pdfLoader});
 assert.equal(fiftyResult.pageProvenance.pageCount,50);
 // Exact 20 MiB is accepted; one byte over is rejected before reading bytes.
 const boundary=makePdfLoader([textPage('Boundary accepted')]);
 const accepted=await extractDocumentText(pdfFile(null,MAX_BINARY_BYTES),{pdfLoader:boundary.pdfLoader});
 assert.equal(accepted.text,'Boundary accepted');
 let read=0;
 const oversize={name:'big.pdf',size:MAX_BINARY_BYTES+1,arrayBuffer:async()=>{read++;return new Uint8Array(0).buffer;}};
 await assert.rejects(()=>extractDocumentText(oversize,{pdfLoader:makePdfLoader([textPage('x')]).pdfLoader}),error=>error.code==='fileTooLarge');
 assert.equal(read,0);
 // 48 KB of extracted text is accepted; crossing it keeps only whole
 // pages and names every page that was left out (Mission 42 M42-03).
 const fits=makePdfLoader(Array.from({length:20},()=>textPage('a'.repeat(2000))));
 const maxResult=await extractDocumentText(pdfFile(),{pdfLoader:fits.pdfLoader});
 assert.equal(new TextEncoder().encode(maxResult.text).length,20*2000+19);
 assert.equal(maxResult.pageProvenance.pages.length,20);
 const overflow=makePdfLoader(Array.from({length:25},()=>textPage('a'.repeat(2000))));
 const overflowResult=await extractDocumentText(pdfFile(),{pdfLoader:overflow.pdfLoader});
 assert.equal(overflowResult.text,Array(23).fill('a'.repeat(2000)).join('\n'));
 assert.deepEqual(overflowResult.unfinishedPages,[24,25]);
 assert.equal(overflowResult.unfinishedReason,'extractedTextTooLarge');
 assert.equal(overflowResult.pageProvenance.partial,true);
 assert.equal(overflow.stats.destroyed,1);
 assert.equal(overflow.stats.cleanup,overflow.stats.requested.length);
});

test('cancellation aborts bounded batches, releases resources and reports extractionCancelled',async()=>{
 const controller=new AbortController();controller.abort();
 let loaded=0,read=0;
 const file={name:'synthetic.pdf',size:5,arrayBuffer:async()=>{read++;return new Uint8Array([37,80,68,70,45]).buffer;}};
 await assert.rejects(()=>extractDocumentText(file,{pdfLoader:async()=>{loaded++;throw Error('must not load');},signal:controller.signal}),error=>error.code==='extractionCancelled');
 assert.equal(loaded,0);
 assert.equal(read,0);
 const pages=Array.from({length:10},(_,index)=>textPage(`Page ${index+1}`));
 const {stats,pdfLoader}=makePdfLoader(pages);
 const mid=new AbortController();
 const events=[];
 await assert.rejects(()=>extractDocumentText(pdfFile(),{
  pdfLoader,signal:mid.signal,
  onProgress:event=>{events.push(event);if(event.stage==='text'&&event.completed===4)mid.abort();}
 }),error=>error.code==='extractionCancelled');
 assert.deepEqual(stats.requested,[1,2,3,4]);
 assert.equal(stats.destroyed,1);
 assert.equal(stats.cleanup,4);
 assert.equal(events.some(event=>event.stage==='done'),false);
});

test('cancelling during local OCR releases the page, canvas and worker',()=>withCanvas(async()=>{
 const controller=new AbortController();
 let started;
 const recognizing=new Promise(resolve=>{started=resolve;});
 let terminated=0,cleanup=0,destroyed=0;
 const canvas={width:0,height:0,getContext:()=>({})};
 globalThis.document={createElement:()=>canvas};
 const pdfLoader=async()=>({
  GlobalWorkerOptions:{},
  getDocument:()=>({promise:Promise.resolve({
   numPages:1,
   getPage:async()=>({
    getTextContent:async()=>({items:[]}),
    getViewport:()=>({width:500,height:700}),
    render:()=>({promise:Promise.resolve()}),
    cleanup:()=>{cleanup++;}
   }),
   destroy:async()=>{destroyed++;}
  })})
 });
 const ocrLoader=async()=>({createWorker:async()=>({
  recognize:()=>{started();return new Promise(()=>{});},
  terminate:async()=>{terminated++;}
 })});
 const job=extractDocumentText(pdfFile(),{pdfLoader,ocrLoader,signal:controller.signal});
 await recognizing;
 controller.abort();
 await assert.rejects(job,error=>error.code==='extractionCancelled');
 assert.equal(canvas.width,0);
 assert.equal(canvas.height,0);
 assert.equal(cleanup,1);
 assert.equal(terminated,1);
 assert.equal(destroyed,1);
}));

test('document backend accepts 48 KB extracted PDF text and preserves page-level claim provenance across restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m24-docs-'));
 const path=join(dir,'docs.db');
 let store;
 try{
  store=new DocumentStore(path);
  const line1='Degree: bachelor',line2='GPA: 3.5/4',text=`${line1}\n${line2}`;
  const provenance={
   pageCount:3,selectedPages:[1,3],partial:true,
   pages:[
    {page:1,method:'text',chars:line1.length,start:0,end:line1.length},
    {page:3,method:'ocr',chars:line2.length,start:line1.length+1,end:text.length}
   ]
  };
  const doc=store.upload('alice',{text,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',pageProvenance:provenance});
  assert.deepEqual(doc.pageProvenance,provenance);
  assert.deepEqual(doc.pending.map(claim=>[claim.field,claim.sourcePage]),[['degree',1],['gpa',3]]);
  assert.ok(doc.pending.every(claim=>claim.sourceExcerpt));
  const decisions=Object.fromEntries(doc.pending.map(claim=>[claim.id,{action:'accept'}]));
  const profile=store.review('alice',doc.id,decisions);
  assert.equal(profile.degree.origin,'document_extracted');
  assert.deepEqual(store.get('alice',doc.id).reviewHistory.map(entry=>entry.sourcePage),[1,3]);
  store.close();store=new DocumentStore(path);
  const reopened=store.get('alice',doc.id);
  assert.deepEqual(reopened.pageProvenance,provenance);
  assert.deepEqual(reopened.reviewHistory.map(entry=>entry.sourcePage),[1,3]);
  // TXT stays at 12 KB; extracted methods allow up to 48 KB without truncation.
  assert.throws(()=>store.upload('alice',{text:'A'.repeat(12001),mime:'text/plain',consent:true}),error=>error.status===400);
  assert.throws(()=>store.upload('alice',{text:'A'.repeat(48001),mime:'text/plain',consent:true,extractionMethod:'local_image_ocr'}),error=>error.status===400);
  const max=store.upload('alice',{text:'A'.repeat(48000),mime:'text/plain',consent:true,extractionMethod:'local_image_ocr'});
  assert.equal(Buffer.byteLength(max.text),48000);
 }finally{store?.close();rmSync(dir,{recursive:true,force:true});}
});

test('document backend rejects malformed page provenance instead of trusting it',()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m24-docs-'));
 const store=new DocumentStore(join(dir,'docs.db'));
 const line1='Degree: bachelor',line2='GPA: 3.5/4',text=`${line1}\n${line2}`;
 const valid={
  pageCount:2,selectedPages:[1,2],partial:false,
  pages:[
   {page:1,method:'text',chars:line1.length,start:0,end:line1.length},
   {page:2,method:'ocr',chars:line2.length,start:line1.length+1,end:text.length}
  ]
 };
 const upload=provenance=>store.upload('alice',{text,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',...(provenance===undefined?{}:{pageProvenance:provenance})});
 try{
  for(const bad of [
   [],
   {},
   {...valid,pageCount:51,selectedPages:[1],partial:true,pages:[{page:1,method:'text',chars:text.length,start:0,end:text.length}]},
   {...valid,extra:true},
   {...valid,partial:true},
   {...valid,selectedPages:[2,1],pages:[valid.pages[1],valid.pages[0]]},
   {...valid,pages:[{...valid.pages[0],extra:true},valid.pages[1]]},
   {...valid,pages:[{...valid.pages[0],method:'verified'},valid.pages[1]]},
   {...valid,pages:[{...valid.pages[0],chars:line1.length+1},valid.pages[1]]},
   {...valid,pages:[valid.pages[0],{...valid.pages[1],start:valid.pages[1].start+1,end:valid.pages[1].end+1}]},
   {...valid,pages:[valid.pages[0],{...valid.pages[1],end:valid.pages[1].end-1,chars:valid.pages[1].chars-1}]},
   {...valid,pages:[valid.pages[0],{...valid.pages[1],page:3}]},
   {...valid,pages:[valid.pages[0]]},
   {...valid,pages:[{...valid.pages[0],start:0,end:0,chars:0},valid.pages[1]]}
  ])assert.throws(()=>upload(bad),error=>error.status===400,`accepted ${JSON.stringify(bad).slice(0,120)}`);
  const doc=upload(valid);
  assert.deepEqual(doc.pageProvenance,valid);
  assert.deepEqual(doc.pending.map(claim=>[claim.field,claim.sourcePage]),[['degree',1],['gpa',2]]);
  const noProvenance=upload(undefined);
  assert.equal(noProvenance.pageProvenance,undefined);
  assert.ok(noProvenance.pending.every(claim=>claim.sourcePage===undefined));
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});

test('document HTTP API accepts JSON above the legacy 56 KB body cap for 48 KB text but still bounds requests',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bursyar-m24-docs-'));
 const documents=new DocumentStore(join(dir,'docs.db'));
 const server=createInferenceServer({
  projectId:'demo-bursyar',origin:'http://localhost',documents,
  quota:{reserve(){throw Error('must not reserve inference');}},
  infer:async()=>{},
  verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}})
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 const post=body=>fetch(base+'/api/documents',{
  method:'POST',
  headers:{origin:'http://localhost',authorization:'Bearer alice','content-type':'application/json'},
  body:typeof body==='string'?body:JSON.stringify(body)
 });
 try{
  const text=`Degree: bachelor\n${'x\n'.repeat(23000)}`;
  assert.equal(Buffer.byteLength(text),46017);
  const provenance={pageCount:1,selectedPages:[1],partial:false,pages:[{page:1,method:'text',chars:text.length,start:0,end:text.length}]};
  const body={text,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',pageProvenance:provenance};
  assert.ok(Buffer.byteLength(JSON.stringify(body))>56*1024,'fixture must exceed the legacy body cap');
  const response=await post(body);
  assert.equal(response.status,201);
  const doc=await response.json();
  assert.deepEqual(doc.pageProvenance,provenance);
  assert.deepEqual(doc.pending.map(claim=>[claim.field,claim.sourcePage]),[['degree',1]]);
  const rejected=await post(JSON.stringify({text:'x',padding:'y'.repeat(200*1024)}));
  assert.equal(rejected.status,413);
 }finally{
  await new Promise(resolve=>server.close(resolve));
  documents.close();
  rmSync(dir,{recursive:true,force:true});
 }
});
