import {openSync,closeSync,fstatSync,readSync,constants} from 'node:fs';

export function readSnapshotInput(path,maxBytes){
 let input;
 try{
  const file=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK);
  try{
   const info=fstatSync(file);
   if(!info.isFile() || info.size<1 || info.size>maxBytes)return {error:'Snapshot must be a regular file within the size limit'};
   input=Buffer.alloc(info.size);
   let offset=0;
   while(offset<input.length){
    const count=readSync(file,input,offset,input.length-offset,offset);
    if(!count)return {error:'Snapshot changed while it was being read'};
    offset+=count;
   }
   const after=fstatSync(file);
   if(after.size!==info.size || after.mtimeMs!==info.mtimeMs)return {error:'Snapshot changed while it was being read'};
  }finally{closeSync(file);}
 }catch{
  return {error:'Snapshot cannot be read'};
 }
 return {input};
}
