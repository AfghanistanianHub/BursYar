// Self-hosted OCR runtime. The worker script, the WebAssembly core and the
// language data are served from this application's own origin (public/ocr),
// generated from pinned npm packages by scripts/prepare-ocr-assets.mjs.
// No third-party CDN is contacted, so the CSP needs no vendor script origins.
import {canvasToPgm} from './image-preprocess.js';
import {OCR_MODEL_CACHE,removeOldModels} from './ocr-model.js';
const base='/ocr/';
export async function ocrRuntime(){
 // Imported on demand: the 0.6 MB loader is not part of the initial bundle.
 const module=await import(/* @vite-ignore */ `${base}tesseract.esm.min.js`);
 const api=module.default??module;
 if(typeof api.createWorker!=='function')throw Object.assign(Error('OCR runtime has no createWorker'),{code:'extractionUnavailable'});
 await removeOldModels();
 return {
  // Same-origin paths only. workerBlobURL stays false so the worker is created
  // from a real same-origin script instead of a blob: URL, and the SIMD/non-SIMD
  // LSTM core plus the traineddata are resolved inside our own origin.
  createWorker:async(language,oem=1,options={},config={})=>{
   const worker=await api.createWorker(language,oem,{
   errorHandler:()=>{},
   ...options,
   workerPath:`${base}worker.min.js`,
   corePath:base,
   langPath:`${base}lang`,
   cachePath:OCR_MODEL_CACHE,
   workerBlobURL:false,
   gzip:true
   },config);
   return {
    // The reader gets a grayscale file and returns only text and line boxes;
    // the unused hOCR and TSV copies of every page are not built.
    recognize:(input,parameters={})=>worker.recognize(typeof input?.getContext==='function'?canvasToPgm(input)??input:input,parameters,{text:true,blocks:true,hocr:false,tsv:false}),
    terminate:()=>worker.terminate()
   };
  }
 };
}
