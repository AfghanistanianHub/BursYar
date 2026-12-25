// Tab killed in the middle of a 19-page extraction: what is left, and does the next try work?
import {start,scanPdf,img} from './ui-harness.mjs';import {readFileSync} from 'node:fs';
const h=await start();const {ui,page}=h;h.documents.upload('audit-user',{consent:true,mime:'text/plain',text:'GPA: 3.1/4.0',extractionMethod:'utf8_text'});
const cdp=await h.browser.newBrowserCDPSession();const pid=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>p.id)[0];
await ui.load({name:'b.pdf',mimeType:'application/pdf',buffer:await scanPdf(Array(19).fill('en_carlito100dpi_1'))});await page.waitForFunction(()=>/ [5-9] of 19/.test(document.querySelector('.document-progress-text')?.textContent??''),null,{timeout:60000});
const crashed=new Promise(r=>page.on('crash',r));process.kill(pid,'SIGKILL');await crashed;console.log('tab killed at page 5+ of 19; documents on server',h.documents.list('audit-user').length);
const p2=await h.context.newPage();await p2.addInitScript(l=>localStorage.setItem('bursyar-language',l),'en');await p2.goto(h.origin);await p2.locator('.bx-hero a[href="#documents-mount"]').click();
await p2.waitForTimeout(2500);console.log('after reopening: any resumed text',await p2.locator('.document-extraction-preview').isVisible(),'; saved library option:',await p2.locator('#document-chooser option').first().textContent());
await p2.locator('#documents > form input[type=checkbox]').check();await p2.locator('#documents > form input[type=file]').setInputFiles({name:'a.jpg',mimeType:'image/jpeg',buffer:img('en_carlito100dpi_0')});await p2.locator('#documents > form button[type=submit]').click();await p2.locator('.document-extraction-preview textarea').waitFor({timeout:60000});console.log('new extraction works, chars',(await p2.locator('.document-extraction-preview textarea').inputValue()).length);
await h.stop();process.exit(0);
