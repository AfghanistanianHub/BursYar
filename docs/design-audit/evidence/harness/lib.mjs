import {createRequire} from 'module';const req=createRequire(process.env.CAND+'/package.json');
const pw=req('@playwright/test');export const chromium={launch:o=>pw.chromium.launch({executablePath:'/opt/pw-browsers/chromium',...o})};export const Axe=req('@axe-core/playwright').default;
export const PROD='http://127.0.0.1:4300',DEV='http://127.0.0.1:4301';
export const authMock=(on=true)=>`let user=${on?`{uid:'audit-student',displayName:'Synthetic Student'}`:'null'};const o=new Set();function up(n){user=n;for(const f of o)f(user);}
export async function onAuthChange(f){o.add(f);setTimeout(()=>f(user),0);return ()=>o.delete(f);}
export async function signIn(){up({uid:'audit-student',displayName:'Synthetic Student'});}export async function signOut(){up(null);}
export async function getInferenceToken(){if(!user)throw Object.assign(Error('x'),{code:'signInRequired'});return user.uid;}
export async function accountAction(a){if(a==='takeRedirectIssue')return null;if(globalThis.__reset&&/reset/i.test(a))return {};throw Object.assign(Error('mock'),{code:'auth/invalid-credential'});}
export async function currentAccount(){return user?{uid:user.uid,displayName:'Synthetic Student',email:'synthetic.student@example.test',emailVerified:!globalThis.__unverified,usesPassword:true,providers:['password']}:null;}
export async function getAccountCapability(){return {authenticated:!!user,enrolled:!!user,enrollment:user?'enrolled':'closed_pilot'};}
export function keepSignedIn(){return false;}export function setKeepSignedIn(){} export async function recheckIdentity(){return user} export function identityEndsSession(){return false}`;
export async function open(browser,{lang='en',width=1440,height,signedIn=false,dev=signedIn,opts={}}={}){
 const ctx=await browser.newContext({viewport:{width,height:height??(width<=430?844:width<=1024?1024:900)},reducedMotion:'reduce',...opts});
 await ctx.addInitScript(l=>{try{localStorage.setItem('bursyar-language',l)}catch{}},lang);
 const page=await ctx.newPage();page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))page.errors.push(m.text())});
 const origin=dev?DEV:PROD;page.origin=origin;
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin&&u.protocol.startsWith('http'))return r.abort();
  if(dev&&u.pathname==='/src/auth.js')return r.fulfill({contentType:'text/javascript',body:authMock(signedIn)});
  if(!dev&&(u.pathname==='/health'||u.pathname.startsWith('/api/')))return r.fulfill({status:503,json:{}});return r.continue();});
 return page;}
export const ROUTES={home:['','#bx-hero-title'],find:['#/find','#research-search'],check:['#/check','#source-url'],prepare:['#/prepare','#document-upload-form'],privacy:['#/privacy','#legal-title'],terms:['#/terms','#legal-title']};
export const DASH={dashboard:'#dashboard',documents:'#dashboard/documents',saved:'#dashboard/saved',assessments:'#dashboard/assessments',verifications:'#dashboard/verifications',account:'#dashboard/account'};
export async function go(page,name){
 if(ROUTES[name]){const [h,r]=ROUTES[name];await page.goto(page.origin+'/?v='+name+h);await page.waitForSelector(r,{state:'visible',timeout:20000});}
 else{await page.goto(page.origin+'/?v='+name+DASH[name]);await page.waitForSelector('#student-dashboard:not([hidden]) h1',{state:'visible',timeout:30000});await page.waitForTimeout(900);}
 await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(250);}
