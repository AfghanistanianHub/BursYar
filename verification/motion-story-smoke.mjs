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
        await page.locator('.by-story-visual').waitFor();
        await page.waitForFunction(()=>performance.getEntriesByType('resource').some(entry=>/motion-story[^/]*\.js(?:\?|$)/.test(entry.name)));
        const scenes=page.locator('.by-story-visual, .by-discovery-art, .editorial-opportunity, .pathfinder-timeline > li');
        for(const selector of ['.by-story-visual','.by-discovery-art','.editorial-opportunity','.pathfinder-timeline > li']){
          assert(await page.locator(selector).count()>0,'Missing section: '+selector);
        }
        for(const scene of await scenes.all()){
          await scene.scrollIntoViewIfNeeded();
          await page.waitForTimeout(900);
          assert(await scene.isVisible());
          const values=await scene.locator('.by-story-outcome, .by-discovery-marker-copy, .editorial-opportunity-num, .pathfinder-index').evaluateAll(nodes=>nodes.map(n=>({opacity:n.style.opacity,transform:n.style.transform})));
          assert(values.length>0&&values.every(v=>v.opacity===''&&v.transform===''),'Story content must restore its original CSS state');
        }
        assert.equal(await page.locator('html').getAttribute('dir'),language==='en'?'ltr':'rtl');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.evaluate(()=>scrollTo(0,0));
        await page.locator('.by-story-visual').scrollIntoViewIfNeeded();
        await page.waitForTimeout(150);
        assert(await page.locator('.by-story-outcome, .by-discovery-marker-copy, .editorial-opportunity-num, .pathfinder-index').evaluateAll(nodes=>nodes.every(n=>n.style.opacity===''&&n.style.transform==='')),'Reduced motion must leave no inline opacity');
        const demo=page.locator('#guided-demo');
        if(!(await demo.evaluate(node=>node.open)))await demo.locator('summary').click();
        const requirement=page.locator('#analysis-workspace .aw-req').nth(1);
        await requirement.waitFor();
        await requirement.focus();
        const focusKey=await requirement.getAttribute('data-focus-key');
        await requirement.press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement?.dataset.focusKey),focusKey,'Evidence rerender lost keyboard focus');
        assert.equal(await page.locator('#analysis-workspace .aw-flow').getAttribute('data-selected'),'english');
        const next=language==='en'?'fa':'en';
        await page.locator('#language').selectOption(next);
        await page.waitForTimeout(400);
        assert.equal(await page.locator('html').getAttribute('lang'),next);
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
