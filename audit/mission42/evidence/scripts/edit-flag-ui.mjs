// Does an OCR'd value keep its "read from a picture" flag when the student edits anything?
import {start,draw,pg,multiPagePdf,report} from './lib.mjs';
const kind=process.argv[2],edit=process.argv[3];const h=await start();h.page.setDefaultTimeout(60000);const {ui,page}=h;const b=await draw(h);
await ui.load(kind==='pdf'?{name:'a.pdf',mimeType:'application/pdf',buffer:multiPagePdf([pg(b)])}:{name:'a.jpg',mimeType:'image/jpeg',buffer:b});const t=await report(h,`${kind} edit=${edit}`);
if(edit==='yes')await ui.area.fill(t+'\nend');
await page.locator('.document-preview-actions button').first().click();await page.locator('.document-source').waitFor();await ui.idle();
const id=h.documents.list('audit-user')[0].id;const d=h.documents.get('audit-user',id);console.log('  method',d.extractionMethod,'provenance',!!d.pageProvenance,'pending',JSON.stringify(d.pending.map(c=>[c.field,c.uncertain??false,c.readFromImage??false])));
h.documents.review('audit-user',id,Object.fromEntries(d.pending.map(c=>[c.id,{action:'accept'}])));const F=h.documents.profile('audit-user');
console.log('  after acceptance, marked for checking:',JSON.stringify(Object.fromEntries(['degree','gpa','languageTest'].map(k=>[k,F[k]?.uncertain??false]))));
await h.stop();process.exit(0);
