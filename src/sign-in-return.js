// Where a student was heading when they chose to sign in. Signing in replaces
// the panels, so without this the account dialog stays over the documents and
// keyboard focus falls back to the top of the page.
//
// Session storage keeps it through a full-page Google redirect. It holds a fixed
// word and a time: no address, file name or account detail.
const KEY='bursyar:sign-in-return:v1';
const TARGET='documents';
export const SIGN_IN_RETURN_MS=30*60*1000;
// One sign-in can rebuild the panel more than once (the account check announces
// the identity again), so the return holds for a moment after it is first used.
const SETTLE_MS=8000;
let usedAt=null;
const storage=()=>{try{return globalThis.sessionStorage??null;}catch{return null;}};
export function rememberDocumentReturn(now=Date.now()){
 usedAt=null;
 try{storage()?.setItem(KEY,JSON.stringify({target:TARGET,at:now}));}catch{/* storage blocked: sign-in still works */}
}
export function forgetDocumentReturn(){
 usedAt=null;
 try{storage()?.removeItem(KEY);}catch{/* storage blocked */}
}
export function claimDocumentReturn(now=Date.now()){
 if(usedAt!==null&&now-usedAt<SETTLE_MS)return true;
 let saved=null;
 try{saved=JSON.parse(storage()?.getItem(KEY)??'null');}catch{saved=null;}
 if(!saved)return false;
 forgetDocumentReturn();
 const age=now-saved.at;
 if(saved.target!==TARGET||!(age>=0&&age<=SIGN_IN_RETURN_MS))return false;
 usedAt=now;
 return true;
}
// `accepted` means the server let this account open its documents. A refused or
// unverified account keeps an open dialog, because that explains what to do.
export function returnToDocuments(section,{accepted=true}={}){
 if(!section?.isConnected||!section.getClientRects().length)return false;
 const account=document.querySelector('.site details.account');
 if(!accepted&&account?.open)return false;
 const active=document.activeElement;
 // Never pull a student out of something they have started to use meanwhile.
 if(active&&active!==document.body&&!account?.contains(active)&&!section.contains(active))return false;
 if(section.contains(active)&&active.isConnected&&!account?.open)return false;
 if(!claimDocumentReturn())return false;
 const heading=section.querySelector('h2');
 const settle=()=>{
  if(!heading?.isConnected)return;
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start'});
 };
 const dialog=account?.querySelector('.account-dialog');
 if(dialog?.open){
  // The dialog's own close handler gives focus back to the account button. This
  // listener was added after it, so it runs next and moves on to the documents.
  dialog.addEventListener('close',settle,{once:true});
  dialog.close();
 }else{
  if(account?.open)account.open=false;
  settle();
 }
 return true;
}
