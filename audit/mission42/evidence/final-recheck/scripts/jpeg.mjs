const {imageDimensionsFromHeader:f}=await import(process.argv[2]+'/src/image-preprocess.js');const h=x=>Buffer.from(x,'hex');
const sof=(w,hh)=>h('ffc0001108'+hh.toString(16).padStart(4,'0')+w.toString(16).padStart(4,'0')+'03012200021101031101');const app=h('ffe000104a46494600010100000100010000');
const r=(n,b)=>console.log(n.padEnd(34),JSON.stringify(f(b,'image/jpeg')));
r('normal',Buffer.concat([h('ffd8'),app,sof(12000,12000),Buffer.alloc(20)]));for(const k of [1,16,17,64])r(`${k} stray before SOF`,Buffer.concat([h('ffd8'),app,Buffer.alloc(k),sof(12000,12000),Buffer.alloc(20)]));
r('stray right after SOI',Buffer.concat([h('ffd800'),app,sof(4032,3024),Buffer.alloc(20)]));r('progressive C2',Buffer.concat([h('ffd8'),app,h('ffc2'),sof(12000,12000).subarray(2),Buffer.alloc(20)]));
r('fake small SOF in junk then real',Buffer.concat([h('ffd8'),app,h('00'),sof(100,100),sof(12000,12000),Buffer.alloc(20)]));
