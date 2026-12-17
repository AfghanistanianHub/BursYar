// Reproducible synthetic and mobile cold-load measurements; no live account,
// student files, inference calls, or production traffic.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {waitForServer} from '../src/server-wake.js';
import {extractDocumentText} from '../src/document-extraction.js';
const json=()=>new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json'}});
const html=()=>new Response('<html>starting</html>',{status:503,headers:{'content-type':'text/html'}});
const ms=()=>performance.now();
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function measure(fn){const start=ms();const outcome=await fn();return {ms:Math.round(ms()-start),outcome};}
async function synthetic(){
 const slowProbe=await measure(()=>waitForServer({wakeMs:50,stepMs:10,fetchImpl:(_url,{signal})=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>resolve(json()),250);
  signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason);},{once:true});
 })}));
 const controller=new AbortController();
 let ready;const waiting=new Promise(resolve=>{ready=resolve;});
 const pending=waitForServer({signal:controller.signal,fetchImpl:async()=>html(),onWaiting:ready});
 await waiting;
 const cancel=await measure(async()=>{controller.abort();try{await pending;return 'unexpected';}catch(error){return error.name;}});
 const original=globalThis.createImageBitmap;
 globalThis.createImageBitmap=async()=>({width:100,height:100,close:()=>sleep(150)});
 let cleanup;
 try{
  const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0]);
  cleanup=await measure(()=>extractDocumentText({name:'sample.png',size:bytes.length,arrayBuffer:async()=>bytes.buffer},{ocrLoader:async()=>({createWorker:async()=>({recognize:async()=>({data:{text:'Synthetic document'}}),terminate:()=>sleep(150)})})}));
 }finally{globalThis.createImageBitmap=original;}
 console.log('PERF_SYNTHETIC '+JSON.stringify({slowProbe,cancel,cleanup}));
}
async function browserRun(){
 const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
 const address=server.httpServer.address();
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const locale of ['en','fa','ps']){
   const trials=[];
   for(let trial=0;trial<2;trial++){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
    try{
     await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
     await context.addInitScript(lang=>{
      localStorage.setItem('bursyar-language',lang);
      globalThis.perfLcp=0;globalThis.perfCls=0;
      new PerformanceObserver(list=>{for(const item of list.getEntries())globalThis.perfLcp=item.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{for(const item of list.getEntries())if(!item.hadRecentInput)globalThis.perfCls+=item.value;}).observe({type:'layout-shift',buffered:true});
     },locale);
     const page=await context.newPage();
     const cdp=await context.newCDPSession(page);
     await cdp.send('Network.enable');
     await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:100000,connectionType:'cellular3g'});
     await page.goto('http://127.0.0.1:'+address.port,{waitUntil:'domcontentloaded',timeout:60000});
     await page.locator('#app h1').first().waitFor({state:'visible',timeout:30000});
     await page.evaluate(()=>document.fonts.ready);
     await page.waitForTimeout(500);
     const metrics=await page.evaluate(()=>{
      const fonts=performance.getEntriesByType('resource').filter(e=>/\.woff2(?:$|\?)/.test(e.name));
      return {lang:document.documentElement.lang,dir:document.documentElement.dir,heading:document.querySelector('#app h1')?.textContent.trim().length??0,fonts:fonts.length,fontBytes:fonts.reduce((sum,e)=>sum+e.decodedBodySize,0),fontFiles:fonts.map(e=>e.name.split('/').at(-1)).sort(),fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0),lcp:Math.round(globalThis.perfLcp),cls:Number(globalThis.perfCls.toFixed(4)),loadedFonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)};
     });
     if(metrics.lang!==locale||metrics.dir!==(locale==='en'?'ltr':'rtl')||metrics.heading<4||!metrics.fcp||!metrics.lcp)throw Error('Missing locale or rendering measurements: '+JSON.stringify(metrics));
     trials.push(metrics);
    }finally{await context.close();}
   }
   console.log('PERF_BROWSER '+JSON.stringify({locale,trials}));
  }
 }finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
}
await synthetic();
if(!process.argv.includes('--synthetic-only'))await browserRun();
