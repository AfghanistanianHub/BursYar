import {execFile} from 'node:child_process';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('./presidio_scan.py',import.meta.url));
// Fixed inputs for the authenticated readiness probe. They contain no user data
// and no document/profile field. The probe returns a decision only, never text.
const SYNTHETIC_BLOCKED='Synthetic contact: synthetic.readiness@example.test';
const SYNTHETIC_CLEAR='Applicants must provide an academic transcript.';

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

// A readiness result says only whether the configured scanner answered both fixed
// synthetic probes correctly. It never includes an executable path, environment
// value, matched text, or a claim about arbitrary source text.
export async function describePresidioReadiness(guard,{configured=typeof guard==='function',configurationInvalid=false}={}){
 if(configurationInvalid)return Object.freeze({state:'unavailable',configured:true,reason:'configuration_invalid'});
 if(typeof guard!=='function'){
  return Object.freeze({state:'unavailable',configured:configured===true,reason:configured?'scanner_unavailable':'not_configured'});
 }
 try{
  if(await guard(SYNTHETIC_BLOCKED)!==true)return Object.freeze({state:'unavailable',configured:true,reason:'self_test_failed'});
  if(await guard(SYNTHETIC_CLEAR)!==false)return Object.freeze({state:'unavailable',configured:true,reason:'self_test_failed'});
  return Object.freeze({state:'ready',configured:true,reason:'synthetic_self_test_passed'});
 }catch{
  return Object.freeze({state:'unavailable',configured:true,reason:'scanner_unavailable'});
 }
}
