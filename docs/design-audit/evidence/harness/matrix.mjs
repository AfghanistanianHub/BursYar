import {writeFileSync} from 'fs';import {chromium,Axe,open,go,probe} from './lib.mjs';
const [mode,shard,of]=[process.argv[2],+process.argv[3],+process.argv[4]];
const W=[320,360,375,390,414,430,768,820,1024,1280,1440,1920],AX=new Set([320,390,768,1440]);
const names=mode==='out'?['home','find','check','prepare','privacy','terms']:['dashboard','documents','saved','assessments','verifications','account'];
let jobs=[];for(const lang of ['en','fa','ps'])for(const width of W)jobs.push({lang,width});if(mode==='land')jobs=['en','fa','ps'].flatMap(lang=>[[667,375],[844,390],[1024,768]].map(([width,height])=>({lang,width,height})));
jobs=jobs.filter((_,i)=>i%of===shard);const b=await chromium.launch();const res=[];
for(const j of jobs){const page=await open(b,{...j,signedIn:mode==='in'});
 for(const name of mode==='land'?['home','find','check','prepare']:names){const r={browser:'chromium',mode,...j,name};try{await go(page,name);Object.assign(r,await page.evaluate(probe));
  if(AX.has(j.width)&&mode!=='land'){const a=await new Axe({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();r.axe=a.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes.slice(0,4).map(x=>x.target.join(' ')+' :: '+(x.any[0]?.message||'').slice(0,140))}))}
  if([320,390,768,1440].includes(j.width))await page.screenshot({path:`shots/${name}-${j.lang}-${j.width}.png`,fullPage:true});}catch(e){r.error=String(e.message).slice(0,300)}
  r.errors=page.errors.splice(0);res.push(r)}await page.context().close()}
await b.close();writeFileSync(`out/${mode}-${shard}.json`,JSON.stringify(res));console.log(mode,shard,res.length,'errs',res.filter(r=>r.error).map(r=>r.name+r.lang+r.width+r.error).slice(0,4));
