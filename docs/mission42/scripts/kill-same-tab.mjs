import {start,scanPdf} from './ui-harness.mjs';
for(const lang of ['en','fa','ps']){const h=await start({lang,args:['--remote-debugging-port=9334']});const {ui,page}=h;
const cdp=await h.browser.newBrowserCDPSession();const pid=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>p.id)[0];
await ui.load({name:'b.pdf',mimeType:'application/pdf',buffer:await scanPdf(Array(19).fill('en_freeSerif100dpi_1'))});await page.waitForFunction(()=>/[5-9۵-۹]/.test((document.querySelector('.document-progress-text')?.textContent??'').replace(/19|۱۹/,'')),null,{timeout:60000});
const crashed=new Promise(r=>page.on('crash',r));process.kill(pid,'SIGKILL');await crashed;
const target=(await (await fetch('http://127.0.0.1:9334/json/list')).json()).find(t=>t.type==='page'&&t.url.startsWith(h.origin));
const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);wait.get(d.id)?.(d);};const send=(method,params={})=>new Promise(r=>{wait.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
send('Page.reload');await new Promise(r=>setTimeout(r,5000));
const out=await send('Runtime.evaluate',{returnByValue:true,expression:`(()=>{const p=document.querySelector('.document-recovery');return {visible:!!p&&p.offsetParent!==null,dir:document.documentElement.dir,text:p?.innerText,low:document.querySelector('#document-memory-low')?.checked,mark:sessionStorage.getItem('bursyar-reading-active')}})()`});
console.log(lang,'real tab kill, same tab reloaded:',JSON.stringify(out.result?.result?.value??out));ws.close();
await h.stop();}process.exit(0)
