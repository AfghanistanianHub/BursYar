// Public route and keyboard checks against the built SPA. No live identity, API
// calls, personal files or inference. Screenshots are viewport-sized evidence.
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium,expect} from '@playwright/test';
import {preview} from 'vite';

const output='verification/artifacts/public-route-matrix';
mkdirSync(output,{recursive:true});
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
const report=[];
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const language of ['en','fa','ps'])for(const width of [320,390,768,1024,1280,1440]){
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
   const cases=[['home','','#bx-hero-title'],['find','#/find','#research-search'],['check','#/check','#source-url'],['prepare','#/prepare','#document-upload-form']];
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
     expect(bounds.y).toBeGreaterThanOrEqual(header.height-1);
     expect(bounds.y+bounds.height).toBeLessThan(450);
    }else await expect(page.locator('.v0-card')).not.toContainText('87%');
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    const file=`${name}-${language}-${width}.png`;
    await page.screenshot({path:`${output}/${file}`});
    report.push({name,language,width,file});
   }
   await page.goto(origin+'/?keyboard=1#/find');
   await page.keyboard.press('Tab');
   const skip=page.locator('.site > .skip-link');
   await expect(skip).toBeFocused();
   await expect(skip).toBeInViewport();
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
   expect(errors).toEqual([]);
  }finally{await context.close();}
 }
 console.log(JSON.stringify({event:'public_route_visual_matrix',routes:4,locales:3,widths:6,screenshots:report.length}));
}finally{
 writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));
 await browser?.close();
 await new Promise(resolve=>server.httpServer.close(resolve));
}
