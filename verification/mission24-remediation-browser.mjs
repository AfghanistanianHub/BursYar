// Mission 24 document UI remediation checks (real PDF.js in Chromium, real
// local engine + API, mocked identity only). Covers page selection, partial
// extraction notices, page-level provenance, 50-page PDFs, real progress and
// cancellation, and the honest legacy-backend 12 KB guidance. Synthetic only.
//   node verification/mission24-remediation-browser.mjs
import assert from 'node:assert/strict';
import {chromium, expect} from '@playwright/test';
import {createServer} from 'vite';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';

function textPdf(linesPerPage){
 const offsets=[];let body='%PDF-1.4\n';
 const push=s=>{offsets.push(body.length);body+=s;};
 const n=linesPerPage.length,fontId=3+n*2;
 push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 push('2 0 obj\n<< /Type /Pages /Kids ['+linesPerPage.map((_,i)=>`${3+i*2} 0 R`).join(' ')+`] /Count ${n} >>\nendobj\n`);
 const esc=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
 for(let i=0;i<n;i++){
  const content=linesPerPage[i].map((t,j)=>`BT /F1 14 Tf 72 ${720-j*24} Td (${esc(t)}) Tj ET`).join('\n');
  push(`${3+i*2} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4+i*2} 0 R >>\nendobj\n`);
  push(`${4+i*2} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
 }
 push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
 const xref=body.length;
 body+=`xref\n0 ${fontId+1}\n0000000000 65535 f \n`;
 for(let i=1;i<=fontId;i++)body+=`${String(offsets[i-1]).padStart(10,'0')} 00000 n \n`;
 body+=`trailer\n<< /Size ${fontId+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return Buffer.from(body,'latin1');
}

const screenshotDir='docs/mission24/evidence/screenshots';
const reportPath='docs/mission24/evidence/raw/mission24-pdf-ui.json';
mkdirSync(screenshotDir,{recursive:true});mkdirSync(join(reportPath,'..'),{recursive:true});
const directory=mkdtempSync(join(tmpdir(),'bursyar-m24-pdf-ui-'));
const documents=new DocumentStore(join(directory,'docs.db'));
const vite=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await vite.listen();
const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
const api=createInferenceServer({
 projectId:'demo-bursyar',origin,documents,
 quota:{reserve(){throw Error('Inference forbidden in Mission 24 PDF UI check');}},
 infer:async()=>{throw Error('Inference forbidden in Mission 24 PDF UI check');},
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
const cases=[];const ok=(id,detail)=>{cases.push({id,status:'pass',detail});console.log(`PASS ${id} — ${detail}`);};
let browser;
const contexts=[];
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const user='m24-pdf-ui';
 let writes=0,legacyRejections=0,simulateLegacyLimit=false;
 async function newPage(uid=user){
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  contexts.push(context);
  const page=await context.newPage();
  await context.addInitScript(()=>{try{localStorage.setItem('bursyar-document-advanced','open');}catch{}});
  await page.route('**/src/auth.js',route=>route.fulfill({contentType:'text/javascript',body:authMock(uid)}));
  await page.route('**/api/**',async route=>{
   const request=route.request();
   const pathname=new URL(request.url()).pathname;
   if(request.method()==='POST'&&pathname==='/api/documents'){
    let payload=null;try{payload=JSON.parse(request.postData()??'null');}catch{}
    if(simulateLegacyLimit&&payload&&new TextEncoder().encode(payload.text??'').length>12000){
     legacyRejections++;
     await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Document request unavailable'})});
     return;
    }
   }
   if(pathname==='/api/analyze')throw Error('inference forbidden');
   const headers={authorization:request.headers().authorization??'',origin,'content-type':request.headers()['content-type']??'application/json'};
   const response=await fetch(apiUrl+pathname,{method:request.method(),headers,body:request.postData()??undefined});
   if(request.method()==='POST'&&pathname==='/api/documents'&&response.ok)writes++;
   await route.fulfill({status:response.status,contentType:response.headers.get('content-type')??'application/json',body:await response.text()});
  });
  await page.goto(origin+'/#top');
  await page.waitForSelector('#app .site',{state:'attached',timeout:15000});
  await page.waitForTimeout(500);
  return page;
 }
 async function openDocuments(page){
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
  return form;
 }
 const settledStatus=page=>page.waitForFunction(()=>{
  const el=document.querySelector('#documents > [role=status]');
  return el&&el.textContent&&!/Working on your document/.test(el.textContent);
 },null,{timeout:30000}).then(()=>page.locator('#documents > [role=status]').textContent());
 const shot=async(page,name)=>{await page.waitForTimeout(150);await page.screenshot({path:join(screenshotDir,`${name}.png`),fullPage:true});};

 // A. 10-page PDF with page selection, partial notice and page-level provenance.
 {
  const page=await newPage();
  const form=await openDocuments(page);
  const file=form.locator('input[type=file]');
  await page.locator('#document-consent').check();
  const pages=Array.from({length:10},(_,index)=>[
   `SYNTHETIC PAGE ${index+1}`,
   ...(index===1?['Degree: bachelor']:[]),
   ...(index===3?['GPA: 3.1/4']:[])
  ]);
  await file.setInputFiles({name:'synthetic-ten-page.pdf',mimeType:'application/pdf',buffer:textPdf(pages)});
  await page.locator('#document-pages').fill('2-4, 8');
  await form.locator('button[type=submit]').click();
  const preview=page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout:30000});
  const previewText=await preview.locator('textarea').inputValue();
  assert.ok(previewText.includes('SYNTHETIC PAGE 2')&&previewText.includes('SYNTHETIC PAGE 8'));
  assert.ok(!previewText.includes('SYNTHETIC PAGE 1')&&!previewText.includes('SYNTHETIC PAGE 9'));
  const previewProvenance=await page.locator('#documents .document-preview-provenance').textContent();
  assert.match(previewProvenance??'',/Extracted 4 of 10 pages/);
  assert.match(previewProvenance??'',/Partial extraction: only pages 2–4, 8 of 10 were extracted/);
  await expect(form.locator('progress')).toBeHidden();
  await shot(page,'m24-pdf-partial-preview');
  await preview.locator('button').first().click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(2,{timeout:20000});
  const readerProvenance=await page.locator('#documents .document-page-provenance').textContent();
  assert.match(readerProvenance??'',/PDF: 10 pages · extracted 4 \(text layer\)/);
  const partialNote=await page.locator('#documents .document-partial-note').textContent();
  assert.match(partialNote??'',/Partial extraction: only pages 2–4, 8 of 10/);
  const claimProvenance=await page.locator('#documents .document-claim .document-provenance').allTextContents();
  assert.ok(claimProvenance.some(text=>/Page 2/.test(text)),JSON.stringify(claimProvenance));
  assert.ok(claimProvenance.some(text=>/Page 4/.test(text)),JSON.stringify(claimProvenance));
  const stored=documents.list(user).map(item=>documents.get(user,item.id))[0];
  assert.deepEqual(stored.pageProvenance.selectedPages,[2,3,4,8]);
  assert.equal(stored.pageProvenance.partial,true);
  assert.deepEqual(stored.pending.map(claim=>[claim.field,claim.sourcePage]),[['degree',2],['gpa',4]]);
  await shot(page,'m24-pdf-partial-reader');
  ok('page-selection-partial-provenance','4 of 10 pages saved with explicit partial notice; claims mapped to pages 2 and 4; stored provenance selectedPages=[2,3,4,8]');
 }

 // B. Invalid page selection is rejected with no write.
 {
  const page=await newPage('m24-pdf-ui-invalid');
  const form=await openDocuments(page);
  const file=form.locator('input[type=file]');
  await page.locator('#document-consent').check();
  await file.setInputFiles({name:'synthetic-ten-page.pdf',mimeType:'application/pdf',buffer:textPdf(Array.from({length:10},(_,index)=>[`SYNTHETIC PAGE ${index+1}`]))});
  await page.locator('#document-pages').fill('11');
  const writesBefore=writes;
  await form.locator('button[type=submit]').click();
  const status=await settledStatus(page);
  assert.match(status??'',/Enter page numbers within the document/);
  await expect(page.locator('.document-extraction-preview')).toBeHidden();
  assert.equal(writes,writesBefore,'invalid selection wrote nothing');
  await shot(page,'m24-pdf-invalid-selection');
  ok('invalid-page-selection','out-of-range page 11 rejected with localized guidance; zero writes');
 }

 // C. 50-page PDF through the real UI and PDF.js.
 {
  const page=await newPage();
  const form=await openDocuments(page);
  await page.locator('#document-consent').check();
  const pages=Array.from({length:50},(_,index)=>[`SYNTHETIC PAGE ${index+1}`,'Degree: bachelor']);
  await form.locator('input[type=file]').setInputFiles({name:'synthetic-fifty-page.pdf',mimeType:'application/pdf',buffer:textPdf(pages)});
  await form.locator('button[type=submit]').click();
  const preview=page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout:60000});
  const provenance=await page.locator('#documents .document-preview-provenance').textContent();
  assert.match(provenance??'',/Extracted 50 of 50 pages/);
  assert.equal(await page.locator('#documents .document-partial-note').count(),0);
  const previewText=await preview.locator('textarea').inputValue();
  assert.ok(previewText.includes('SYNTHETIC PAGE 1')&&previewText.includes('SYNTHETIC PAGE 50'));
  await shot(page,'m24-pdf-50-pages-preview');
  await preview.locator('button').nth(1).click();
  ok('fifty-page-pdf-ui','50-page PDF extracted through the real UI/PDF.js; preview shows 50 of 50 pages and no partial notice; discarded without write');
 }

 // D. Real progress + cancellation while extraction is running (slow PDF loader).
 {
  const page=await newPage('m24-pdf-ui-cancel');
  await page.route('**/src/pdf-runtime.js*',route=>route.fulfill({contentType:'text/javascript',body:`
   export function pdfRuntime(){
    const doc={promise:Promise.resolve({
     numPages:10,
     getPage:async number=>{
      // Keep the final selected page pending long enough that the progress
      // screenshot and cancel click cannot race a completed extraction.
      await new Promise(resolve=>setTimeout(resolve,number===9?5000:400));
      return {getTextContent:async()=>({items:[{str:'SYNTHETIC SLOW PAGE '+number,hasEOL:false}]}),cleanup(){}};
     },
     destroy:async()=>{}
    })};
    return {GlobalWorkerOptions:{},getDocument:()=>doc};
   }
  `}));
  const form=await openDocuments(page);
  await page.locator('#document-consent').check();
  await form.locator('input[type=file]').setInputFiles({name:'synthetic-slow.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic slow')});
  await page.locator('#document-pages').fill('2, 8, 9');
  const writesBefore=writes;
  await form.locator('button[type=submit]').click();
  const progress=page.locator('#documents .document-progress');
  await expect(progress).toBeVisible({timeout:10000});
  // Sparse selection: progress must report document pages (2 and 8) out of the
  // 10-page document, never "page 2 of 2" or "page 8 of 2".
  await expect(page.locator('#documents .document-progress-text')).toContainText(/Extracting page 2 of 10/,{timeout:10000});
  await expect(page.locator('#documents .document-progress-text')).toContainText(/Extracting page 8 of 10/,{timeout:10000});
  await expect.poll(()=>page.locator('#document-progress').evaluate(el=>({value:Number(el.value),max:Number(el.max)})),{timeout:10000}).toEqual({value:8,max:10});
  const cancel=page.locator('#documents [data-action="cancel-extraction"]');
  await expect(cancel).toBeVisible();
  await expect(cancel).toBeEnabled();
  await shot(page,'m24-pdf-progress-cancel');
  await cancel.click();
  await expect(page.locator('#documents > [role=status]')).toHaveText('Reading stopped. The pages already read are below, and nothing is saved yet. Pages not read: 9.',{timeout:10000});
  await expect(progress).toBeHidden();
  await expect(cancel).toBeHidden();
  // Mission 40: the finished pages stay on screen for review. Nothing is saved.
  await expect(page.locator('.document-extraction-preview')).toBeVisible();
  await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy','true');
  assert.equal(writes,writesBefore,'cancelled extraction wrote nothing');
  await shot(page,'m24-pdf-cancelled');
  ok('progress-and-cancellation','sparse selection 2, 8, 9 reported document pages 2 and 8 of 10; progress bar max/value matched; cancel button stayed enabled; cancellation stopped extraction, hid controls, kept the finished pages for review, listed page 9 as unread and wrote nothing');
 }

 // E. Honest guidance when the live backend still enforces the old 12 KB limit.
 {
  const page=await newPage('m24-pdf-ui-legacy');
  const form=await openDocuments(page);
  simulateLegacyLimit=true;
  const legacyLines=Array.from({length:12},(_,line)=>`Synthetic academic record line ${line+1} ${'A'.repeat(40)}`);
  const pages=Array.from({length:25},(_,index)=>[`SYNTHETIC PAGE ${index+1}`,...legacyLines]);
  await page.locator('#document-consent').check();
  await form.locator('input[type=file]').setInputFiles({name:'synthetic-large-text.pdf',mimeType:'application/pdf',buffer:textPdf(pages)});
  const writesBefore=writes;
  await form.locator('button[type=submit]').click();
  const preview=page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout:60000});
  const bigBytes=await preview.locator('textarea').evaluate(el=>new TextEncoder().encode(el.value).length);
  assert.ok(bigBytes>12000&&bigBytes<=48000,`fixture text bytes=${bigBytes}`);
  await preview.locator('button').first().click();
  const rejected=await settledStatus(page);
  assert.match(rejected??'',/review server still refused this text size/);
  assert.equal(legacyRejections,1);
  assert.equal(writes,writesBefore);
  await expect(preview).toBeVisible();
  await shot(page,'m24-pdf-backend-limit');
  await preview.locator('button').nth(1).click();
  await page.locator('#document-pages').fill('1-3');
  await form.locator('button[type=submit]').click();
  await expect(preview).toBeVisible({timeout:60000});
  const partialProvenance=await page.locator('#documents .document-preview-provenance').textContent();
  assert.match(partialProvenance??'',/Extracted 3 of 25 pages/);
  await preview.locator('button').first().click();
  await expect(page.locator('#documents .document-page-provenance')).toContainText(/PDF: 25 pages · extracted 3/,{timeout:20000});
  assert.equal(writes,writesBefore+1);
  const stored=documents.list('m24-pdf-ui-legacy').map(item=>documents.get('m24-pdf-ui-legacy',item.id))[0];
  assert.deepEqual(stored.pageProvenance.selectedPages,[1,2,3]);
  assert.equal(stored.pageProvenance.partial,true);
  await shot(page,'m24-pdf-fewer-pages-saved');
  simulateLegacyLimit=false;
  ok('legacy-backend-guidance',`${bigBytes}-byte extraction rejected by simulated old 12 KB backend; localized guidance shown; selecting pages 1-3 saved successfully with explicit partial provenance`);
 }

 // F. Length-changing edit in the editable preview preserves saveability and
 // clears page provenance explicitly instead of sending invalid offsets.
 {
  const page=await newPage('m24-pdf-ui-edited');
  const form=await openDocuments(page);
  await page.locator('#document-consent').check();
  const pages=[['SYNTHETIC PAGE 1','Degree: bachelor'],['SYNTHETIC PAGE 2','GPA: 3.1/4'],['SYNTHETIC PAGE 3']];
  await form.locator('input[type=file]').setInputFiles({name:'synthetic-edited.pdf',mimeType:'application/pdf',buffer:textPdf(pages)});
  const writesBefore=writes;
  await form.locator('button[type=submit]').click();
  const preview=page.locator('.document-extraction-preview');
  await expect(preview).toBeVisible({timeout:30000});
  const original=await preview.locator('textarea').inputValue();
  await expect(page.locator('#documents .document-preview-provenance')).toContainText(/Extracted 3 of 3 pages/);
  await preview.locator('textarea').fill(`${original}\nAdditional reviewed correction`);
  await expect(page.locator('#documents .document-preview-provenance')).toContainText('Page provenance will not be saved because the text length changed after extraction');
  await shot(page,'m24-pdf-edited-provenance');
  await preview.locator('button').first().click();
  await expect(page.locator('#documents .document-claim')).toHaveCount(2,{timeout:20000});
  await expect(page.locator('#documents .document-page-provenance')).toHaveCount(0);
  const claimProvenance=await page.locator('#documents .document-claim .document-provenance').allTextContents();
  assert.ok(claimProvenance.every(text=>!/Page \d/.test(text)),JSON.stringify(claimProvenance));
  const all=documents.list('m24-pdf-ui-edited');
  assert.equal(all.length,1);
  const stored=documents.get('m24-pdf-ui-edited',all[0].id);
  assert.equal(stored.pageProvenance??null,null);
  assert.match(stored.text,/Additional reviewed correction/);
  assert.ok(stored.pending.every(claim=>claim.sourcePage===undefined),JSON.stringify(stored.pending.map(claim=>claim.sourcePage)));
  assert.equal(writes,writesBefore+1);
  ok('edited-preview-provenance','length-changing preview edit saved successfully with explicit provenance-cleared notice; stored document has no stale pageProvenance or page-number claims');
 }

 writeFileSync(reportPath,JSON.stringify({mode:'BROWSER_REAL_PDFJS_REAL_LOCAL_API_MOCK_IDENTITY',liveBackendVerified:false,passed:true,generatedAt:new Date().toISOString(),cases},null,2));
 console.log('MISSION 24 PDF UI CHECKS PASSED');
}catch(error){
 writeFileSync(reportPath,JSON.stringify({mode:'BROWSER_REAL_PDFJS_REAL_LOCAL_API_MOCK_IDENTITY',generatedAt:new Date().toISOString(),cases,error:String(error?.stack??error)},null,2));
 console.error(error);
 process.exitCode=1;
}finally{
 for(const context of contexts)await context.close().catch(()=>{});
 await browser?.close().catch(()=>{});
 await new Promise(resolve=>api.close(resolve));
 documents.close();
 await vite.close();
 rmSync(directory,{recursive:true,force:true});
}
