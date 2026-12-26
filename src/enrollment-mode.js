// Which enrollment the server says it is running. This only chooses wording: the
// server decides access on every private request, and until it names the public
// beta every screen keeps the closed-pilot text.
let mode='closed_pilot',probe=null;
const listeners=new Set();
export const enrollmentMode=()=>mode;
export const isPublicBeta=()=>mode==='public_beta';
export function setEnrollmentMode(value){
 const next=value==='public_beta'?'public_beta':'closed_pilot';
 if(next===mode)return;
 mode=next;
 for(const listener of [...listeners])try{listener(mode);}catch{/* a detached view must not break the others */}
}
export function onEnrollmentMode(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
// A signed-out visitor opening the registration form has not asked the server
// anything yet. /health is public, carries no account data and is asked once.
export function learnEnrollmentMode({fetchImpl=fetch,timeoutMs=60000}={}){
 if(!probe)probe=(async()=>{
  try{
   const response=await fetchImpl('/health',{credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(timeoutMs)});
   if(!response.ok||!/application\/json/i.test(response.headers?.get?.('content-type')??''))throw Error('No status');
   const body=await response.json();
   if(typeof body?.capabilities?.enrollment?.mode==='string')setEnrollmentMode(body.capabilities.enrollment.mode);
  }catch{probe=null;/* unknown keeps the closed-pilot wording; a later form asks again */}
  return mode;
 })();
 return probe;
}
