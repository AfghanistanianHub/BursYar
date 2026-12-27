import {start} from './ui-harness.mjs';import {render,DOCS} from './docs.mjs';import {pg,multiPagePdf} from './lib.mjs';
const lang=process.argv[2];const h=await start({lang});const {ui,page}=h;
const J=async d=>pg(await render(h,d));
const jobs=[['mixed-en-fa',{name:'m.jpg',mimeType:'image/jpeg',buffer:await render(h,DOCS['mixed-en-fa'])}],['pdf cert+marks-sheet+cert',{name:'p.pdf',mimeType:'application/pdf',buffer:Buffer.from(multiPagePdf([await J(DOCS['en-certificate']),await J(DOCS['en-marks-sheet']),await J(DOCS['en-ielts'])]))}]];
for(const [n,f] of jobs){await ui.load(f,{ocr:'auto'});await page.waitForTimeout(300);await ui.idle(90000);const t=await ui.area.inputValue();const vis=(await page.locator('#documents').innerText()).split('\n').filter(x=>/reject|رد شد|2|۲/.test(x)).slice(0,4).map(x=>x.slice(0,230));
 const b=h.documents.list('audit-user').length;await page.locator('.document-extraction-preview .document-preview-actions button').first().click();await page.waitForTimeout(700);await ui.idle();const a=h.documents.list('audit-user');const d=a.length>b?h.documents.get('audit-user',a.at(-1).id):null;
 console.log(lang,n,'chars',t.length,'claims',d?.pending.map(c=>c.field+JSON.stringify(c.value)+(c.uncertain?'?':'!')).join(';'),JSON.stringify(t.match(/.*3\.27.*/g)));if(/pdf/.test(n))console.log('   ',vis);}
await h.stop();process.exit(0);
