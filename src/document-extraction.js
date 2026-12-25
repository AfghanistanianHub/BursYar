// Local-only document-to-text extraction. Original PDF/image bytes are NOT sent
// to BursYar's API or an AI provider. Code/model assets may be fetched on demand.
// Pinned versions: updates require security review and browser regression checks.
const MAX_TXT_BYTES=12000, MAX_TEXT_BYTES=48000, MAX_BINARY_BYTES=20*1024*1024, MAX_PAGES=50, BATCH_PAGES=4;
const DEFAULT_TIMEOUT_MS=30000, PDF_TIMEOUT_MS=300000, IMAGE_TIMEOUT_MS=60000, MAX_TIMEOUT_MS=900000;
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
const isPdf=bytes=>bytes.length>=5&&bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;
const isPng=b=>b.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n);
const isJpeg=b=>b.length>=4&&b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217;
const byteLength=text=>new TextEncoder().encode(text).length;
const safeText=(text,maxBytes=MAX_TEXT_BYTES)=>{
 if(typeof text!=='string'||!text.trim())fail('emptyFile');
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/u.test(text))fail('invalidEncoding');
 if(byteLength(text)>maxBytes)fail('extractedTextTooLarge');
 return text;
};
// One shared wall-clock budget covers reads, imports, decoding and OCR. A
// deadline is not a sandbox: files are parsed and read locally and only the
// reviewed extracted text is ever sent to the API.
async function release(resource,method){
 let timer;
 try{await Promise.race([Promise.resolve().then(()=>resource?.[method]?.()).catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,1000);})]);}
 finally{clearTimeout(timer);}
}
function extractionDeadline(timeoutMs,signal){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>MAX_TIMEOUT_MS)fail('extractionUnavailable');
 const abortError=()=>Object.assign(new Error('extractionCancelled'),{code:'extractionCancelled'});
 if(signal?.aborted)throw abortError();
 const expires=Date.now()+timeoutMs;
 return (operation,onLate)=>{
  if(signal?.aborted)return Promise.reject(abortError());
  const remaining=expires-Date.now();
  if(remaining<=0)return Promise.reject(Object.assign(new Error('extractionUnavailable'),{code:'extractionUnavailable'}));
  return new Promise((resolve,reject)=>{
   let settled=false,timer;
   const finish=(fn,value)=>{
    if(settled)return;
    settled=true;clearTimeout(timer);
    signal?.removeEventListener?.('abort',onAbort);
    fn(value);
   };
   const onAbort=()=>finish(reject,abortError());
   timer=setTimeout(()=>finish(reject,Object.assign(new Error('extractionUnavailable'),{code:'extractionUnavailable'})),remaining);
   signal?.addEventListener?.('abort',onAbort,{once:true});
   Promise.resolve().then(operation).then(value=>{
    if(settled){Promise.resolve().then(()=>onLate?.(value)).catch(()=>{});return;}
    finish(resolve,value);
   },error=>{finish(reject,error);});
  });
 };
}
const validDimensions=(width,height)=>Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0&&Math.ceil(width)<=4500&&Math.ceil(height)<=4500&&Math.ceil(width)*Math.ceil(height)<=12000000;
const normalizeDigits=text=>text.replace(/[۰-۹]/gu,ch=>String(ch.charCodeAt(0)-0x06f0)).replace(/[٠-٩]/gu,ch=>String(ch.charCodeAt(0)-0x0660));
// Page selection accepts numbers, ranges (1-5) and comma/space separated lists,
// including Persian and Arabic-Indic digits. Empty input means every page.
export function parsePageSelection(input,totalPages){
 if(!Number.isInteger(totalPages)||totalPages<1||totalPages>MAX_PAGES)fail('pdfPageLimit');
 if(input===undefined||input===null||input==='')return Array.from({length:totalPages},(_,index)=>index+1);
 const selected=new Set();
 const add=value=>{
  if(!Number.isInteger(value)||value<1||value>totalPages)fail('invalidPageSelection');
  selected.add(value);
 };
 if(typeof input==='string'){
  const normalized=normalizeDigits(input.trim());
  if(!normalized||normalized.length>200||/^[,\u060c]|[,\u060c]\s*$/.test(normalized)||/[,\u060c]\s*[,\u060c]/.test(normalized))fail('invalidPageSelection');
  for(const part of normalized.split(/[,\u060c\s]+/u).filter(Boolean)){
   const match=/^(\d{1,2})(?:-(\d{1,2}))?$/.exec(part);
   if(!match)fail('invalidPageSelection');
   const first=Number(match[1]),last=match[2]===undefined?first:Number(match[2]);
   if(last<first||first<1||last>totalPages)fail('invalidPageSelection');
   for(let page=first;page<=last;page++)add(page);
  }
 }else if(Array.isArray(input)){
  if(!input.length||input.length>MAX_PAGES)fail('invalidPageSelection');
  for(const value of input)add(value);
 }else fail('invalidPageSelection');
 if(!selected.size)fail('invalidPageSelection');
 return [...selected].sort((a,b)=>a-b);
}
async function createOcrWorker(ocrLoader=()=>import('./ocr-runtime.js').then(module=>module.ocrRuntime()),language='eng',wait){
 if(!['eng','fas','pus'].includes(language))fail('unsupportedOcrLanguage');
 let mod;
 try{mod=await wait(()=>ocrLoader());}catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
 const ocrApi=mod.default??mod;
 if(typeof ocrApi.createWorker!=='function')fail('extractionUnavailable');
 try{return await wait(()=>ocrApi.createWorker(language),worker=>release(worker,'terminate'));}catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
}
async function recognizeOcrText(worker,input,language,wait){
 const text=(await wait(()=>worker.recognize(input)))?.data?.text??'';
 if(language!=='pus'||typeof text!=='string'||text.trim())return text;
 // The default block layout can miss a short Pashto line. Try sparse text
 // once, on the same worker and deadline. This option is per recognition,
 // so a later PDF page still starts in block mode.
 return (await wait(()=>worker.recognize(input,{tessedit_pageseg_mode:'11'})))?.data?.text??'';
}
async function recognizeImage(bytes,mime,ocrLoader,language,wait,onProgress){
 if(typeof createImageBitmap!=='function'||typeof Blob==='undefined')fail('extractionUnavailable');
 let image,worker;
 try{
  const blob=new Blob([bytes],{type:mime});
  image=await wait(()=>createImageBitmap(blob),bitmap=>release(bitmap,'close'));
  if(!validDimensions(image.width,image.height))fail('imageDimensions');
  onProgress?.({stage:'ocr',page:1,completed:0,total:1,pageCount:1,working:true});
  worker=await createOcrWorker(ocrLoader,language,wait);
  const text=await recognizeOcrText(worker,blob,language,wait);
  onProgress?.({stage:'ocr',page:1,completed:1,total:1,pageCount:1});
  return text;
 }catch(error){if(typeof error?.code==='string')throw error;fail('extractionUnavailable');}
 finally{await Promise.all([release(image,'close'),release(worker,'terminate')]);}
}
async function readPdf(bytes,pdfLoader,ocrLoader,language,wait,{pages,onProgress}={}){
 let pdf,worker,task,activePage=null;
 try{
  onProgress?.({stage:'open',completed:0,total:0});
  let lib;try{lib=await wait(()=>pdfLoader());}catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
  if(!lib?.getDocument||!lib?.GlobalWorkerOptions)fail('extractionUnavailable');
  task=lib.getDocument({data:bytes.slice(),isEvalSupported:false,enableScripting:false,useSystemFonts:false,stopAtErrors:true});
  try{pdf=await wait(()=>task.promise,latePdf=>release(latePdf,'destroy'));}
  catch(error){
   if(error?.name==='PasswordException'||error?.constructor?.name==='PasswordException')fail('pdfPasswordProtected');
   throw error;
  }
  if(!Number.isInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>MAX_PAGES)fail('pdfPageLimit');
  const selected=parsePageSelection(pages,pdf.numPages);
  const pageCount=pdf.numPages,total=selected.length,partial=total<pageCount;
  onProgress?.({stage:'parse',pageCount,completed:0,total});
  const pagesWithText=[];
  let usedBytes=0;
  // Bounded batches keep per-page resources short-lived, let progress paint and
  // give cancellation a turn between groups of pages.
  for(let batchStart=0;batchStart<selected.length;batchStart+=BATCH_PAGES){
   const batch=selected.slice(batchStart,batchStart+BATCH_PAGES);
   for(const pageNumber of batch){
    const page=await wait(()=>pdf.getPage(pageNumber),latePage=>release(latePage,'cleanup'));
    activePage=page;
    try{
     onProgress?.({stage:'page',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
     const content=await wait(()=>page.getTextContent());
     let text=content.items.map(x=>(x.str??'')+(x.hasEOL?'\n':' ')).join('').trim();
     let method='text';
     // Scanned PDF pages have no text layer; OCR only that page locally.
     if(!text){
      if(typeof document==='undefined')fail('extractionUnavailable');
      const viewport=page.getViewport({scale:1.3});
      if(!validDimensions(viewport.width,viewport.height))fail('imageDimensions');
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      try{
       const context=canvas.getContext('2d');
       if(!context)fail('extractionUnavailable');
       onProgress?.({stage:'render',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
       try{await wait(()=>page.render({canvasContext:context,viewport}).promise);}
       catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
       onProgress?.({stage:'ocr',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
       worker??=await createOcrWorker(ocrLoader,language,wait);
       try{text=(await recognizeOcrText(worker,canvas,language,wait)).trim();}catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
       method='ocr';
      }finally{canvas.width=canvas.height=0;}
     }
     const pageBytes=byteLength(text);
     // Account for the single newline separator between pages before accepting.
     if(usedBytes+(pagesWithText.length?1:0)+pageBytes>MAX_TEXT_BYTES)fail('extractedTextTooLarge');
     usedBytes+=(pagesWithText.length?1:0)+pageBytes;
     pagesWithText.push({page:pageNumber,method,text});
     onProgress?.({stage:method==='ocr'?'ocr':'text',page:pageNumber,completed:pagesWithText.length,total,pageCount});
    }finally{await release(activePage,'cleanup');activePage=null;}
   }
   if(batchStart+BATCH_PAGES<selected.length)await wait(()=>new Promise(resolve=>setTimeout(resolve,0)));
  }
  // Build the final text and exact character ranges for page-level provenance.
  let text='',cursor=0;const provenance=[];
  for(const [index,item] of pagesWithText.entries()){
   if(index>0){text+='\n';cursor+=1;}
   const start=cursor;
   text+=item.text;cursor+=item.text.length;
   provenance.push({page:item.page,method:item.method,chars:item.text.length,start,end:cursor});
  }
  const safe=safeText(text,MAX_TEXT_BYTES);
  return {text:safe,pageCount,selectedPages:selected,partial,provenance};
 }catch(error){if(typeof error?.code==='string')throw error;fail('invalidPdf');}
 finally{await Promise.all([release(activePage,'cleanup'),release(worker,'terminate'),release(pdf??task,'destroy')]);}
}
// Single contract for progress events rendered by the UI. For PDF page events
// the message reports the document page number out of total document pages,
// never the selected subset (for example page 8 of 10 for selection "2-4, 8").
export function progressSummary(detail){
 if(!detail||typeof detail!=='object')return null;
 if(detail.stage==='open')return {stage:'open',page:null,total:null,value:null};
 if(detail.stage==='parse')return {stage:'parse',page:0,total:Math.max(1,Number.isInteger(detail.pageCount)?detail.pageCount:(detail.total||1)),value:0};
 if(detail.stage==='page'||detail.stage==='render'||detail.stage==='ocr'||detail.stage==='text'){
  const page=Number.isInteger(detail.page)?detail.page:(Number.isInteger(detail.completed)?detail.completed:0);
  const total=Number.isInteger(detail.pageCount)&&detail.pageCount>0?detail.pageCount:Math.max(1,Number.isInteger(detail.total)?detail.total:1);
  // While a page is loading, rendering or being read, the bar counts only
  // completed pages before this one; a finished page advances it by one. This
  // stays an honest page count, never an invented percentage.
  const value=detail.working===true?Math.max(0,page-1):page;
  if(detail.stage==='page')return {stage:'text',page,total,value};
  return {stage:detail.stage,page,total,value};
 }
 if(detail.stage==='done')return {stage:'done',page:null,total:null,value:null};
 return null;
}
export async function extractDocumentText(file,{pdfLoader=()=>import('./pdf-runtime.js').then(module=>module.pdfRuntime()),ocrLoader=()=>import('./ocr-runtime.js').then(module=>module.ocrRuntime()),ocrLanguage='eng',timeoutMs,pages,onProgress,signal}={}){
 if(!['eng','fas','pus'].includes(ocrLanguage))fail('unsupportedOcrLanguage');
 if(!file)fail('missingFile');
 const name=(file.name??'').toLowerCase();
 const kind=name.endsWith('.txt')?'txt':name.endsWith('.pdf')?'pdf':/\.(png|jpe?g)$/.test(name)?'image':null;
 if(!kind)fail('unsupportedFile');
 if(file.size>(kind==='txt'?MAX_TXT_BYTES:MAX_BINARY_BYTES))fail('fileTooLarge');
 const budget=timeoutMs??(kind==='pdf'?PDF_TIMEOUT_MS:kind==='image'?IMAGE_TIMEOUT_MS:DEFAULT_TIMEOUT_MS);
 const wait=extractionDeadline(budget,signal);
 const progress=detail=>{try{onProgress?.(detail);}catch{/* UI progress must not alter extraction */}};
 progress({stage:'read',completed:0,total:0});
 const bytes=new Uint8Array(await wait(()=>file.arrayBuffer()));
 if(bytes.length>(kind==='txt'?MAX_TXT_BYTES:MAX_BINARY_BYTES))fail('fileTooLarge');
 if(kind==='txt'){
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('invalidEncoding');}
  const safe=safeText(text,MAX_TXT_BYTES);
  progress({stage:'done',completed:1,total:1});
  return {text:safe,method:'utf8_text'};
 }
 if(kind==='pdf'){
  if(!isPdf(bytes))fail('invalidPdf');
  const result=await readPdf(bytes,pdfLoader,ocrLoader,ocrLanguage,wait,{pages,onProgress:progress});
  progress({stage:'done',completed:result.provenance.length,total:result.provenance.length,pageCount:result.pageCount});
  return {
   text:result.text,
   method:'local_pdf_text_or_ocr',
   pageProvenance:{pageCount:result.pageCount,selectedPages:result.selectedPages,partial:result.partial,pages:result.provenance}
  };
 }
 const mime=isPng(bytes)?'image/png':isJpeg(bytes)?'image/jpeg':null;
 if(!mime)fail('invalidImage');
 const text=await recognizeImage(bytes,mime,ocrLoader,ocrLanguage,wait,progress);
 const safe=safeText(text,MAX_TEXT_BYTES);
 progress({stage:'done',completed:1,total:1});
 return {text:safe,method:'local_image_ocr'};
}
