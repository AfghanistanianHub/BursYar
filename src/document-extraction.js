// Local-only document-to-text extraction. Original PDF/image bytes are NOT sent
// to BursYar's API or an AI provider. Code/model assets may be fetched on demand.
// Pinned versions: updates require security review and browser regression checks.
import {
 EXTRACTION_MODES,chooseRasterScale,chooseImageScale,reconstructTextLayer,assessTextLayer,
 buildOcrOutcome,classifyPageText,psmCandidates,shouldRetryOcr,shouldProbeOrientation,
 rankOcrCandidate,reviewPageStatus,scanDpiFromOperators,disputedNumberLines,garbledNumberLines,countMissedLines,LONG_SCAN_PAGES,MAX_PHOTO_PIXELS,MAX_PHOTO_SIDE
} from './document-intelligence.js';
import {
 preprocessCanvas,rotateCanvas,scaleCanvas,drawBitmapToCanvas,canvasPreviewDataUrl,cropVerticalWhitespaceCanvas,clearCanvas,createCanvas,printMap,
 imageDimensionsFromHeader
} from './image-preprocess.js';
const MAX_TXT_BYTES=12000, MAX_TEXT_BYTES=48000, MAX_BINARY_BYTES=20*1024*1024, MAX_PAGES=50, BATCH_PAGES=4;
const DEFAULT_TIMEOUT_MS=30000, PDF_TIMEOUT_MS=300000, IMAGE_TIMEOUT_MS=60000, MAX_TIMEOUT_MS=900000;
// High-accuracy mode renders at a higher density and tries bounded extra OCR
// passes, so it gets a larger (still capped) wall-clock budget.
const HIGH_PDF_TIMEOUT_MS=600000, HIGH_IMAGE_TIMEOUT_MS=120000;
// Downloading the OCR engine and language model has its own limit, so a slow
// connection does not use up the time meant for reading the document.
const OCR_LOAD_TIMEOUT_MS=300000;
// One recognition that takes longer than this has stalled. Its reader is
// replaced instead of letting one page use up the whole document's time.
const STALLED_READ_MS=120000;
const MISSED_LINE_COST=8;
const PREVIEW_WIDTH=1000, LOW_MEMORY_PREVIEW_WIDTH=600;
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
const isPdf=bytes=>bytes.length>=5&&bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;
const isPng=b=>b.length>=8&&[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n);
// Phones may add their own data after a photo, so the end marker is looked for by
// walking the segments. A photo that was cut off has none; browsers would draw it
// with a blank area, so it is refused.
const jpegEnds=b=>{
 let i=2;
 while(i+1<b.length){
  if(b[i]!==255)return false;
  const marker=b[i+1];
  if(marker===217)return true;
  if(marker===255){i++;continue;}
  if(marker===1||(marker>=208&&marker<=215)){i+=2;continue;}
  if(i+3>=b.length)return false;
  const length=b[i+2]*256+b[i+3];
  if(length<2)return false;
  i+=2+length;
  // Picture data follows a scan header up to the next real marker.
  if(marker===218)while(i+1<b.length&&!(b[i]===255&&b[i+1]!==0&&!(b[i+1]>=208&&b[i+1]<=215)))i++;
 }
 return false;
};
const isJpeg=b=>b.length>=4&&b[0]===255&&b[1]===216&&((b[b.length-2]===255&&b[b.length-1]===217)||jpegEnds(b));
// Checks every PNG chunk against its stored checksum, up to the end chunk.
const pngIntact=b=>{
 const uint32=i=>((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0;
 for(let i=8;i+12<=b.length;){
  const end=i+8+uint32(i);
  if(end+4>b.length)return false;
  let crc=0xffffffff;
  for(let j=i+4;j<end;j++){crc^=b[j];for(let k=0;k<8;k++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}
  if(((crc^0xffffffff)>>>0)!==uint32(end))return false;
  if(uint32(i+4)===0x49454e44)return true;
  i=end+4;
 }
 return false;
};
const byteLength=text=>new TextEncoder().encode(text).length;
const safeText=(text,maxBytes=MAX_TEXT_BYTES)=>{
 if(typeof text!=='string'||!text.trim())fail('emptyFile');
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/u.test(text))fail('invalidEncoding');
 if(byteLength(text)>maxBytes)fail('extractedTextTooLarge');
 return text;
};
// One shared wall-clock budget covers reads, imports, decoding, rendering,
// preprocessing and OCR. A deadline is not a sandbox: files are parsed and read
// locally and only the reviewed extracted text is ever sent to the API.
async function release(resource,method){
 let timer;
 try{await Promise.race([Promise.resolve().then(()=>resource?.[method]?.()).catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,1000);})]);}
 finally{clearTimeout(timer);}
}
function extractionDeadline(timeoutMs,signal,loadTimeoutMs){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>MAX_TIMEOUT_MS)fail('extractionUnavailable');
 const abortError=()=>Object.assign(new Error('extractionCancelled'),{code:'extractionCancelled'});
 if(signal?.aborted)throw abortError();
 let expires=Date.now()+timeoutMs;
 // A timer can fire just before the clock reaches the deadline, so a budget that
 // ran out is recorded as spent. Otherwise a pointless second try could start.
 const bounded=(operation,onLate,remaining,onExpired)=>{
  if(signal?.aborted)return Promise.reject(abortError());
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
   timer=setTimeout(()=>{if(!settled)onExpired?.();finish(reject,Object.assign(new Error('extractionUnavailable'),{code:'extractionUnavailable'}));},remaining);
   signal?.addEventListener?.('abort',onAbort,{once:true});
   Promise.resolve().then(operation).then(value=>{
    if(settled){Promise.resolve().then(()=>onLate?.(value)).catch(()=>{});return;}
    finish(resolve,value);
   },error=>{finish(reject,error);});
  });
 };
 const spent=()=>{expires=Math.min(expires,Date.now());};
 const wait=(operation,onLate)=>bounded(operation,onLate,expires-Date.now(),spent);
 // One step with a limit of its own inside the shared budget.
 wait.step=(operation,limitMs)=>{const left=expires-Date.now();return bounded(operation,undefined,Math.min(limitMs,left),left<=limitMs?spent:undefined);};
 wait.timeLeft=()=>signal?.aborted?0:expires-Date.now();
 // Runs a download under its own limit and gives the time back to the reading
 // budget. An already spent reading budget still stops here.
 wait.load=async(operation,onLate)=>{
  const started=Date.now();
  try{return await bounded(operation,onLate,expires-started<=0?0:loadTimeoutMs);}
  finally{expires+=Date.now()-started;}
 };
 return wait;
}
const validPhoto=(width,height)=>width>0&&height>0&&Math.max(width,height)<=MAX_PHOTO_SIDE&&width*height<=MAX_PHOTO_PIXELS;
const validDimensions=(width,height)=>Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0&&Math.ceil(width)<=4500&&Math.ceil(height)<=4500&&Math.ceil(width)*Math.ceil(height)<=12000000;
// Mission 42 OCR language selection: the interface language never chooses the
// recognition model. 'auto' uses only the installed local models in a bounded
// order, keeps the best real reading, and leaves every value for human review.
const OCR_LANGUAGES=['eng','fas','pus'];
const OCR_LANGUAGE_VALUES=[...OCR_LANGUAGES,'auto'];
const AUTO_COMBINED_LANGUAGES=[...OCR_LANGUAGES];
const scriptProfile=text=>{
 let latin=0,arabic=0;
 for(const char of String(text??'')){
  if(/[A-Za-z]/.test(char))latin++;
  else if(/[\u0600-\u06FF]/u.test(char))arabic++;
 }
 return {latin,arabic};
};
const languageFit=(language,text)=>{
 const {latin,arabic}=scriptProfile(text);const letters=latin+arabic;
 if(!letters)return 0;
 return language==='eng'?(latin-arabic)/letters:(arabic-latin)/letters;
};
// Noise can make a fallback model emit isolated glyphs, punctuation and digits
// with a misleadingly ordinary confidence. Automatic selection only accepts a
// reading with at least one real word and a reasonable share of word tokens;
// a manual language choice is left untouched for the student to inspect.
const plausibleAutoText=outcome=>{
 if(!outcome||outcome.empty)return false;
 if(!outcome.rich||outcome.confidence===null)return true;
 const text=String(outcome.text??'');
 if(!/\p{L}{3,}/u.test(text))return false;
 const tokens=text.split(/\s+/u).filter(Boolean);
 const words=tokens.filter(token=>/\p{L}{2,}/u.test(token)).length;
 return words>0&&words/tokens.length>=0.4;
};
const autoCandidateScore=(outcome,language)=>{
 if(!outcome||outcome.empty||!plausibleAutoText(outcome))return -1000;
 const base=rankOcrCandidate(outcome,'paragraph');
 return base+(language?languageFit(language,outcome.text??'')*60:0);
};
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
// Trying again with less memory cannot help a download that failed.
const loadFailed=error=>{
 if(typeof error?.code==='string'&&error.code!=='extractionUnavailable')throw error;
 throw Object.assign(new Error('extractionUnavailable'),{code:'extractionUnavailable',download:true});
};
const canRetrySmaller=(error,lowMemory,wait)=>error?.code==='extractionUnavailable'&&!error.download&&!lowMemory&&wait.timeLeft()>0;
async function createOcrWorker(ocrLoader=()=>import('./ocr-runtime.js').then(module=>module.ocrRuntime()),language='eng',wait){
 const requested=Array.isArray(language)?language:[language];
 if(!requested.length||requested.length>OCR_LANGUAGES.length||!requested.every(item=>OCR_LANGUAGES.includes(item)))fail('unsupportedOcrLanguage');
 let mod;
 try{mod=await wait.load(()=>ocrLoader());}catch(error){loadFailed(error);}
 const ocrApi=mod.default??mod;
 if(typeof ocrApi.createWorker!=='function')fail('extractionUnavailable');
 try{return await wait.load(()=>ocrApi.createWorker(language),worker=>release(worker,'terminate'));}catch(error){loadFailed(error);}
}

