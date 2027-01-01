import {start,draw,pg,multiPagePdf,report,textPdf} from './lib.mjs';
const which=process.argv[2],label=process.argv[3]??'merged';const h=await start();h.page.setDefaultTimeout(60000);const {ui,page}=h;const b=await draw(h);
const cases={
 bigpage:()=>{const p=multiPagePdf([pg(b),pg(b),pg(b)]);const s=p.toString('latin1');const i=s.lastIndexOf('[0 0 612 792]');return Buffer.from(s.slice(0,i)+'[0 0 9999 99]'+s.slice(i+13),'latin1');},
 corrupt:()=>{const bad=Buffer.from(b);bad.fill(0,2,bad.length-2);return multiPagePdf([pg(b),pg(b),pg(bad)]);},
 toolong:()=>multiPagePdf(Array.from({length:30},(_,p)=>Array.from({length:45},(_,i)=>`Page ${p+1} line ${i+1} Course History of invented subjects grade 85`))),
};
await ui.load({name:'m.pdf',mimeType:'application/pdf',buffer:cases[which]()});const t=await report(h,`${label} ${which}`);
console.log('  GPA lines:',t.split('3.41').length-1);if(await ui.preview.isVisible()){for(let i=0;i<await ui.tabs.count();i++)console.log('  tab',i+1,await ui.tabs.nth(i).getAttribute('class'),JSON.stringify((await ui.tabs.nth(i).textContent())),await ui.tabs.nth(i).getAttribute('data-status'),await ui.tabs.nth(i).getAttribute('aria-label'));console.log('  notes:',(await page.locator('.document-review-note').allTextContents()).join('|').slice(0,400),'| prov',(await page.locator('.document-preview-provenance,.document-provenance').allTextContents()).join('|').slice(0,300));}
await h.stop();process.exit(0);
