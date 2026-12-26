import {start,draw,pg,multiPagePdf,report} from './lib.mjs';
const which=process.argv[2],label=process.argv[3]??'merged';
const cases={
 async plainjpg(h){const b=await draw(h);return ['a.jpg','image/jpeg',b];},
 async trailer(h){const b=await draw(h);return ['samsung.jpg','image/jpeg',Buffer.concat([b,Buffer.from('0000010a080000003136363434','hex'),Buffer.from('SEFHj\0\0\0SEFT')])];},
 async nulpad(h){return ['pad.jpg','image/jpeg',Buffer.concat([await draw(h),Buffer.alloc(16)])];},
 async truncated(h){const b=await draw(h);return ['cut.jpg','image/jpeg',b.subarray(0,b.length>>1)];},
 async fakepng(){return ['x.png','image/png',Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452','hex'),Buffer.alloc(200,7)])];},
 async heic(){return ['IMG_1.jpg','image/jpeg',Buffer.concat([Buffer.from('\0\0\0\x18ftypheic\0\0\0\0'),Buffer.alloc(500)])];},
 async mid_big(h){const b=await draw(h);return ['mix.pdf','application/pdf',multiPagePdf([pg(b),pg(b),{...pg(b,1275,1650,{x:0,y:0,width:4000,height:5000}),width:4000,height:5000,mediaBox:[0,0,4000,5000]}])];},
 async mid_corrupt(h){const b=await draw(h);const bad=Buffer.from(b);bad.fill(0,2,bad.length-2);return ['mix.pdf','application/pdf',multiPagePdf([pg(b),pg(b),pg(bad)])];},
};
const h=await start();h.page.setDefaultTimeout(60000);
const [name,mimeType,buffer]=await cases[which](h);
await h.ui.load({name,mimeType,buffer});const t=await report(h,`${label} ${which}`);
console.log('  GPA lines in text:',t.split('3.41').length-1,'| console',JSON.stringify(h.log.console).slice(0,200));await h.stop();process.exit(0);
