// Real src/auth.js + real Firebase SDK (Vite DEV) + Auth emulator + real BursYar HTTP server. Synthetic accounts only.
// Only Google's own pages are simulated: a tiny gapi relay delivers the auth event Google's helper would deliver.
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const ROOT=process.env.AUDIT_ROOT??'/root/w/m49';process.chdir(ROOT);const req=createRequire(ROOT+'/x.js');const imp=p=>import(pathToFileURL(join(ROOT,p)));const pkg=n=>import(pathToFileURL(createRequire('/root/w/m49/x.js').resolve(n)));
const {chromium}=req('@playwright/test');const {createServer}=await import('/root/w/m49/node_modules/vite/dist/node/index.js');
const {initializeApp}=await pkg('firebase-admin/app');const {getAuth}=await pkg('firebase-admin/auth');
const projectId='demo-bursyar',EMU='http://127.0.0.1:9099';
Object.assign(process.env,{VITE_FIREBASE_API_KEY:'demo-api-key',VITE_FIREBASE_PROJECT_ID:projectId,VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1:9099',VITE_FIREBASE_AUTH_EMULATOR:EMU});
const admin=getAuth(initializeApp({projectId},'m49'));const {DocumentStore}=await imp('engine/documents.js');const {createInferenceServer}=await imp('engine/http.js');
const documents=new DocumentStore(join(mkdtempSync(join(tmpdir(),'m49-')),'d.db'));
const vite=await createServer({root:ROOT,cacheDir:join(tmpdir(),'vite-m49-'+process.pid),server:{host:'127.0.0.1',port:0},logLevel:'error'});await vite.listen();const url=`http://127.0.0.1:${vite.httpServer.address().port}`;
const api=createInferenceServer({projectId,origin:url,documents,quota:{reserve(){throw Error('none')}},infer:async()=>{throw Error('none')},verify:t=>admin.verifyIdToken(t,true),diagnose(){}});await new Promise(r=>api.listen(0,'127.0.0.1',r));const apiUrl=`http://127.0.0.1:${api.address().port}`;
const part=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const idt=email=>`${part({alg:'none',typ:'JWT'})}.${part({sub:'google-'+email.toLowerCase(),email,email_verified:true,name:'Synthetic',iss:'https://accounts.google.com',aud:'demo'})}.`;
const gapi=`window.gapi={load(n,o){(o.callback||o)()},iframes:{CROSS_ORIGIN_IFRAMES_FILTER:1,getContext(){return{open(o,cb){return cb({restyle:async()=>{},ping:async c=>c(),send(){},register(n,h){window.__relay=h;window.__redirectEvent().then(e=>{if(e)h({authEvent:e})})}})}}}}};window[new URL(document.currentScript.src).searchParams.get('onload')]();`;
export const browser=await chromium.launch();const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function open({language='en',hash='#top',ctx}={}){
 const s={redirectEvent:null,hooks:{},counts:{},errors:[]};
 const context=ctx??await browser.newContext({viewport:{width:1100,height:900}});s.context=context;
 const page=await context.newPage();s.page=page;page.on('pageerror',e=>s.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/client_error/.test(m.text()))s.errors.push(m.text())});
 await page.addInitScript(l=>{if(!localStorage.getItem('bursyar-language'))localStorage.setItem('bursyar-language',l)},language);
 await page.exposeFunction('__redirectEvent',()=>{const e=s.redirectEvent;s.redirectEvent=null;return e;});
 await page.route('https://apis.google.com/**',r=>r.fulfill({contentType:'text/javascript',body:gapi}));
 await page.route('**/api/**',async r=>{const q=r.request();const a=await fetch(apiUrl+new URL(q.url()).pathname,{method:q.method(),headers:{authorization:q.headers().authorization??'',origin:url,'content-type':'application/json'},body:q.postData()??undefined});await r.fulfill({status:a.status,contentType:a.headers.get('content-type')??'application/json',body:await a.text()}).catch(()=>{});});
 await context.route(EMU+'/emulator/auth/handler**',r=>{s.handlerUrl=r.request().url();if(s.redirectNext){s.redirectEvent=s.redirectNext;s.redirectNext=null;}return r.fulfill({contentType:'text/html',body:s.redirectEvent?`<script>location.replace(${JSON.stringify(url+'/#top')})</script>`:'popup'});});
 await page.route(EMU+'/identitytoolkit.googleapis.com/**',async r=>{const n=new URL(r.request().url()).pathname.split(':').pop();s.counts[n]=(s.counts[n]??0)+1;const h=s.hooks[n];if(h&&r.request().method()==='POST'&&await h(r,s.counts[n]))return;await r.continue().catch(()=>{});});
 await page.goto(url+'/'+hash);await page.waitForFunction(()=>document.querySelector('.site details.account .bx-auth-body, #account-controls .bx-auth-primary'));
 s.dlg=page.locator('.site details.account .account-dialog');
 s.openDlg=async()=>{if(!await s.dlg.isVisible())await page.locator('.site details.account > summary').click();await s.dlg.locator('.bx-auth-form').waitFor();};
 s.status=async()=>(await page.locator('#account-controls [role=status]').first().textContent().catch(()=>null))?.trim();
 s.fill=async(e,p)=>{await s.dlg.locator('input[type=email]').fill(e);await s.dlg.locator('input[name=password]').fill(p);};s.submit=()=>s.dlg.locator('.bx-auth-submit').click();
 s.panel=()=>page.evaluate(()=>{const c=document.querySelector('#account-controls');return {dialogOpen:!!document.querySelector('.site details.account .account-dialog')?.open,signedInUi:!!c?.querySelector('.bx-auth-settings'),text:c?.innerText.replace(/\s+/g,' ').slice(0,420),outcome:c?.querySelector('.bx-auth-outcome:not([hidden])')?.innerText.replace(/\s+/g,' ')??null,linkNote:c?.querySelector('.bx-auth-link-note')?.innerText.replace(/\s+/g,' ')??null,status:c?.querySelector('[role=status]')?.textContent??null}});
 s.uid=()=>page.evaluate(async()=>(await (await import('/src/auth.js')).currentAccount())??null);
 s.popupGoogle=async(email,{collide}={})=>{ // real signInWithPopup; the collision answer is the documented needConfirmation response
  if(collide)s.hooks.signInWithIdp=async(r,n)=>{s.hooks.signInWithIdp=null;await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({needConfirmation:true,email,providerId:'google.com',oauthIdToken:idt(email),verifiedProvider:['password']})});return true;};
  const pop=context.waitForEvent('page');await s.dlg.locator('button.bx-auth-primary').click();const p=await pop;await p.waitForURL(/eventId=/);const eventId=new URL(p.url()).searchParams.get('eventId');
  await page.evaluate(([eventId,post])=>window.__relay({authEvent:{type:'signInViaPopup',eventId,urlResponse:'http://localhost',sessionId:'s',postBody:post,tenantId:null,error:null}}),[eventId,`id_token=${idt(email)}&providerId=google.com`]);};
 return s;}
const mk=async(email,{verified=true,password='long pass phrase 1',claim=false}={})=>{const u=await admin.createUser({email,password,emailVerified:verified});if(claim)await admin.setCustomUserClaims(u.uid,{bursyarDemo:true});return u;};
const provs=async uid=>(await admin.getUser(uid)).providerData.map(p=>p.providerId).sort().join('+');
const redirectEv=(email,error=null)=>({type:'signInViaRedirect',eventId:'r'+Math.random(),urlResponse:'http://localhost',sessionId:'s',postBody:`id_token=${idt(email)}&providerId=google.com`,tenantId:null,error});
export {open,mk,provs,wait,redirectEv,admin,idt,url,apiUrl,EMU,documents};
export async function runAll(cases,limit=4){const q=Object.entries(cases).filter(([n])=>!process.env.ONLY||new RegExp(process.env.ONLY).test(n));await Promise.all(Array.from({length:limit},async()=>{while(q.length){const [n,f]=q.shift();const t=Date.now();try{const r=await f();console.log('## '+n+' ('+(Date.now()-t)+' ms)\n'+JSON.stringify(r,null,1));}catch(e){console.log('## '+n+' ERROR '+String(e.message).slice(0,600));}}}));await browser.close();process.exit(0);}
