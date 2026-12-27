import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractDocumentText,progressSummary} from '../src/document-extraction.js';
const file=(name,bytes,advertisedSize)=>({name,size:advertisedSize??bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer});
const txt=(name,text)=>file(name,new TextEncoder().encode(text));
const pdf=(text='hello')=>file('transcript.pdf',new TextEncoder().encode('%PDF-'+text));
const png=file('scan.png',[137,80,78,71,13,10,26,10,0,0]);
test('TXT extraction preserves multilingual input and rejects forged file signatures',async()=>{
 assert.deepEqual(await extractDocumentText(txt('TRANSCRIPT.TXT','Degree: bachelor\nفارسی')),{text:'Degree: bachelor\nفارسی',method:'utf8_text'});
 await assert.rejects(()=>extractDocumentText(txt('wrong.pdf','not a PDF')),e=>e.code==='invalidPdf');
 await assert.rejects(()=>extractDocumentText(txt('wrong.png','not an image')),e=>e.code==='invalidImage');
 await assert.rejects(()=>extractDocumentText(txt('malware.svg','<svg/>')),e=>e.code==='unsupportedFile');
 await assert.rejects(()=>extractDocumentText(txt('empty.txt',' ')),e=>e.code==='emptyFile');
 await assert.rejects(()=>extractDocumentText(txt('large.txt','A'.repeat(12001))),e=>e.code==='fileTooLarge');
 const falseSize=txt('oversize.txt','x'.repeat(12001));falseSize.size=1;
 await assert.rejects(()=>extractDocumentText(falseSize),e=>e.code==='fileTooLarge');
});
test('PDF readable text remains bounded and does not require OCR or contact inference',async()=>{
 let destroyed=false,ocrCalls=0;
 const pdfLoader=async()=>({
  GlobalWorkerOptions:{},
  getDocument:options=>{
   assert.equal(options.enableScripting,false);
   assert.equal(options.isEvalSupported,false);
   return {promise:Promise.resolve({
    numPages:1,
    getPage:async()=>({getTextContent:async()=>({items:[{str:'Degree: bachelor',hasEOL:true},{str:'GPA: 3.7/4',hasEOL:false}]}),cleanup:()=>{}}),
    destroy:async()=>{destroyed=true}
   })};
  }
 });
 const result=await extractDocumentText(pdf('fake fixture'),{pdfLoader,ocrLoader:async()=>{ocrCalls++;throw Error('OCR must not run')}});
 assert.equal(result.text,'Degree: bachelor\nGPA: 3.7/4');
 assert.equal(result.method,'local_pdf_text_or_ocr');
 assert.equal(ocrCalls,0);assert.equal(destroyed,true);
});
test('PDF page limits and malformed PDF fail before saving',async()=>{
 await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader:async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:51,destroy:async()=>{}})})})}),e=>e.code==='pdfPageLimit');
 await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader:async()=>{throw Error('offline')}}),e=>e.code==='extractionUnavailable');
});
test('OCR is local-only, bounded, worker is terminated on success and failure',async()=>{
 const old=globalThis.createImageBitmap;let terminated=0;
 globalThis.createImageBitmap=async()=>({width:100,height:100,close:()=>{}});
 try{
  const ocrLoader=async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'Degree: master'}}),terminate:async()=>{terminated++}})});
  assert.deepEqual(await extractDocumentText(png,{ocrLoader}),{text:'Degree: master',method:'local_image_ocr'});
  assert.equal(terminated,1);
  await assert.rejects(()=>extractDocumentText(png,{ocrLoader:async()=>({createWorker:async()=>({recognize:async()=>({data:{text:' '.repeat(10)}}),terminate:async()=>{terminated++}})})}),e=>e.code==='emptyFile');
  assert.equal(terminated,2);
  globalThis.createImageBitmap=async()=>({width:7000,height:5000,close:()=>{}});
  await assert.rejects(()=>extractDocumentText(png,{ocrLoader}),e=>e.code==='imageDimensions');
 }finally{if(old===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=old;}
});

