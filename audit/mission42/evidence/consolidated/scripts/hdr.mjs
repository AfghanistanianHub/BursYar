const {imageDimensionsFromHeader:f}=await import(process.env.AUDIT_ROOT+'/src/image-preprocess.js');
const sof=Buffer.from('ffc0001108'+'2ee0'+'2ee0'+'03012200021101031101','hex');const app=Buffer.from('ffe000104a46494600010100000100010000','hex');
console.log('normal 12000x12000',f(Buffer.concat([Buffer.from('ffd8','hex'),app,sof,Buffer.alloc(20)]),'image/jpeg'));console.log('one stray byte before SOF',f(Buffer.concat([Buffer.from('ffd8','hex'),app,Buffer.from('00','hex'),sof,Buffer.alloc(20)]),'image/jpeg'));
