// Mission 42: which Persian and Pashto messages shipped in src/ are missing from the review registry? Usage: node translation-reconcile.mjs <root>
import {readFileSync,readdirSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const root=process.argv[2];const rows=JSON.parse(readFileSync(join(root,'docs/TRANSLATION-REVIEW.json'))).pendingStrings;
const by={};for(const r of rows)by[r.source]=(by[r.source]??0)+1;console.log('registered rows',rows.length,JSON.stringify(by,null,1));
console.log('statuses',JSON.stringify(rows.reduce((a,r)=>(a[r.status??r.reviewStatus??'none']=(a[r.status??r.reviewStatus??'none']??0)+1,a),{})));
const fa=new Set(rows.map(r=>r.fa)),ps=new Set(rows.map(r=>r.ps));
// every fa/ps leaf of the copy modules changed in Missions 37 to 41
for(const f of ['src/scan-recovery-copy.js']){const m=await import(pathToFileURL(join(root,f)).href);const c=m.scanRecoveryCopy;const keys=Object.keys(c.en);const miss=keys.filter(k=>!fa.has(c.fa[k])||!ps.has(c.ps[k]));console.log(f,'messages',keys.length,'not in registry',miss.length,miss.join(', '));}
// terminology: Persian must use دانشگاه and Pashto پوهنتون
let bad=0;for(const r of rows){if(/پوهنتون/.test(r.fa??'')){bad++;console.log('Persian uses the Pashto term:',r.source,r.key,r.fa);}if(/دانشگاه/.test(r.ps??'')){bad++;console.log('Pashto uses the Persian term:',r.source,r.key,r.ps);}}
console.log('terminology conflicts in registered rows',bad);
// Same term check over whole source lines tagged by language
for(const f of readdirSync(join(root,'src')).filter(f=>f.endsWith('.js'))){const t=readFileSync(join(root,'src',f),'utf8');let lang=null;t.split('\n').forEach((l,i)=>{const m=/^\s*(?:const\s+)?["']?(en|fa|ps)["']?\s*[:=]\s*[{\[]/.exec(l);if(m)lang=m[1];const s=l.match(/(['"`])(?:(?!\1).)*\1/g)??[];if(lang==='fa'&&/پوهنتون/.test(l)||lang==='ps'&&/دانشگاه/.test(l))console.log('check',f+':'+(i+1),lang,s.filter(x=>/پوهنتون|دانشگاه/.test(x)).slice(0,2).join(' ').slice(0,160));});}
