import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const port=4179;
const url='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let i=0;i<100;i++){
    if(await fetch(url).then(r=>r.ok).catch(()=>false))break;
    if(i===99)throw Error('Preview server not ready');
    await new Promise(r=>setTimeout(r,200));
  }
  browser=await chromium.launch();
  for(const language of ['en','fa','ps']){
    for(const width of [390,768,1440]){
      for(const reducedMotion of ['reduce','no-preference']){
        const context=await browser.newContext({viewport:{width,height:844},reducedMotion});
        await context.addInitScript(lang=>localStorage.setItem('bursyar-language',lang),language);
        const page=await context.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(url);
        const scenes=page.locator('.by-story-visual, .by-discovery-art');
        assert.equal(await scenes.count(),2);
        for(const scene of await scenes.all()){
          await scene.scrollIntoViewIfNeeded();
          await page.waitForTimeout(900);
          assert(await scene.isVisible());
          const values=await scene.locator('.by-story-outcome, .by-discovery-marker-copy').evaluateAll(nodes=>nodes.map(n=>Number(getComputedStyle(n).opacity)));
          assert(values.length>0&&values.every(v=>v>=0.99),'Story content must return to full opacity');
        }
        assert.equal(await page.locator('html').getAttribute('dir'),language==='en'?'ltr':'rtl');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
        assert.deepEqual(errors,[]);
        await context.close();
        console.log('PASS',language,width,reducedMotion);
      }
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
