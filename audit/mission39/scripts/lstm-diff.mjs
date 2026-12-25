import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {join} from 'node:path';
const root=process.argv[2];const lstm=f=>{const b=gunzipSync(readFileSync(f));const n=b.readInt32LE(0),o=[...Array(n)].map((_,i)=>Number(b.readBigInt64LE(4+8*i)));const s=o[17],e=o.slice(18).find(x=>x>=0)??b.length;return b.subarray(s,e);};
for(const l of ['eng','fas','pus']){const a=lstm(join(root,'node_modules/@tesseract.js-data',l,'4.0.0_best_int',l+'.traineddata.gz')),c=lstm(join(root,'node_modules/@tesseract.js-data',l,'4.0.0',l+'.traineddata.gz'));
 // allow small insertions: greedy resync over a 64-byte window
 let i=0,j=0,same=0,diff=0,big=0;while(i<a.length&&j<c.length){if(a[i]===c[j]){same++;i++;j++;continue;}let ok=false;for(let d=1;d<=16&&!ok;d++){if(a.subarray(i+d,i+d+24).equals(c.subarray(j,j+24))){i+=d;ok=true;}else if(a.subarray(i,i+24).equals(c.subarray(j+d,j+d+24))){j+=d;ok=true;}}if(!ok){diff++;if(Math.abs(((a[i]<<24)>>24)-((c[j]<<24)>>24))>1)big++;i++;j++;}}
 console.log(l,'lstm bytes',a.length,c.length,'identical',same,'differing',diff,'differing by more than 1',big);}
