import http from 'node:http';import {readFile} from 'node:fs/promises';import {extname,join} from 'node:path';import {chromium} from 'playwright';
const dists={m18:'/tmp/dist-m18',m19:'/tmp/dist-m19'};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.wasm':'application/wasm'};
const browser=await chromium.launch();
for(const [label,dist] of Object.entries(dists)){
const server=http.createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.startsWith('/api/')||p==='/health'){res.writeHead(503);return res.end('{}');}const f=join(dist,p==='/'?'index.html':p);try{const b=await readFile(f);res.writeHead(200,{'content-type':types[extname(f)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(200,{'content-type':'text/html'});res.end(await readFile(join(dist,'index.html')));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
for(const language of ['en','fa','ps'])for(const width of [320,390]){
 const c=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});await c.addInitScript(l=>localStorage.setItem('bursyar-language',l),language);const page=await c.newPage();
 await page.goto(`${origin}/?view=check#/check`);await page.locator('#source-url').waitFor();await page.waitForTimeout(300);
 await page.fill('#source-url','https://www.chevening.org/scholarships/');
 const focused=await page.evaluate(()=>{const u=document.querySelector('#source-url');return {sw:u.scrollWidth,cw:u.clientWidth,sl:u.scrollLeft}});
 await page.locator('#source-url').blur();await page.waitForTimeout(100);
 const blurred=await page.evaluate(()=>{const u=document.querySelector('#source-url');return {sl:u.scrollLeft}});
 await page.locator('#source-url').screenshot({path:`/tmp/m20/url-${label}-${language}-${width}.png`});
 // account dialog email/password alignment
 console.log(JSON.stringify({label,language,width,focused,blurred}));await c.close();}
server.close();}
await browser.close();
