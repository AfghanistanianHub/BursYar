import {defineConfig} from 'vite';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

// Stamp every build with the commit it came from. Vercel and GitHub Actions
// export the commit being deployed; a local build falls back to the checkout.
// Writing it into the HTML lets release-smoke compare the deployed frontend with
// the backend's /health commit instead of trusting a dashboard, which is what
// BY-04 requires. An unknown commit stamps "unknown" and fails the smoke check
// rather than being silently reported as a match.
function buildCommit(){
 const published=(process.env.VERCEL_GIT_COMMIT_SHA??process.env.GITHUB_SHA??'').trim().toLowerCase();
 if(/^[0-9a-f]{7,40}$/.test(published))return published;
 try{
  const local=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(local)?local:'unknown';
 }catch{
  return 'unknown';
 }
}
const commit=buildCommit();

// Mission 52B (M52-19): the boot splash in index.html paints before the bundle.
// The application CSP forbids inline scripts, so this tiny same-origin classic
// script applies the stored language before first paint and reveals the slow-
// connection guidance after 8 seconds. It is emitted by the build and served by
// the dev server without adding a public/ file or a third-party request.
const BOOT_SCRIPT = `(function(){
 var root=document.documentElement;
 root.setAttribute('data-boot-pending','true');
 try{
  var language=localStorage.getItem('bursyar-language');
  if(language!=='fa'&&language!=='ps')language='en';
  root.lang=language;
  root.dir=language==='en'?'ltr':'rtl';
 }catch(error){}
 var link=document.querySelector('link[data-boot-css]');
 var applied=false;
 function applyCss(){
  if(applied)return;
  applied=true;
  try{if(link)link.rel='stylesheet';}catch(error){}
  root.setAttribute('data-boot-css-ready','true');
  root.removeAttribute('data-boot-pending');
 }
 if(!link){applyCss();}
 else{
  var alreadyLoaded=false;
  try{
   var resources=performance.getEntriesByType('resource');
   for(var index=0;index<resources.length;index++){
    if(resources[index].name===link.href&&resources[index].responseEnd>0){alreadyLoaded=true;break;}
   }
  }catch(error){}
  if(alreadyLoaded)applyCss();
  else{
   link.addEventListener('load',applyCss,{once:true});
   link.addEventListener('error',applyCss,{once:true});
  }
 }
 try{
  setTimeout(function(){
   var splash=document.getElementById('boot-splash');
   if(splash&&splash.getClientRects().length)root.setAttribute('data-boot-slow','true');
  },8000);
 }catch(error){}
})();`;
const BOOT_HASH = createHash('sha256').update(BOOT_SCRIPT).digest('hex').slice(0, 8);
const BOOT_BUILD_PATH = `/assets/boot-splash-${BOOT_HASH}.js`;
let bootIsBuild = false;
const bootSplashPlugin = {
 name:'bursyar-boot-splash',
 configResolved(config){ bootIsBuild = config.command === 'build'; },
 configureServer(server){
  server.middlewares.use((req,res,next)=>{
   const pathname=String(req.url??'').split('?')[0];
   if(pathname!=='/boot-splash.js'){next();return;}
   res.statusCode=200;
   res.setHeader('Content-Type','text/javascript; charset=utf-8');
   res.setHeader('Cache-Control','no-store');
   res.end(BOOT_SCRIPT);
  });
 },
 generateBundle(){
  // A content-hashed asset URL under /assets/ is immutable-cacheable, so warm
  // reloads do not spend a round trip revalidating the bootstrap script.
  this.emitFile({type:'asset', fileName:BOOT_BUILD_PATH.slice(1), source:BOOT_SCRIPT});
 },
 transformIndexHtml:{
  order:'post',
  handler(html){
   // The blocking main stylesheet (about 57 KB gzip) otherwise shares a slow
   // connection with the entry bundle and delays first paint past 2.5 s. Load it
   // as a high-priority style preload, then let the same-origin boot script switch
   // it to an applied stylesheet once it arrives. The inline splash CSS paints
   // immediately; the app children stay hidden until CSS is ready, so there is
   // no unstyled flash or layout shift. This pattern does not need inline event
   // handlers and stays inside the app Content Security Policy.
   let output=html.replace(/<link\s+rel="stylesheet"([^>]*)>/g,(match,attrs)=>{
    const clean=attrs.replace(/\sdata-boot-css(?:="[^"]*")?/g,'').replace(/\sfetchpriority="[^"]*"/g,'');
    if(!/href="[^"]+\.css"/.test(clean))return match;
    return `<link rel="preload" as="style" data-boot-css fetchpriority="high"${clean}>`;
   });
   // Placed after Vite's stylesheet and module tags so the browser discovers the
   // critical CSS/JS first; as a classic script it runs before parsing finishes
   // and therefore before the deferred module renders the application shell.
   // The dev server serves /boot-splash.js; a build uses the hashed asset URL
   // so production and warm reloads can cache it as immutable.
   const scriptPath = bootIsBuild ? BOOT_BUILD_PATH : '/boot-splash.js';
   output=output.replace('</head>',`<script src="${scriptPath}"></script></head>`);
   return output;
  }
 }
};

// Mission 52B (M52-04): give the runtime loader the emitted chunk URLs so a
// retry after an interrupted download can request the same chunk with a new
// query string. WebKit caches a failed module import by URL; the query avoids
// that cache without duplicating the large PDF.js or OCR chunks.
const runtimeRetryPlugin = {
 name:'bursyar-runtime-retry-urls',
 apply:'build',
 generateBundle(_options,bundle){
  const urls={};
  for(const chunk of Object.values(bundle)){
   if(chunk.type!=='chunk')continue;
   const id=chunk.facadeModuleId??'';
   if(/[\\/]src[\\/]pdf-runtime\.js$/.test(id))urls.pdf=`/${chunk.fileName}`;
   if(/[\\/]src[\\/]ocr-runtime\.js$/.test(id))urls.ocr=`/${chunk.fileName}`;
  }
  for(const chunk of Object.values(bundle)){
   if(chunk.type!=='chunk')continue;
   if(urls.pdf)chunk.code=chunk.code.replaceAll('__BURS_YAR_PDF_RUNTIME_URL__',urls.pdf);
   if(urls.ocr)chunk.code=chunk.code.replaceAll('__BURS_YAR_OCR_RUNTIME_URL__',urls.ocr);
  }
 }
};

export default defineConfig({
 // Prebundle lazy visual dependencies in development so the first scroll or
 // map open does not trigger a page reload while a student is working.
 optimizeDeps:{include:['motion','motion/react','@xyflow/react','react-dom/client']},
 worker:{format:'es'},
 server:{proxy:{'/api':{target:'http://127.0.0.1:8080',changeOrigin:false},'/health':{target:'http://127.0.0.1:8080',changeOrigin:false}}},
 plugins:[{
  name:'bursyar-exclude-opus-experiment',
  apply:'build',
  configResolved(config){
   if(config.publicDir&&existsSync(join(config.publicDir,'models','Xenova','opus-mt-en-mul'))){
    throw Error('OPUS-MT is experimental. Move public/models/Xenova/opus-mt-en-mul outside public/ before building.');
   }
  }
 },{
  name:'bursyar-build-stamp',
  transformIndexHtml(html){return html.replace('</head>',`<meta name="bursyar-build" content="${commit}"/></head>`);}
 }, bootSplashPlugin, runtimeRetryPlugin]
});
