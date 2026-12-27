// The OCR model set in use. The browser keeps a downloaded model in IndexedDB
// under this name, so a new set is fetched instead of reusing an older one.
export const OCR_MODEL_SET='4.0.0_best_int';
export const OCR_MODEL_CACHE=`bursyar-${OCR_MODEL_SET}`;
const DATABASE='keyval-store',STORE='keyval';
const isOldModel=key=>typeof key==='string'&&key.endsWith('.traineddata')&&!key.startsWith(`${OCR_MODEL_CACHE}/`);
// Remove models stored by earlier releases (up to 23 MB each). Never fails and
// never creates the database.
export function removeOldModels(factory=globalThis.indexedDB){
 return new Promise(resolve=>{
  try{
   const request=factory.open(DATABASE);
   request.onupgradeneeded=()=>request.transaction.abort();
   request.onerror=event=>{event?.preventDefault?.();resolve(0);};
   request.onblocked=()=>resolve(0);
   request.onsuccess=()=>{
    const database=request.result;
    const finish=count=>{database.close();resolve(count);};
    try{
     if(!database.objectStoreNames.contains(STORE)){finish(0);return;}
     const transaction=database.transaction(STORE,'readwrite'),store=transaction.objectStore(STORE);
     let removed=0;
     const keys=store.getAllKeys();
     keys.onsuccess=()=>{for(const key of keys.result)if(isOldModel(key)){store.delete(key);removed++;}};
     transaction.oncomplete=()=>finish(removed);
     transaction.onerror=transaction.onabort=()=>finish(0);
    }catch{finish(0);}
   };
  }catch{resolve(0);}
 });
}
