// OCR model download on slow links, real clock, production headers. node slow-net.mjs <kbps> <jpg|pdf>
import {start,img,scanPdf} from './ui-harness.mjs';
const kbps=+process.argv[2],kind=process.argv[3];const label=process.env.LABEL??'combined';let sent=0;const bps=kbps*1000/8;let link=Promise.resolve();
const delay=(s,b)=>{link=link.then(async()=>{const step=Math.ceil(bps/5);for(let i=0;i<b.length&&!s.destroyed;i+=step){s.write(b.subarray(i,i+step));sent+=Math.min(step,b.length-i);await new Promise(r=>setTimeout(r,200));}s.end();});return link;};
const h=await start({delay});const {ui,page}=h;const t=Date.now();await ui.load(kind==='jpg'?{name:'a.jpg',mimeType:'image/jpeg',buffer:img('en_carlito100dpi_0')}:{name:'a.pdf',mimeType:'application/pdf',buffer:await scanPdf(['en_carlito100dpi_0'])});await ui.idle(330000).catch(()=>{});
console.log(`${label} ${kind} at ${kbps/1000} Mbit/s: ${((Date.now()-t)/1000).toFixed(1)}s, preview=${await ui.preview.isVisible()}, status "${(await page.locator('#documents > p[role=status]').first().textContent()).slice(0,130)}", OCR files sent ${(sent/1e6).toFixed(1)} MB; progress text while waiting was "${await page.locator('.document-progress-text').textContent()}"`);
const w=sent;if(!(await ui.preview.isVisible())){await page.waitForTimeout(3000);console.log(`  downloading continued after the failure: ${sent>w}`);}
await h.stop();process.exit(0);
