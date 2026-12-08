// Accessibility gate for the scroll-driven narrative.
//
// The landing page animates whole sections with native view timelines. A static
// axe run only ever sees one scroll position, which is how a 0.55 entrance fade
// shipped twice: the text was readable after the animation finished and unreadable
// while it was still entering. This gate sweeps the page in viewport steps and
// measures contrast at every position, in all three languages, at phone and
// desktop width, and proves the narrative animations still run.
//
// Usage: npm run build && node verification/animation-accessibility.mjs
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
import {preview} from 'vite';

const require=createRequire(import.meta.url);
const axePath=require.resolve('axe-core/axe.min.js');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:false}});
const base=`http://127.0.0.1:${server.httpServer.address().port}`;
const failures=[];
const check=(ok,message)=>{if(!ok)failures.push(message);return ok;};

const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 for(const language of ['en','fa','ps']){
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   const context=await browser.newContext({viewport});
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
   await page.addInitScript(lang=>localStorage.setItem('bursyar-language',lang),language);
   await page.goto(base+'/',{waitUntil:'networkidle'});
   await page.addScriptTag({path:axePath});
   const label=`${language} ${viewport.width}px`;

   // The narrative must still animate: a contrast fix that silently removed
   // the motion would pass every axe run and lose the design. The hero picture
   // plays once on arrival; the walkthrough's stage rule is tied to scroll.
   const narrative=await page.evaluate(()=>{
    const paper=document.querySelector('.bx-hero .by-story-paper');
    const particle=document.querySelector('.bx-hero .by-story-particle');
    const card=document.querySelector('.bx-hero .by-story-evidence');
    const route=document.querySelector('.bx-hero .by-story-route');
    const rule=document.querySelector('.bx-walk-steps');
    const read=(el,pseudo)=>el?{timeline:getComputedStyle(el,pseudo).animationTimeline,name:getComputedStyle(el,pseudo).animationName}:null;
    return {paper:read(paper),particle:read(particle),card:read(card),rule:read(rule,'::before'),
     onLane:particle?getComputedStyle(particle).offsetPath!=='none':false,
     // On phones the connector is not drawn, so its fragments are not either.
     particleRendered:particle?(()=>{const r=particle.getBoundingClientRect();return getComputedStyle(route).display!=='none'&&r.width>0&&r.height>0;})():false,
     routeDisplay:route?getComputedStyle(route).display:null,
     routeTransform:route?getComputedStyle(route).transform:null};
   });
   check(narrative.paper?.name==='by-story-paper-arrive',`${label}: hero transcript lost its arrival motion (${JSON.stringify(narrative.paper)})`);
   check(narrative.card?.name==='by-story-guidance-arrive',`${label}: hero outcome cards lost their arrival motion (${JSON.stringify(narrative.card)})`);
   check(narrative.particle?.name==='by-story-particle-travel',`${label}: document particles lost their travel (${JSON.stringify(narrative.particle)})`);
   check(narrative.onLane,`${label}: document particles are not placed on an evidence lane`);
   if(viewport.width>=860)check(narrative.rule?.timeline==='view()',`${label}: walkthrough stage rule is not tied to scroll (${JSON.stringify(narrative.rule)})`);
   // The connector has to point from the document to the outcome cards. In RTL the
   // paper and cards swap sides while the SVG geometry does not, so it must mirror.
   const mirrored=/^matrix\(-1,\s*0,\s*0,\s*1/.test(narrative.routeTransform??'');
   if(narrative.routeDisplay!=='none')check(language==='en'?!mirrored:mirrored,`${label}: story connector is not mirrored for the reading direction (${narrative.routeTransform})`);
   if(narrative.routeDisplay!=='none')check(narrative.particleRendered,`${label}: document particles are not rendered beside the desktop diagram`);

   // PathFinder: the chapter numeral must stand alone (an older workspace icon
   // chip painted a second glyph beside it), the guidance panel must size to its
   // own content instead of stretching to the intro, and the five-stop connector
   // must survive the editorial override of the old timeline.
   const pathfinder=await page.evaluate(()=>{
    const note=document.querySelector('.pathfinder-live #next-steps h2');
    const live=document.querySelector('.pathfinder-live');
    const empty=document.querySelector('.pathfinder-live .empty-note');
    const stop=document.querySelector('.pathfinder-timeline');
    const before=note?getComputedStyle(note,'::before'):null;
    return {
     heading:!!document.querySelector('#pathfinder-dashboard-title'),
     headingGlyph:before?before.display:null,
     emptyGlyph:empty?getComputedStyle(empty,'::before').display:null,
     connector:stop?getComputedStyle(stop,'::before').backgroundImage:null,
     // The guidance block used to reserve 150px even when empty, which is what
     // pushed the message into the middle of a tall void.
     reserved:empty?.parentElement?getComputedStyle(empty.parentElement).minHeight:null
    };
   });
   check(pathfinder.heading&&pathfinder.headingGlyph==='none',`${label}: PathFinder heading regained a decorative icon block (${JSON.stringify(pathfinder.headingGlyph)})`);
   check(pathfinder.emptyGlyph!=='block',`${label}: PathFinder empty state regained a decorative glyph`);
   check(/linear-gradient/.test(pathfinder.connector??''),`${label}: PathFinder lost its five-stop connector`);
   check(pathfinder.reserved==='0px',`${label}: PathFinder guidance block reserves empty height (${pathfinder.reserved})`);

   // Contrast: the homepage, then the tools view that replaces it on a task route.
   for(const view of ['#top','#tools']){
   await page.evaluate(hash=>{location.hash=hash;},view);
   await page.waitForTimeout(300);
   const height=await page.evaluate(()=>document.documentElement.scrollHeight);
   const step=Math.max(200,Math.round(viewport.height*0.75));
   const positions=[];
   for(let y=0;y<height;y+=step)positions.push(y);
   positions.push(Math.max(0,height-viewport.height));
   const seen=new Set();
   for(const y of positions){
    await page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),y);
    await page.waitForTimeout(120);
    const result=await page.evaluate(async()=>await axe.run(document,{runOnly:{type:'rule',values:['color-contrast']}}));
    for(const violation of result.violations){
     for(const node of violation.nodes){
      const key=node.target.join(' ');
      if(seen.has(key))continue;
      seen.add(key);
      failures.push(`${label} ${view} @${y}px ${key}: ${(node.failureSummary??'').split('\n').slice(1,2).join(' ').trim()}`);
     }
    }
   }
   }
   await page.evaluate(()=>{location.hash='#top';});
   // The stage rule must draw with scroll: a fixed scale would mean the view
   // timeline stopped driving it. Wide screens only, where the rule is drawn.
   if(viewport.width>=860){
    const motion=await page.evaluate(async()=>{
     const steps=document.querySelector('.bx-walk-steps');
     const top=steps.getBoundingClientRect().top+scrollY;
     const settle=async y=>{window.scrollTo({top:y,behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));};
     const sample=async y=>{await settle(y);return getComputedStyle(steps,'::before').transform;};
     return {entering:await sample(Math.max(0,top-innerHeight+40)),centred:await sample(Math.max(0,top-innerHeight/3))};
    });
    check(motion.entering!==motion.centred,`${label}: the walkthrough rule no longer draws with scroll (${JSON.stringify(motion)})`);
   }

   // Reduced motion must show the same content with no animation at all.
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForTimeout(100);
   const reduced=await page.evaluate(()=>{
    const animated=[...document.querySelectorAll('#top *')].filter(el=>getComputedStyle(el).animationName!=='none');
    const paper=document.querySelector('.by-story-paper');
    return {animated:animated.length,opacity:paper?getComputedStyle(paper).opacity:null};
   });
   check(reduced.animated===0,`${label}: ${reduced.animated} elements still animate under prefers-reduced-motion`);
   check(reduced.opacity==='1',`${label}: reduced-motion story paper is not fully opaque (${reduced.opacity})`);

   check(errors.length===0,`${label}: console errors ${JSON.stringify(errors.slice(0,3))}`);
   await context.close();
  }
 }
}finally{
 await browser.close();
 await server.close();
}

if(failures.length){
 console.error(JSON.stringify({event:'animation_accessibility',passed:false,failures:failures.slice(0,20)},null,2));
 process.exit(1);
}
console.log(JSON.stringify({event:'animation_accessibility',passed:true,cases:6}));
