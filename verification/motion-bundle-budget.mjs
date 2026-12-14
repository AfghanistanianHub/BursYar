import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
const dir=resolve('dist');
const manifest=JSON.parse(readFileSync(resolve(dir,'.vite/manifest.json'),'utf8'));
const entry=Object.keys(manifest).find(key=>manifest[key].isEntry);
const motion=Object.keys(manifest).find(key=>key.endsWith('/motion-story.js'));
assert(entry&&motion,'Expected app entry and Motion dynamic entry');
function closure(key,seen=new Set()){
 if(seen.has(key))return seen;
 seen.add(key);
 for(const child of manifest[key]?.imports??[])closure(child,seen);
 return seen;
}
const initial=closure(entry),optional=closure(motion);
assert(!initial.has(motion),'Motion must not be statically imported by the entry');
function measure(keys){
 const files=[...new Set([...keys].map(k=>manifest[k]?.file).filter(f=>f?.endsWith('.js')))];
 return files.map(file=>{
  const bytes=readFileSync(resolve(dir,file));
  return {file,raw:bytes.length,gzip:gzipSync(bytes).length};
 });
}
const startup=measure(initial),deferred=measure([...optional].filter(key=>!initial.has(key)));
const total=rows=>rows.reduce((n,r)=>n+r.gzip,0);
console.log(JSON.stringify({startup,deferred,startupGzip:total(startup),motionGzip:total(deferred)},null,2));
assert(deferred.length>0,'Expected deferred Motion assets');
assert(total(deferred)<=100*1024,'Provisional optional Motion budget: 100 KiB gzip');
