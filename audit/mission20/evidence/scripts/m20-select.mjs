import http from 'node:http';import {readFile} from 'node:fs/promises';import {extname,join} from 'node:path';import {chromium} from 'playwright';
const dist='/tmp/dist-m19';const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.startsWith('/api/')||p==='/health'){res.writeHead(503);return res.end('{}');}const f=join(dist,p==='/'?'index.html':p);try{const b=await readFile(f);res.writeHead(200,{'content-type':types[extname(f)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(200,{'content-type':'text/html'});res.end(await readFile(join(dist,'index.html')));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();
for(const language of ['en','fa']){const c=await browser.newContext({viewport:{width:1440,height:900}});await c.addInitScript(l=>localStorage.setItem('bursyar-language',l),language);const page=await c.newPage();
await page.goto(`${origin}/?view=find#/find`);await page.locator('#research-search').waitFor();await page.waitForTimeout(300);
console.log(language,JSON.stringify(await page.evaluate(()=>[...document.querySelectorAll('#research-explorer .research-filters select')].map(s=>{const cs=getComputedStyle(s);let el=s,bg=cs.backgroundColor;return {id:s.id,color:cs.color,bg,font:cs.fontSize}}))));
const r=await (await import('@axe-core/playwright')).default;const a=await new r({page}).withTags(['wcag2aa']).analyze();console.log(JSON.stringify(a.incomplete.filter(v=>v.id==='color-contrast').flatMap(v=>v.nodes.map(n=>[n.target.join(' '),n.any?.[0]?.message?.slice(0,120)]))));await c.close();}
await browser.close();server.close();