test('scanned PDF pages use bounded local OCR in the selected language and always release resources',async()=>{
 const priorDocument=globalThis.document;
 let terminated=0,destroyed=0,ocrLanguage=null,ocrInput=null,cleanup=0;
 globalThis.document={createElement:()=>({
  width:0,height:0,
  getContext:()=>({canvasMock:true})
 })};
 const pdfLoader=async()=>({
  GlobalWorkerOptions:{},
  getDocument:()=>({promise:Promise.resolve({
   numPages:2,
   getPage:async index=>({
    getTextContent:async()=>({items:index===1?[{str:'Degree: master'}]:[]}),
    getViewport:()=>({width:500,height:700}),
    render:()=>({promise:Promise.resolve()}),
    cleanup:()=>{cleanup++}
   }),
   destroy:async()=>{destroyed++}
  })})
 });
 const ocrLoader=async()=>({createWorker:async language=>{
  ocrLanguage=language;
  return {recognize:async input=>{ocrInput=input;return {data:{text:'GPA: 4.2/5'}}},terminate:async()=>{terminated++}};
 }});
 try{
  const result=await extractDocumentText(pdf('synthetic'),{pdfLoader,ocrLoader,ocrLanguage:'pus'});
  assert.equal(result.text,'Degree: master\nGPA: 4.2/5');
  assert.equal(result.method,'local_pdf_text_or_ocr');
  assert.deepEqual(result.pageProvenance,{
   pageCount:2,selectedPages:[1,2],partial:false,
   pages:[
    {page:1,method:'text',chars:'Degree: master'.length,start:0,end:'Degree: master'.length},
    {page:2,method:'ocr',chars:'GPA: 4.2/5'.length,start:'Degree: master'.length+1,end:'Degree: master'.length+1+'GPA: 4.2/5'.length}
   ]
  });
  assert.equal(ocrLanguage,'pus');
  assert.ok(ocrInput);
  assert.equal(terminated,1);
  assert.equal(destroyed,1);
  assert.equal(cleanup,2);
 }finally{
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
 }
});
test('M20 OCR loader accepts the real tesseract ESM shape (default export)',async()=>{
 // Mission 19 P0: tesseract.esm.min.js exports {default:{createWorker}},
 // not {createWorker}. Mocks assuming the wrong shape masked the failure.
 const realShapeLoader=async()=>({default:{createWorker:async()=>({recognize:async()=>({data:{text:'Degree: bachelor'}}),terminate:async()=>{}})  }});
 const priorBitmap=globalThis.createImageBitmap,priorBlob=globalThis.Blob;
 globalThis.createImageBitmap=async()=>({width:100,height:100,close(){}});
 globalThis.Blob=class Blob{constructor(parts){this.parts=parts;}};
 try{
  assert.deepEqual(await extractDocumentText(png,{ocrLoader:realShapeLoader}),{text:'Degree: bachelor',method:'local_image_ocr'});
  const legacyLoader=async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'GPA: 3.4/4'}}),terminate:async()=>{}})});
  assert.deepEqual(await extractDocumentText(png,{ocrLoader:legacyLoader}),{text:'GPA: 3.4/4',method:'local_image_ocr'});
  await assert.rejects(()=>extractDocumentText(png,{ocrLoader:async()=>({})}),e=>e.code==='extractionUnavailable');
 }finally{
  if(priorBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=priorBitmap;
  if(priorBlob===undefined)delete globalThis.Blob;else globalThis.Blob=priorBlob;
 }
});
test('M20 scanned-page render/OCR failures report unavailable, never invalid PDF',async()=>{
 const priorDocument=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({})})};
 const failingRender=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
  numPages:1,
  getPage:async()=>({getViewport:()=>({width:100,height:100}),getTextContent:async()=>({items:[]}),render:()=>({promise:Promise.reject(Error('render crash'))}),cleanup(){}}),
  destroy:async()=>{}
 })})});
 const ocrLoader=async()=>({default:{createWorker:async()=>({recognize:async()=>({data:{text:'x'}}),terminate:async()=>{}})}});
 try{
  await assert.rejects(()=>extractDocumentText(pdf('x'),{pdfLoader:failingRender,ocrLoader}),e=>e.code==='extractionUnavailable');
  const failingOcr=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
   numPages:1,
   getPage:async()=>({getViewport:()=>({width:100,height:100}),getTextContent:async()=>({items:[]}),render:()=>({promise:Promise.resolve()}),cleanup(){}}),
   destroy:async()=>{}
  })})});
  const badOcr=async()=>({default:{createWorker:async()=>({recognize:async()=>{throw Error('ocr down')},terminate:async()=>{}})}});
  await assert.rejects(()=>extractDocumentText(pdf('x'),{pdfLoader:failingOcr,ocrLoader:badOcr}),e=>e.code==='extractionUnavailable');
 }finally{
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
 }
});
test('M27-05 password-protected PDFs map to a distinct actionable error, never invalidPdf',async()=>{
 // pdf.js PasswordException carries numeric code=1 or 2. It must reach the
 // reader as a password-specific message while corrupted files stay invalidPdf.
 let destroyed=0;
 const loaderWith=(error)=>async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.reject(error),destroy:async()=>{destroyed++;}})});
 for(const code of [1,2]){
  await assert.rejects(()=>extractDocumentText(pdf('x'),{pdfLoader:loaderWith(Object.assign(Error('No password given'),{code,name:'PasswordException'}))}),e=>e.code==='pdfPasswordProtected');
 }
 await assert.rejects(()=>extractDocumentText(pdf('x'),{pdfLoader:loaderWith(Object.assign(Error('Invalid PDF structure'),{name:'InvalidPDFException'}))}),e=>e.code==='invalidPdf');
 assert.equal(destroyed,3);
});
test('M27-04 progress reports opening, rendering and OCR stages without invented percentages',async()=>{
 const prior=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({})})};
 let releaseRender;
 const renderGate=new Promise(resolve=>{releaseRender=resolve;});
 const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
  numPages:1,
  getPage:async()=>({getTextContent:async()=>({items:[]}),getViewport:()=>({width:500,height:700}),render:()=>({promise:renderGate}),cleanup(){}}),
  destroy:async()=>{}
 })})});
 const ocrLoader=async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'Degree: bachelor'}}),terminate:async()=>{}})});
 const events=[];
 try{
  const job=extractDocumentText(pdf('x'),{pdfLoader,ocrLoader,onProgress:event=>{events.push(event);if(event.stage==='render'&&event.working===true)setTimeout(releaseRender,0);}});
  await job;
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
 assert.ok(events.some(event=>event.stage==='open'));
 assert.ok(events.some(event=>event.stage==='page'&&event.page===1&&event.working===true));
 assert.ok(events.some(event=>event.stage==='render'&&event.page===1&&event.working===true));
 assert.ok(events.some(event=>event.stage==='ocr'&&event.page===1&&event.working===true));
 assert.ok(events.some(event=>event.stage==='ocr'&&event.page===1&&event.completed===1&&event.working===undefined));
 const ocrWorking=progressSummary(events.find(event=>event.stage==='ocr'&&event.working===true));
 assert.deepEqual(ocrWorking,{stage:'ocr',page:1,total:1,value:0});
});
test('unsupported OCR locale and malformed binary fail without loading third-party code',async()=>{
 let imported=0;
 const pdfLoader=async()=>{imported++;throw Error('unexpected network call')};
 const ocrLoader=async()=>{imported++;throw Error('unexpected network call')};
 await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader,ocrLoader,ocrLanguage:'invalid'}),e=>e.code==='unsupportedOcrLanguage');
 await assert.rejects(()=>extractDocumentText(txt('bad.pdf','not-pdf'),{pdfLoader,ocrLoader}),e=>e.code==='invalidPdf');
 await assert.rejects(()=>extractDocumentText(txt('bad.jpg','not-jpeg'),{pdfLoader,ocrLoader}),e=>e.code==='invalidImage');
 assert.equal(imported,0);
});
test('document extraction loads no remote code at all (Mission 43 self-hosting)',()=>{
 // Change detector: the extractor must resolve PDF.js and Tesseract from this
 // application only. Any absolute http(s) URL here means a pinned third-party
 // asset came back, which requires a new security review and a CSP change.
 const source=readFileSync(new URL('../src/document-extraction.js',import.meta.url),'utf8');
 const urls=[...new Set([...source.matchAll(/https?:\/\/[^\s'")]+/g)].map(m=>m[0]))].sort();
 assert.deepEqual(urls,[]);
 assert.match(source,/import\('\.\/ocr-runtime\.js'\)/, 'OCR resolves through the self-hosted runtime');
});

test('failed PDF loading destroys the loading task',async()=>{
 let destroyed=0;
 const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({
  promise:Promise.reject(Error('malformed PDF')),destroy:async()=>{destroyed++;}
 })});
 await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader}),e=>e.code==='invalidPdf');
 assert.equal(destroyed,1);
});

