// Mission 42: an English certificate opened with the default reading language of each interface. Usage: node default-language.mjs
import {start,scanPdf,img} from './ui-harness.mjs';
for(const lang of ['fa','ps','en']){const h=await start({lang,viewport:{width:390,height:740}});const {ui,page}=h;
 for(const [n,f] of [['English scan','en_sans200_0'],['English scan 2','en_dejavuSerif150_1'],['English photo','en_phoneShadowLeft_0'],...(lang==='en'?[['Dari scan','fas_0']]:[])]){
 await ui.load(n.includes('photo')?{name:'a.jpg',mimeType:'image/jpeg',buffer:img(f)}:{name:'a.pdf',mimeType:'application/pdf',buffer:await scanPdf([f])});await page.waitForTimeout(400);await ui.idle(60000);
 const t=await ui.area.inputValue().catch(()=>'');console.log(`${lang} interface, ${n}: default reader ${await page.locator('#documents > form select').first().inputValue()}; ${t.trim().length} characters read; correct GPA line ${/GPA: \d\.\d\d\/4\.0/.test(t)}; message "${(await page.locator('#documents > p[role=status]').first().textContent()).trim().slice(0,220)}"; hint names the language list ${/زبان|ژبه|language/i.test((await page.locator('#documents > p[role=status]').first().textContent())+(await ui.preview.innerText().catch(()=>'')))}; sample ${JSON.stringify(t.slice(0,70))}`);
 await ui.preview.locator('.document-preview-actions button').nth(1).click({timeout:2000}).catch(()=>{});}
 await h.stop();}process.exit(0);
