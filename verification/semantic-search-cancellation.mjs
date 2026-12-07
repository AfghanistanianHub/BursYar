import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';

// Use a deterministic slow worker to exercise the real browser controls
// without requiring a model download in the default web checks.
process.env.VITE_BURSYAR_SEMANTIC_SEARCH='1';
const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:true}});
await server.listen();
let browser;
try {
 browser=await chromium.launch();
 const page=await browser.newPage();
 await page.addInitScript(()=>{
  window.semanticWorkers={started:0,terminated:0};
  const Original=window.Worker;
  window.Worker=class extends Original {
   constructor(url,...args){
    super(url,...args);
    this.isSemantic=String(url).includes('research-semantic-worker');
    if(this.isSemantic)window.semanticWorkers.started++;
   }
   terminate(){
    if(this.isSemantic)window.semanticWorkers.terminated++;
    return super.terminate();
   }
  };
 });
 await page.route('**/src/research-semantic-worker.js*',route=>route.fulfill({
  contentType:'text/javascript',
  body:`self.onmessage=({data})=>setTimeout(()=>self.postMessage(
   data.query==='Japan' ? {unavailable:true} : {scores:data.passages.map(()=>1)}
  ), data.query==='Japan' ? 100 : 10000);`,
 }));
 await page.goto(server.resolvedUrls.local[0]+'#/find');
 const query=page.locator('#research-search');
 const button=page.locator('#research-semantic');
 const status=page.locator('#research-semantic-status');
 await query.fill('old search');
 assert.equal(await page.evaluate(()=>window.semanticWorkers.started),0);
 await button.click();
 await page.waitForFunction(()=>window.semanticWorkers.started===1);
 await query.fill('Japan');
 await page.waitForFunction(()=>window.semanticWorkers.terminated===1,{},{timeout:1800});
 assert.equal(await button.isEnabled(),true);
 await button.click();
 await status.getByText('Semantic search unavailable.',{exact:true}).waitFor();
 assert.match(await page.locator('#research-explorer .listing').innerText(),/ADB.Japan Scholarship Program/);
 assert.equal(await page.evaluate(()=>window.semanticWorkers.terminated),2);
 await query.fill('slow criteria search');
 await button.click();
 await page.waitForFunction(()=>window.semanticWorkers.started===3);
 await page.locator('#research-degree').selectOption('master');
 await page.waitForFunction(()=>window.semanticWorkers.terminated===3,null,{timeout:2500});
 assert.equal(await button.isEnabled(),true);
 await button.click();
 await page.waitForFunction(()=>window.semanticWorkers.started===4);
 await page.locator('#language').selectOption('fa');
 await page.waitForFunction(()=>window.semanticWorkers.terminated===4,null,{timeout:2500});
 await button.getByText('جست‌وجو بر اساس معنا',{exact:true}).waitFor();
 assert.equal(await query.inputValue(),'slow criteria search');
 assert.equal(await status.textContent(),'');
 console.log('Semantic cancellation on query, filter and language changes; immediate retry and keyword fallback passed.');
} finally {
 await browser?.close();
 await server.close();
}
