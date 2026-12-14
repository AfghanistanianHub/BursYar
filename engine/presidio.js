import {execFile} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('./presidio_scan.py',import.meta.url));

export function createPresidioGuard(executable=process.env.BURSYAR_PRESIDIO_PYTHON){
 if(!executable)return undefined;
 if(!isAbsolute(executable))throw Error('Presidio executable must be an absolute path');
 return (text,signal)=>new Promise((resolve,reject)=>{
  if(signal?.aborted || Buffer.byteLength(text)>48*1024)return reject(Error('Privacy scanner unavailable'));
  const child=execFile(executable,['-I','-B',script],{
   env:{LANG:'C.UTF-8'},
   encoding:'utf8',
   timeout:3000,
   killSignal:'SIGKILL',
   maxBuffer:4096,
   signal
  },(error,stdout)=>{
   const decision=stdout.trim();
   if(error || !['blocked','clear'].includes(decision))return reject(Error('Privacy scanner unavailable'));
   resolve(decision==='blocked');
  });
  child.stdin.on('error',()=>{});
  child.stdin.end(text,'utf8');
 });
}
