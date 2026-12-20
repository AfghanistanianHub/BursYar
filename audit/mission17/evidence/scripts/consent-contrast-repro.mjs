// Mission 17: deterministic reproduction of the PR #185 CI color-contrast failure
// (run 50584557612, #analysis-consent > .primary-link[type="submit"], 3.91:1).
// Usage: node consent-contrast-repro.mjs <distDir> <label>
// Serves a built dist, re-enables the consent CTA after it was disabled (as the
// journey does), freezes every running CSS transition at several progress points,
// and runs the same axe tag set the suite uses. No assertion is weakened.
import http from 'node:http';import {readFile} from 'node:fs/promises';import {extname,join} from 'node:path';
import {chromium} from 'playwright';import AxeBuilder from '@axe-core/playwright';
const [dist,label]=process.argv.slice(2);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.startsWith('/api/')){res.writeHead(503,{'content-type':'application/json'});return res.end('{"error":"offline"}');}
 let file=join(dist,p==='/'?'index.html':p);try{const b=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'});res.end(b);}catch{const b=await readFile(join(dist,'index.html'));res.writeHead(200,{'content-type':'text/html'});res.end(b);}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();const out=[];
for(const language of ['en','fa','ps'])for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();
 await page.addInitScript(l=>{try{localStorage.setItem('bursyar-language',l);localStorage.setItem('bursyar.language',l);}catch{}},language);
 await page.goto(`${origin}/?lang=${language}#/check`,{waitUntil:'networkidle'}).catch(()=>{});
 const sel='#analysis-consent > .primary-link[type="submit"]';
 const present=await page.locator(sel).count();
 if(!present){out.push({label,language,width,error:'consent CTA not in DOM'});await context.close();continue;}
 await page.evaluate(s=>{const d=document.querySelector('details.assistant');if(d)d.open=true;const c=document.querySelector('#analysis-consent');c.hidden=false;const b=document.querySelector(s);b.disabled=true;},sel);
 await page.waitForTimeout(600); // steady disabled state
 const transitionProperty=await page.locator(sel).evaluate(el=>getComputedStyle(el).transitionProperty+' / '+getComputedStyle(el).transitionDuration);
 const rows=[];
 for(const progress of [0.1,0.32,0.5,0.75]){
  await page.evaluate(s=>{document.querySelector(s).disabled=true;},sel);await page.waitForTimeout(400);
  await page.evaluate(([s,p])=>{const b=document.querySelector(s);b.disabled=false;getComputedStyle(b).color;
   for(const a of document.getAnimations()){if(a.effect?.target===b){a.pause();a.currentTime=(a.effect.getComputedTiming().duration||0)*p;}}},[sel,progress]);
  const running=await page.evaluate(s=>document.getAnimations().filter(a=>a.effect?.target===document.querySelector(s)).map(a=>a.transitionProperty),sel);
  const axe=await new AxeBuilder({page}).include(sel).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
  const v=axe.violations.find(x=>x.id==='color-contrast');
  const colors=await page.locator(sel).evaluate(el=>{const c=getComputedStyle(el);return `${c.color} on ${c.backgroundColor}`});
  rows.push({progress,running,colors,violation:v?v.nodes[0].any[0].message:null});
  await page.evaluate(s=>{for(const a of document.getAnimations())a.finish();},sel);
 }
 const steady=await new AxeBuilder({page}).include(sel).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
 out.push({label,language,width,transitionProperty,frozen:rows,steadyEnabledViolations:steady.violations.map(v=>v.id)});
 await context.close();
}
await browser.close();server.close();
console.log(JSON.stringify(out,null,1));
const failing=out.filter(o=>o.error||o.frozen?.some(r=>r.violation)||o.steadyEnabledViolations?.length);
console.log(`${label}: ${failing.length} of ${out.length} locale/width cases show a contrast violation`);
process.exitCode=failing.length?1:0;
