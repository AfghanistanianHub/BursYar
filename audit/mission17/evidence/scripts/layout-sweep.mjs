// Mission 17 supplementary layout sweep (offline, built SPA, API stubbed 503).
// Measures: home document height, first scholarship card position on #/find,
// horizontal overflow, single h1, dir/lang, and (with --axe) WCAG 2.2 AA axe on every route.
// Usage: node layout-sweep.mjs <distDir> <label> [--axe] [--shots dir]
import http from 'node:http';import {readFile,mkdir} from 'node:fs/promises';import {extname,join} from 'node:path';
import {chromium} from 'playwright';import AxeBuilder from '@axe-core/playwright';
const [dist,label,...flags]=process.argv.slice(2);const axeOn=flags.includes('--axe');const shotDir=flags.includes('--shots')?flags[flags.indexOf('--shots')+1]:null;
if(shotDir)await mkdir(shotDir,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.png':'image/png','.gz':'application/gzip','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.startsWith('/api/')||p==='/health'){res.writeHead(503,{'content-type':'application/json'});return res.end('{}');}
 const file=join(dist,p==='/'?'index.html':p);try{const b=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(200,{'content-type':'text/html'});res.end(await readFile(join(dist,'index.html')));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();const rows=[];let failures=0;
for(const language of ['en','fa','ps'])for(const width of [320,390,768,1024,1440,1920]){
 const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
 await context.addInitScript(l=>localStorage.setItem('bursyar-language',l),language);
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const row={label,language,width};
 for(const [name,hash,ready] of [['home','','#bx-hero-title'],['find','#/find','#research-search'],['check','#/check','#source-url'],['prepare','#/prepare','#document-upload-form']]){
  await page.goto(`${origin}/?view=${name}${hash}`);
  try{await page.locator(ready).first().waitFor({state:'visible',timeout:15000});}catch{row[`${name}Ready`]=false;failures++;continue;}
  await page.waitForTimeout(300);
  const m=await page.evaluate(()=>({dir:document.documentElement.dir,lang:document.documentElement.lang,h1:[...document.querySelectorAll('h1')].filter(h=>h.checkVisibility()).length,overflow:document.documentElement.scrollWidth>innerWidth+1,height:document.documentElement.scrollHeight}));
  row[`${name}Dir`]=m.dir;row[`${name}H1`]=m.h1;row[`${name}Overflow`]=m.overflow;
  if(name==='home')row.homeHeight=m.height;
  if(name==='find'){row.findHeight=m.height;
   const card=await page.evaluate(()=>{const c=document.querySelector('#research-explorer .research-card');if(!c)return null;const r=c.getBoundingClientRect();return {top:Math.round(r.top+scrollY),visibleInFirstViewport:r.top+scrollY<innerHeight,headingVisible:(()=>{const h=c.querySelector('h3,h2,h4');if(!h)return null;const hr=h.getBoundingClientRect();return hr.bottom+scrollY<=innerHeight;})()}});
   row.firstCardTop=card?.top??null;row.firstCardInFirstViewport=card?.visibleInFirstViewport??false;row.firstCardTitleInFirstViewport=card?.headingVisible??null;
   row.filterDrawerOpen=await page.evaluate(()=>document.querySelector('#research-filter-drawer')?.open??null);
  }
  if(m.overflow||m.h1!==1||m.dir!==(language==='en'?'ltr':'rtl')||m.lang!==language)failures++;
  if(axeOn){const r=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();row[`${name}Axe`]=r.violations.map(v=>`${v.id}:${v.nodes.length}`).join(',')||'0';if(r.violations.length)failures++;
   row[`${name}AxeIncomplete`]=r.incomplete.filter(v=>v.id==='color-contrast').reduce((n,v)=>n+v.nodes.length,0);}
  if(shotDir&&(width===390||width===1920)&&(name==='home'||name==='find'))await page.screenshot({path:`${shotDir}/${label}-${name}-${language}-${width}.png`,fullPage:false});
 }
 row.pageErrors=errors.length;if(errors.length)failures++;
 rows.push(row);await context.close();
}
await browser.close();server.close();
console.log(JSON.stringify(rows));console.log(`${label}: ${rows.length} locale/width cases, ${failures} failed checks`);process.exitCode=failures?1:0;
