import {start} from './ui-harness.mjs';import {DOCS,render} from './docs.mjs';import {writeFileSync} from 'node:fs';
const lang=process.argv[2],mode=process.argv[3]||'';const h=await start({lang});const out=[];
for(const [name,d] of Object.entries(DOCS)){try{const buf=await render(h,d);await h.ui.load({name:name+'.jpg',mimeType:'image/jpeg',buffer:buf},mode?{ocr:mode}:{});await h.page.waitForTimeout(300);await h.ui.idle(100000);
 const shown=await h.ui.preview.isVisible();const text=shown?await h.ui.area.inputValue():'';const label=shown?await h.page.locator('.document-review-language').first().textContent({timeout:1000}).catch(()=>''):'';
 const status=(await h.page.locator('#documents > [role=status]').first().textContent()).slice(0,90);
 const before=h.documents.list('audit-user').length;let claims=null;
 if(shown&&text.trim()){await h.page.locator('.document-extraction-preview .document-preview-actions button').first().click();await h.page.waitForFunction(()=>document.querySelector('.document-extraction-preview')?.offsetParent==null,null,{timeout:15000}).catch(()=>{});await h.ui.idle();const all=h.documents.list('audit-user');if(all.length>before){const doc=h.documents.get('audit-user',all.at(-1).id);claims=doc;h.documents.delete?.('audit-user',all.at(-1).id);}}
 else if(shown)await h.page.locator('.document-extraction-preview .document-preview-actions button').nth(1).click();
 out.push({lang,mode:mode||'auto',name,shown,chars:text.length,label,status,text,doc:claims});
 const cl=(claims?.claims??claims?.pendingClaims??claims?.record?.claims??[]).map(c=>`${c.field}=${JSON.stringify(c.value)}${c.uncertain?'?':''}`);
 console.log(`${lang}/${mode||'auto'} ${name}: chars=${text.length} label="${label}" claims=[${cl.join('; ')}]`);
 }catch(e){console.log(`${lang} ${name} ERROR ${String(e).split('\n')[0]}`);await h.page.reload();await h.page.locator('.bx-hero a[href="#documents-mount"]').click().catch(()=>{});}}
writeFileSync(new URL(`./m-${lang}-${mode||'auto'}.json`,import.meta.url),JSON.stringify({out,off:h.log.offOrigin,csp:h.log.csp,con:h.log.console},null,1));
console.log(lang,'off-origin',h.log.offOrigin.length,'csp',h.log.csp.length,h.log.console.slice(0,3));await h.stop();process.exit(0);