// Run OCR on one already-rendered/preprocessed input.
// Legacy/mock workers that return only {data:{text}} keep the exact historical
// call sequence (default PSM, then one sparse PSM 11 retry for empty Pashto).
// Real Tesseract results include numeric confidence and line boxes, which
// enable confidence-aware orientation probes and bounded PSM retries.
async function runOcrOnInput(worker,input,language,wait,options={}){
 const owned=new Set();
 try{return await recognizeBest(worker,input,language,wait,options,owned);}
 finally{for(const canvas of owned)clearCanvas(canvas);}
}
// Automatic document language: try English first (the common academic-record
// language), then the two Arabic-script models, all on the same prepared page.
// A page that reads well as English stops after one pass. A page that looks
// mixed (or where an English pass found Arabic-script text) also compares one
// bounded combined-language pass so mixed English/Dari/Pashto pages keep both
// scripts. The chosen text is always a real OCR result; nothing is invented.
async function runLanguageAwareOcr(getWorker,input,language,wait,{mode='standard',probeMixed=true}={}){
 if(language!=='auto'){
  const outcome=await runOcrOnInput(await getWorker(language),input,language,wait,{mode});
  return {outcome,language};
 }
 const candidates=[];
 const attempt=async requested=>{
  const outcome=await runOcrOnInput(await getWorker(requested),input,requested,wait,{mode});
  const score=autoCandidateScore(outcome,Array.isArray(requested)?null:requested);
  candidates.push({language:requested,outcome,score});
  return outcome;
 };
 const first=await attempt('eng');
 const firstProfile=scriptProfile(first?.text);
 const firstStrong=!first?.empty&&firstProfile.latin>=2&&firstProfile.arabic<=1&&(first.confidence===null||first.confidence>=60);
 if(firstStrong){
  // A clear English page usually stops here. One bounded combined pass still
  // checks a mixed page that also holds Dari/Pashto lines the English model
  // could not see; long scans skip that extra probe to stay within budget.
  if(!probeMixed)return {outcome:first,language:'eng'};
  const combined=await attempt(AUTO_COMBINED_LANGUAGES);
  const combinedProfile=scriptProfile(combined?.text);
  const combinedRank=rankOcrCandidate(combined,'paragraph');
  const firstRank=rankOcrCandidate(first,'paragraph');
  if(!combined?.empty&&combinedProfile.latin>=2&&combinedProfile.arabic>=2&&combinedRank>=firstRank-15)
   return {outcome:combined,language:AUTO_COMBINED_LANGUAGES.join('+')};
  return {outcome:first,language:'eng'};
 }
 await attempt('fas');
 await attempt('pus');
 const ranked=()=>candidates.slice().sort((a,b)=>b.score-a.score||String(a.language).localeCompare(String(b.language)));
 let best=ranked()[0];
 const looksMixed=firstProfile.arabic>=2||candidates.some(item=>{const profile=scriptProfile(item.outcome?.text);return profile.latin>=2&&profile.arabic>=2;});
 if(looksMixed){
  await attempt(AUTO_COMBINED_LANGUAGES);
  best=ranked()[0];
 }
 if(best.score<=-1000)return {outcome:{...first,text:'',rawText:'',confidence:null,lines:[],lowConfidenceLines:[],words:0,empty:true,readable:false},language:'eng'};
 const used=Array.isArray(best.language)?best.language.join('+'):best.language;
 return {outcome:best.outcome,language:used};
}
async function recognizeBest(worker,input,language,wait,{mode='standard'},owned){
 const recognize=async(psm,target=input)=>{
  const result=await wait.step(()=>psm?worker.recognize(target,{tessedit_pageseg_mode:psm}):worker.recognize(target),STALLED_READ_MS);
  const outcome=buildOcrOutcome(result?.data??{});
  // Only results in the coordinates of the final page image can be compared
  // with its lines of print.
  if(target===currentInput)outcomes.push(outcome);
  return outcome;
 };
 let currentInput=input,print=null;
 const outcomes=[];
 // Lines of print on the page that a reading left out. A reading that drops
 // lines can have the higher confidence, so this counts against it.
 const missed=outcome=>outcomes.includes(outcome)&&!outcome.empty?countMissedLines(print??=printMap(currentInput)??{},outcome.lines):0;
 const rank=(outcome,type)=>rankOcrCandidate(outcome,type)-missed(outcome)*MISSED_LINE_COST;
 const first=await recognize(undefined,input);
 if(!first.rich){
  if(language==='pus'&&!first.rawText.trim()){
   const result=await wait(()=>worker.recognize(input,{tessedit_pageseg_mode:'11'}));
   const text=result?.data?.text??'';
   return {rich:false,text,confidence:null,lowConfidenceLines:[],attempts:[{psm:'default',chars:first.rawText.length},{psm:'11',chars:String(text).length}],pageType:'paragraph',orientationDegrees:0,chosenPsm:'11'};
  }
  return {rich:false,text:first.rawText,confidence:null,lowConfidenceLines:[],attempts:[{psm:'default',chars:first.rawText.length}],pageType:'paragraph',orientationDegrees:0,chosenPsm:'default'};
 }
 let best=first,orientationDegrees=0,bestPsm='default';
 const attempts=[{psm:'default',confidence:first.confidence,chars:first.text.length,orientation:0}];
 // Orientation correction: only when the first pass looks empty or very weak.
 // A downscaled copy is probed at 180/90/270 degrees on the same worker; the
 // full-resolution image is re-recognised only when a rotation is clearly better.
 if(shouldProbeOrientation(best,{mode})){
  const probeBase=scaleCanvas(input,900);
  if(probeBase){
   const probes=[];
   try{
    for(const degrees of [180,90,270]){
     const rotated=rotateCanvas(probeBase,degrees);
     if(!rotated||rotated===probeBase)continue;
     try{
      const outcome=await recognize(undefined,rotated);
      probes.push({degrees,outcome,score:rankOcrCandidate(outcome,'paragraph')});
     }finally{clearCanvas(rotated);}
    }
   }finally{clearCanvas(probeBase);}
   const baseline=rankOcrCandidate(best,'paragraph');
   const winner=probes.sort((a,b)=>b.score-a.score)[0];
   // Reject a rotation that only produced a few garbage characters with a
   // mediocre confidence: rotating a wide single-line RTL scan 270 degrees can
   // otherwise look "better" than an empty first pass and hide the real line.
   const winnerText=(winner?.outcome?.text??'').replace(/\s/gu,'');
   const clearWinner=winner&&winner.outcome.confidence!==null&&winner.outcome.confidence>=45&&winnerText.length>=8&&(best.empty||winner.outcome.confidence>=best.confidence+12)&&winner.score>=baseline+8;
   if(clearWinner){
    const rotated=rotateCanvas(input,winner.degrees);
    if(rotated&&rotated!==input){
     owned.add(rotated);currentInput=rotated;outcomes.length=0;print=null;
     const oriented=await recognize(undefined,rotated);
     orientationDegrees=winner.degrees;best=oriented;
     attempts.push({psm:'default',confidence:oriented.confidence,chars:oriented.text.length,orientation:degreesLabel(orientationDegrees)});
    }
   }
  }
 }
 let pageType=classifyPageText(best.text);
 const weak=outcome=>!outcome||outcome.empty||outcome.text.replace(/\s/gu,'').length<8||(outcome.confidence!==null&&outcome.confidence<55);
 if(shouldRetryOcr(best,{mode,pageType})){
  // A very weak/empty first pass gets more bounded layout attempts even in
  // standard mode; normal pages keep the single confidence-aware retry.
  const maxRetries=mode==='high'?2:(weak(best)?3:1);
  for(const psm of psmCandidates(pageType,{empty:best.empty}).slice(0,maxRetries)){
   const outcome=await recognize(psm,currentInput);
   attempts.push({psm,confidence:outcome.confidence,chars:outcome.text.length,orientation:orientationDegrees});
   if(rank(outcome,pageType)>rank(best,pageType)){best=outcome;bestPsm=psm;}
   // Standard mode stops early once a retry is complete and clearly confident;
   // high mode still compares every bounded layout candidate.
   if(mode!=='high'&&!weak(best)&&best.confidence!==null&&best.confidence>=88)break;
  }
 }
 pageType=classifyPageText(best.text);
 // Tight single-line retry for empty/weak crops (common for Pashto/Dari
 // certificates and short language-test scans with large blank margins).
 if(weak(best)){
  const cropped=cropVerticalWhitespaceCanvas(currentInput,{padding:10});
  if(cropped&&cropped!==currentInput){
   try{
    const outcome=await recognize('13',cropped);
    attempts.push({psm:'13',confidence:outcome.confidence,chars:outcome.text.length,orientation:orientationDegrees});
    if(rank(outcome,pageType)>rank(best,pageType)){best=outcome;bestPsm='13';}
   }finally{clearCanvas(cropped);}
  }
 }
 // A weak 300+ DPI render of a small scanned image can oversample large glyphs.
 // For certificate layouts, compare one bounded lower-resolution pass before
 // accepting the weak result; the candidate ranking decides which text wins.
 if(pageType==='certificate'&&best.confidence!==null&&best.confidence<85&&currentInput.width>0&&currentInput.height>0&&Math.max(currentInput.width,currentInput.height)>1400){
  const downscaled=scaleCanvas(currentInput,mode==='high'?1400:1200);
  if(downscaled&&downscaled!==currentInput){
   try{
    const outcome=await recognize('11',downscaled);
    attempts.push({psm:'11',confidence:outcome.confidence,chars:outcome.text.length,orientation:orientationDegrees,scale:'downscaled'});
    if(rank(outcome,pageType)>rank(best,pageType)){best=outcome;bestPsm='11';}
   }finally{clearCanvas(downscaled);}
  }
 }
 // Marks and specks are not text. Report the page as empty so the student is
 // offered manual typing instead of noise to correct.
 const warnings=[];
 let disputed=[];
 if(best.readable){
  disputed=disputedNumberLines(best,outcomes.filter(outcome=>outcome!==best));
  if(disputed.length)warnings.push('numbers_disagree');
  const garbled=garbledNumberLines(best.lines).filter(line=>!disputed.some(other=>other.text===line.text));
  if(garbled.length){warnings.push('numbers_unclear');disputed.push(...garbled);}
  if(missed(best)>0)warnings.push('missed_lines');
 }
 if(!best.readable)best={...best,text:'',rawText:'',confidence:null,lines:[],lowConfidenceLines:[],words:0,empty:true};
 pageType=classifyPageText(best.text);
 return {
  rich:true,text:best.text,rawText:best.rawText,confidence:best.confidence,
  lowConfidenceLines:[...disputed,...best.lowConfidenceLines.filter(line=>!disputed.some(other=>other.text===line.text))],
  warnings,lines:best.lines,words:best.words,empty:best.empty,
  pageType,attempts,orientationDegrees,chosenPsm:bestPsm
 };
}
const degreesLabel=degrees=>`${degrees}deg`;

