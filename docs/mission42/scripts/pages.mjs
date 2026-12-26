// Scanned-booklet run on a constrained device. Usage: node pages.mjs <distLabel> <pages> <cpuQuota% of one core> <memMB|0> [mode]
import {pathToFileURL} from 'node:url';import {join} from 'node:path';
import {start} from './ui-harness.mjs';import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const img=id=>readFileSync(`${process.env.IMG??'/tmp/m42-img'}/${id}.jpg`);const jpgSize=b=>{let i=2;while(i<b.length){const m=b[i+1],l=b.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc3)return {height:b.readUInt16BE(i+5),width:b.readUInt16BE(i+7)};i+=2+l;}};
const [,,label,n0,cpu,mem,mode='standard']=process.argv;const n=+n0;
const {multiPagePdf}=await import(pathToFileURL(join(process.env.AUDIT_ROOT??process.argv[2],'verification/fixtures/synthetic-pdf.mjs')).href);
const ids=['en_sans200_0','en_sans200_1','en_sans200_2'];
const buffer=multiPagePdf(Array.from({length:n},(_,i)=>{const bytes=img(ids[i%3]);return {image:{bytes,...jpgSize(bytes)},rect:{x:0,y:0,width:612,height:792}};}));
const h=await start({viewport:{width:360,height:740}});const {ui,page}=h;
const cg=`m39-${process.pid}`;const {mkdirSync}=await import('node:fs');const cdp=await h.browser.newBrowserCDPSession();
const procs=()=>{const all=readdirSync('/proc').filter(x=>/^\d+$/.test(x));const kids=[];for(const p of all){try{const s=readFileSync(`/proc/${p}/cmdline`,'utf8');if(/chrom|headless/.test(s))kids.push(+p);}catch{}}return kids;};
const mine=new Set((await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(p=>p.id));
const renderer=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>p.id);
if(+cpu){const d=`/sys/fs/cgroup/cpu/${cg}`;mkdirSync(d);writeFileSync(d+'/cpu.cfs_period_us','100000');writeFileSync(d+'/cpu.cfs_quota_us',String(+cpu*1000));for(const p of mine)writeFileSync(d+'/cgroup.procs',String(p));}
if(+mem){const d=`/sys/fs/cgroup/memory/${cg}`;mkdirSync(d);writeFileSync(d+'/memory.limit_in_bytes',String(+mem*1048576));for(const p of renderer)writeFileSync(d+'/cgroup.procs',String(p));}
let peak=0;const tl=[];const rss=()=>{for(const p of renderer)try{peak=Math.max(peak,+/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`,'utf8'))[1]/1024);}catch{}};const timer=setInterval(rss,100);
const base=(rss(),peak);const t=Date.now();let last='';const ticks=[];const poll=setInterval(async()=>{try{const x=await page.locator('.document-progress-text').textContent({timeout:500});if(x!==last){last=x;tl.push(Math.round(renderer.map(p=>{try{return +/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`,'utf8'))[1]/1024;}catch{return 0;}})[0]));ticks.push([((Date.now()-t)/1000).toFixed(1),x]);}}catch{}},400);
let crashed=false;page.on('crash',()=>crashed=true);
try{await ui.load({name:'booklet.pdf',mimeType:'application/pdf',buffer},{high:mode==='high',low:mode==='low'});await Promise.race([ui.idle(+(process.env.MAX??580)*1000),new Promise(r=>page.on('crash',r))]);}catch(e){console.log('error',String(e).slice(0,120));}
const secs=(Date.now()-t)/1000;clearInterval(poll);
if(crashed)console.log(`${label} ${mode} pages=${n} cpu=${cpu}% mem=${mem}MB: TAB CRASHED after ${secs.toFixed(1)}s; last progress "${last}"; peak RSS ${peak.toFixed(0)} MB`);
else{const txt=await ui.area.inputValue().catch(()=>'');const st=await page.locator('#documents > p[role=status]').first().textContent();await page.waitForTimeout(3000);peak=peak;const after=renderer.map(p=>{try{return +/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`,'utf8'))[1]/1024;}catch{return 0;}})[0];
 console.log(`${label} ${mode} pages=${n} cpu=${cpu}% mem=${mem}MB: ${secs.toFixed(1)}s; pages in text ${txt.split('Registry number').length-1}; status "${st}"; start RSS ${base.toFixed(0)}, peak ${peak.toFixed(0)}, 3s after ${after.toFixed(0)} MB; workers left ${page.workers().length}; last progress "${last}"; console ${JSON.stringify(h.log.console).slice(0,200)}`);}
clearInterval(timer);if(process.env.TL)console.log(tl.join(' '));await h.stop();
const {rmdirSync}=await import('node:fs');await new Promise(r=>setTimeout(r,500));for(const k of ['cpu','memory'])try{rmdirSync(`/sys/fs/cgroup/${k}/${cg}`);}catch{}
process.exit(0);
