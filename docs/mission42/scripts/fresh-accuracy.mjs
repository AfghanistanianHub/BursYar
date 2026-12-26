// Held-out OCR benchmark. Usage: node heldout.mjs <root> <mode> <label> <out.json>
// Fixtures share nothing with Mission 38's: other fonts, layouts, wording, random values and capture faults.
import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';import {writeFileSync,mkdirSync} from 'node:fs';
const root=resolve(process.argv[2]),mode=process.argv[3],label=process.argv[4],out=process.argv[5];
const imp=p=>import(pathToFileURL(join(root,p)).href);
const {createServer}=await import(pathToFileURL(join(root,'node_modules/vite/dist/node/index.js')).href);const {chromium}=(await import(pathToFileURL(join(root,'node_modules/playwright/index.js')).href)).default;
const {multiPagePdf}=await import(pathToFileURL(join(process.env.AUDIT_ROOT??process.argv[2],'verification/fixtures/synthetic-pdf.mjs')).href);
const {DocumentStore}=await imp('engine/documents.js');const {mkdtempSync}=await import('node:fs');const {tmpdir}=await import('node:os');const store=new DocumentStore(join(mkdtempSync(join(tmpdir(),'ho-')),'d.db'));let up=0;const extractAcademicClaims=text=>{if(!text.trim())return [];const r=store.upload('u'+up++,{consent:true,mime:'text/plain',text,extractionMethod:'local_pdf_text_or_ocr'});return r.pending;};
let s=+(process.env.SEED??20391225);const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));const pick=a=>a[ri(0,a.length-1)];
const half=()=>ri(10,17)/2;
const conds={
 sans200:{w:1700,font:'Liberation Sans'},
 dejavuSerif150:{w:1275,font:'DejaVu Serif',q:.7},
 freeSerif100dpi:{w:850,font:'FreeSerif',q:.8},
 interSmall170:{w:1445,font:'Inter',scale:.6,q:.7},
 phoneShadowLeft:{w:1600,font:'Liberation Serif',shadow:-.55,rot:1.3,q:.55,blur:.7},
 noisyCopy:{w:1500,font:'Carlito',noise:38,q:.6}
};
if(process.env.COND==='hard')for(const k of Object.keys(conds)){delete conds[k];}
if(process.env.COND==='hard')Object.assign(conds,{ // Mission 42 conditions, not used by any earlier mission
 tilt3deg:{w:1600,font:'Liberation Serif',rot:3,q:.6},blurHeavy:{w:1500,font:'DejaVu Sans',blur:1.6,q:.5},faxBW:{w:1000,font:'Liberation Sans',bw:true,q:.8},jpegQ25:{w:1200,font:'FreeSerif',q:.25},shadowRightTilt:{w:1300,font:'Carlito',shadow:.7,rot:-2,q:.5,blur:.5},tinyPrint:{w:1700,font:'Liberation Sans',scale:.5,noise:20,q:.7}});
const defs=[];
for(const [cond,c] of Object.entries(conds))for(let i=0;i<3;i++){const id=`HU-${ri(10000,99999)}-${ri(100,999)}`,g=(ri(200,400)/100).toFixed(2),b=[half(),half(),half(),half()],ov=Math.round((b[0]+b[1]+b[2]+b[3])/4*2)/2,date=`20${ri(18,26)}-0${ri(1,9)}-${ri(10,28)}`,cr=ri(118,164);const deg=pick([['Bachelor of Arts','bachelor'],['Master of Science','master'],['Bachelor of Engineering','bachelor']]);
 defs.push({id:`en_${cond}_${i}`,cond,lang:'eng',c,lines:['Balkh Sample Institute - invented record','Registry number: '+id,'Degree: '+deg[0],`Total credits passed ${cr}`,`GPA: ${g}/4.0`,`IELTS Academic: overall=${ov.toFixed(1)}; listening=${b[0].toFixed(1)}; reading=${b[1].toFixed(1)}; writing=${b[2].toFixed(1)}; speaking=${b[3].toFixed(1)}`,'Issued on '+date,'Not a real certificate. For tests only.'],
 bound:[['Registry',id],['credits',String(cr)],['GPA',g+'/4.0'],['Issued',date],['overall','='+ov.toFixed(1)],['istening','='+b[0].toFixed(1)],['eading','='+b[1].toFixed(1)],['riting','='+b[2].toFixed(1)],['peaking','='+b[3].toFixed(1)]],exp:{degree:deg[1],gpa:+g,languageTest:ov+'|'+b.join('|')}});}
for(const [lang,font] of [['fas','DejaVu Sans'],['pus','FreeSerif']])for(let i=0;i<3;i++){const g=(ri(200,400)/100).toFixed(2);const fa=lang==='fas';const w=i===2?850:1700;const v=`${g}/4.0`;const pd=v.replace(/\d/g,d=>String.fromCharCode(0x6f0+ +d)).replaceAll('.','٫');
 defs.push({id:`${lang}_${i}`,cond:lang,lang,c:{w,font,q:.8,rtl:true},lines:fa?['سند ساختگی برای آزمایش','پوهنتون نمونه هرات','مدرک تحصیلی: لیسانس','معدل: '+(i===1?pd:v),'تعداد کریدت 136']:['جوړ شوی سند د ازموینې لپاره','د هرات نمونه پوهنتون','درجه تحصیلی: لېسانس','د نمرو اوسط: '+(i===1?pd:v),'کریډیټونه 136'],bound:[[fa?'معدل':'اوسط',v],['136','136']],exp:{degree:'bachelor',gpa:+g}});}
