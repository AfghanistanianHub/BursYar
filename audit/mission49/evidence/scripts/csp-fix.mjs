// Real production build + real Firebase JS SDK + the real vercel.json CSP, in Chromium.
// Every request is intercepted; nothing reaches Firebase, Google or Vercel.
import {createRequire} from 'node:module';import {readFileSync,existsSync,statSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {extname,join} from 'node:path';
const root='/root/w/m49',M=new URL('../m49/',import.meta.url).pathname;
const {chromium,devices}=createRequire(root+'/')('@playwright/test');
const cspOf=ref=>JSON.parse(execFileSync('git',['-C',root,'show',ref+':vercel.json'])).headers[0].headers;
const NEW=cspOf('c353127'),OLD=cspOf('1efeef9');
const exempt=NEW.filter(h=>h.key!=='Content-Security-Policy');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm'};
// Page bodies copied from Google's public helper (nonce and inline bootstrap are Google's own).
const iframeHtml='<!DOCTYPE html><html><head><script src="iframe.js"></script><script type="text/javascript" nonce="firebase-auth-helper">\nif (window.fireauth && fireauth.iframe && fireauth.iframe.AuthRelay) {\n  fireauth.iframe.AuthRelay.initialize();\n}\n</script></head><body></body></html>';
const handlerHtml='<!DOCTYPE html><html><head><script src="experiments.js"></script><script src="handler.js"></script><script type="text/javascript" nonce="firebase-auth-helper">\nvar POST_BODY = \'\';\nfireauth.oauthhelper.widget.initialize();\n</script></head><body></body></html>';
const js={'iframe.js':"window.fireauth={iframe:{AuthRelay:{initialize(){parent.postMessage('relay-ready','*')}}}};",'handler.js':"window.fireauth={oauthhelper:{widget:{initialize(){document.title='handler-initialised'}}}};",'experiments.js':''};
// Minimal gapi.iframes: creates the frame the SDK asks for; ping answers only if Google's relay code ran inside it.
const gapi=`window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){const f=document.createElement('iframe');f.src=o.url;const ready=new Promise(r=>addEventListener('message',e=>{if(e.source===f.contentWindow&&e.data==='relay-ready')r()}));o.where.append(f);const i={restyle:async()=>{},ping(c){return ready.then(()=>c())},register(){},send(){}};return cb(i)}}}}};const cb=new URL(document.currentScript.src).searchParams.get('onload');window[cb]();`;
const FIX=NEW.map(h=>h.key==='Content-Security-Policy'?{...h,value:h.value.replace('frame-src ','frame-src https://afghanistanian-scholarships.firebaseapp.com ')}:h);
async function run(name,{dist,host,csp,helperCsp,mobile}){
 const b=await chromium.launch();const ctx=await b.newContext(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{});
 const viol=[],asked=[];
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());const H=a=>Object.fromEntries(a.map(h=>[h.key,h.value]));
  if(u.pathname.startsWith('/__/auth/')){asked.push(u.host+u.pathname);const f=u.pathname.split('/').pop();const own=u.hostname===host;
   if(own&&host!=='bursyar.vercel.app')return r.fulfill({status:200,contentType:'text/html',headers:H(csp),body:readFileSync(M+dist+'/index.html')});
   const headers=own?H(helperCsp):{};
   if(f==='iframe')return r.fulfill({contentType:'text/html',headers,body:iframeHtml});if(f==='handler')return r.fulfill({contentType:'text/html',headers,body:handlerHtml});
   return r.fulfill({contentType:'text/javascript',headers,body:js[f]??''});}
  if(u.hostname===host){if(u.pathname.startsWith('/api/'))return r.fulfill({status:403,contentType:'application/json',body:'{"code":"account_not_enrolled"}'});
   let p=join(M+dist,u.pathname);if(!existsSync(p)||statSync(p).isDirectory())p=M+dist+'/index.html';return r.fulfill({contentType:mime[extname(p)]??'application/octet-stream',headers:H(csp),body:readFileSync(p)});}
  if(u.hostname==='apis.google.com')return r.fulfill({contentType:'text/javascript',body:gapi});
  if(u.hostname==='identitytoolkit.googleapis.com')return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:u.pathname.endsWith('projects')?JSON.stringify({authorizedDomains:[host]}):'{}'});
  return r.abort();});
 ctx.on('page',p=>p.on('console',m=>{if(/Content Security Policy/i.test(m.text()))viol.push(m.text().replace(/\s+/g,' ').slice(0,230))}));
 const page=await ctx.newPage();const t0=Date.now();
 await page.goto(`https://${host}/#dashboard`);
 // The dashboard address opens the dialog as soon as Firebase has resolved the session state.
 const dlg=page.locator('.site details.account');let resolved=null;
 try{await page.waitForFunction(()=>document.querySelector('.site details.account')?.open,null,{timeout:25000});resolved=Date.now()-t0;}catch{}
 const g=dlg.locator('button.bx-auth-primary');await g.waitFor({state:'visible',timeout:5000}).catch(()=>{});
 let popup=null;ctx.on('page',p=>{popup=p;});const t1=Date.now();await g.click({timeout:5000}).catch(()=>{});
 let handler=false,msg='';
 for(let i=0;i<90;i++){await page.waitForTimeout(250);if(popup&&await popup.title().catch(()=>'')==='handler-initialised'){handler=true;break;}
  msg=await dlg.getByRole('status').first().textContent().catch(()=>'');if(i>8&&msg&&!/…|\.\.\./.test(msg))break;}
 console.log(JSON.stringify({case:name,sessionResolvedMs:resolved,popupOpened:!!popup,handlerRan:handler,afterMs:Date.now()-t1,message:handler?null:msg,helperRequests:[...new Set(asked)],csp:[...new Set(viol)]},null,1));
 await b.close();}
const P='bursyar.vercel.app',T='staging.borsiyeh.com';
await Promise.all([
 run('8 FIX staging today, candidate CSP + exact firebaseapp host in frame-src',{dist:'dist-A',host:T,csp:FIX}),
 run('9 FIX staging PHONE, same',{dist:'dist-A',host:T,csp:FIX,mobile:true}),
 run('10 FIX production today variables, same',{dist:'dist-B',host:P,csp:FIX,helperCsp:exempt}),
 run('11 FIX production same-origin, same + helper pages exempt',{dist:'dist-C',host:P,csp:FIX,helperCsp:exempt}),
]);
