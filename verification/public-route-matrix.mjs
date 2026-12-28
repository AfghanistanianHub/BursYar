// Public route, WCAG 2.2 AA, touch-target and keyboard checks against the built
// SPA. No live identity, API calls, personal files or inference. Screenshots are
// viewport-sized evidence; automated axe checks are not assistive-technology tests.
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {preview} from 'vite';

const output='verification/artifacts/public-route-matrix';
mkdirSync(output,{recursive:true});
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
const report=[];
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const language of ['en','fa','ps'])for(const width of [320,360,390,430,768,1024,1280,1440,1920]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await context.addInitScript(value=>localStorage.setItem('bursyar-language',value),language);
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/health'||url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{}});
    return route.continue();
   });
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const cases=[['home','','#bx-hero-title'],['find','#/find','#research-search'],['check','#/check','#source-url'],['prepare','#/prepare','.document-signed-out-note']];
   const labelled={find:'#research-search',check:'#source-url',prepare:'#document-upload-form input[type=file]'};
   const status={find:'#research-explorer [role=status]',check:'#source-status',prepare:'#documents [role=status]'};
   for(const [name,hash,ready] of cases){
    await page.goto(`${origin}/?view=${name}${hash}`);
    await expect(page.locator('html')).toHaveAttribute('lang',language);
    await expect(page.locator('html')).toHaveAttribute('dir',language==='en'?'ltr':'rtl');
    await expect(page.locator(ready)).toBeVisible();
    const heading=page.getByRole('heading',{level:1});
    await expect(heading).toHaveCount(1);
    if(name!=='home'){
     await expect(heading).toHaveAttribute('id','bx-workbench-title');
     const title=await heading.textContent();
     expect((await page.title()).startsWith(title+' · ')).toBe(true);
     const bounds=await heading.boundingBox();
     const header=await page.locator('.site .header').boundingBox();
     expect(bounds.y,`${name}/${language}/${width} heading top above header`).toBeGreaterThanOrEqual(header.height-1);
     expect(bounds.y+bounds.height).toBeLessThan(450);
     const back=await page.locator('#tools .bx-tools-back').boundingBox();
     expect(back.y,`${name}/${language}/${width} back-link clipping`).toBeGreaterThanOrEqual(header.height-1);
     if(name==='find'){
      await page.evaluate(()=>document.fonts.ready);
      const cols=await page.locator('#research-explorer .research-filters').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
      if(width<640)expect(cols,`find/${language}/${width} single-column filters below 640px`).toBe(1);
      if(width>=1024)expect(cols,`find/${language}/${width} three filter columns on desktop`).toBe(3);
      // M20-06: rendered check that every selected filter label fits inside its select.
      const labels=await page.locator('#research-explorer .research-filters select').evaluateAll(selects=>selects.map(sel=>{
       const cs=getComputedStyle(sel),value=sel.selectedOptions[0]?.textContent??'';
       const ctx=document.createElement('canvas').getContext('2d');ctx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
       return {id:sel.id,value,needed:ctx.measureText(value).width,available:sel.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)};
      }));
      for(const label of labels)expect(label.needed,`find/${language}/${width} ${label.id} selected label "${label.value}" must be fully readable (${label.needed.toFixed(1)}px in ${label.available.toFixed(1)}px)`).toBeLessThanOrEqual(label.available+0.5);
     }
     if(name==='check'){
      const order=await page.locator('#analyze-form').evaluate(el=>({entryBeforeConsent:!!(el.querySelector('#source-entry').compareDocumentPosition(el.querySelector('.ai-consent'))&Node.DOCUMENT_POSITION_FOLLOWING),consentBeforeSubmit:!!(el.querySelector('.ai-consent').compareDocumentPosition(el.querySelector('#analysis-consent'))&Node.DOCUMENT_POSITION_FOLLOWING),shadow:getComputedStyle(el).boxShadow}));
      expect(order.entryBeforeConsent&&order.consentBeforeSubmit).toBe(true);
      expect(order.shadow).toBe('none');
      expect(await page.locator('.ai-consent :is(input,select,button)').evaluateAll(controls=>controls.every(control=>control.form===null))).toBe(true);
      if(width<=900)expect(await page.locator('.v0-analysis-aside').evaluate(el=>el.getBoundingClientRect().top>=el.parentElement.querySelector('.v0-assessment-main').getBoundingClientRect().bottom-1)).toBe(true);
     }
    }else await expect(page.locator('.v0-card')).not.toContainText('87%');
    if(labelled[name])expect(await page.locator(labelled[name]).evaluate(el=>el.labels?.length??0),`${name}/${language}/label`).toBeGreaterThan(0);
    if(status[name])await expect(page.locator(status[name]).first()).toBeAttached();
    if(language!=='en'&&name==='check'){
     await expect(page.locator('#source-url')).toHaveAttribute('dir','ltr');
     expect(await page.locator('#source-url').evaluate(el=>getComputedStyle(el).textAlign),`check/${language}/${width} LTR URL field alignment`).toBe('left');
    }
    await page.evaluate(()=>document.fonts.ready);
    if(name==='home'){
     // M20-06: rendered Dari and Pashto headings wrap into natural two-line phrases.
     if(language!=='en'){
      const headings=await page.evaluate(()=>{
       const firstLine=s=>{const h=document.querySelector(s);if(!h)return null;const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let top=null,words=[];const range=document.createRange();let node;while((node=walker.nextNode())){for(const match of node.data.matchAll(/\S+/g)){range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);const rect=range.getClientRects()[0];if(!rect)continue;if(top===null)top=rect.top;if(Math.abs(rect.top-top)<4)words.push(match[0]);}}return words.join(' ');};
       const h=document.querySelector('#approved-documents-heading'),style=h&&getComputedStyle(h);
       return {documents:firstLine('#approved-documents-heading'),closing:firstLine('#v0-closing-heading'),lines:h&&style?Math.round(h.getBoundingClientRect().height/parseFloat(style.lineHeight)):0};
      });
      const expected=language==='fa'?'با آنچه دارید':'له هغه څه پیل کړئ';
      expect(headings.documents,`home/${language}/${width} documents heading natural wrap`).toBe(expected);
      expect(headings.closing,`home/${language}/${width} closing heading natural wrap`).toBe(expected);
      expect(headings.lines,`home/${language}/${width} documents heading line count`).toBeGreaterThanOrEqual(2);
     }
     // Exercise normal motion as well as reduced motion: the old animation
     // rule added 150vh scroll tracks, invisible to reduced-motion-only tests.
     await page.emulateMedia({reducedMotion:'no-preference'});
     const story=await page.locator('.v0-approved-story').evaluate(el=>{
      const scenes=[...el.querySelectorAll('[data-story-scene]')];
      const evidence=el.querySelector('.v0-evidence-flow');
      return {scenes:scenes.map(scene=>({id:scene.id,min:getComputedStyle(scene).minHeight,innerPosition:getComputedStyle(scene.querySelector('.v0-story-inner')).position})),evidenceWidth:evidence.clientWidth,availableWidth:evidence.parentElement.clientWidth,captionSize:parseFloat(getComputedStyle(evidence.querySelector('small')).fontSize),chapterSize:parseFloat(getComputedStyle(el.querySelector('.v0-story-chapters a')).fontSize)};
     });
     expect(story.scenes).toHaveLength(6);
     for(const scene of story.scenes){
      expect(parseFloat(scene.min)||0,`home/${language}/${width}/${scene.id} artificial scroll height`).toBeLessThan(900);
      expect(scene.innerPosition).not.toBe('sticky');
     }
     expect(story.evidenceWidth).toBeGreaterThanOrEqual(Math.min(story.availableWidth,850)-2);
     expect(story.captionSize).toBeGreaterThanOrEqual(language==='ps'?15:13);
     expect(story.chapterSize).toBeGreaterThanOrEqual(language==='ps'?15:13);
     await page.emulateMedia({reducedMotion:'reduce'});
     if(width===390||width===1440){
      await page.locator('[data-story-target=evidence]').click();
      await expect.poll(()=>page.locator('#evidence').evaluate(el=>Math.round(el.getBoundingClientRect().top-document.querySelector('.v0-story-thread').getBoundingClientRect().bottom)),{message:`home/${language}/${width} evidence anchor alignment`}).toBeLessThanOrEqual(55);
      expect(await page.locator('#evidence h2').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.v0-story-thread').getBoundingClientRect().bottom)).toBe(true);
      for(const chapter of ['#evidence','#evidence-support']){
       await page.locator(chapter).screenshot({path:`${output}/home-${language}-${width}-${chapter.slice(1)}.png`});
      }
      await page.goto(`${origin}/?view=home`);
      await expect(page.locator('#bx-hero-title')).toBeVisible();
     }
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`${name}/${language}/${width} reflow`).toBeLessThanOrEqual(1);
    const motion=await page.evaluate(()=>({reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,scroll:getComputedStyle(document.documentElement).scrollBehavior}));
    expect(motion.reduce).toBe(true);
    expect(motion.scroll).toBe('auto');
    const small=await page.evaluate(()=>[...document.querySelectorAll('button,select,summary,input[type=checkbox],input[type=radio]')]
     .filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&!el.matches(':disabled');})
     .map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className.slice(0,60):'',w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10};})
     .filter(item=>item.w<23.5||item.h<23.5));
    expect(small,`${name}/${language}/${width} targets below 24px`).toEqual([]);
    const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),`${name}/${language}/${width} axe`).toEqual([]);
    const file=`${name}-${language}-${width}.png`;
    await page.screenshot({path:`${output}/${file}`});
    report.push({name,language,width,file,axeViolations:axe.violations.length});
   }
   // M20-06: rendered manual-profile navigation, focus and Back behaviour.
   await page.goto(`${origin}/?view=prepare#/prepare`);
   await expect(page.locator('.document-signed-out-note')).toBeVisible();
   await expect(page.locator('#document-upload-form')).toBeHidden();
   const quickAlt=page.locator('.document-quick-alt a');
   await expect(quickAlt).toBeVisible();
   await quickAlt.click();
   await expect.poll(()=>page.evaluate(()=>location.hash),{message:`prepare/${language}/${width} quick-profile hash`}).toBe('#profile-mount');
   await expect(page.locator('#profile-mount')).toBeVisible();
   await expect.poll(()=>page.evaluate(()=>document.activeElement?.id),{message:`prepare/${language}/${width} profile focus`}).toBe('profile-mount');
   expect(await page.evaluate(()=>document.documentElement.dataset.view),`prepare/${language}/${width} stays in tools`).toBe('tools');
   await page.goBack();
   await expect.poll(()=>page.evaluate(()=>location.hash),{message:`prepare/${language}/${width} Back returns to prepare`}).toBe('#/prepare');
   await expect(page.locator('.document-signed-out-note')).toBeVisible();
   await expect(page.locator('#document-upload-form')).toBeHidden();
   expect(await page.evaluate(()=>document.documentElement.dataset.view),`prepare/${language}/${width} Back stays in tools`).toBe('tools');
   await page.goto(origin+'/?keyboard=1#/find');
   await page.keyboard.press('Tab');
   const skip=page.locator('.site > .skip-link');
   await expect(skip).toBeFocused();
   await expect(skip).toBeInViewport();
   const focus=await skip.evaluate(el=>{const style=getComputedStyle(el),rect=el.getBoundingClientRect();return {outline:style.outlineStyle,width:parseFloat(style.outlineWidth),top:rect.top};});
   expect(focus.outline).not.toBe('none');
   expect(focus.width).toBeGreaterThanOrEqual(2);
   expect(focus.top).toBeGreaterThanOrEqual(0);
   await page.keyboard.press('Enter');
   await expect(page.locator('#bx-workbench-title')).toBeFocused();
   await expect(page).toHaveURL(/#\/find$/);
   const menu=page.locator('.bx-menu');
   const summary=menu.locator('summary');
   if(await summary.isVisible()){
    await summary.focus();
    await page.keyboard.press('Enter');
    const nav=menu.locator('nav');
    await expect(nav).toBeVisible();
    const bounds=await nav.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
    await page.keyboard.press('Tab');
    await expect(nav.locator('a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(summary).toBeFocused();
   }
   if(width===390){
    await page.goto(origin+'/');
    await expect(page.locator('#bx-hero-title')).toBeVisible();
    const account=page.locator('.site details.account');
    await account.locator('> summary').click();
    const dialog=account.locator('.account-dialog');
    await expect(dialog).toBeVisible();
    const dialogState=await dialog.evaluate(el=>({modal:el.matches(':modal'),inside:el===document.activeElement||el.contains(document.activeElement),active:document.activeElement?.tagName}));
    expect(dialogState.modal,`${language}/account dialog modal`).toBe(true);
    let focusState;
    for(let attempt=0;attempt<50;attempt++){
     focusState=await dialog.evaluate(el=>{const active=document.activeElement;return {inside:el===active||el.contains(active),open:el.open,accountOpen:el.closest('details')?.open,activeTag:active?.tagName,activeId:active?.id,activeClass:typeof active?.className==='string'?active.className.slice(0,80):''};});
     if(focusState.inside)break;
     await page.waitForTimeout(100);
    }
    expect(focusState.inside,`${language}/account focus inside ${JSON.stringify(focusState)}`).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(account.locator('> summary')).toBeFocused();
   }
   expect(errors).toEqual([]);
  }finally{await context.close();}
 }
 // M20-06: 200% root text at 1024px and 1440px must not overflow horizontally.
 for(const language of ['en','fa','ps'])for(const width of [1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await context.addInitScript(value=>localStorage.setItem('bursyar-language',value),language);
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/health'||url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{}});
    return route.continue();
   });
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(`${origin}/?view=home`);
   await expect(page.locator('#bx-hero-title')).toBeVisible();
   await page.evaluate(()=>document.fonts.ready);
   await page.addStyleTag({content:'html{font-size:200% !important}'});
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),{message:`home-zoom200/${language}/${width} reflow at 200% text`}).toBeLessThanOrEqual(1);
   await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
   expect(errors,`home-zoom200/${language}/${width} page errors`).toEqual([]);
   report.push({name:'home-zoom200',language,width,axeViolations:null});
  }finally{await context.close();}
 }
 console.log(JSON.stringify({event:'public_route_visual_matrix',routes:4,locales:3,widths:9,zoom200:'1024/1440',screenshots:report.filter(row=>row.file).length,wcag:'2.2 AA automated axe; keyboard, labels, targets, reflow, reduced motion, heading wrapping, filter labels, manual-profile Back and dialog focus checked; no assistive technology test'}));
}finally{
 writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));
 await browser?.close();
 await new Promise(resolve=>server.httpServer.close(resolve));
}
