// Synthetic browser fixture: actual PDF.js, no auth, API, models or external network.
import {chromium} from '@playwright/test';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
function textPdf(linesPerPage,{rotation=[]}={}) {
  const offsets = [];
  let body = '%PDF-1.4\n';
  const push = (s) => { offsets.push(body.length); body += s; };
  const n = linesPerPage.length;
  const fontId = 3 + n * 2;
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [' + linesPerPage.map((_, i) => `${3 + i * 2} 0 R`).join(' ') + `] /Count ${n} >>\nendobj\n`);
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  for (let i = 0; i < n; i++) {
    const content = linesPerPage[i].map((t, j) => `BT /F1 14 Tf 72 ${720 - j * 24} Td (${esc(t)}) Tj ET`).join('\n');
    push(`${3 + i * 2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]${rotation[i] ? ` /Rotate ${rotation[i]}` : ''} /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>\nendobj\n`);
    push(`${4 + i * 2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  }
  push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
  const xref = body.length;
  body += `xref\n0 ${fontId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontId; i++) body += `${String(offsets[i - 1]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${fontId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, 'latin1');
}

const vite=await createServer({root:process.cwd(),server:{host:'127.0.0.1',port:0}});await vite.listen();
const origin='http://127.0.0.1:'+vite.httpServer.address().port;
let browser;const external=[];
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==origin){external.push(url.origin);return route.abort();}
  return route.continue();
 });
 await page.route(origin+'/pdf-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic local PDF test</title>'}));
 await page.goto(origin+'/pdf-fixture');
 const extract=(bytes,name,language,pages)=>page.evaluate(async({bytes,name,language,pages})=>{
  const {extractDocumentText}=await import('/src/document-extraction.js');
  const events=[];
  try{
   const result=await extractDocumentText(new File([new Uint8Array(bytes)],name,{type:'application/pdf'}),{ocrLanguage:language,pages,onProgress:event=>events.push(event)});
   return {...result,events};
  }catch(error){return {error:error.code,events};}
 },{bytes:[...bytes],name,language,pages});
 const fixture=textPdf([['SYNTHETIC FIXTURE ONLY','Degree: bachelor','GPA: 3.4/4']]);
 for(const [language,name] of [['eng','sample.pdf'],['fas','نمونه.pdf'],['pus','بېلګه.pdf']]){
  const result=await extract(fixture,name,language);
  assert.equal(result.method,'local_pdf_text_or_ocr');
  assert.match(result.text,/Degree: bachelor/);assert.match(result.text,/GPA: 3\.4\/4/);
  assert.deepEqual(result.pageProvenance,{pageCount:1,selectedPages:[1],partial:false,pages:[{page:1,method:'text',chars:result.text.length,start:0,end:result.text.length}]});
  console.log('PASS local text PDF '+language);
 }
 // Genuine 1, 5, 6, 10, 20 and 50 page PDFs through the real PDF.js worker.
 for(const count of [1,5,6,10,20,50]){
  const bytes=textPdf(Array.from({length:count},(_,index)=>[`SYNTHETIC PAGE ${index+1}`,`Degree: bachelor`,`GPA: 3.4/4`]));
  const result=await extract(bytes,`pages-${count}.pdf`,'eng');
  assert.equal(result.method,'local_pdf_text_or_ocr',`${count} pages: ${JSON.stringify(result).slice(0,120)}`);
  assert.equal(result.pageProvenance.pageCount,count);
  assert.equal(result.pageProvenance.selectedPages.length,count);
  assert.equal(result.pageProvenance.partial,false);
  assert.equal(result.pageProvenance.pages.length,count);
  assert.ok(result.pageProvenance.pages.every(entry=>entry.method==='text'&&entry.chars>0));
  let cursor=0;
  result.pageProvenance.pages.forEach((entry,index)=>{
   assert.equal(entry.start,index===0?0:cursor+1);
   assert.equal(entry.end,entry.start+entry.chars);
   cursor=entry.end;
  });
  assert.equal(cursor,result.text.length);
  for(let index=1;index<=count;index++)assert.ok(result.text.includes(`SYNTHETIC PAGE ${index}`),`missing page ${index}`);
  assert.equal(result.events[0].stage,'read');
  assert.equal(result.events.at(-1).stage,'done');
  assert.equal(result.events.filter(event=>event.stage==='text').length,count);
  console.log(`PASS real PDF.js extraction: ${count} page(s)`);
 }
 // Page selection and partial provenance with Latin and Persian digits.
 const ten=textPdf(Array.from({length:10},(_,index)=>[`SYNTHETIC PAGE ${index+1}`]));
 const partial=await extract(ten,'ten.pdf','eng','2-3, 5');
 const expectedPages=[];let offset=0;
 for(const [index,page] of [2,3,5].entries()){
  const chars=`SYNTHETIC PAGE ${page}`.length;
  const start=index===0?0:offset+1;
  expectedPages.push({page,method:'text',chars,start,end:start+chars});
  offset=start+chars;
 }
 assert.deepEqual(partial.pageProvenance,{pageCount:10,selectedPages:[2,3,5],partial:true,pages:expectedPages});
 assert.ok(partial.text.includes('SYNTHETIC PAGE 2')&&partial.text.includes('SYNTHETIC PAGE 5'));
 assert.ok(!partial.text.includes('SYNTHETIC PAGE 1')&&!partial.text.includes('SYNTHETIC PAGE 4'));
 const persian=await extract(ten,'ten.pdf','eng','۸-۹، ۲');
 assert.deepEqual(persian.pageProvenance.selectedPages,[2,8,9]);
 assert.equal(persian.pageProvenance.partial,true);
 assert.equal((await extract(ten,'ten.pdf','eng','11')).error,'invalidPageSelection');
 assert.equal((await extract(ten,'ten.pdf','eng','5-2')).error,'invalidPageSelection');
 console.log('PASS page selection / partial provenance / invalid selection');
 // Rotated pages still extract text.
 const rotated=await extract(textPdf(Array.from({length:6},(_,index)=>[`SYNTHETIC ROTATED PAGE ${index+1}`]),{rotation:[0,90,180,270,90,0]}),'rotated.pdf','eng');
 assert.equal(rotated.pageProvenance.pageCount,6);
 for(let index=1;index<=6;index++)assert.ok(rotated.text.includes(`SYNTHETIC ROTATED PAGE ${index}`));
 console.log('PASS rotated PDF pages');
 // Over 48 KB of extracted text keeps whole pages and names the rest (M42-03).
 const hugeLines=Array.from({length:20},(_,line)=>`Synthetic transcript line ${line+1} ${'A'.repeat(45)}`);
 const huge=await extract(textPdf(Array.from({length:50},(_,index)=>[`Page ${index+1}`,...hugeLines])),'huge-text.pdf','eng');
 assert.equal(huge.unfinishedReason,'extractedTextTooLarge');
 const kept=huge.pageProvenance.pages.length;
 assert.ok(kept>1&&kept<50);
 assert.deepEqual(huge.unfinishedPages,Array.from({length:50-kept},(_,index)=>kept+index+1));
 assert.match(huge.text,/transcript line 20 A+$/,'the last kept page is whole');
 assert.equal(huge.pageProvenance.pages.at(-1).chars,huge.pageProvenance.pages.at(-2).chars);
 assert.ok(new TextEncoder().encode(huge.text).length<=48000);
 console.log('PASS >48 KB extracted text keeps whole pages and names the rest');
 assert.equal((await extract(textPdf(Array.from({length:51},()=>['Synthetic'])), 'pages.pdf','eng')).error,'pdfPageLimit');
 assert.equal((await extract(Buffer.from('not PDF'),'invalid.pdf','eng')).error,'invalidPdf');
 assert.deepEqual(external,[]);
 console.log('PASS 50-page cap / 51-page rejection / signature limits; zero external requests');
}finally{await browser?.close();await vite.close();}
