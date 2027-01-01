// Mission 24 responsive + accessibility matrix for the new document flow.
// Tests all required widths (320, 360, 390, 430, 768, 1024, 1280, 1440,
// 1920) in English (LTR), Dari and Pashto (RTL) against the real local API
// with mocked identity only. Synthetic data; no inference.
//   node verification/mission24-widths-browser.mjs
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

const WIDTHS=[320,360,390,430,768,1024,1280,1440,1920];
const LANGUAGES=['en','fa','ps'];
const screenshotDir='docs/mission24/evidence/screenshots/widths';
const reportPath='docs/mission24/evidence/raw/mission24-widths.json';
mkdirSync(screenshotDir,{recursive:true});mkdirSync(join(reportPath,'..'),{recursive:true});
const directory=mkdtempSync(join(tmpdir(),'bursyar-m24-widths-'));
const documents=new DocumentStore(join(directory,'docs.db'));
const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await vite.listen();
const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
const api=createInferenceServer({
 projectId:'demo-bursyar',origin,documents,
 quota:{reserve(){throw Error('Inference forbidden in Mission 24 widths check');}},
 infer:async()=>{throw Error('Inference forbidden in Mission 24 widths check');},
 verify:async token=>({uid:token,aud:'demo-bursyar',iss:'https://securetoken.google.com/demo-bursyar',bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'google.com'}})
});
await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
const apiUrl=`http://127.0.0.1:${api.address().port}`;
const authMock=uid=>`
let current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student'};const listeners=new Set();
export function keepSignedIn(){return false;}export function setKeepSignedIn(){}
export async function signIn(){current={uid:${JSON.stringify(uid)},displayName:'Synthetic Student'};for(const listener of listeners)listener(current);}
export async function signOut(){current=null;for(const listener of listeners)listener(null);}
export async function onAuthChange(callback){listeners.add(callback);setTimeout(()=>callback(current),0);return ()=>listeners.delete(callback);}
export async function getInferenceToken(){if(current)return current.uid;throw Object.assign(Error('Sign in required'),{code:'signInRequired'});}
export async function accountAction(){throw Error();}export async function currentAccount(){return null;}
export async function recheckIdentity(){return null;} export function identityEndsSession(){return false;} export async function getAccountCapability(){return current?{authenticated:true,enrolled:true,enrollment:'enrolled'}:{authenticated:false,enrolled:false,enrollment:'closed_pilot'};}
`;
const line1='Degree: bachelor',line2='GPA: 3.5/4',text=`${line1}\n${line2}`;
const provenance={pageCount:2,selectedPages:[1,2],partial:false,pages:[
 {page:1,method:'text',chars:line1.length,start:0,end:line1.length},
 {page:2,method:'text',chars:line2.length,start:line1.length+1,end:text.length}
]};
const cases=[];
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const language of LANGUAGES){
  for(const width of WIDTHS){
   const uid=`m24-width-${language}-${width}`;
   const doc=documents.upload(uid,{text,mime:'text/plain',consent:true,extractionMethod:'local_pdf_text_or_ocr',pageProvenance:provenance});
   const context=await browser.newContext({viewport:{width,height:width<=430?844:900}});
   await context.addInitScript(value=>{try{localStorage.setItem('bursyar-language',value);}catch{}},language);
   await context.addInitScript(()=>{try{localStorage.setItem('bursyar-document-advanced','open');}catch{}});
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   page.on('console',message=>{if(message.type()==='error'&&!/Failed to load resource/.test(message.text()))errors.push(message.text());});
   await page.route('**/src/auth.js',route=>route.fulfill({contentType:'text/javascript',body:authMock(uid)}));
   await page.route('**/api/**',async route=>{
    const request=route.request();
    const pathname=new URL(request.url()).pathname;
    const headers={authorization:request.headers().authorization??'',origin,'content-type':request.headers()['content-type']??'application/json'};
    const response=await fetch(apiUrl+pathname,{method:request.method(),headers,body:request.postData()??undefined});
    await route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'application/json',body:await response.text()});
   });
   try{
    await page.goto(origin+'/#top');
    await page.waitForSelector('#app .site',{state:'attached',timeout:15000});
    await expect(page.locator('html')).toHaveAttribute('lang',language,{timeout:10000});
    await expect(page.locator('html')).toHaveAttribute('dir',language==='en'?'ltr':'rtl');
    const homeOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    assert.equal(homeOverflow,false,`${language}/${width}: home horizontal overflow`);
    if(await page.locator('#student-dashboard:not([hidden])').count()){
     await page.locator('.dashboard-brand').click();
     await expect(page.locator('.site:not([hidden])')).toBeVisible({timeout:10000});
    }
    await page.evaluate(()=>{location.hash='#top';});
    await page.waitForSelector('.bx-hero',{state:'visible',timeout:10000});
    await page.locator('.bx-hero a[href="#documents-mount"]').click();
    const form=page.locator('#documents > form');
    await expect(form).toBeVisible({timeout:15000});
    await expect(form.locator('button[type=submit]')).toBeEnabled({timeout:20000});
    const pagesInput=page.locator('#document-pages');
    await expect(pagesInput).toBeVisible();
    assert.equal(await pagesInput.evaluate(el=>getComputedStyle(el).direction),'ltr',`${language}/${width}: page input stays LTR`);
    const fieldBox=await pagesInput.boundingBox();
    assert.ok(fieldBox&&fieldBox.x>=-1&&fieldBox.x+fieldBox.width<=width+1,`${language}/${width}: pages input clipped (${JSON.stringify(fieldBox)})`);
    const docsDirection=await page.locator('#documents').evaluate(el=>getComputedStyle(el).direction);
    assert.equal(docsDirection,language==='en'?'ltr':'rtl',`${language}/${width}: documents direction`);
    const docsOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    assert.equal(docsOverflow,false,`${language}/${width}: documents form horizontal overflow`);
    const chooser=page.locator('#documents > fieldset select');
    await expect.poll(async()=>chooser.locator(`option[value="${doc.id}"]`).count(),{timeout:15000}).toBe(1);
    await chooser.selectOption(doc.id);
    await page.locator('#documents [data-action="open-document"]').click();
    await expect(page.locator('#documents .document-source')).toBeVisible({timeout:15000});
    await expect(page.locator('#documents .document-claim')).toHaveCount(2,{timeout:10000});
    const readerOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    assert.equal(readerOverflow,false,`${language}/${width}: document reader horizontal overflow`);
    const axe=await new AxeBuilder({page}).include('#documents').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    assert.deepEqual(axe.violations.map(violation=>`${violation.id}:${violation.nodes.length}`),[],`${language}/${width}: axe violations`);
    await page.locator('#documents .document-claim').first().scrollIntoViewIfNeeded();
    await page.screenshot({path:join(screenshotDir,`${language}-${width}.png`)});
    assert.deepEqual(errors,[]);
    cases.push({language,width,passed:true,homeOverflow,docsOverflow,readerOverflow,axeViolations:0,pagesFieldDirection:'ltr',documentsDirection:docsDirection,claims:2});
    console.log(`PASS ${language} ${width}px — no overflow, axe 0, RTL/LTR ok, page input LTR`);
   }finally{
    await context.close();
   }
  }
 }
 writeFileSync(reportPath,JSON.stringify({mode:'BROWSER_REAL_LOCAL_API_MOCK_IDENTITY_SYNTHETIC_DOCUMENT',passed:true,widths:WIDTHS,languages:LANGUAGES,generatedAt:new Date().toISOString(),cases},null,2));
 console.log('MISSION 24 WIDTHS AND ACCESSIBILITY PASSED');
}catch(error){
 writeFileSync(reportPath,JSON.stringify({mode:'BROWSER_REAL_LOCAL_API_MOCK_IDENTITY_SYNTHETIC_DOCUMENT',passed:false,widths:WIDTHS,languages:LANGUAGES,generatedAt:new Date().toISOString(),cases,error:String(error?.stack??error)},null,2));
 console.error(error);
 process.exitCode=1;
}finally{
 await browser?.close().catch(()=>{});
 await new Promise(resolve=>api.close(resolve));
 documents.close();
 await vite.close();
 rmSync(directory,{recursive:true,force:true});
}
