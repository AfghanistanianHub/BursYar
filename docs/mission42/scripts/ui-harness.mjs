// Production build + production CSP headers + real pdf.js/tesseract, only sign-in stubbed. Never touches a hosted service.
import {pathToFileURL} from 'node:url';import {join,extname} from 'node:path';import {readFileSync,existsSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import http from 'node:http';
export const root=process.env.AUDIT_ROOT??process.cwd();const imp=p=>import(pathToFileURL(join(root,p)).href);
export const dist=process.env.AUDIT_DIST??'/tmp/m42-dist';
export const auth=`export async function signIn(){};export async function signOut(){};export async function onAuthChange(){return ()=>{}};export async function getInferenceToken(){return "audit-user";}export function keepSignedIn(){return false;};export function setKeepSignedIn(){};export async function accountAction(){throw Error();} export async function currentAccount(){return null;} export async function getAccountCapability(){return {authenticated:true,enrolled:true,enrollment:"pilot"};}`;
export async function start({lang='en',viewport={width:1280,height:900},args=[],delay}={}){
 const {DocumentStore}=await imp('engine/documents.js');const {createInferenceServer}=await imp('engine/http.js');const {chromium,expect}=(await imp('node_modules/@playwright/test/index.js')).default??await imp('node_modules/@playwright/test/index.js');
 const headers=Object.fromEntries(JSON.parse(readFileSync(join(root,'vercel.json'))).headers.find(h=>h.source==='/(.*)').headers.map(h=>[h.key,h.value]));
 const documents=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m42ui-')),'d.db'));let origin;let api;
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.gz':'application/gzip'};
 const web=http.createServer(async(q,s)=>{const p=new URL(q.url,'http://x').pathname;for(const [k,v] of Object.entries(headers))if(!/Strict/.test(k))s.setHeader(k,v);
  if(p.startsWith('/api/')){const body=await new Promise(r=>{const b=[];q.on('data',c=>b.push(c)).on('end',()=>r(Buffer.concat(b)));});const u=new URL(q.url,`http://127.0.0.1:${api.address().port}`);const r=await fetch(u,{method:q.method,headers:{authorization:q.headers.authorization??'',origin,'content-type':'application/json'},...(body.length?{body}:{})});s.statusCode=r.status;s.setHeader('content-type','application/json');s.end(await r.text());return;}
  let f=join(dist,p==='/'?'index.html':p);if(!existsSync(f))f=join(dist,'index.html');s.setHeader('content-type',mime[extname(f)]??'application/octet-stream');const b=readFileSync(f);if(delay&&/traineddata|wasm|worker/.test(p)){await delay(s,b);return;}s.end(b);});
 await new Promise(r=>web.listen(0,'127.0.0.1',r));origin=`http://127.0.0.1:${web.address().port}`;
 api=createInferenceServer({projectId:'demo-bursyar',origin,documents,quota:{reserve(){throw Error('none');}},infer:async()=>{throw Error('none');},verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true})});
 await new Promise(r=>api.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({args:['--no-sandbox','--enable-precise-memory-info',...args]});const context=await browser.newContext({viewport,isMobile:viewport.width<600,hasTouch:viewport.width<600});const page=await context.newPage();
 const log={offOrigin:[],csp:[],console:[],uploads:[]};
 context.on('request',r=>{const u=r.url();if(/^https?:/.test(u)&&!u.startsWith(origin))log.offOrigin.push(r.method()+' '+u);if(r.method()==='POST'&&u.endsWith('/api/documents'))log.uploads.push(r.postData());});
 page.on('console',m=>{if(m.type()==='error'){const t=m.text();(/Content Security|Refused/.test(t)?log.csp:log.console).push(t.slice(0,250));}});page.on('pageerror',e=>log.console.push('PAGEERROR '+String(e).slice(0,250)));page.on('crash',()=>log.console.push('PAGE CRASHED'));
 await page.addInitScript(l=>localStorage.setItem('bursyar-language',l),lang);await page.goto(origin);await page.locator('.bx-hero a[href="#documents-mount"]').click();
 const ui={form:page.locator('#documents > form'),preview:page.locator('.document-extraction-preview'),area:page.locator('.document-extraction-preview textarea'),reprocess:page.locator('button[data-action="reprocess-page"]'),rstatus:page.locator('.document-review-reprocess-status'),tabs:page.locator('.document-review-tab'),
  async load(file,{ocr,high,low}={}){await this.form.locator('input[type=checkbox]').check();if(ocr)await this.form.locator('select').first().selectOption(ocr);if(low)await page.locator('#document-memory-low').check();if(high)await page.locator('#document-mode-high').check();await this.form.locator('input[type=file]').setInputFiles(file);await this.form.locator('button[type=submit]').click();},
  async idle(t=200000){await page.waitForFunction(()=>document.querySelector('#documents')?.getAttribute('aria-busy')!=='true',null,{timeout:t});}};
 return {page,context,browser,origin,ui,log,expect,documents,async stop(){await browser.close().catch(()=>{});web.closeAllConnections();web.close();api.closeAllConnections();api.close();documents.close();}};
}
// Synthetic page pictures written by fresh-accuracy.mjs with DUMP=<dir>
export const img=id=>readFileSync(join(process.env.IMG??'/tmp/m42-img',id+'.jpg'));
export const jpgSize=b=>{let i=2;while(i<b.length){const m=b[i+1],l=b.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc3)return {height:b.readUInt16BE(i+5),width:b.readUInt16BE(i+7)};i+=2+l;}};
export async function scanPdf(ids){const {multiPagePdf}=await import(pathToFileURL(join(process.env.FIXTURE_ROOT??root,'verification/fixtures/synthetic-pdf.mjs')).href);return multiPagePdf(ids.map(id=>{const bytes=img(id);return {image:{bytes,...jpgSize(bytes)},rect:{x:0,y:0,width:612,height:792}};}));}