// Measurements taken in the page
export const probe=()=>{
 const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0&&e.checkVisibility()};
 const sel=e=>{let s=e.tagName.toLowerCase();if(e.id)return s+'#'+e.id;const c=[...e.classList].slice(0,2).join('.');return (e.parentElement?.id?'#'+e.parentElement.id+'>':e.parentElement?.classList[0]?'.'+e.parentElement.classList[0]+'>':'')+s+(c?'.'+c:'')};
 const hid=e=>!!e.closest('[aria-hidden=true]');const W=innerWidth;
 const out={overflow:document.documentElement.scrollWidth-W,h1:[...document.querySelectorAll('h1')].filter(vis).length,height:document.documentElement.scrollHeight};
 const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),small={},clip=new Set(),off=new Set();let n;
 while(n=tw.nextNode()){if(!n.data.trim())continue;const e=n.parentElement;if(!e||['SCRIPT','STYLE','NOSCRIPT','OPTION'].includes(e.tagName)||!vis(e))continue;const s=getComputedStyle(e),f=parseFloat(s.fontSize);
  if(f<12&&!hid(e)){const k=sel(e)+'|'+f.toFixed(1);(small[k]??=[0,n.data.trim().slice(0,40)])[0]++}
  const rg=document.createRange();rg.selectNodeContents(n);const r=rg.getBoundingClientRect();if(r.width>1&&!hid(e)&&!e.closest('.skip-link')&&(r.right>W+1||r.left<-1)){let p=e,scroll=false;while(p&&p!==document.body){if(/auto|scroll/.test(getComputedStyle(p).overflowX))scroll=true;p=p.parentElement}if(!scroll)off.add(sel(e)+'|'+n.data.trim().slice(0,30))}
 }
 for(const e of document.querySelectorAll('body *')){const s=getComputedStyle(e);if(vis(e)&&!hid(e)&&/hidden|clip/.test(s.overflowX+s.overflowY)&&e.innerText?.trim()&&s.position!=='absolute'&&(e.scrollWidth>e.clientWidth+2&&s.overflowX!=='visible'||e.scrollHeight>e.clientHeight+3&&/hidden|clip/.test(s.overflowY))&&e.clientWidth>4)clip.add(sel(e)+` ${e.scrollWidth}/${e.clientWidth}x${e.scrollHeight}/${e.clientHeight}`)}
 const t24=[],t44=[];for(const e of document.querySelectorAll('a[href],button,select,summary,input:not([type=hidden]),textarea,[role=button],[role=tab]')){if(!vis(e)||e.closest('.skip-link'))continue;let r=e.getBoundingClientRect();if(e.matches('input[type=checkbox],input[type=radio]')){const l=e.closest('label');if(l)r={width:Math.max(r.width,l.getBoundingClientRect().width),height:Math.max(r.height,l.getBoundingClientRect().height)}}const inl=e.tagName==='A'&&getComputedStyle(e).display==='inline';const o=sel(e)+` ${Math.round(r.width)}x${Math.round(r.height)}`+(inl?' inline':'');if(r.width<23.5||r.height<23.5)t24.push(o);else if(r.width<43.5||r.height<43.5)t44.push(o)}
 const rgb=c=>{const m=c.match(/[\d.]+/g).map(Number);return m.length<4?[...m,1]:m};const lum=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};const cr=(a,b)=>{a=lum(a);b=lum(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
 const bg=e=>{while(e){const c=rgb(getComputedStyle(e).backgroundColor);if(c[3]>.95)return c;e=e.parentElement}return[255,255,255,1]};
 const ui={};for(const e of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea,.file-control')){if(!vis(e))continue;const s=getComputedStyle(e);const b=rgb(s.borderTopColor),o=bg(e.parentElement),i=bg(e);const w=parseFloat(s.borderTopWidth);const k=`${w?cr(b,o).toFixed(2):'none'} fill ${cr(i,o).toFixed(2)} ${s.borderTopColor}`;(ui[k]??=[]).push(sel(e))}
 const heads=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(e=>vis(e)&&!hid(e)).map(e=>+e.tagName[1]);const skips=heads.map((h,i)=>i&&h>heads[i-1]+1?`${heads[i-1]}>${h}@${i}`:0).filter(Boolean);
 return {...out,small,clip:[...clip].slice(0,25),off:[...off].slice(0,20),t24:[...new Set(t24)].slice(0,40),t44:[...new Set(t44)].slice(0,60),ui,skips,heads:heads.join('')}};
