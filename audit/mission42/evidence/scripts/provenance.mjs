// A student changes only the GPA number in the text box of a scanned PDF. Whose value does the record say it is?
import {start,draw,pg,multiPagePdf,report} from './lib.mjs';
const h=await start();h.page.setDefaultTimeout(60000);const {ui,page}=h;const b=await draw(h);
await ui.load({name:'a.pdf',mimeType:'application/pdf',buffer:multiPagePdf([pg(b)])});const t=await report(h,process.argv[2]);
await ui.area.fill(t.replace('3.41','3.98'));
await page.locator('.document-preview-actions button').first().click();await page.locator('.document-source').waitFor();await ui.idle();
console.log('  screen:',JSON.stringify([...new Set(await page.locator('.document-method,.document-claim-warning,.document-uncertain').allTextContents())]).slice(0,500));
const D=h.documents,id=D.list('audit-user')[0].id,d=D.get('audit-user',id);D.review('audit-user',id,Object.fromEntries(d.pending.map(c=>[c.id,{action:'accept'}])));const g=D.profile('audit-user').gpa;
console.log('  method',d.extractionMethod,'provenance kept',!!d.pageProvenance,'stored gpa',JSON.stringify(g));await h.stop();process.exit(0);