function previewCapable(){
 if(typeof document==='undefined'||typeof document.createElement!=='function')return false;
 let probe=null;
 try{probe=document.createElement('canvas');return !!probe&&typeof probe.toDataURL==='function';}
 catch{return false;}
 finally{clearCanvas(probe);}
}

function pageDimensions(page){
 try{
  if(typeof page.getViewport!=='function')return null;
  const viewport=page.getViewport({scale:1});
  if(Number.isFinite(viewport?.width)&&Number.isFinite(viewport?.height)&&viewport.width>0&&viewport.height>0)return {width:viewport.width,height:viewport.height};
 }catch{/* geometry is optional for legacy mocks */}
 return null;
}

// Whether the page paints images, and the density of a scan that fills it.
async function pageImages(page,lib,dims,wait){
 const none={hasImages:false,scanDpi:null};
 try{
  if(typeof page.getOperatorList!=='function'||!lib?.OPS)return none;
  const values=['paintImageXObject','paintInlineImageXObject','paintImageXObjectRepeat','paintJpegXObject'].map(key=>lib.OPS[key]).filter(value=>value!==undefined);
  if(!values.length)return none;
  const operators=await wait(()=>page.getOperatorList());
  // Listing decodes the images. Drop them; drawing the page decodes its own.
  page.cleanup?.();
  const images=new Set(values);
  const hasImages=Array.isArray(operators?.fnArray)&&operators.fnArray.some(fn=>images.has(fn));
  return {hasImages,scanDpi:hasImages?scanDpiFromOperators(operators,lib.OPS.paintImageXObject,dims):null};
 }catch(error){if(typeof error?.code==='string')throw error;return none;}
}

