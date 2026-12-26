// Mission 42: can an over-limit JPEG still reach the browser decoder (D-16)? Local Chromium only, synthetic image.
// Usage: AUDIT_ROOT=<candidate> AUDIT_DIST=<dist> node jpeg-header-bypass.mjs
import {start} from './ui-harness.mjs';import {readFileSync,readdirSync} from 'node:fs';
const app=await start({viewport:{width:1280,height:900}});const {page,ui,browser}=app;
// make a real 12000x12000 (144 megapixel) blank JPEG in a separate page
const p2=await app.context.newPage();await p2.goto('about:blank');
const make=(w,h)=>p2.evaluate(async([w,h])=>{const c=new OffscreenCanvas(w,h);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);const b=await c.convertToBlob({type:'image/jpeg',quality:.3});const r=new FileReader();return await new Promise(q=>{r.onload=()=>q(r.result.split(',')[1]);r.readAsDataURL(b);});},[w,h]).then(s=>Buffer.from(s,'base64'));
const huge=await make(12000,12000);await p2.close();console.log('synthetic JPEG',huge.length,'bytes');
const app0=4+huge.readUInt16BE(4);
const sof=(()=>{let i=2;while(true){const m=huge[i+1];if(m>=0xc0&&m<=0xc3)return i;i+=2+huge.readUInt16BE(i+2);}})();
const ins=(at,b)=>Buffer.concat([huge.subarray(0,at),Buffer.from(b),huge.subarray(at)]);
const cases={'unmodified header':huge,'one stray byte between segments':ins(app0,[0]),'stray bytes before the frame header':ins(sof,[1,2,3])};
await page.evaluate(()=>{window.__dec=[];const o=window.createImageBitmap;window.createImageBitmap=async(...a)=>{const t=performance.now();try{const r=await o(...a);window.__dec.push({width:r.width,height:r.height,ms:Math.round(performance.now()-t)});return r;}catch(e){window.__dec.push({error:e.name});throw e;}};});
const rss=()=>{let max=0;for(const d of readdirSync('/proc'))if(/^\d+$/.test(d))try{const c=readFileSync(`/proc/${d}/cmdline`,'latin1');if(c.includes('--type=renderer')&&c.includes('headless')){const ppid=Number(readFileSync(`/proc/${d}/stat`,'latin1').split(') ')[1].split(' ')[1]);void ppid;max=Math.max(max,Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${d}/status`,'latin1'))?.[1]??0));}}catch{}return Math.round(max/1024);};
for(const [name,bytes] of Object.entries(cases)){
 await page.evaluate(()=>{window.__dec.length=0;});let peak=0;const t=setInterval(()=>{peak=Math.max(peak,rss());},20);
 await ui.load({name:'photo.jpg',mimeType:'image/jpeg',buffer:bytes});await page.waitForTimeout(500);await ui.idle(90000);await page.waitForTimeout(800);clearInterval(t);
 console.log(JSON.stringify({case:name,decoderCalls:await page.evaluate(()=>window.__dec),peakRendererMiB:peak,message:(await page.locator('#documents').innerText()).split('\n').filter(x=>/image|photo|megapixel|large|dimension/i.test(x)).slice(0,4)}));
}
await app.stop();
