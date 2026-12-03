import assert from 'node:assert/strict';
import {preview} from 'vite';
import {chromium} from 'playwright';

const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const {port}=server.httpServer.address();
const origin='http://127.0.0.1:'+port;
let browser;
try {
 browser=await chromium.launch();
 for(const [language,query,done] of [
  ['en','graduate scholarships in Japan','Showing related results'],
  ['fa','بورسیهٔ کارشناسی ارشد در ژاپن','نتایج مرتبط'],
  ['ps','په جاپان کې د ماسټرۍ بورسونه','اړوندې پایلې'],
 ]){
  const page=await browser.newPage();
  const requests=[];
  page.on('request',request=>requests.push(request.url()));
  page.on('console',message=>{if(message.type()==='error')console.error(message.text());});
  await page.addInitScript(value=>localStorage.setItem('bursyar-language',value),language);
  await page.goto(origin+'/#/find');
  await page.locator('#research-search').fill(query);
  assert.ok(!requests.some(url=>url.includes('/models/')));
  await page.locator('#research-semantic').click();
  await page.getByText(done,{exact:true}).waitFor({timeout:50000});
  assert.ok(requests.some(url=>url.endsWith('model_quantized.onnx')));
  assert.ok(requests.filter(url=>url.includes('/models/')).every(url=>url.startsWith(origin+'/')));
  const titles=await page.locator('#research-explorer .listing h3').allTextContents();
  assert.match(titles[0],/ADB.Japan Scholarship Program/);
  console.log(language,titles);
  await page.close();
 }
} finally {
 await browser?.close();
 await new Promise(resolve=>server.httpServer.close(resolve));
}