test('scanned PDF OCR failure clears canvas memory and cleans the page',async()=>{
 const prior=globalThis.document;
 const canvas={width:0,height:0,getContext:()=>({})};let cleaned=0;
 globalThis.document={createElement:()=>canvas};
 const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
  numPages:1,getPage:async()=>({getTextContent:async()=>({items:[]}),getViewport:()=>({width:500,height:700}),render:()=>({promise:Promise.resolve()}),cleanup:()=>{cleaned++;}}),destroy:async()=>{}
 })})});
 try{
  await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader,ocrLoader:async()=>({createWorker:async()=>({recognize:async()=>{throw Error('OCR failure')},terminate:async()=>{}})})}),e=>e.code==='extractionUnavailable');
  assert.equal(canvas.width,0);assert.equal(canvas.height,0);
  // Two attempts (the second with less memory), each dropping the page once.
  assert.equal(cleaned,2);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

const pending=()=>new Promise(()=>{});
async function extractionOutcome(operation,limitMs=250){
 let timer;
 try{return await Promise.race([operation.then(()=> 'unexpected_success',e=>e.code),new Promise(resolve=>{timer=setTimeout(()=>resolve('unbounded'),limitMs);})]);}
 finally{clearTimeout(timer);}
}
test('local PDF module loading has a bounded deadline',async()=>{
 assert.equal(await extractionOutcome(extractDocumentText(pdf(),{pdfLoader:pending,timeoutMs:10})),'extractionUnavailable');
});
test('a stalled PDF load is destroyed on deadline',async()=>{
 let destroyed=0;
 const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:pending(),destroy:async()=>{destroyed++;}})});
 assert.equal(await extractionOutcome(extractDocumentText(pdf(),{pdfLoader,timeoutMs:10})),'extractionUnavailable');
 assert.equal(destroyed,1);
});
test('stalled image OCR terminates its worker and closes the bitmap',async()=>{
 const prior=globalThis.createImageBitmap;let closed=0,terminated=0;
 globalThis.createImageBitmap=async()=>({width:100,height:100,close(){closed++;}});
 try{
  // The stall must happen inside recognize. With a very short deadline a busy
  // machine can run out of time before the worker exists, which tests a
  // different path and made this test flaky; recognize never settles anyway.
  const ocrLoader=async()=>({createWorker:async()=>({recognize:pending,terminate:async()=>{terminated++;}})});
  assert.equal(await extractionOutcome(extractDocumentText(png,{ocrLoader,timeoutMs:150}),1500),'extractionUnavailable');
  assert.equal(closed,1);assert.equal(terminated,1);
 }finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
});
test('OCR worker arriving after deadline is terminated without recognition',async()=>{
 const prior=globalThis.createImageBitmap;let resolveWorker,terminated=0,recognized=0;
 globalThis.createImageBitmap=async()=>({width:100,height:100,close(){}});
 const workerPromise=new Promise(resolve=>{resolveWorker=resolve;});
 try{
  const result=await extractionOutcome(extractDocumentText(png,{ocrLoader:async()=>({createWorker:()=>workerPromise}),timeoutMs:10}));
  resolveWorker({recognize:async()=>{recognized++;return {data:{text:'Degree: master'}};},terminate:async()=>{terminated++;}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(result,'extractionUnavailable');assert.equal(terminated,1);assert.equal(recognized,0);
 }finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
});
test('scanned PDFs reject excessively narrow/tall pages before allocating a canvas',async()=>{
 const prior=globalThis.document;let allocated=0;
 globalThis.document={createElement:()=>{allocated++;throw Error('must not allocate');}};
 try{
  const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[]}),getViewport:()=>({width:1,height:100000}),cleanup(){}}),destroy:async()=>{}})})});
  await assert.rejects(()=>extractDocumentText(pdf(),{pdfLoader}),e=>e.code==='imageDimensions');
  assert.equal(allocated,0);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