const server=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,ws:false}});await server.listen();const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
const browser=await chromium.launch({args:['--no-sandbox']});const page=await (await browser.newContext()).newPage();
await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));await page.goto(origin+'/');
const render=d=>page.evaluate(async({lines,c})=>{const w=c.w,h=Math.round(w*1.294);let k=document.createElement('canvas');k.width=w;k.height=h;let g=k.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);if(c.rot){g.translate(w/2,h/2);g.rotate(c.rot*Math.PI/180);g.translate(-w/2,-h/2);}g.fillStyle='#1a1a1a';const base=w/1700*(c.scale??1);lines.forEach((t,i)=>{g.font=`${Math.round((i?35:46)*base)}px "${c.font}"`;if(c.rtl){g.direction='rtl';g.textAlign='right';}g.fillText(t,c.rtl?w*.92:w*.08,h*(.1+i*.085));});g.setTransform(1,0,0,1,0,0);
 if(c.blur){const n=document.createElement('canvas');n.width=w;n.height=h;const q=n.getContext('2d');q.filter=`blur(${c.blur}px)`;q.drawImage(k,0,0);k=n;g=q;g.filter='none';}
 if(c.shadow){const q=c.shadow<0?g.createLinearGradient(w,0,0,h):g.createLinearGradient(0,0,w,h);q.addColorStop(0,'rgba(20,20,30,0)');q.addColorStop(1,`rgba(20,20,30,${Math.abs(c.shadow)})`);g.fillStyle=q;g.fillRect(0,0,w,h);}
 if(c.noise){let z=7;const im=g.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){z=(z*1103515245+12345)%2147483648;const v=Math.max(0,Math.min(255,im.data[i]+(z/2147483648-.5)*2*c.noise));im.data[i]=im.data[i+1]=im.data[i+2]=v;}g.putImageData(im,0,0);}
 if(c.bw){const im=g.getImageData(0,0,w,h);for(let i=0;i<im.data.length;i+=4){const v=im.data[i]>150?255:0;im.data[i]=im.data[i+1]=im.data[i+2]=v;}g.putImageData(im,0,0);}
 return k.toDataURL('image/jpeg',c.q??.9).split(',')[1];},{lines:d.lines,c:d.c});
const lev=(a,b)=>{a=[...a];b=[...b];let p=b.map((_,i)=>i+1);p.unshift(0);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(p[j]+1,n[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=n;}return p[b.length];};
const norm=t=>t.normalize('NFC').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-0x6f0).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-0x660).replace(/٫/g,'.').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c-\u200f]/g,'').replace(/\s+/g,' ').trim();
const rows=[];if(process.env.DUMP)mkdirSync(process.env.DUMP,{recursive:true});
for(const d of defs){const b64=await render(d);if(process.env.DUMP)writeFileSync(join(process.env.DUMP,d.id+'.jpg'),Buffer.from(b64,'base64'));const h=Math.round(d.c.w*1.294);const pdf=multiPagePdf([{image:{bytes:Buffer.from(b64,'base64'),width:d.c.w,height:h},rect:{x:0,y:0,width:612,height:792}}]);
 const r=await page.evaluate(async({b,lang,mode})=>{const m=await import('/src/document-extraction.js');const f=new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'x.pdf',{type:'application/pdf'});const t=performance.now();try{const o=await m.extractDocumentText(f,{ocrLanguage:lang,...(mode==='baseline'?{}:mode==='low'?{mode:'standard',lowMemory:true}:{mode}),timeoutMs:600000});const p=o.review?.pages?.[0];return {text:o.text,ms:performance.now()-t,status:p?.status,conf:p?.confidence,low:p?.lowConfidenceLines?.map(x=>x.text)};}catch(e){return {err:e.code||String(e),ms:performance.now()-t,text:''};}},{b:pdf.toString('base64'),lang:d.lang,mode});
 const ref=norm(d.lines.join(' ')),hyp=norm(r.text);const ls=r.text.split('\n').map(norm);const bound=d.bound.map(([k,v])=>{const re=new RegExp(v.replace(/[.*+?^${}()|[\]\\/=]/g,'\\$&')+'(?![0-9.])');return ls.some(l=>{const i=l.indexOf(k);if(i<0)return false;const seg=l.slice(i,k.match(/overall|istening|eading|riting|peaking/)?i+k.length+6:undefined).replace(/= /,'=');return re.test(seg);});});
 const claims=extractAcademicClaims(r.text);const res={};for(const [f,v] of Object.entries(d.exp)){const c=claims.filter(x=>x.field===f);if(!c.length){res[f]='missing';continue;}const val=c.map(x=>f==='degree'?x.value:f==='gpa'?x.value.gpa:[x.value.overall,...['listening','reading','writing','speaking'].map(n=>x.value.bands?.[n])].join('|'));if(val.every(x=>x===v))res[f]='right';else {const lines=c.map(x=>x.sourceExcerpt??'');res[f]=`WRONG ${val.join(' & ')} (true ${v}) uncertain=${c.some(x=>x.uncertain)} pageStatus=${r.status} lowLine=${(r.low??[]).some(t=>lines.some(l=>l.includes(t)||t.includes(l)))}`;}}
 rows.push({id:d.id,cond:d.cond,err:r.err,wer:lev(ref.split(' ').map(x=>x),hyp.split(' '))/ref.split(' ').length,cer:lev(ref,hyp)/[...ref].length,bound:bound.filter(Boolean).length,of:bound.length,claims:res,ms:Math.round(r.ms),conf:r.conf,status:r.status,text:r.text});
 console.log(label,d.id,r.err??'','CER',(rows.at(-1).cer*100).toFixed(1),'fields',rows.at(-1).bound+'/'+rows.at(-1).of,JSON.stringify(res),Math.round(r.ms)+'ms',r.status??'',r.conf??'');}
await browser.close();await server.close();writeFileSync(out,JSON.stringify(rows,null,1));
