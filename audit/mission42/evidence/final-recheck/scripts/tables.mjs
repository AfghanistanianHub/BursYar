import {start} from './ui-harness.mjs';import {render,COURSES} from './docs.mjs';import {multiPagePdf,pg} from './lib.mjs';
const T=['Calculus I','General Physics','Organic Chemistry','Academic Writing','Data Structures','Applied Statistics','Microeconomics','World History','Cell Biology','Operating Systems','Linear Algebra','Machine Learning'];
const head=['HERAT INVENTED UNIVERSITY','Official Academic Transcript','Student name: Test Person'],foot=['Cumulative GPA: 3.52 / 4.00'];
const F={'A code credits grade points':{lines:head,table:COURSES,after:foot},
'B code TITLE credits grade points':{lines:[...head,...COURSES.map((r,i)=>`${r[0]}  ${T[i]}  ${r[1]}  ${r[2]}  ${r[3]}`)],after:foot},
'C TITLE credits grade (no code)':{lines:[...head,...COURSES.map((r,i)=>`${T[i]}  ${r[1]}  ${r[2]}`)],after:foot},
'D TITLE marks max credits':{lines:[...head,...COURSES.map((r,i)=>`${i+1}  ${T[i]}  ${70+i}  100  ${r[1]}  ${r[2]}`)],after:foot}};
const h=await start({lang:process.argv[2]});const {ui,page}=h;const imgs={};
const go=async(n,file,ocr)=>{await ui.load(file,ocr?{ocr}:{ocr:'auto'});await page.waitForTimeout(300);await ui.idle(120000);const t=await ui.area.inputValue();const w=t.split(/\s+/).filter(Boolean);console.log(`${process.argv[2]} ${ocr||'auto'} | ${n} | chars=${t.length} gpaLines=${t.split('3.52').length-1} wordShare=${w.length?(w.filter(x=>/\p{L}{2,}/u.test(x)).length/w.length).toFixed(2):'-'} | ${(await page.locator('#documents > [role=status]').first().textContent()).slice(0,260)}`);const tabs=await ui.tabs.count();for(let i=0;i<tabs;i++)console.log('    tab',i+1,(await ui.tabs.nth(i).textContent()).trim(),await ui.tabs.nth(i).getAttribute('data-status'));if(tabs)console.log('    notes',(await page.locator('.document-review-note').allTextContents()).join('|').slice(0,300));await page.locator('.document-extraction-preview .document-preview-actions button').nth(1).click();};
for(const [n,d] of Object.entries(F)){imgs[n]=await render(h,d);const f={name:'t.jpg',mimeType:'image/jpeg',buffer:imgs[n]};await go(n,f);await go(n,f,'eng');}
const cert=await render(h,{lines:[...head,'Degree: Bachelor of Science','Date of issue: 14 July 2025']});
await go('3-page PDF: certificate, table A, certificate',{name:'p.pdf',mimeType:'application/pdf',buffer:multiPagePdf([pg(cert),pg(imgs['A code credits grade points']),pg(cert)])});
await h.stop();process.exit(0);
