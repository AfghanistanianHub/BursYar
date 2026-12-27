import {start} from './ui-harness.mjs';import {render,DOCS} from './docs.mjs';import {pg,multiPagePdf} from './lib.mjs';
const lang=process.argv[2],set=process.argv[3];const h=await start({lang});const {ui,page}=h;
const L=t=>({t,rtl:true});
const faRows=['۱ ریاضی ۳ ۸۵','۲ فزیک ۴ ۷۸','۳ کیمیا ۴ ۹۱','۴ تاریخ ۲ ۸۸','۵ انگلیسی ۲ ۹۳','۶ بیولوژی ۳ ۸۰'];
const faLat=['1 ریاضی 3 85','2 فزیک 4 78','3 کیمیا 4 91','4 تاریخ 2 88','5 انگلیسی 2 93','6 بیولوژی 3 80'];
const psRows=['۱ ریاضي ۱۰۰ ۸۵ ۳','۲ فزیک ۱۰۰ ۷۸ ۴','۳ کیمیا ۱۰۰ ۹۱ ۴','۴ تاریخ ۱۰۰ ۸۸ ۲','۵ انګلیسي ۱۰۰ ۹۳ ۲'];
const grid=(seed,f)=>{let z=seed;const r=()=>{z=(z*1103515245+12345)%2147483648;return z/2147483648;};return Array.from({length:12},()=>Array.from({length:6},()=>f(r)).join('   '));};
const S={tables:{
 'fa table fa-digits':{rtl:true,lines:['دانشگاه نمونه هرات','کارنامه تحصیلی',...faRows,'معدل: 3.61/4.0']},
 'fa table latin-digits':{rtl:true,lines:['دانشگاه نمونه هرات','کارنامه تحصیلی',...faLat,'معدل: 3.61/4.0']},
 'ps table':{rtl:true,lines:['د هرات نمونه يي پوهنتون','د زده کوونکي پاڼه',...psRows,'اوسط: 3.18/4.0']},
 'short table 3 rows':{lines:['MTH 101   3   A   12.0','PHY 110   4   B   12.0','CHM 120   4   B   12.0','GPA: 3.27 / 4.00']},
 'summary only numbers':{lines:['20419   2025','1   85   100','2   78   100','3   91   100','GPA: 3.41 / 4.00']},
 'marks sheet':DOCS['en-marks-sheet'],'continuation':DOCS['en-table-continuation']},
junk:{
 'grid digits':{lines:grid(3,r=>String(r()*99|0))},
 'grid digits+letters':{lines:grid(5,r=>r()<.5?String(r()*99|0):String.fromCharCode(65+(r()*26|0)))},
 'grid A-F + digits':{lines:grid(8,r=>r()<.75?String(r()*9|0):'ABCDF'[r()*5|0])},
 'faint unreadable':{ink:'#f2efe8',lines:['HERAT INVENTED UNIVERSITY','Cumulative GPA: 3.27 / 4.00','Degree: Bachelor of Science']},
 'invoice':{lines:['Invoice 2041','Chair   2   40   80','Table   1   90   90','Lamps   3   15   45','Total   6   145   215']}}};
const nz=async(p,seed,dot)=>{const c=await(await h.browser.newContext()).newPage();const r=await c.evaluate(({p,seed,dot})=>{const c=document.createElement('canvas');c.width=1275;c.height=1650;const g=c.getContext('2d');g.fillStyle='#f0ede6';g.fillRect(0,0,1275,1650);let z=seed;const r=()=>{z=(z*1103515245+12345)%2147483648;return z/2147483648;};g.fillStyle='#333';for(let i=0;i<p;i++)g.fillRect(r()*1275,r()*1650,1+r()*dot,1+r()*dot);return c.toDataURL('image/jpeg',.9).split(',')[1];},{p,seed,dot});await c.context().close();return Buffer.from(r,'base64');};
const go=async(n,file,ocr='auto')=>{await ui.load(file,{ocr});await page.waitForTimeout(300);await ui.idle(120000);const t=await ui.area.inputValue();const before=h.documents.list('audit-user').length;const st=(await page.locator('#documents > [role=status]').first().textContent()).slice(0,130);const lab=await page.locator('.document-review-language').first().textContent({timeout:500}).catch(()=>'');
 let cl='-';if(t.trim()&&process.argv[4]!=='nosave'){await page.locator('.document-extraction-preview .document-preview-actions button').first().click();await page.waitForFunction(()=>document.querySelector('.document-extraction-preview')?.offsetParent==null,null,{timeout:15000}).catch(()=>{});await ui.idle();const all=h.documents.list('audit-user');if(all.length>before){const d=h.documents.get('audit-user',all.at(-1).id);cl=d.pending.map(c=>`${c.field}=${JSON.stringify(c.value)}${c.uncertain||c.readFromImage?'?':'!CERTAIN'}`).join(';')||'none';h.documents.delete('audit-user',d.id);}}else await page.locator('.document-extraction-preview .document-preview-actions button').nth(1).click();
 console.log(`${lang} ${ocr} | ${n} | chars=${t.length} | claims ${cl} | ${lab} | ${st}\n     ${JSON.stringify(t.slice(0,170))}`);};
for(const [n,d] of Object.entries(S[set]??{}))await go(n,{name:'t.jpg',mimeType:'image/jpeg',buffer:await render(h,d)});
if(set==='junk')for(const [p,s,d] of [[9000,7,3],[3000,11,6],[900,5,14]])await go(`noise p${p} dot${d}`,{name:'n.jpg',mimeType:'image/jpeg',buffer:await nz(p,s,d)});
await h.stop();process.exit(0);
