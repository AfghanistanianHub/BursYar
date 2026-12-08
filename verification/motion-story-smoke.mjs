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
          window.__motionLabReset=()=>{
            const snapshot={lcp:metrics.lcp,cls:metrics.cls,interactionMax:metrics.interactionMax};
            metrics.lcp=null;
            metrics.cls=0;
            metrics.interactionMax=null;
            windowStart=0;
            lastShift=0;
            windowValue=0;
            return snapshot;
          };
          // Record actual Web Animations calls on the detail panel and decorative layer.
          const nativeAnimate=Element.prototype.animate;
          window.__motionObserved=[];
          window.__pathfinderAnimations=[];
          const pathfinderSeen=new WeakSet();
          if(nativeAnimate)Element.prototype.animate=function(...args){
            const animation=nativeAnimate.apply(this,args);
            if(this.matches('#detail .detail,.by-motion-background,.by-detail-morph'))window.__motionObserved.push(this.className);
            if(this.matches('.pathfinder-index')&&!pathfinderSeen.has(this)){
              pathfinderSeen.add(this);
              window.__pathfinderAnimations.push(Number(args[1]?.delay??0));
            }
            return animation;
          };
        });
        await page.goto(url);
        await page.locator('.by-story-visual').waitFor();
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(900);
        await page.screenshot({path:`motion-evidence/${language}-${width}-${reducedMotion}-home.png`});
        const initialMetrics=await page.evaluate(()=>window.__motionLabReset());
        await page.locator('.by-story-visual').scrollIntoViewIfNeeded();
        const motionLoaded=()=>performance.getEntriesByType('resource').some(entry=>/motion-story[^/]*\.js(?:\?|$)/.test(entry.name));
        if(reducedMotion==='no-preference'){
          await page.waitForFunction(motionLoaded);
        }else{
          await page.waitForTimeout(250);
          assert.equal(await page.evaluate(motionLoaded),false,'Reduced motion should avoid the optional Motion download');
        }
        // Homepage scenes arrive as the reader scrolls; each must settle with no
        // inline style left behind. PathFinder's route is checked in the tools view.
        const checkScenes=async(sceneSelectors,targetSelector)=>{
          for(const selector of sceneSelectors){
            assert(await page.locator(selector).count()>0,'Missing section: '+selector);
          }
          for(const scene of await page.locator(sceneSelectors.join(', ')).all()){
            await scene.scrollIntoViewIfNeeded();
            await page.waitForTimeout(900);
            assert(await scene.isVisible());
            const targets=scene.locator(targetSelector);
            assert(await targets.count()>0,'Story scene must contain animation targets');
            await page.waitForFunction(elements=>elements.every(element=>element.style.opacity===''&&element.style.transform===''),await targets.elementHandles(),{timeout:5000});
          }
        };
        await checkScenes(['.bx-walk-head','.bx-walk-steps','.editorial-selected-heading','.editorial-opportunities'],'h2, :scope > li, :scope > .editorial-opportunity');
        // Readers reach the tools view by a click; scripted hash changes would
        // count the view swap as an unprompted layout shift.
        await page.locator('.editorial-browse-all').click();
        await page.locator('#pathfinder > summary').click();
        await page.locator('#pathfinder[open]').waitFor();
        await checkScenes(['.pathfinder-timeline > li'],'.pathfinder-index');
        const pathfinderDelays=await page.evaluate(()=>window.__pathfinderAnimations);
        if(reducedMotion==='no-preference'){
          assert(pathfinderDelays.length>=5,`PathFinder must animate every step, got ${pathfinderDelays.length}`);
          assert(pathfinderDelays.slice(0,5).every((delay,index,list)=>index===0||delay>list[index-1]),
            `PathFinder steps must stagger, got ${JSON.stringify(pathfinderDelays)}`);
        }else{
          assert.equal(pathfinderDelays.length,0,'Reduced motion must not stagger PathFinder steps');
        }
        assert.equal(await page.locator('html').getAttribute('dir'),language==='en'?'ltr':'rtl');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
        // Back to the homepage; frame the walkthrough heading so the sticky header cannot obscure it.
        await page.locator('.bx-tools-back').click();
        await page.waitForFunction(()=>document.documentElement.dataset.view==='home');
        await page.locator('#guided-entry-heading').evaluate(element=>
          element.scrollIntoView({block:'start',behavior:'instant'}));
        await page.waitForTimeout(1400);
        const walkthroughHeadingVisible=await page.evaluate(()=>{
          const heading=document.querySelector('#guided-entry-heading').getBoundingClientRect();
          const header=document.querySelector('.site>.header').getBoundingClientRect();
          return {ok:heading.top>=header.bottom-1&&heading.bottom<=innerHeight+1,top:heading.top,bottom:heading.bottom,header:header.bottom,view:document.documentElement.dataset.view,hash:location.hash};
        });
        assert(walkthroughHeadingVisible.ok,'Walkthrough heading must clear the sticky header '+JSON.stringify(walkthroughHeadingVisible));
        await page.screenshot({path:`motion-evidence/${language}-${width}-${reducedMotion}-walkthrough.png`});
        const resources=page.locator('details.resources');
        await page.locator('.editorial-browse-all').click();
        if(!(await resources.evaluate(node=>node.open)))await resources.locator('summary').first().click();
        const detailButton=page.locator('#sample-results .detail-button').first();
        await detailButton.waitFor();
        await detailButton.click();
        const panel=page.locator('#detail .detail');
        await panel.waitFor();
        assert(await panel.evaluate(node=>node===document.activeElement),'Detail panel must receive focus immediately');
        if(reducedMotion==='no-preference'){
          await page.waitForFunction(()=>window.__motionObserved.includes('detail')||document.querySelector('#detail .detail')?.getAnimations().length>0);
          assert(await page.evaluate(()=>window.__motionObserved.includes('by-detail-morph')),`Morph outline must execute at ${width}px`);
        }else{
          assert.equal(await page.evaluate(()=>window.__motionObserved.length),0,'Reduced motion must not animate optional targets');
          assert.equal(await page.evaluate(()=>window.__motionObserved.includes('by-detail-morph')),false,'Reduced motion must not morph');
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
        await page.waitForTimeout(150);
        assert(await page.locator('.by-story-outcome, .editorial-opportunity, .bx-walk-steps > li, .pathfinder-index').evaluateAll(nodes=>nodes.every(n=>n.style.opacity===''&&n.style.transform==='')),'Reduced motion must leave no inline opacity');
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
        const result={
          language,width,reducedMotion,
          initialLcp:initialMetrics.lcp,
          initialCls:initialMetrics.cls,
          scrollCls:metrics.cls,
          interactionMax:metrics.interactionMax,
          jsTransferred:metrics.jsTransferred
        };
        report.push(result);
        console.log('MOTION_LAB',JSON.stringify(result));
        assert.ok(initialMetrics.cls<0.1,`Initial CLS must stay below 0.1, got ${initialMetrics.cls}`);
        assert.ok(metrics.cls<0.1,`Full-page scroll CLS must stay below 0.1, got ${metrics.cls}`);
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