test('successful PDF stages share one cumulative extraction budget',async()=>{
 let destroyed=0;
 const pdfLoader=async()=>{
  await new Promise(resolve=>setTimeout(resolve,60));
  return {GlobalWorkerOptions:{},getDocument:()=>({promise:new Promise(resolve=>setTimeout(()=>resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:'Degree: master'}]}),cleanup(){}}),destroy:async()=>{destroyed++;}}),60)),destroy:async()=>{destroyed++;}})};
 };
 assert.equal(await extractionOutcome(extractDocumentText(pdf(),{pdfLoader,timeoutMs:100})),'extractionUnavailable');
 assert.equal(destroyed,1);
});
test('bitmap arriving after deadline is closed and never passed to OCR',async()=>{
 const prior=globalThis.createImageBitmap;let resolveBitmap,closed=0,ocrCalls=0;
 globalThis.createImageBitmap=()=>new Promise(resolve=>{resolveBitmap=resolve;});
 try{
  const result=await extractionOutcome(extractDocumentText(png,{ocrLoader:async()=>{ocrCalls++;},timeoutMs:10}));
  resolveBitmap({width:100,height:100,close(){closed++;}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(result,'extractionUnavailable');assert.equal(closed,1);assert.equal(ocrCalls,0);
 }finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
});

test('empty Pashto image OCR retries once in sparse mode without changing other OCR',async()=>{
 const prior=globalThis.createImageBitmap;
 let closed=0,terminated=0;
 globalThis.createImageBitmap=async()=>({width:900,height:116,close(){closed++;}});
 try{
  for(const [language,initial,sparse,expected,attempts] of [
   ['pus',' \n','تحصیلي کچه: لېسانس','تحصیلي کچه: لېسانس',2],
   ['pus','د زده کړو سند','unused','د زده کړو سند',1],
   ['pus','','',null,2],
   ['fas','','unused',null,1],
   ['eng','','unused',null,1]
  ]){
   const calls=[];
   const ocrLoader=async()=>({createWorker:async selected=>{
    assert.equal(selected,language);
    return {recognize:async(input,options)=>{
     calls.push({input,options});
     return {data:{text:options?sparse:initial}};
    },terminate(){terminated++;}};
   }});
   const extraction=extractDocumentText(png,{ocrLanguage:language,ocrLoader});
   if(expected)assert.deepEqual(await extraction,{text:expected,method:'local_image_ocr'});
   else await assert.rejects(extraction,e=>e.code==='emptyFile');
   assert.equal(calls.length,attempts);
   assert.equal(calls[0].options,undefined);
   if(attempts===2){
    assert.deepEqual(calls[1].options,{tessedit_pageseg_mode:'11'});
    assert.equal(calls[0].input,calls[1].input,'retry must reuse the same image');
   }
  }
  assert.equal(closed,5);
  assert.equal(terminated,5);
 }finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
});

test('sparse Pashto OCR consumes the original deadline and cleans up on timeout',async()=>{
 const prior=globalThis.createImageBitmap;
 let closed=0,terminated=0,calls=0;
 globalThis.createImageBitmap=async()=>({width:900,height:116,close(){closed++;}});
 try{
  const ocrLoader=async()=>({createWorker:async()=>({
   recognize:async(input,options)=>{calls++;return options?pending():{data:{text:''}};},
   terminate(){terminated++;}
  })});
  assert.equal(await extractionOutcome(extractDocumentText(png,{ocrLanguage:'pus',ocrLoader,timeoutMs:50})),'extractionUnavailable');
  assert.equal(calls,2);
  assert.equal(closed,1);
  assert.equal(terminated,1);
 }finally{if(prior===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=prior;}
});

test('scanned Pashto PDF retries only the empty page on the same worker',async()=>{
 const prior=globalThis.document;
 const calls=[];
 let terminated=0;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({})})};
 const pdfLoader=async()=>({GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
  numPages:2,
  getPage:async()=>({
   getViewport:()=>({width:900,height:116}),
   getTextContent:async()=>({items:[]}),
   render:()=>({promise:Promise.resolve()}),cleanup(){}
  }),destroy(){}
 })})});
 const ocrLoader=async()=>({createWorker:async()=>({
  recognize:async(input,options)=>{
   calls.push({input,options});
   return {data:{text:['','لېسانس','د زده کړو سند'][calls.length-1]}};
  },
  terminate(){terminated++;}
 })});
 try{
  const scanned=await extractDocumentText(pdf(),{ocrLanguage:'pus',pdfLoader,ocrLoader});
  assert.equal(scanned.text,'لېسانس\nد زده کړو سند');
  assert.equal(scanned.method,'local_pdf_text_or_ocr');
  assert.deepEqual(scanned.pageProvenance,{
   pageCount:2,selectedPages:[1,2],partial:false,
   pages:[
    {page:1,method:'ocr',chars:'لېسانس'.length,start:0,end:'لېسانس'.length},
    {page:2,method:'ocr',chars:'د زده کړو سند'.length,start:'لېسانس'.length+1,end:'لېسانس'.length+1+'د زده کړو سند'.length}
   ]
  });
  assert.deepEqual(calls.map(x=>x.options),[undefined,{tessedit_pageseg_mode:'11'},undefined]);
  assert.equal(calls[0].input,calls[1].input);
  assert.notEqual(calls[1].input,calls[2].input);
  assert.equal(terminated,1);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

test('independent image cleanup operations begin together without leaving either resource open',async()=>{
 const original=globalThis.createImageBitmap;
 let releaseBoth,firstStarted=0;
 const both=new Promise(resolve=>{releaseBoth=resolve;});
 const clean=async()=>{if(++firstStarted===2)releaseBoth();await both;};
 globalThis.createImageBitmap=async()=>({width:100,height:100,close:clean});
 try{
  const job=extractDocumentText(png,{ocrLoader:async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'Degree: master'}}),terminate:clean})})});
  let timer;
  try{await Promise.race([both,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('cleanup did not start concurrently')),300);})]);}
  finally{clearTimeout(timer);releaseBoth();}
  assert.equal((await job).text,'Degree: master');
  assert.equal(firstStarted,2);
 }finally{releaseBoth();globalThis.createImageBitmap=original;}
});
