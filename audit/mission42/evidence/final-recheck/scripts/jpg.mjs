import {start} from './ui-harness.mjs';import {draw} from './lib.mjs';
const h=await start({lang:'en'});const {ui,page}=h;const base=await draw(h,{w:7000,hh:9000});
let i=2;while(!(base[i]===0xff&&[0xc0,0xc2].includes(base[i+1])))i+=2+base.readUInt16BE(i+2);
const mk=k=>Buffer.concat([base.subarray(0,i),Buffer.alloc(k),base.subarray(i)]);
for(const k of [0,16,17,64]){const b=mk(k);await ui.load({name:`k${k}.jpg`,mimeType:'image/jpeg',buffer:b},{ocr:'eng'});await page.waitForTimeout(300);await ui.idle(60000);const v=await ui.preview.isVisible();const t=v?await ui.area.inputValue():'';
 const dec=await page.evaluate(async b64=>{const bl=await(await fetch('data:image/jpeg;base64,'+b64)).blob().catch(()=>null);if(!bl)return'csp';try{const m=await createImageBitmap(bl);return m.width+'x'+m.height}catch(e){return e.name}},b.toString('base64')).catch(e=>String(e).slice(0,80));
 console.log('stray',k,'bytes',b.length,'| browser decodes',dec,'| preview',v,'chars',t.length,'|',(await page.locator('#documents').innerText()).split('\n').filter(x=>/large|pixel|resol|dimension|size/i.test(x)).slice(0,3).join(' // '));if(v)await page.locator('.document-extraction-preview .document-preview-actions button').nth(1).click();}
await h.stop();process.exit(0);