// Low-resolution preview of the ORIGINAL page for the side-by-side review pane.
// It stays in memory only and is never included in the upload body.
async function renderPagePreview(page,dims,wait,maxSide=900){
 if(!previewCapable()||typeof page.render!=='function')return null;
 let width=dims?.width,height=dims?.height;
 if(!(width>0&&height>0))return null;
 const scale=Math.min(1.4,maxSide/Math.max(width,height));
 const canvas=createCanvas(Math.ceil(width*scale),Math.ceil(height*scale));
 if(!canvas||typeof canvas.toDataURL!=='function'){clearCanvas(canvas);return null;}
 try{
  const context=canvas.getContext('2d');
  if(!context||typeof context.fillRect!=='function')return null;
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
  const viewport=page.getViewport({scale});
  await wait(()=>page.render({canvasContext:context,viewport}).promise);
  const url=canvas.toDataURL('image/jpeg',0.72);
  return typeof url==='string'&&url.startsWith('data:image/')?url:null;
 }catch(error){if(error?.code==='extractionCancelled'||error?.code==='extractionUnavailable')throw error;return null;}
 finally{clearCanvas(canvas);}
}

async function recognizeImage(bytes,mime,ocrLoader,language,wait,onProgress,mode,lowMemory){
 if(typeof createImageBitmap!=='function'||typeof Blob==='undefined')fail('extractionUnavailable');
 let image;const ownedCanvases=new Set(),workers=new Map();
 const getWorker=async requested=>{
  const key=Array.isArray(requested)?requested.join('+'):requested;
  if(!workers.has(key)){onProgress?.({stage:'load'});workers.set(key,await createOcrWorker(ocrLoader,requested,wait));}
  return workers.get(key);
 };
 try{
  // D-16: reject an over-limit image from its header before createImageBitmap
  // can allocate the decoded pixels.
  const declared=imageDimensionsFromHeader(bytes,mime);
  if(declared&&!validPhoto(declared.width,declared.height)){
   // A damaged/truncated PNG can expose arbitrary header bytes as huge
   // dimensions; report the file as invalid rather than as an unsupported size.
   // A header-only probe (no complete IHDR chunk) still reports the size limit.
   if(mime==='image/png'&&bytes.length>=33&&!pngIntact(bytes))fail('invalidImage');
   fail('imageDimensions');
  }
  const blob=new Blob([bytes],{type:mime});
  try{image=await wait(()=>createImageBitmap(blob),bitmap=>release(bitmap,'close'));}
  catch(error){
   // Only a provably damaged file is called invalid. A sound one may have failed
   // for lack of memory, and the student can still try the low-memory option.
   if(typeof error?.code!=='string'&&mime==='image/png'&&!pngIntact(bytes))fail('invalidImage');
   throw error;
  }
  if(!validPhoto(image.width,image.height))fail('imageDimensions');
  // Load the first worker before announcing OCR so download progress comes before reading progress.
  await getWorker(language==='auto'?'eng':language);
  onProgress?.({stage:'ocr',page:1,completed:0,total:1,pageCount:1,working:true});
  let preview=null,preprocessing=null,outcome=null,detectedLanguage=null;
  // Real browsers draw the bitmap onto a bounded canvas so small scans can be
  // upscaled slightly and processed conservatively before OCR. Headless unit
  // mocks without a canvas fall back to the original Blob (legacy contract).
  if(previewCapable()){
   const raster=chooseImageScale(image.width,image.height,{mode,lowMemory});
   const canvas=drawBitmapToCanvas(image,raster.width,raster.height);
   if(canvas){
    ownedCanvases.add(canvas);
    // The photo is on the canvas now; its decoded copy is not needed again.
    await release(image,'close');image=null;
    preview=canvasPreviewDataUrl(canvas,{maxWidth:lowMemory?LOW_MEMORY_PREVIEW_WIDTH:PREVIEW_WIDTH});
    const processed=preprocessCanvas(canvas,{mode});
    if(processed.canvas&&processed.canvas!==canvas){ownedCanvases.add(processed.canvas);clearCanvas(canvas);}
    preprocessing={applied:processed.applied,metrics:processed.metrics};
    const autoResult=await runLanguageAwareOcr(getWorker,processed.canvas,language,wait,{mode});
    outcome=autoResult.outcome;detectedLanguage=autoResult.language;
   }
  }
  if(!outcome){const autoResult=await runLanguageAwareOcr(getWorker,blob,language,wait,{mode});outcome=autoResult.outcome;detectedLanguage=autoResult.language;}
  const text=String(outcome.text??'');
  onProgress?.({stage:'ocr',page:1,completed:1,total:1,pageCount:1});
  return {text,outcome,preview,preprocessing,ocrLanguage:detectedLanguage};
 }catch(error){if(typeof error?.code==='string')throw error;fail('extractionUnavailable');}
 finally{
  await Promise.all([release(image,'close'),...[...workers.values()].map(item=>release(item,'terminate'))]);
  for(const item of ownedCanvases)clearCanvas(item);
 }
}

