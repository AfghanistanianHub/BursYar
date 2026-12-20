// Mission 20 independent probe: same offline harness for baseline and candidate dists.
// Usage: node m20-probe.mjs <distDir> <label> <shotDir>
import http from 'node:http';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {extname,join} from 'node:path';
import {chromium} from 'playwright';import AxeBuilder from '@axe-core/playwright';
const [dist,label,shotDir]=process.argv.slice(2);await mkdir(shotDir,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.png':'image/png','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.startsWith('/api/')||p==='/health'){res.writeHead(503,{'content-type':'application/json'});return res.end('{}');}
 const file=join(dist,p==='/'?'index.html':p);try{const b=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(200,{'content-type':'text/html'});res.end(await readFile(join(dist,'index.html')));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch();const out={label,cases:[]};
const widths=[320,360,390,430,768,1024,1280,1440,1920];
async function ctx(language,width,extra={}){const c=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',...extra});await c.addInitScript(l=>localStorage.setItem('bursyar-language',l),language);return c;}
for(const language of ['en','fa','ps'])for(const width of widths){
 const c=await ctx(language,width);const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));const row={language,width};
 // HOME
 await page.goto(`${origin}/?view=home`);await page.locator('#bx-hero-title').waitFor({state:'visible',timeout:15000});await page.waitForTimeout(250);
 Object.assign(row,await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y+scrollY),w:Math.round(b.width),h:Math.round(b.height)}};
  const lines=s=>{const h=document.querySelector(s);if(!h)return null;const lh=parseFloat(getComputedStyle(h).lineHeight)||1;return Math.round(h.getBoundingClientRect().height/lh)};
  const firstLineWords=s=>{const h=document.querySelector(s);if(!h)return null;const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let top=null,words=[];const range=document.createRange();let n;while(n=walker.nextNode()){for(const m of n.data.matchAll(/\S+/g)){range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);const rr=range.getClientRects()[0];if(!rr)continue;if(top===null)top=rr.top;if(Math.abs(rr.top-top)<4)words.push(m[0]);}}return words.join(' ')};
  return {homeOverflow:document.documentElement.scrollWidth>innerWidth+1,homeHeight:document.documentElement.scrollHeight,header:r('.site .header'),heroVisual:r('.site .v0-story-visual'),docHeadingLine1:firstLineWords('#approved-documents-heading'),closingHeadingLine1:firstLineWords('#v0-closing-heading'),docHeadingText:document.querySelector('#approved-documents-heading')?.textContent,floatA:r('.site .v0-float-a'),floatC:r('.site .v0-float-c'),card:r('.site .v0-card'),h1:[...document.querySelectorAll('h1')].filter(h=>h.checkVisibility()).length,dir:document.documentElement.dir}}));
 if([320,390,768,1024,1440,1920].includes(width)){await page.screenshot({path:`${shotDir}/${label}-home-${language}-${width}.png`});}
 if([390,1440].includes(width)){await page.locator('#approved-documents-heading').scrollIntoViewIfNeeded();await page.screenshot({path:`${shotDir}/${label}-home-docs-heading-${language}-${width}.png`});}
 // FIND
 await page.goto(`${origin}/?view=find#/find`);await page.locator('#research-search').waitFor({state:'visible',timeout:15000});await page.waitForTimeout(250);
 const drawer=page.locator('#research-filter-drawer');if(await drawer.count()&&!(await drawer.evaluate(d=>d.open)))await drawer.locator('summary').click();
 await page.waitForTimeout(150);
 Object.assign(row,await page.evaluate(()=>{const s=document.querySelector('#research-country');const cs=s&&getComputedStyle(s);const cols=getComputedStyle(document.querySelector('#research-explorer .research-filters')).gridTemplateColumns.split(' ').length;
  const opt=s?.selectedOptions?.[0]?.textContent;const ctx=document.createElement('canvas').getContext('2d');if(cs)ctx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const textW=opt?ctx.measureText(opt).width:0;const avail=s?s.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight):0;
  const selects=[...document.querySelectorAll('#research-explorer .research-filters select')].map(x=>{const c=getComputedStyle(x);const t=x.selectedOptions[0]?.textContent??'';ctx.font=`${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;return {id:x.id,w:x.clientWidth,truncated:ctx.measureText(t).width>x.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)+1}});
  const card=document.querySelector('#research-explorer .research-card');const cr=card?.getBoundingClientRect();
  return {findOverflow:document.documentElement.scrollWidth>innerWidth+1,filterCols:cols,countryW:s?.clientWidth,countryTruncated:textW>avail+1,selectsTruncated:selects.filter(x=>x.truncated).map(x=>x.id).join(','),firstCardTopWithDrawer:cr?Math.round(cr.top+scrollY):null}}));
 if([320,390,768,1440].includes(width))await page.screenshot({path:`${shotDir}/${label}-find-filters-${language}-${width}.png`});
 if([390,1440].includes(width)){const card=page.locator('#research-explorer .research-card').first();await card.scrollIntoViewIfNeeded();await card.screenshot({path:`${shotDir}/${label}-card-${language}-${width}.png`});}
 const axeFind=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();row.findAxe=axeFind.violations.map(v=>`${v.id}:${v.nodes.length}`).join(',')||'0';
 // CHECK
 await page.goto(`${origin}/?view=check#/check`);await page.locator('#source-url').waitFor({state:'visible',timeout:15000});await page.waitForTimeout(400);
 await page.fill('#source-url','https://www.chevening.org/scholarships/');
 Object.assign(row,await page.evaluate(()=>{const u=document.querySelector('#source-url');const cs=getComputedStyle(u);const ai=document.querySelector('.ai-consent');const note=ai?.children?.[1];return {urlAlign:cs.textAlign,urlDir:cs.direction,aiState:ai?.getAttribute('data-state')??null,aiHidden:ai?.hidden??null,aiTitle:ai?.querySelector('h3')?.textContent??null,aiNoteVisible:note?!note.hidden&&note.checkVisibility():null,aiBody:ai?.textContent?.slice(0,300)??null,checkOverflow:document.documentElement.scrollWidth>innerWidth+1}}));
 if([320,390,1440].includes(width))await page.screenshot({path:`${shotDir}/${label}-check-${language}-${width}.png`,fullPage:width<=390});
 const axeCheck=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();row.checkAxe=axeCheck.violations.map(v=>`${v.id}:${v.nodes.length}`).join(',')||'0';
 // PREPARE
 await page.goto(`${origin}/?view=prepare#/prepare`);await page.locator('#document-upload-form').waitFor({state:'attached',timeout:15000});await page.waitForTimeout(400);
 Object.assign(row,await page.evaluate(()=>{const y=s=>{const e=document.querySelector(s);if(!e||!e.checkVisibility())return null;return Math.round(e.getBoundingClientRect().top+scrollY)};return {formY:y('#document-upload-form'),fileY:y('#document-upload-form input[type=file]'),quickAltY:y('.document-quick-alt a'),noDocSkipY:y('.bx-nodoc-skip a'),privacyY:y('#documents .document-privacy-note')??y('#documents > p:nth-of-type(2)'),consentY:y('#document-consent'),prepareOverflow:document.documentElement.scrollWidth>innerWidth+1}}));
 if([320,390,1440].includes(width))await page.screenshot({path:`${shotDir}/${label}-prepare-${language}-${width}.png`,fullPage:width<=390});
 const axePrep=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();row.prepareAxe=axePrep.violations.map(v=>`${v.id}:${v.nodes.length}`).join(',')||'0';
 // quick-alt navigation behaviour
 const qa=page.locator('.document-quick-alt a');
 if(await qa.count()&&await qa.isVisible()){await qa.click();await page.waitForTimeout(500);row.quickAlt=await page.evaluate(()=>({hash:location.hash,view:document.documentElement.dataset.view,profileVisible:!!document.querySelector('#profile-mount')?.checkVisibility(),profileTop:Math.round(document.querySelector('#profile-mount')?.getBoundingClientRect().top??-1),focus:document.activeElement?.id||document.activeElement?.tagName}));
  await page.goBack();await page.waitForTimeout(400);row.quickAltBack=await page.evaluate(()=>({hash:location.hash,view:document.documentElement.dataset.view}));}
 row.pageErrors=errors.length;out.cases.push(row);await c.close();
}
// 200% text zoom header overflow at 1024/1440 + nav/account at 320/390
for(const language of ['en','fa','ps'])for(const width of [1024,1440]){const c=await ctx(language,width);const page=await c.newPage();await page.goto(`${origin}/?view=home`);await page.locator('#bx-hero-title').waitFor();await page.addStyleTag({content:'html{font-size:200% !important}'});await page.waitForTimeout(300);
 out.cases.push({zoom200:true,language,width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)});await page.screenshot({path:`${shotDir}/${label}-zoom200-${language}-${width}.png`});await c.close();}
for(const language of ['en','fa','ps'])for(const width of [320,390]){const c=await ctx(language,width);const page=await c.newPage();await page.goto(`${origin}/?view=home`);await page.locator('#bx-hero-title').waitFor();
 const sum=page.locator('.site .bx-menu > summary');let nav=null;if(await sum.isVisible()){await sum.click();await page.waitForTimeout(250);nav=await page.evaluate(()=>{const p=document.querySelector('.site .bx-menu-panel');const b=p?.getBoundingClientRect();return b?{left:Math.round(b.left),right:Math.round(innerWidth-b.right),w:Math.round(b.width)}:null});await page.screenshot({path:`${shotDir}/${label}-nav-${language}-${width}.png`});await page.keyboard.press('Escape');}
 out.cases.push({nav:true,language,width,nav});await c.close();}
await browser.close();server.close();await writeFile(`${shotDir}/${label}-probe.json`,JSON.stringify(out,null,1));console.log(`${label}: ${out.cases.length} rows`);
