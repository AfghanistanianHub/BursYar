import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
const report=[];
mkdirSync('motion-evidence',{recursive:true});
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
        await page.addInitScript(()=>{
          const metrics={lcp:null,cls:0,interactionMax:null};
          let windowStart=0,lastShift=0,windowValue=0;
          const observe=(type,callback,options={})=>{
            if(!PerformanceObserver.supportedEntryTypes.includes(type))return;
            new PerformanceObserver(list=>list.getEntries().forEach(callback)).observe({type,buffered:true,...options});
          };
          observe('largest-contentful-paint',entry=>{metrics.lcp=entry.startTime;});
          observe('layout-shift',entry=>{
            if(entry.hadRecentInput)return;
            if(!windowValue||entry.startTime-lastShift>1000||entry.startTime-windowStart>5000){
              windowStart=entry.startTime;
              windowValue=0;
            }
            lastShift=entry.startTime;
            windowValue+=entry.value;
            metrics.cls=Math.max(metrics.cls,windowValue);
          });
          observe('event',entry=>{
            if(entry.interactionId)metrics.interactionMax=Math.max(metrics.interactionMax??0,entry.duration);
          },{durationThreshold:16});
          window.__motionLabMetrics=metrics;
          // Record actual Web Animations calls on the detail panel and decorative layer.
          const nativeAnimate=Element.prototype.animate;
          window.__motionObserved=[];
          if(nativeAnimate)Element.prototype.animate=function(...args){
            const animation=nativeAnimate.apply(this,args);
            if(this.matches('#detail .detail,.by-motion-background,.by-detail-morph'))window.__motionObserved.push(this.className);
            return animation;
          };
        });
        await page.goto(url);
        await page.locator('.by-story-visual').waitFor();
        await page.waitForTimeout(700);
        await page.screenshot({path:`motion-evidence/${language}-${width}-${reducedMotion}-home.png`});
        await page.locator('.by-story-visual').scrollIntoViewIfNeeded();
        const motionLoaded=()=>performance.getEntriesByType('resource').some(entry=>/motion-story[^/]*\.js(?:\?|$)/.test(entry.name));
        if(reducedMotion==='no-preference'){
          await page.waitForFunction(motionLoaded);
        }else{
          await page.waitForTimeout(250);
          assert.equal(await page.evaluate(motionLoaded),false,'Reduced motion should avoid the optional Motion download');
        }
        const sceneSelectors=['.by-story-visual','.by-discovery-art','.editorial-opportunity','.pathfinder-timeline > li','.by-story-scene-copy','.by-discovery-heading','.editorial-selected-heading','.pathfinder-intro'];
        const scenes=page.locator(sceneSelectors.join(', '));
        for(const selector of sceneSelectors){
          assert(await page.locator(selector).count()>0,'Missing section: '+selector);
        }
        for(const scene of await scenes.all()){
          await scene.scrollIntoViewIfNeeded();
          await page.waitForTimeout(900);
          assert(await scene.isVisible());
          const targets=scene.locator('.by-story-outcome, .by-discovery-marker-copy, .editorial-opportunity-num, .pathfinder-index, h2');
          assert(await targets.count()>0,'Story scene must contain animation targets');
          await page.waitForFunction(elements=>elements.every(element=>element.style.opacity===''&&element.style.transform===''),await targets.elementHandles(),{timeout:5000});
        }
        assert.equal(await page.locator('html').getAttribute('dir'),language==='en'?'ltr':'rtl');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
        if(width<=900){
          // Art is stacked under the heading on compact layouts. Frame the
          // heading first so the sticky header cannot obscure it in evidence.
          await page.locator('.by-discovery-heading').evaluate(element=>
            element.scrollIntoView({block:'start',behavior:'instant'}));
        }else{
          await page.locator('.by-discovery-art').scrollIntoViewIfNeeded();
        }
        await page.waitForTimeout(1400);
        const discoveryHeadingVisible=await page.evaluate(()=>{
          const heading=document.querySelector('#by-discovery-heading').getBoundingClientRect();
          const header=document.querySelector('.site>.header').getBoundingClientRect();
          return heading.top>=header.bottom-1&&heading.bottom<=innerHeight+1;
        });
        assert(discoveryHeadingVisible,'Discovery heading must clear the sticky header');
        await page.screenshot({path:`motion-evidence/${language}-${width}-${reducedMotion}-discovery.png`});
        const resources=page.locator('details.resources');
        if(!(await resources.evaluate(node=>node.open)))await resources.locator('summary').first().click();
        const detailButton=page.locator('#sample-results .detail-button').first();
        await detailButton.waitFor();
        await detailButton.click();
        const panel=page.locator('#detail .detail');
        await panel.waitFor();
        assert(await panel.evaluate(node=>node===document.activeElement),'Detail panel must receive focus immediately');
        if(reducedMotion==='no-preference'){
          await page.waitForFunction(()=>window.__motionObserved.includes('detail')||document.querySelector('#detail .detail')?.getAnimations().length>0);
        }else{
          assert.equal(await page.evaluate(()=>window.__motionObserved.length),0,'Reduced motion must not animate optional targets');
        }
        await page.waitForTimeout(550);
        assert.equal(await page.locator('.by-detail-morph').count(),0,'Morph outline must be removed after completion');
        assert(await panel.evaluate(node=>!node.style.opacity&&!node.style.transform),'Detail transition must restore styles');
        assert.equal(await detailButton.getAttribute('aria-expanded'),'true');
        await panel.press('Escape');
        assert.equal(await panel.count(),0);
        await page.waitForFunction(()=>!document.querySelector('.by-detail-morph'));
        assert.equal(await detailButton.getAttribute('aria-expanded'),'false');
        assert(await detailButton.evaluate(node=>node===document.activeElement),'Escape must restore focus');
        await detailButton.click();
        await panel.waitFor();
        await panel.locator('#close-detail').click();
        assert.equal(await panel.count(),0);
        assert(await detailButton.evaluate(node=>node===document.activeElement),'Close must restore focus');
        await detailButton.click();
        await panel.waitFor();
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(()=>!document.querySelector('.by-detail-morph'));
        await panel.press('Escape');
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
        await page.waitForTimeout(200);
        const metrics=await page.evaluate(()=>({
          ...window.__motionLabMetrics,
          jsTransferred:performance.getEntriesByType('resource').filter(e=>/\.js(?:\?|$)/.test(e.name)).reduce((n,e)=>n+e.transferSize,0)
        }));
        report.push({language,width,reducedMotion,...metrics});
        console.log('MOTION_LAB',JSON.stringify(report.at(-1)));
        const next=language==='en'?'fa':'en';
        await page.locator('#language').selectOption(next);
        await page.waitForTimeout(400);
        assert.equal(await page.locator('html').getAttribute('lang'),next);
        assert.deepEqual(errors,[]);
        assert.equal(await page.locator('.by-detail-morph').count(),0,'Language change must remove detached motion overlays');
        await context.close();
        console.log('PASS',language,width,reducedMotion);
      }
    }
  }
} finally {
  writeFileSync('motion-evidence/metrics.json',JSON.stringify(report,null,2));
  await browser?.close();
  server.kill();
}