// Draw one page, free the decoded scan, and read it. Every canvas is released
// before this returns, so at most one page image exists at a time.
async function readPageImage(page,raster,getWorker,language,wait,{mode,previewWidth,dropPage,probeMixed=true}){
 const viewport=page.getViewport({scale:raster.scale});
 if(!validDimensions(viewport.width,viewport.height))fail('imageDimensions');
 const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
 if(!canvas)fail('extractionUnavailable');
 const canvases=new Set([canvas]);
 try{
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!context)fail('extractionUnavailable');
  try{
   if(typeof context.fillRect==='function'){context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);}
   await wait(()=>page.render({canvasContext:context,viewport}).promise);
  }catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
  // PDF.js keeps the decoded scan of a page until it is told to drop it. It is
  // as large as the canvas, so drop it before the reader needs the memory.
  dropPage();
  // The review pane shows the page as it was, before any correction.
  const preview=previewWidth?canvasPreviewDataUrl(canvas,{maxWidth:previewWidth}):null;
  const processed=preprocessCanvas(canvas,{mode});
  if(processed.canvas&&processed.canvas!==canvas){canvases.add(processed.canvas);clearCanvas(canvas);}
  const {outcome,language:usedLanguage}=await runLanguageAwareOcr(getWorker,processed.canvas,language,wait,{mode,probeMixed});
  return {outcome,preview,preprocessing:{applied:processed.applied,metrics:processed.metrics},ocrLanguage:usedLanguage};
 }catch(error){if(typeof error?.code==='string')throw error;fail('extractionUnavailable');}
 finally{for(const item of canvases)clearCanvas(item);}
}

