import {readFileSync,readdirSync} from 'fs';
const dir='src/',css=readdirSync(dir).filter(f=>f.endsWith('.css'));const js=readdirSync(dir).filter(f=>f.endsWith('.js')).map(f=>readFileSync(dir+f,'utf8')).join('\n');
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' '));
const all={};let txt='';for(const f of css){all[f]=strip(readFileSync(dir+f,'utf8'));txt+=all[f];}
const def={};for(const f of css)for(const m of all[f].matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:\s*([^;}]+)/g)){(def[m[1]]??=[]).push([f,m[2].trim()]);}
const used=new Map();for(const f of css)for(const m of all[f].matchAll(/var\(\s*(--[\w-]+)/g))used.set(m[1],(used.get(m[1])||0)+1);
for(const m of js.matchAll(/var\(\s*(--[\w-]+)/g))used.set(m[1],(used.get(m[1])||0)+1);
const setjs=new Set([...js.matchAll(/(--[\w-]+)/g)].map(m=>m[1]));
console.log('defined',Object.keys(def).length);
console.log('UNDEFINED',[...used.keys()].filter(k=>!def[k]&&!setjs.has(k)));
console.log('UNUSED',Object.keys(def).filter(k=>!used.has(k)&&!setjs.has(k)));
console.log('MULTI',Object.entries(def).filter(([k,v])=>new Set(v.map(x=>x[1])).size>1).map(([k,v])=>k+' => '+v.map(x=>x.join(':')).join(' | ')).join('\n'));
const cnt=(re)=>{const c={};let n=0;for(const f of css)for(const m of all[f].matchAll(re)){const k=m[0].toLowerCase();c[k]=(c[k]||0)+1;n++}return [n,Object.keys(c).length,Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,25)]};
console.log('HEX',JSON.stringify(cnt(/#[0-9a-fA-F]{3,8}\b(?![^{};]*\{)/g)));
console.log('!important',cnt(/!important/g)[0]);
const fs=cnt(/font-size:[^;}]+/g);console.log('FS',JSON.stringify([fs[0],fs[1],fs[2]]));
const hexByFile={};for(const f of css)hexByFile[f]={hex:(all[f].match(/#[0-9a-fA-F]{3,8}\b(?![^{};]*\{)/g)||[]).length,imp:(all[f].match(/!important/g)||[]).length,rules:(all[f].match(/\{/g)||[]).length,bytes:all[f].length,left:(all[f].match(/[;{\s](margin|padding)-(left|right):|[;{\s](left|right):|text-align:(left|right)/g)||[]).length};console.table(hexByFile);
const sp={};let on=0,off=0;const ok=new Set([0,1,2,4,8,16,24,32,40,48,56,64,72,80,96]);for(const f of css)for(const m of all[f].matchAll(/(?:^|[;{\s])(?:margin|padding|gap|row-gap|column-gap)[\w-]*:\s*([^;}]+)/g))for(const v of m[1].replace(/clamp\([^)]*\)|calc\([^)]*\)/g,'').matchAll(/(-?[\d.]+)px/g)){const n=Math.abs(+v[1]);if(ok.has(n))on++;else{off++;sp[n]=(sp[n]||0)+1}}console.log('SPACING on',on,'off',off,Object.entries(sp).sort((a,b)=>b[1]-a[1]).slice(0,25).join(' '));
const small=[];for(const f of css){all[f].split('\n').forEach((l,i)=>{for(const m of l.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)(px|rem)/g)){const p=m[2]=='px'?+m[1]:+m[1]*16;if(p<12)small.push(`${f}:${i+1} ${p}px`)}})}console.log('SMALL',small.join(', '));
