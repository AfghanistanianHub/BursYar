// Mission 05: English scans under the Dari/Pashto default OCR model fall back to
// the shipped English model instead of returning an empty transcription.
import test from 'node:test';
import assert from 'node:assert/strict';
import {extractDocumentText} from '../src/document-extraction.js';

const imageFile=()=>({name:'synthetic-english.png',size:8,arrayBuffer:async()=>Uint8Array.from([137,80,78,71,13,10,26,10,0,0]).buffer});
test('English image falls back to eng when the Pashto default reads nothing',async()=>{
 const calls=[],terminated=[];
 const ocrLoader=async()=>({createWorker:async language=>{
  calls.push(language);
  return {
   recognize:async()=>({data:language==='eng'
     ?{text:'SYNTHETIC ENGLISH TRANSCRIPT\nDegree: bachelor',confidence:92}
     :{text:'',confidence:0}}),
   terminate:async()=>{terminated.push(language);}
  };
 }});
 const priorBitmap=globalThis.createImageBitmap,priorBlob=globalThis.Blob,priorDocument=globalThis.document;
 globalThis.createImageBitmap=async()=>({width:900,height:300,close(){}});
 globalThis.Blob=class Blob{constructor(parts){this.parts=parts;}};
 globalThis.document=undefined;
 try{
  const result=await extractDocumentText(imageFile(),{ocrLoader,ocrLanguage:'pus'});
  assert.equal(result.method,'local_image_ocr');
  assert.match(result.text,/SYNTHETIC ENGLISH TRANSCRIPT/);
  assert.match(result.text,/Degree: bachelor/);
  assert.deepEqual(calls,['pus','eng']);
  assert.deepEqual(terminated.sort(),['eng','pus']);
 }finally{
  if(priorBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=priorBitmap;
  if(priorBlob===undefined)delete globalThis.Blob;else globalThis.Blob=priorBlob;
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
 }
});

test('English scanned PDF page falls back per page when Dari returns an empty reading',async()=>{
 const calls=[],terminated=[];
 const ocrLoader=async()=>({createWorker:async language=>{
  calls.push(language);
  return {
   recognize:async()=>({data:language==='eng'
     ?{text:'Degree: doctorate\nGPA: 3.8/4',confidence:91}
     :{text:'',confidence:0}}),
   terminate:async()=>{terminated.push(language);}
  };
 }});
 const pdfLoader=async()=>({
  GlobalWorkerOptions:{},
  getDocument:()=>({
   promise:Promise.resolve({
    numPages:1,
    getPage:async()=>({
     getViewport:()=>({width:900,height:116}),
     getTextContent:async()=>({items:[]}),
     render:()=>({promise:Promise.resolve()}),
     cleanup(){}
    }),
    destroy(){}
   })
  })
 });
 const priorDocument=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({})})};
 try{
  const file={name:'scan.pdf',size:8,arrayBuffer:async()=>Uint8Array.from([37,80,68,70,45,49,46,52]).buffer};
  const result=await extractDocumentText(file,{pdfLoader,ocrLoader,ocrLanguage:'fas'});
  assert.equal(result.method,'local_pdf_text_or_ocr');
  assert.match(result.text,/Degree: doctorate/);
  assert.match(result.text,/GPA: 3.8\/4/);
  assert.deepEqual(calls,['fas','eng']);
  assert.deepEqual(terminated.sort(),['eng','fas']);
 }finally{
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
 }
});

test('fallback does not run for English selection or a strong Pashto reading',async()=>{
 const calls=[];
 const makeLoader=data=>async()=>({createWorker:async language=>{
  calls.push(language);
  return {recognize:async()=>({data}),terminate:async()=>{}};
 }});
 const priorBitmap=globalThis.createImageBitmap,priorBlob=globalThis.Blob;
 globalThis.createImageBitmap=async()=>({width:900,height:300,close(){}});
 globalThis.Blob=class Blob{constructor(parts){this.parts=parts;}};
 try{
  const english=await extractDocumentText(imageFile(),{ocrLoader:makeLoader({text:'Degree: bachelor',confidence:92}),ocrLanguage:'eng'});
  assert.match(english.text,/Degree: bachelor/);
  const pashto=await extractDocumentText(imageFile(),{ocrLoader:makeLoader({text:'تحصیلي کچه: لېسانس',confidence:92}),ocrLanguage:'pus'});
  assert.match(pashto.text,/لېسانس/);
  assert.deepEqual(calls,['eng','pus']);
 }finally{
  if(priorBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=priorBitmap;
  if(priorBlob===undefined)delete globalThis.Blob;else globalThis.Blob=priorBlob;
 }
});
