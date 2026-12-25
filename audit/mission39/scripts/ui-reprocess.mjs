import {start,img,scanPdf} from './ui-harness.mjs';
const only=process.argv[2];const say=(...a)=>console.log(...a);
const count=(t,x)=>t.split(x).length-1;
const cases={
async image(){const h=await start();const {ui,page}=h;await ui.load({name:'scan.jpg',mimeType:'image/jpeg',buffer:img('en_serif200_0')});await ui.area.waitFor({timeout:60000});await ui.idle();const before=await ui.area.inputValue();
 say('IMAGE caption:',await page.locator('.document-review-caption').textContent());await ui.reprocess.click();await page.waitForTimeout(300);
 say('  cancel button visible while reprocessing:',await page.locator('[data-action=cancel-extraction]').isVisible(),'| progress visible:',await page.locator('.document-progress').isVisible());
 await ui.idle();const after=await ui.area.inputValue();say('  status:',await ui.rstatus.textContent());say('  "GPA:" lines before',count(before,'GPA:'),'after one reprocess',count(after,'GPA:'),'| chars',before.length,'->',after.length);
 await page.locator('.document-preview-actions button').first().click();await page.locator('.document-source').waitFor();await ui.idle();const doc=h.documents.get('audit-user',h.documents.list('audit-user')[0].id);say('  saved consistency:',doc.consistency,'pending:',JSON.stringify(doc.pending.map(c=>[c.field,c.value,!!c.uncertain])));
 say('  claim warnings shown for an image scan:',JSON.stringify(await page.locator('.document-claim-warning').allTextContents()));say('  method text:',JSON.stringify([...new Set(await page.locator('.document-method').allTextContents())]));
 say('  upload keys:',h.log.uploads.map(u=>Object.keys(JSON.parse(u)).join(',')+' '+u.length+'B hasDataUrl='+/data:image|base64/.test(u)).join(' ; '),'| off-origin',JSON.stringify(h.log.offOrigin),'| CSP',JSON.stringify(h.log.csp),'| console',JSON.stringify(h.log.console));await h.stop();},
async edited(){const h=await start();const {ui,page}=h;await ui.load({name:'scan.pdf',mimeType:'application/pdf',buffer:await scanPdf(['en_serif200_0','en_carlito100dpi_1','en_jpeg25_1'])});await ui.area.waitFor({timeout:120000});await ui.idle();
 say('PDF 3 pages; tabs',await ui.tabs.allTextContents());const t=await ui.area.inputValue();const e=t.replace('Herat Practice College','Herat Practice College (my edit)');await ui.area.fill(e);say('  edited page 1 only');
 for(const i of [1,2]){await ui.tabs.nth(i).click();await ui.reprocess.click();await page.waitForTimeout(200);await ui.idle();const v=await ui.area.inputValue();say(`  reprocess page ${i+1}: "${await ui.rstatus.textContent()}" edit kept=${v.includes('(my edit)')} GPA lines=${count(v,'GPA:')}`);}
 say('  provenance text:',await page.locator('.document-preview-provenance').textContent());say('  off-origin',JSON.stringify(h.log.offOrigin),'CSP',JSON.stringify(h.log.csp),'console',JSON.stringify(h.log.console));await h.stop();},
async cancel(){const h=await start();const {ui,page}=h;const pdf={name:'scan.pdf',mimeType:'application/pdf',buffer:await scanPdf(['en_serif200_0','en_carlito100dpi_1','en_jpeg25_1','en_serif200_1','en_serif200_2'])};
 for(let k=0;k<3;k++){await ui.load(pdf);await page.waitForFunction(()=>/2/.test(document.querySelector('.document-progress-text')?.textContent??''),null,{timeout:60000});const s=Date.now();await page.locator('[data-action=cancel-extraction]').click();await ui.idle(20000);const w0=page.workers().length;await page.waitForTimeout(1500);say(`CANCEL ${k+1}: idle after ${Date.now()-s-1500}ms; status "${await page.locator('#documents > p[role=status]').first().textContent()}"; preview visible=${await ui.preview.isVisible()}; workers just after ${w0}, 1.5s later ${page.workers().length}; canvases in DOM ${await page.locator('canvas').count()}`);}
 await ui.load({name:'scan.jpg',mimeType:'image/jpeg',buffer:img('en_carlito100dpi_1')});await ui.area.waitFor({timeout:60000});await ui.idle();say('  extraction after three cancels works, chars',(await ui.area.inputValue()).length,'workers left',page.workers().length);await h.stop();}
};
for(const [k,f] of Object.entries(cases))if(!only||only===k)await f();
process.exit(0);