// A reading worth a closer look: weak overall, doubtful lines, numbers that two
// attempts read differently, or print that no line covers.
const needsDetailPass=outcome=>outcome.empty||(outcome.confidence??0)<85||outcome.lowConfidenceLines.length>0||outcome.warnings.length>0;
// Keep the better of two readings of a page, and point at numbers on which they
// differ. What the first reading doubted is settled when the second agrees.
function combineReadings(first,closer){
 const type=closer.outcome.pageType;
 const [best,other]=rankOcrCandidate(closer.outcome,type)>=rankOcrCandidate(first.outcome,type)?[closer,first]:[first,closer];
 const disputed=disputedNumberLines(best.outcome,[other.outcome]);
 const known=new Set(best.outcome.lowConfidenceLines.map(line=>line.text));
 const outcome={...best.outcome,
  lowConfidenceLines:[...disputed.filter(line=>!known.has(line.text)),...best.outcome.lowConfidenceLines],
  warnings:[...new Set([...best.outcome.warnings,...(disputed.length?['numbers_disagree']:[])])],
  attempts:[...first.outcome.attempts,...closer.outcome.attempts.map(attempt=>({...attempt,scale:attempt.scale??'detail'}))]};
 return {...best,outcome,preview:first.preview};
}

async function readPdf(bytes,pdfLoader,ocrLoader,language,wait,{pages,onProgress,mode='standard',lowMemory=false,keepOnCancel=false}={}){
 let pdf,task,activePage=null,saveMemory=lowMemory,workers=new Map();
 try{
  onProgress?.({stage:'open',completed:0,total:0});
  let lib;try{lib=await wait(()=>pdfLoader());}catch(error){if(error?.code)throw error;fail('extractionUnavailable');}
  if(!lib?.getDocument||!lib?.GlobalWorkerOptions)fail('extractionUnavailable');
  // Pages decoded through the browser's ImageDecoder stay in its image cache for
  // as long as the tab lives, about 14 MB for each scanned page.
  task=lib.getDocument({data:bytes,isEvalSupported:false,enableScripting:false,useSystemFonts:false,stopAtErrors:true,isImageDecoderSupported:false});
  try{pdf=await wait(()=>task.promise,latePdf=>release(latePdf,'destroy'));}
  catch(error){
   if(error?.name==='PasswordException'||error?.constructor?.name==='PasswordException')fail('pdfPasswordProtected');
   throw error;
  }
  if(!Number.isInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>MAX_PAGES)fail('pdfPageLimit');
  const selected=parsePageSelection(pages,pdf.numPages);
  const pageCount=pdf.numPages,total=selected.length;
  onProgress?.({stage:'parse',pageCount,completed:0,total});
  const pagesWithText=[],pageReviews=[];
  let usedBytes=0,cancelled=false,pageTooLarge=null,unfinishedReason=null;
  // Bounded batches keep per-page resources short-lived, let progress paint and
  // give cancellation a turn between groups of pages.
  try{for(let batchStart=0;batchStart<selected.length;batchStart+=BATCH_PAGES){
   const batch=selected.slice(batchStart,batchStart+BATCH_PAGES);
   for(const pageNumber of batch){
    const page=await wait(()=>pdf.getPage(pageNumber),latePage=>release(latePage,'cleanup'));
    activePage=page;let dropped=false;
    try{
     onProgress?.({stage:'page',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
     const content=await wait(()=>page.getTextContent());
     let text=reconstructTextLayer(content.items);
     let method='text';
     let ocrOutcome=null,preview=null,preprocessing=null,ocrLanguageUsed=null;
     const warnings=[];
     const dims=pageDimensions(page);
     // Listing the images decodes them a second time, so skip it on pages where
     // the answer changes nothing: no text layer to judge and a fixed density.
     const longScan=total>LONG_SCAN_PAGES;
     const {hasImages,scanDpi}=text.trim()||(!longScan&&!saveMemory)?await pageImages(page,lib,dims,wait):{hasImages:false,scanDpi:null};
     const textLayer=assessTextLayer(text,{width:dims?.width,height:dims?.height,hasImages});
     const embeddedText=text;
     const needsOcr=!text.trim()||textLayer.quality==='poor';
     // Scanned pages have no text layer; pages with a garbled/incomplete text
     // layer get a conservative local OCR retry and are compared afterwards.
     if(needsOcr){
      if(typeof document==='undefined')fail('extractionUnavailable');
      // Preserve the legacy page-size guard at the old 1.3 scale before any
      // allocation, then choose the bounded raster for this page.
      const legacyViewport=page.getViewport({scale:1.3});
      if(!validDimensions(legacyViewport.width,legacyViewport.height))fail('imageDimensions');
      const getWorker=async requested=>{
       const key=Array.isArray(requested)?requested.join('+'):requested;
       if(!workers.has(key)){onProgress?.({stage:'load'});workers.set(key,await createOcrWorker(ocrLoader,requested,wait));}
       return workers.get(key);
      };
      const resetWorkers=async()=>{const old=[...workers.values()];workers=new Map();await Promise.all(old.map(item=>release(item,'terminate')));};
      const reader=async requested=>{
       const worker=await getWorker(requested);
       onProgress?.({stage:'ocr',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
       return worker;
      };
      const dropPage=()=>{dropped=true;page.cleanup?.();};
      const read=(raster,withPreview)=>{
       onProgress?.({stage:'render',page:pageNumber,completed:pagesWithText.length,total,pageCount,working:true});
       dropped=false;
       return readPageImage(page,raster,reader,language,wait,{mode,dropPage,probeMixed:!longScan,previewWidth:withPreview?(saveMemory?LOW_MEMORY_PREVIEW_WIDTH:PREVIEW_WIDTH):0});
      };
      // Every page starts at the density of a normal scan, in both modes.
      const firstRaster=()=>dims?chooseRasterScale(dims.width,dims.height,{scanDpi,longScan,lowMemory:saveMemory}):{scale:1.3};
      let result;
      try{result=await read(firstRaster(),true);}
      catch(error){
       // The reader ran out of memory, crashed or stalled. Replace it and try
       // this page once more with half the memory, as for the pages after it.
       if(!canRetrySmaller(error,saveMemory,wait))throw error;
       await resetWorkers();saveMemory=true;
       result=await read(firstRaster(),true);
      }
      // High accuracy draws a page again at up to 400 DPI only when the first
      // reading left something in doubt and the scan holds more detail than the
      // first drawing showed.
      if(mode==='high'&&dims&&result.outcome.rich&&needsDetailPass(result.outcome)){
       const density=scanDpi??(await pageImages(page,lib,dims,wait)).scanDpi;
       const first=firstRaster(),detail=chooseRasterScale(dims.width,dims.height,{mode:'high',scanDpi:density,lowMemory:saveMemory});
       if(detail.scale>first.scale*1.15){
        let closer=null;
        try{closer=await read(detail,false);}
        catch(error){
         // The first reading stands if the larger one does not fit in memory.
         if(!canRetrySmaller(error,false,wait))throw error;
         await resetWorkers();saveMemory=true;
        }
        if(closer)result=combineReadings(result,closer);
       }
      }
      ({outcome:ocrOutcome,preview,preprocessing,ocrLanguage:ocrLanguageUsed}=result);
      const recognized=String(ocrOutcome.text??'').trim();
      if(embeddedText.trim()&&textLayer.quality==='poor'){
       const ocrAssess=assessTextLayer(recognized,{width:dims?.width,height:dims?.height,hasImages:false});
       const embeddedCompact=embeddedText.replace(/\s/gu,'').length,ocrCompact=recognized.replace(/\s/gu,'').length;
       const preferOcr=!!recognized&&ocrAssess.quality!=='poor'&&(ocrCompact>embeddedCompact*1.15||(ocrOutcome.confidence??0)>=70||ocrAssess.score>=textLayer.score+0.1);
       if(preferOcr){text=recognized;method='ocr';warnings.push('poor_text_layer_ocr_retry');}
       else{warnings.push('poor_text_layer_retained');}
      }else{text=recognized;method='ocr';}
      if(method==='ocr')warnings.push(...(ocrOutcome.warnings??[]));
     }else{
      // Good embedded text still gets an original-page preview for side-by-side
      // review when a real canvas is available (no OCR is started).
      preview=await renderPagePreview(page,dims,wait,saveMemory?LOW_MEMORY_PREVIEW_WIDTH:undefined);
     }
     const ocrForMethod=method==='ocr'?ocrOutcome:null;
     const confidence=ocrForMethod?.confidence??null;
     const lowConfidenceLines=ocrForMethod?.lowConfidenceLines??[];
     const reviewEntry={page:pageNumber,method,confidence,lowConfidenceLines,warnings,
      preprocessing:preprocessing?.applied??[],orientationDegrees:ocrForMethod?.orientationDegrees??0,
      ...(ocrForMethod?.rich?{pageType:ocrForMethod.pageType,chosenPsm:ocrForMethod.chosenPsm,attempts:ocrForMethod.attempts}:{}),
      ...(language==='auto'&&ocrLanguageUsed?{ocrLanguage:ocrLanguageUsed}:{}),
      ...(preview?{preview}:{})};
     // Rich OCR metadata and previews appear for real browser runs; legacy
     // headless unit mocks keep the historical result shape exactly.
     if(ocrOutcome?.rich||preview||warnings.length)pageReviews.push(reviewEntry);
     const pageBytes=byteLength(text);
     // Account for the single newline separator between pages before accepting.
     if(usedBytes+(pagesWithText.length?1:0)+pageBytes>MAX_TEXT_BYTES)fail('extractedTextTooLarge');
     usedBytes+=(pagesWithText.length?1:0)+pageBytes;
     pagesWithText.push({page:pageNumber,method,text});
     onProgress?.({stage:method==='ocr'?'ocr':'text',page:pageNumber,completed:pagesWithText.length,total,pageCount});
    }catch(error){
     // One page that is too large to draw must not cost the student the others.
     if(error?.code!=='imageDimensions')throw error;
     pageTooLarge=error;unfinishedReason=error.code;
    }finally{const finished=activePage;activePage=null;if(!dropped)await release(finished,'cleanup');}
   }
   if(batchStart+BATCH_PAGES<selected.length)await wait(()=>new Promise(resolve=>setTimeout(resolve,0)));
  }
  if(pageTooLarge&&!pagesWithText.some(item=>item.text.trim()))throw pageTooLarge;
  }catch(error){
   // Running out of time, passing the text limit or losing the reader part-way must not throw away the
   // pages that were already read. Cancelling discards them unless the caller
   // asked to keep them.
   cancelled=error?.code==='extractionCancelled'&&keepOnCancel;
   const textLimit=error?.code==='extractedTextTooLarge';
   if((error?.code!=='extractionUnavailable'&&!textLimit&&!cancelled)||!pagesWithText.some(item=>item.text.trim()))throw error;
   if(textLimit)unfinishedReason=error.code;
  }
  // Build the final text and exact character ranges for page-level provenance.
  let text='',cursor=0;const provenance=[];
  for(const [index,item] of pagesWithText.entries()){
   if(index>0){text+='\n';cursor+=1;}
   const start=cursor;
   text+=item.text;cursor+=item.text.length;
   provenance.push({page:item.page,method:item.method,chars:item.text.length,start,end:cursor});
  }
  // Fill provenance page entries for any page that was reviewed by OCR but kept
  // embedded text, and compute the review status for the UI.
  const methodByPage=new Map(provenance.map(entry=>[entry.page,entry.method]));
  const finalReviews=pageReviews.map(entry=>({...entry,method:methodByPage.get(entry.page)??entry.method,status:reviewPageStatus({...entry,method:methodByPage.get(entry.page)??entry.method})}));
  const review=finalReviews.length?{mode,pages:finalReviews,warnings:[...new Set(finalReviews.flatMap(entry=>entry.warnings))],retries:finalReviews.filter(entry=>(entry.attempts?.length??0)>1).length}:null;
  const safe=safeText(text,MAX_TEXT_BYTES);
  const finished=pagesWithText.map(item=>item.page);
  const unfinishedPages=selected.filter(page=>!finished.includes(page));
  return {text:safe,pageCount,selectedPages:finished,partial:finished.length<pageCount,provenance,unfinishedPages,unfinishedReason,cancelled,...(review?{review}:{})};
 }catch(error){if(typeof error?.code==='string')throw error;fail('invalidPdf');}
 finally{await Promise.all([release(activePage,'cleanup'),...[...workers.values()].map(item=>release(item,'terminate')),release(pdf??task,'destroy')]);}
}
// Single contract for progress events rendered by the UI. For PDF page events
// the message reports the document page number out of total document pages,
// never the selected subset (for example page 8 of 10 for selection "2-4, 8").
export function progressSummary(detail){
 if(!detail||typeof detail!=='object')return null;
 if(detail.stage==='load')return {stage:'load',page:null,total:null,value:null};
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
export async function extractDocumentText(file,{pdfLoader=()=>import('./pdf-runtime.js').then(module=>module.pdfRuntime()),ocrLoader=()=>import('./ocr-runtime.js').then(module=>module.ocrRuntime()),ocrLanguage='eng',mode='standard',lowMemory=false,keepOnCancel=false,timeoutMs,loadTimeoutMs=timeoutMs??OCR_LOAD_TIMEOUT_MS,pages,onProgress,signal}={}){
 if(!EXTRACTION_MODES.includes(mode))fail('invalidExtractionMode');
 if(!OCR_LANGUAGE_VALUES.includes(ocrLanguage))fail('unsupportedOcrLanguage');
 if(!file)fail('missingFile');
 const name=(file.name??'').toLowerCase();
 const kind=name.endsWith('.txt')?'txt':name.endsWith('.pdf')?'pdf':/\.(png|jpe?g)$/.test(name)?'image':null;
 if(!kind)fail('unsupportedFile');
 if(file.size>(kind==='txt'?MAX_TXT_BYTES:MAX_BINARY_BYTES))fail('fileTooLarge');
 const budget=timeoutMs??(kind==='pdf'?(mode==='high'?HIGH_PDF_TIMEOUT_MS:PDF_TIMEOUT_MS):kind==='image'?(mode==='high'?HIGH_IMAGE_TIMEOUT_MS:IMAGE_TIMEOUT_MS):DEFAULT_TIMEOUT_MS);
 const wait=extractionDeadline(budget,signal,loadTimeoutMs);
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
  const result=await readPdf(bytes,pdfLoader,ocrLoader,ocrLanguage,wait,{pages,onProgress:progress,mode,lowMemory,keepOnCancel});
  progress({stage:'done',completed:result.provenance.length,total:result.provenance.length,pageCount:result.pageCount});
  return {
   text:result.text,
   method:'local_pdf_text_or_ocr',
   pageProvenance:{pageCount:result.pageCount,selectedPages:result.selectedPages,partial:result.partial,pages:result.provenance},
   ...(result.unfinishedPages.length?{unfinishedPages:result.unfinishedPages}:{}),
   ...(result.unfinishedReason?{unfinishedReason:result.unfinishedReason}:{}),
   ...(result.cancelled?{cancelled:true}:{}),
   ...(result.review?{review:result.review}:{})
  };
 }
 const readImage=saveMemory=>recognizeImage(bytes,mime,ocrLoader,ocrLanguage,wait,progress,mode,saveMemory);
 const mime=isPng(bytes)?'image/png':isJpeg(bytes)?'image/jpeg':null;
 if(!mime)fail('invalidImage');
 const {text:recognized,outcome,preview,preprocessing,ocrLanguage:detectedLanguage}=await readImage(lowMemory).catch(error=>{
  if(!canRetrySmaller(error,lowMemory,wait))throw error;
  return readImage(true);
 });
 const safe=safeText(recognized.trim(),MAX_TEXT_BYTES);
 progress({stage:'done',completed:1,total:1});
 if(outcome?.rich||preview){
  const page={page:1,method:'ocr',confidence:outcome?.confidence??null,lowConfidenceLines:outcome?.lowConfidenceLines??[],warnings:outcome?.warnings??[],preprocessing:preprocessing?.applied??[],orientationDegrees:outcome?.orientationDegrees??0,...(outcome?.rich?{pageType:outcome.pageType,chosenPsm:outcome.chosenPsm,attempts:outcome.attempts}:{}),...(ocrLanguage==='auto'&&detectedLanguage?{ocrLanguage:detectedLanguage}:{}),...(preview?{preview}:{})};
  page.status=reviewPageStatus(page);
  return {text:safe,method:'local_image_ocr',review:{mode,pages:[page],warnings:page.warnings}};
 }
 return {text:safe,method:'local_image_ocr'};
}
