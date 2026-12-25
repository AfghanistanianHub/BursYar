// Does a browser that already ran the old release use the new OCR model after the upgrade? Same origin, same profile.
import {readFileSync} from 'node:fs';import {start,img} from './ui-harness.mjs';
const h=await start();const {ui,page}=h;let served='old',hits=[];
await page.route('**/ocr/lang/eng.traineddata.gz',async r=>{hits.push(served);const f=served==='old'?'/tmp/m39dist-base/ocr/lang/eng.traineddata.gz':'/tmp/m39dist/ocr/lang/eng.traineddata.gz';await r.fulfill({contentType:'application/gzip',body:readFileSync(f)});});
const run=async()=>{await ui.load({name:'a.jpg',mimeType:'image/jpeg',buffer:img('en_carlito100dpi_0')});await ui.area.waitFor({timeout:60000});await ui.idle();};
const idb=()=>page.evaluate(async()=>{const out=[];for(const d of await indexedDB.databases()){const db=await new Promise((r,j)=>{const q=indexedDB.open(d.name);q.onsuccess=()=>r(q.result);q.onerror=j;});for(const s of db.objectStoreNames){const st=db.transaction(s).objectStore(s);const keys=await new Promise(r=>{const q=st.getAllKeys();q.onsuccess=()=>r(q.result);});for(const k of keys){const v=await new Promise(r=>{const q=st.get(k);q.onsuccess=()=>r(q.result);});out.push(`${d.name}/${s}/${k}: ${v?.length??v?.byteLength} bytes`);}}db.close();}return out;});
await run();console.log('after a run with the old release model:',JSON.stringify(await idb()),'downloads',hits.join(','));
served='new';await page.reload();await ui.form.locator('input[type=file]').waitFor({state:'attached'});await page.waitForTimeout(800);await run();console.log('after the new release is deployed:',JSON.stringify(await idb()),'downloads',hits.join(',')||'none');
await h.stop();process.exit(0);
