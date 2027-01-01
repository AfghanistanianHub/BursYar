// Remembers, for this tab only, that a reading is running. A tab that runs out
// of memory is closed by the browser before any code can react, so the page can
// only notice afterwards that the last reading never ended.
// The mark is one fixed character: no file name, no text, no account.
const KEY='bursyar-reading-active';
let running=0;
const storage=()=>{try{return globalThis.sessionStorage??null;}catch{return null;}};
const clear=()=>{try{storage()?.removeItem(KEY);}catch{/* storage is optional */}};
export function readingStarted(){
 running++;
 try{storage()?.setItem(KEY,'1');}catch{/* storage is optional */}
 let ended=false;
 return ()=>{if(ended)return;ended=true;running--;if(!running)clear();};
}
// True once after a reading that never ended, false while one is running.
export function takeInterruptedReading(){
 if(running)return false;
 let found=false;
 try{found=storage()?.getItem(KEY)==='1';}catch{/* storage is optional */}
 if(found)clear();
 return found;
}
// Leaving or reloading the page on purpose is not a crash.
if(typeof window!=='undefined')window.addEventListener?.('pagehide',clear);
// Browsers report memory in coarse steps and only some of them report it.
export const smallMemoryDevice=(memory=globalThis.navigator?.deviceMemory)=>typeof memory==='number'&&memory>0&&memory<=2;
