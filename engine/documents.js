import {manualProfileUpdates,validProfileValue} from './profile-schema.js';
import {validatePersonalDetails} from './personal-details.js';
import {validateAiConsentRecord} from './ai-consent.js';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {isAbsolute,dirname} from 'node:path';
import {lstatSync,openSync,closeSync,constants} from 'node:fs';
import {prepareClaims,reviewClaims,mergeProfile} from './profile-staging.js';
import {isPlanRecord,isPlanId,isRequestId,planRecordBytes,MAX_ACTIVE_PLANS,MAX_PLANS_BYTES,TOMBSTONE_RETENTION_MS,MAX_TOMBSTONES} from './plan-record.js';
export class DocumentError extends Error {constructor(status){super('Document request unavailable');this.status=status;}}
// Local-only UTF-8 text document workflow. No external inference or authenticity check.
// Require a dedicated private directory; never re-use the quota database.
// plan_meta is deliberately tiny and bounded: it holds the two watermarks that
// survive tombstone pruning, so a stale device cannot resurrect a deletion the
// store no longer keeps a row for.
// Edit history is bounded by count *and* by bytes. Twenty entries at the
// component limit would exceed the whole snapshot ceiling on their own.
const MAX_HISTORY_ENTRIES=20;
const MAX_HISTORY_BYTES=64*1024;
const RESTORE_HISTORY_BYTES=256*1024;
const DOCUMENT_SCHEMA=`PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY, owner TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS profiles(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS personal_details(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS profile_history(owner TEXT NOT NULL,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS majority_transfers(source_owner TEXT PRIMARY KEY,target_owner TEXT NOT NULL, transferred_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ai_consent(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS plans(owner TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,updated_at TEXT NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,request_id TEXT,data TEXT,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS plan_meta(owner TEXT PRIMARY KEY, pruned_through TEXT, erased_at TEXT); CREATE TABLE IF NOT EXISTS saved_scholarships(owner TEXT PRIMARY KEY,version INTEGER NOT NULL,updated_at TEXT NOT NULL,request_id TEXT,data TEXT NOT NULL);`;
const MAX_SAVED_SCHOLARSHIPS=100;
// TXT stays at the original 12 KB cap. Locally extracted PDF/image text is
// bounded separately so multi-page academic documents can be reviewed without
// silent truncation; anything over the limit fails clearly.
const MAX_TXT_BYTES=12000,MAX_EXTRACTED_TEXT_BYTES=48000,MAX_PDF_PAGES=50;
function normalizePageProvenance(input,textLength){
 if(input===undefined||input===null)return null;
 if(typeof input!=='object'||Array.isArray(input))throw new DocumentError(400);
 if(Object.keys(input).some(key=>!['pageCount','selectedPages','partial','pages'].includes(key)))throw new DocumentError(400);
 const {pageCount,selectedPages,partial,pages}=input;
 if(!Number.isInteger(pageCount)||pageCount<1||pageCount>MAX_PDF_PAGES)throw new DocumentError(400);
 if(!Array.isArray(selectedPages)||!selectedPages.length||selectedPages.length>pageCount)throw new DocumentError(400);
 if(!selectedPages.every((page,index)=>Number.isInteger(page)&&page>=1&&page<=pageCount&&(index===0||page>selectedPages[index-1])))throw new DocumentError(400);
 if(typeof partial!=='boolean'||partial!==(selectedPages.length<pageCount))throw new DocumentError(400);
 if(!Array.isArray(pages)||pages.length!==selectedPages.length)throw new DocumentError(400);
 let previousEnd=0;const normalized=[];
 for(const [index,entry] of pages.entries()){
  if(!entry||typeof entry!=='object'||Array.isArray(entry))throw new DocumentError(400);
  if(Object.keys(entry).some(key=>!['page','method','chars','start','end'].includes(key)))throw new DocumentError(400);
  if(entry.page!==selectedPages[index]||!['text','ocr'].includes(entry.method))throw new DocumentError(400);
  if(!Number.isInteger(entry.chars)||entry.chars<0||entry.chars>MAX_EXTRACTED_TEXT_BYTES)throw new DocumentError(400);
  if(!Number.isInteger(entry.start)||!Number.isInteger(entry.end)||entry.start<previousEnd||entry.end!==entry.start+entry.chars||entry.end>textLength)throw new DocumentError(400);
  if(index>0&&entry.start!==previousEnd+1)throw new DocumentError(400);
  previousEnd=entry.end;
  normalized.push({page:entry.page,method:entry.method,chars:entry.chars,start:entry.start,end:entry.end});
 }
 if(normalized.length&&(normalized[0].start!==0||previousEnd!==textLength))throw new DocumentError(400);
 if(JSON.stringify({pageCount,selectedPages,partial,pages:normalized}).length>8192)throw new DocumentError(400);
 return {pageCount,selectedPages:[...selectedPages],partial,pages:normalized};
}
function sourcePageAt(pageProvenance,offset){
 if(!pageProvenance)return undefined;
 const page=pageProvenance.pages.find(entry=>offset>=entry.start&&offset<entry.end);
 return page?.page;
}
const isScholarshipId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id);
function parseSavedIds(ids){
 if(!Array.isArray(ids))throw new DocumentError(400);
 const out=[],seen=new Set();
 for(const id of ids){
  if(!isScholarshipId(id))throw new DocumentError(400);
  if(!seen.has(id)){seen.add(id);out.push(id);}
 }
 if(out.length>MAX_SAVED_SCHOLARSHIPS)throw new DocumentError(400);
 return out;
}
export class DocumentStore {
 constructor(path){
  if(!isAbsolute(path))throw Error('Absolute document database path required');
  const parent=lstatSync(dirname(path));
  if(parent.uid!==process.getuid()||!parent.isDirectory()||parent.isSymbolicLink()||(parent.mode&0o077))throw Error('Private document directory required');
  const fd=openSync(path,constants.O_CREAT|constants.O_RDWR|constants.O_NOFOLLOW,0o600);closeSync(fd);
  const file=lstatSync(path);if(file.uid!==process.getuid()||!file.isFile()||(file.mode&0o077))throw Error('Private document file required');
  this.db=new DatabaseSync(path);
  this.db.exec(DOCUMENT_SCHEMA);
 }
 // A request-scoped working copy; never a persistence fallback.
 static memory(){const store=Object.create(DocumentStore.prototype);store.db=new DatabaseSync(':memory:');store.db.exec(DOCUMENT_SCHEMA);return store;}
 restore(uid,state){
  if(state===null)return;
  if(!state||!Array.isArray(state.documents)||state.documents.length>10||!Array.isArray(state.history)||state.history.length>20||(state.profile!==null&&typeof state.profile!=='string')||(typeof state.profile==='string'&&Buffer.byteLength(state.profile)>131072))throw new DocumentError(503);
  // Older snapshots predate the watermarks. A snapshot is untrusted input, so
  // the optional block is validated exactly like every other field.
  const planMeta=state.planMeta===undefined||state.planMeta===null?{prunedThrough:null,erasedAt:null}:state.planMeta;
  const stamp=value=>value===null||(typeof value==='string'&&value.length>=20&&value.length<=40&&Number.isFinite(Date.parse(value)));
  if(typeof planMeta!=='object'||Array.isArray(planMeta)||!stamp(planMeta.prunedThrough??null)||!stamp(planMeta.erasedAt??null))throw new DocumentError(503);
  const owner=this.owner(uid);
  // Validate the entire untrusted snapshot before mutating the request-scoped store.
  let documents,profile,history,plans,personalDetails,aiConsent,savedScholarships=null;
  try{
   documents=state.documents.map(row=>{
    if(!row||typeof row.id!=='string'||!/^[a-f0-9-]{36}$/.test(row.id)||typeof row.data!=='string'||Buffer.byteLength(row.data)>131072)throw Error('Invalid document');
    const value=JSON.parse(row.data);
    if(!value||typeof value!=='object'||Array.isArray(value)||value.id!==row.id||typeof value.text!=='string'||typeof value.sha256!=='string'||!Array.isArray(value.pending)||createHash('sha256').update(value.text).digest('hex')!==value.sha256)throw Error('Invalid document');
    if(value.pageProvenance!==undefined)normalizePageProvenance(value.pageProvenance,value.text.length);
    return row;
   });
   if(new Set(documents.map(row=>row.id)).size!==documents.length)throw Error('Duplicate document');
   profile=state.profile===null?null:JSON.parse(state.profile);
   if(profile!==null&&(!profile||typeof profile!=='object'||Array.isArray(profile)))throw Error('Invalid profile');
   personalDetails=validatePersonalDetails(state.personalDetails===undefined?{}:state.personalDetails);
   // Student AI consent arrived after plans; older snapshots have none.
   aiConsent=state.aiConsent===undefined?null:validateAiConsentRecord(state.aiConsent);
   history=state.history.map(item=>{if(typeof item!=='string'||Buffer.byteLength(item)>131072)throw Error('Invalid history');const entry=JSON.parse(item);if(!entry||typeof entry!=='object'||Array.isArray(entry)||!Array.isArray(entry.fields)||!entry.previous||typeof entry.previous!=='object'||Array.isArray(entry.previous))throw Error('Invalid history');return item;});
   if(history.reduce((total,item)=>total+Buffer.byteLength(item),0)>RESTORE_HISTORY_BYTES)throw Error('Invalid history');
   // Plans arrived after the first deployed snapshot. A snapshot without them
   // is a valid older revision, never a corrupted one.
   plans=state.plans===undefined?[]:state.plans.map(row=>{
    if(!row||typeof row!=='object'||!isPlanId(row.id)||!Number.isSafeInteger(row.version)||row.version<1||typeof row.updatedAt!=='string'||!Number.isFinite(Date.parse(row.updatedAt))||(row.requestId!==null&&row.requestId!==undefined&&!isRequestId(row.requestId))||typeof row.deleted!=='boolean')throw Error('Invalid plan');
    if(row.deleted){if(row.record!==null)throw Error('Invalid plan');}
    else if(!isPlanRecord(row.record)||row.record.scholarshipId!==row.id||planRecordBytes(row.record)>32768)throw Error('Invalid plan');
    return {id:row.id,version:row.version,updated_at:row.updatedAt,deleted:row.deleted?1:0,request_id:row.requestId??null,data:row.deleted?null:JSON.stringify(row.record)};
   });
   if(plans.length>60||new Set(plans.map(row=>row.id)).size!==plans.length)throw Error('Invalid plans');
   if(state.savedScholarships!==undefined&&state.savedScholarships!==null){
    const s=state.savedScholarships;
    if(typeof s!=='object'||Array.isArray(s)||!Number.isSafeInteger(s.version)||s.version<1||typeof s.updatedAt!=='string'||!Number.isFinite(Date.parse(s.updatedAt))||(s.requestId!==null&&s.requestId!==undefined&&!isRequestId(s.requestId)))throw Error('Invalid savedScholarships');
    const ids=parseSavedIds(s.ids);
    savedScholarships={version:s.version,updated_at:s.updatedAt,request_id:s.requestId??null,data:JSON.stringify(ids)};
   }
  }catch{throw new DocumentError(503);}
  this.db.exec('BEGIN IMMEDIATE');
  try{
   for(const row of documents)this.db.prepare('INSERT INTO documents VALUES(?,?,?)').run(row.id,owner,row.data);
   if(profile!==null)this.db.prepare('INSERT INTO profiles VALUES(?,?)').run(owner,state.profile);
   if(Object.keys(personalDetails).length)this.db.prepare('INSERT INTO personal_details VALUES(?,?)').run(owner,JSON.stringify(personalDetails));
   if(aiConsent)this.db.prepare('INSERT INTO ai_consent VALUES(?,?)').run(owner,JSON.stringify(aiConsent));
   for(const item of history)this.db.prepare('INSERT INTO profile_history VALUES(?,?)').run(owner,item);
   for(const row of plans)this.db.prepare('INSERT INTO plans VALUES(?,?,?,?,?,?,?)').run(owner,row.id,row.version,row.updated_at,row.deleted,row.request_id,row.data);
   this.db.prepare('INSERT INTO plan_meta VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET pruned_through=excluded.pruned_through,erased_at=excluded.erased_at').run(owner,planMeta.prunedThrough??null,planMeta.erasedAt??null);
   // A restored snapshot is subject to the same byte budget as a live one, so a
   // legacy account cannot be restored into a state no later write can commit.
   this.trimProfileHistory(owner);
   if(savedScholarships)this.db.prepare('INSERT INTO saved_scholarships VALUES(?,?,?,?,?)').run(owner,savedScholarships.version,savedScholarships.updated_at,savedScholarships.request_id,savedScholarships.data);
   this.db.exec('COMMIT');
  }catch{
   this.db.exec('ROLLBACK');
   throw new DocumentError(503);
  }
 }
 snapshot(uid){const owner=this.owner(uid),personalDetails=this.personalDetails(uid),aiConsent=this.aiConsent(uid),savedRow=this.savedRow(owner);return {documents:this.db.prepare('SELECT id,data FROM documents WHERE owner=? ORDER BY rowid').all(owner).map(r=>({...r})),profile:this.db.prepare('SELECT data FROM profiles WHERE owner=?').get(owner)?.data??null,history:this.db.prepare('SELECT data FROM profile_history WHERE owner=? ORDER BY rowid').all(owner).map(r=>r.data),...(Object.keys(personalDetails).length?{personalDetails}:{}),...(aiConsent?{aiConsent}:{}),plans:this.planRows(owner).map(row=>({id:row.id,version:row.version,updatedAt:row.updated_at,deleted:!!row.deleted,requestId:row.request_id??null,record:row.data?JSON.parse(row.data):null})),planMeta:this.planMeta(owner),...(savedRow?{savedScholarships:{version:savedRow.version,updatedAt:savedRow.updated_at,requestId:savedRow.request_id??null,ids:JSON.parse(savedRow.data)}}:{})};}
 export(uid,{includePersonalDetails=true}={}){const personalDetails=includePersonalDetails?this.personalDetails(uid):{},aiConsent=this.aiConsent(uid);return {profile:this.profile(uid),...(Object.keys(personalDetails).length?{personalDetails}:{}),...(aiConsent?{aiConsent}:{}),documents:this.list(uid).map(d=>this.get(uid,d.id)),plans:this.exportPlans(uid),...(this.savedScholarships(uid).ids.length?{savedScholarships:this.savedScholarships(uid).ids}:{}),issuerAuthenticated:false};}
 isTransferred(uid){return !!this.db.prepare('SELECT 1 FROM majority_transfers WHERE source_owner=?').get(this.owner(uid));}
 owner(uid){if(typeof uid!=='string'||!uid||uid.length>128)throw new DocumentError(400);return createHash('sha256').update(uid).digest('hex');}
 assertWritable(uid){if(this.isTransferred(uid))throw new DocumentError(403);}

 upload(uid,input){
  this.assertWritable(uid);
  const owner=this.owner(uid);
  if(input?.consent!==true||input?.mime!=='text/plain'||typeof input.text!=='string'||!input.text.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/u.test(input.text))throw new DocumentError(400);
  // Extraction provenance is caller-reported, not an authenticity credential.
  // Reject unknown methods instead of allowing an untrusted 'verified' status.
  const extractionMethod=input.extractionMethod??'utf8_text';
  if(!['utf8_text','local_pdf_text_or_ocr','local_image_ocr','manual_transcription_from_image','manual_transcription_from_pdf'].includes(extractionMethod))throw new DocumentError(400);
  const maxTextBytes=extractionMethod==='utf8_text'?MAX_TXT_BYTES:MAX_EXTRACTED_TEXT_BYTES;
  if(Buffer.byteLength(input.text)>maxTextBytes)throw new DocumentError(400);
  const pageProvenance=normalizePageProvenance(input.pageProvenance,input.text.length);
  // A client-generated request identifier makes lost-response retries safe.
  // Legacy callers may omit it; malformed identifiers cannot bypass validation.
  if(input.requestId!==undefined&&(typeof input.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(input.requestId)))throw new DocumentError(400);
  const id=randomUUID(),claims=[];
  // Deliberately narrow extraction; preserve full original and exact line evidence.
  // A document must use these explicit field labels: Degree, IELTS Academic,
  // GPA and TOEFL iBT. Other text is retained for review, never parsed.
  let searchFrom=0;
  for(const line of input.text.split(/\r?\n/)){
   const found=input.text.indexOf(line,searchFrom),lineStart=found<0?searchFrom:found;
   searchFrom=lineStart+line.length+1;
   const sourcePage=sourcePageAt(pageProvenance,lineStart);
   const addClaim=claim=>claims.push(sourcePage===undefined?claim:{...claim,sourcePage});
   let m=/^Degree: (secondary|bachelor|master|doctorate)$/.exec(line);
   if(m)addClaim({field:'degree',value:m[1],sourceExcerpt:line});
   // Conservative exact-label translations for Afghan academic records.
   // Never infer degree equivalency from layout or an LLM guess.
   const localDegree=/^(?:مدرک تحصیلی|مقطع تحصیلی|درجه تحصیلی|تحصیلي کچه|تحصیلي درجه)\s*[:：]\s*(لیسانس|لېسانس|کارشناسی|ماستری|ماسټري|کارشناسی ارشد|دکترا|دوکتورا|دیپلم|دیپلوم|بکلوریا)$/u.exec(line.trim());
   if(localDegree){
    const degrees={'لیسانس':'bachelor','لېسانس':'bachelor','کارشناسی':'bachelor','ماستری':'master','ماسټري':'master','کارشناسی ارشد':'master','دکترا':'doctorate','دوکتورا':'doctorate','دیپلم':'secondary','دیپلوم':'secondary','بکلوریا':'secondary'};
    addClaim({field:'degree',value:degrees[localDegree[1]],sourceExcerpt:line});
   }
   m=/^IELTS Academic: overall=(\d(?:\.\d)?); listening=(\d(?:\.\d)?); reading=(\d(?:\.\d)?); writing=(\d(?:\.\d)?); speaking=(\d(?:\.\d)?)$/.exec(line);
   if(m&&m.slice(1).every(v=>Number(v)<=9&&Number.isInteger(Number(v)*2)))addClaim({field:'languageTest',value:{test:'IELTS Academic',overall:Number(m[1]),bands:Object.fromEntries(['listening','reading','writing','speaking'].map((n,i)=>[n,Number(m[i+2])]))},sourceExcerpt:line});
   m=/^GPA: (\d(?:\.\d{1,2})?)\/(4(?:\.0)?|5(?:\.0)?)$/.exec(line);
   if(m){const gpa=Number(m[1]),scale=Number(m[2]);if(gpa<=scale)addClaim({field:'gpa',value:{gpa,scale},sourceExcerpt:line});}
   const digits=line.replace(/[۰-۹]/gu,ch=>String(ch.charCodeAt(0)-0x06f0)).replace(/[٠-٩]/gu,ch=>String(ch.charCodeAt(0)-0x0660));
   const localGpa=/^(?:معدل|اوسط نمرات|د نمرو اوسط)\s*[:：]\s*(\d(?:\.\d{1,2})?)\s*\/\s*(4(?:\.0)?|5(?:\.0)?)$/u.exec(digits.trim());
   if(localGpa){const gpa=Number(localGpa[1]),scale=Number(localGpa[2]);if(gpa<=scale)addClaim({field:'gpa',value:{gpa,scale},sourceExcerpt:line});}
   m=/^TOEFL iBT: overall=(\d{1,3}); listening=(\d{1,2}); reading=(\d{1,2}); writing=(\d{1,2}); speaking=(\d{1,2})$/.exec(line);
   if(m){const n=m.slice(1).map(Number);if(n[0]<=120&&n.slice(1).every(v=>v<=30))addClaim({field:'languageTest',value:{test:'TOEFL iBT',overall:n[0],sections:Object.fromEntries(['listening','reading','writing','speaking'].map((k,i)=>[k,n[i+1]]))},sourceExcerpt:line});}
  }
  const duplicate=claims.some((c,i)=>claims.findIndex(x=>x.field===c.field)!==i);
  const record={id,text:input.text,requestId:input.requestId??null,sha256:createHash('sha256').update(input.text).digest('hex'),uploadedAt:new Date().toISOString(),consentVersion:1,extractionMethod,claimParser:'bounded_text_parser',authenticity:'not_verified',translationStatus:'not_assessed',consistency:duplicate?'discrepancy_requires_review':'not_assessed',...(pageProvenance?{pageProvenance}:{}),pending:duplicate?[]:prepareClaims(id,claims)};
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);
   if(input.requestId){
    for(const row of this.db.prepare('SELECT data FROM documents WHERE owner=?').all(owner)){
     const existing=JSON.parse(row.data);
     if(existing.requestId!==input.requestId)continue;
     // Old records labeled the bounded text parser as the extraction method.
     // Preserve lost-response retry compatibility with the previously deployed API.
     const existingMethod=existing.extractionMethod==='bounded_text_parser'?'utf8_text':existing.extractionMethod;
     if(existing.sha256!==record.sha256||existing.text!==record.text||existingMethod!==record.extractionMethod)throw new DocumentError(409);
     this.db.exec('COMMIT');return existing;
    }
   }
   // An identical upload is kept as its own consent event, but it is marked so the
   // reader and the library can say a copy already exists: ten silent duplicates
   // would fill the whole document quota with indistinguishable rows.
   for(const row of this.db.prepare('SELECT data FROM documents WHERE owner=?').all(owner)){
    const existing=JSON.parse(row.data);
    const existingMethod=existing.extractionMethod==='bounded_text_parser'?'utf8_text':existing.extractionMethod;
    if(existing.sha256===record.sha256&&existingMethod===record.extractionMethod){record.duplicateOf=existing.id;break;}
   }
   if(this.db.prepare('SELECT count(*) AS n FROM documents WHERE owner=?').get(owner).n>=10)throw new DocumentError(429);this.db.prepare('INSERT INTO documents VALUES(?,?,?)').run(id,owner,JSON.stringify(record));this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}
  return record;
 }
 get(uid,id){
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw new DocumentError(404);
  const row=this.db.prepare('SELECT data FROM documents WHERE id=? AND owner=?').get(id,this.owner(uid));
  if(!row)throw new DocumentError(404);return JSON.parse(row.data);
 }
 profile(uid){const row=this.db.prepare('SELECT data FROM profiles WHERE owner=?').get(this.owner(uid));return row?JSON.parse(row.data):{};}
 personalDetails(uid){
  const row=this.db.prepare('SELECT data FROM personal_details WHERE owner=?').get(this.owner(uid));
  return row?JSON.parse(row.data):{};
 }
 // The student's own AI-provider consent (see ai-consent.js). The caller
 // builds and checks the record against the live provider policy.
 aiConsent(uid){
  const row=this.db.prepare('SELECT data FROM ai_consent WHERE owner=?').get(this.owner(uid));
  return row?JSON.parse(row.data):null;
 }
 setAiConsent(uid,record){
  let value;try{value=validateAiConsentRecord(record);}catch{throw new DocumentError(400);}
  const owner=this.owner(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);this.db.prepare('INSERT INTO ai_consent VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(owner,JSON.stringify(value));this.db.exec('COMMIT');return value;}
  catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 withdrawAiConsent(uid){
  const owner=this.owner(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);this.db.prepare('DELETE FROM ai_consent WHERE owner=?').run(owner);this.db.exec('COMMIT');return {withdrawn:true};}
  catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 updatePersonalDetails(uid,input){
  if(input?.consent!==true)throw new DocumentError(400);
  let updates;
  try{updates=validatePersonalDetails(input.values,{patch:true});}catch{throw new DocumentError(400);}
  const owner=this.owner(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const next=this.personalDetails(uid);
   for(const [key,value] of Object.entries(updates)){
    if(value===null)delete next[key];else next[key]=value;
   }
   if(Object.keys(next).length)this.db.prepare('INSERT INTO personal_details VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(owner,JSON.stringify(next));
   else this.db.prepare('DELETE FROM personal_details WHERE owner=?').run(owner);
   this.db.exec('COMMIT');
   return next;
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 list(uid){return this.db.prepare('SELECT data FROM documents WHERE owner=?').all(this.owner(uid)).map(row=>{const r=JSON.parse(row.data);return {id:r.id,uploadedAt:r.uploadedAt,reviewed:!!r.reviewedAt,consistency:r.consistency,authenticity:r.authenticity,duplicateOf:r.duplicateOf??null};});}
 updateProfile(uid,input){
  this.assertWritable(uid);
  if(input?.consent!==true)throw new DocumentError(400);
  let updates;try{updates=manualProfileUpdates(input.values);}catch{throw new DocumentError(400);}
  const owner=this.owner(uid);this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);
   const current=this.profile(uid),next=structuredClone(current);
   for(const [key,value]of Object.entries(updates)){
    if(current[key]?.origin==='issuer_verified')throw new DocumentError(409);
    if(value===null)delete next[key];else next[key]=value;
   }
   this.db.prepare('INSERT INTO profile_history VALUES(?,?)').run(owner,JSON.stringify({updatedAt:new Date().toISOString(),previous:current,fields:Object.keys(updates)}));
   // Bound sensitive edit history independently of document count.
   this.trimProfileHistory(owner);
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(owner,JSON.stringify(next));
   this.db.exec('COMMIT');return next;
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 deleteProfile(uid){
  this.assertWritable(uid);const owner=this.owner(uid);this.db.exec('BEGIN IMMEDIATE');try{this.assertWritable(uid);this.db.prepare('DELETE FROM profiles WHERE owner=?').run(owner);this.db.prepare('DELETE FROM profile_history WHERE owner=?').run(owner);for(const row of this.db.prepare('SELECT id,data FROM documents WHERE owner=?').all(owner)){const doc=JSON.parse(row.data);for(const entry of doc.reviewHistory??[])entry.previousFact=null;this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(doc),row.id,owner);}this.db.exec('COMMIT');return {deleted:true};}catch(e){this.db.exec('ROLLBACK');throw e;}}
 review(uid,id,decisions){
  this.assertWritable(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);
   const record=this.get(uid,id);
   if(record.reviewedAt||record.consistency==='discrepancy_requires_review'||record.pending.length===0)throw new DocumentError(409);
   let updates;try{updates=reviewClaims(record.pending,decisions);}catch{throw new DocumentError(400);}
   // Manually transcribed text is a user assertion, never OCR-extracted evidence.
   // Retain sourceDocumentId for deletion, but do not assign document_extracted origin.
   if(['manual_transcription_from_image','manual_transcription_from_pdf'].includes(record.extractionMethod)){
    for(const fact of Object.values(updates)){
     fact.origin='user_declared';
     fact.claimIds=[];
     fact.reviewStatus='corrected_by_user';
    }
   }
   if(Object.entries(updates).some(([key,f])=>!validProfileValue(key,f.value)))throw new DocumentError(400);
   // The history keeps the field and the fact it replaced, so the reader can
   // show what was accepted, corrected or rejected without re-extracting text.
   const current=this.profile(uid),history=record.pending.map(c=>{
    const decision=decisions[c.id];
    // Store the decision as the action string plus its value, not the request
    // envelope, so the saved history reads the same forever.
    const action=decision&&typeof decision==='object'?decision.action:decision;
    return {claimId:c.id,field:c.field,sourcePage:c.sourcePage??null,decision:action,decisionValue:decision&&typeof decision==='object'&&'value'in decision?decision.value:null,previousFact:current[c.field]??null};
   });
   let profile;try{profile=mergeProfile(current,updates);}catch{throw new DocumentError(409);}
   record.reviewedAt=new Date().toISOString();record.reviewHistory=history;
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(this.owner(uid),JSON.stringify(profile));
   this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(record),id,this.owner(uid));
   this.db.exec('COMMIT');return profile;
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 // Guided field mapping (BY-12). The bounded parser recognises only exact
 // labels, so a real transcript may produce no claims at all. The student may
 // map a value by hand, but only from a line that exists verbatim in the stored
 // text. The value is their assertion (user_declared); the quoted document line
 // is the evidence it cites. Nothing is inferred, and every mapped fact stays
 // explicitly not verified.
 map(uid,id,input){
  this.assertWritable(uid);
  if(!input||typeof input!=='object'||Array.isArray(input)||!Array.isArray(input.fields)||!input.fields.length||input.fields.length>8)throw new DocumentError(400);
  // Only fields a guided form can label unambiguously; never free-form profile edits.
  const mappedFields=['degree','gpa','languageTest','courseStart','testExpiry'];
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const record=this.get(uid,id);
   const lines=new Set();
   for(const line of record.text.split(/\r?\n/)){const value=line.trim();if(value)lines.add(value);}
   const seen=new Set(),updates={};
   for(const entry of input.fields){
    if(!entry||typeof entry!=='object'||!mappedFields.includes(entry.field)||seen.has(entry.field))throw new DocumentError(400);
    seen.add(entry.field);
    if(typeof entry.sourceLine!=='string'||!entry.sourceLine.trim()||entry.sourceLine.length>500||!lines.has(entry.sourceLine.trim()))throw new DocumentError(400);
    if(!validProfileValue(entry.field,entry.value))throw new DocumentError(400);
    updates[entry.field]={
     value:structuredClone(entry.value),
     origin:'user_declared',
     claimIds:[],
     verificationStatus:'not_verified',
     sourceDocumentId:id,
     sourceExcerpt:entry.sourceLine.trim(),
     reviewStatus:'mapped_from_document'
    };
   }
   const current=this.profile(uid);
   for(const key of Object.keys(updates))if(current[key]?.origin==='issuer_verified')throw new DocumentError(409);
   let profile;try{profile=mergeProfile(current,updates);}catch{throw new DocumentError(409);}
   const mappedAt=new Date().toISOString();
   record.mapping=[...(record.mapping??[]),...input.fields.map(entry=>({field:entry.field,sourceExcerpt:entry.sourceLine.trim(),mappedAt}))];
   record.mappedAt=mappedAt;
   this.db.prepare('INSERT INTO profile_history VALUES(?,?)').run(this.owner(uid),JSON.stringify({updatedAt:mappedAt,previous:current,fields:Object.keys(updates)}));
   this.trimProfileHistory(this.owner(uid));
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(this.owner(uid),JSON.stringify(profile));
   this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(record),id,this.owner(uid));
   this.db.exec('COMMIT');return profile;
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 delete(uid,id){
  this.assertWritable(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);this.get(uid,id);const owner=this.owner(uid),profile=this.profile(uid);
   for(const [key,fact]of Object.entries(profile))if(fact.sourceDocumentId===id)delete profile[key];
   this.db.prepare('DELETE FROM documents WHERE owner=? AND id=?').run(owner,id);
   this.db.prepare('DELETE FROM profile_history WHERE owner=?').run(owner);
   for(const row of this.db.prepare('SELECT id,data FROM documents WHERE owner=?').all(owner)){const other=JSON.parse(row.data);if(other.reviewHistory){for(const h of other.reviewHistory)if(h.previousFact?.sourceDocumentId===id)h.previousFact=null;this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(other),row.id,owner);}}
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(owner,JSON.stringify(profile));
   this.db.exec('COMMIT');return {deleted:true};
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 // Application plans. Per-plan rows inside the owner snapshot give each plan
 // its own version, so two devices editing different plans converge instead of
 // overwriting each other, and a deletion is a tombstone the other device can
 // see rather than a silent absence.
 // Two durable watermarks per owner, O(1) regardless of how many plans exist:
 // prunedThrough is the newest deletion whose tombstone was removed, and
 // erasedAt is when the student erased their account data. Both outlive the
 // rows themselves, so a stale device still cannot silently recreate a record.
 planMeta(owner){const row=this.db.prepare('SELECT pruned_through,erased_at FROM plan_meta WHERE owner=?').get(owner);return {prunedThrough:row?.pruned_through??null,erasedAt:row?.erased_at??null};}
 listPlanMeta(uid){return this.planMeta(this.owner(uid));}
 setPlanMeta(owner,{prunedThrough,erasedAt}={}){
  const current=this.planMeta(owner);
  const latest=values=>values.filter(value=>typeof value==='string'&&Number.isFinite(Date.parse(value))).sort().pop()??null;
  const nextPruned=latest([current.prunedThrough,prunedThrough]);
  const nextErased=latest([current.erasedAt,erasedAt]);
  this.db.prepare('INSERT INTO plan_meta VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET pruned_through=excluded.pruned_through,erased_at=excluded.erased_at').run(owner,nextPruned,nextErased);
  return {prunedThrough:nextPruned,erasedAt:nextErased};
 }
 // Keep the newest edit-history entries that fit both budgets. The oldest
 // entries are dropped first; nothing outside this owner is touched.
 trimProfileHistory(owner){
  const rows=this.db.prepare('SELECT rowid AS id,LENGTH(CAST(data AS BLOB)) AS bytes FROM profile_history WHERE owner=? ORDER BY rowid DESC').all(owner);
  let total=0;const drop=[];
  for(const [index,row] of rows.entries()){total+=Number(row.bytes);if(index>=MAX_HISTORY_ENTRIES||total>MAX_HISTORY_BYTES)drop.push(row.id);}
  for(const id of drop)this.db.prepare('DELETE FROM profile_history WHERE rowid=? AND owner=?').run(id,owner);
  return drop.length;
 }
 // Tombstones are pruned by age and by cap, and every pruning advances the
 // owner's watermark to the newest deletion it removed. The cap therefore can
 // never create a window in which an old device silently revives a plan.
 prunePlanTombstones(owner,now=new Date()){
  const cutoff=new Date(now.getTime()-TOMBSTONE_RETENTION_MS).toISOString();
  const tombstones=this.db.prepare('SELECT id,updated_at FROM plans WHERE owner=? AND deleted=1 ORDER BY updated_at ASC,id').all(owner);
  const expired=tombstones.filter(row=>row.updated_at<cutoff);
  const remaining=tombstones.filter(row=>!expired.includes(row));
  const overflow=remaining.slice(0,Math.max(0,remaining.length-MAX_TOMBSTONES));
  const removed=[...expired,...overflow];
  for(const row of removed)this.db.prepare('DELETE FROM plans WHERE owner=? AND id=?').run(owner,row.id);
  if(removed.length)this.setPlanMeta(owner,{prunedThrough:removed.reduce((max,row)=>row.updated_at>max?row.updated_at:max,'')});
  return removed.length;
 }
 // A creation is stale when the record provably predates a deletion this owner
 // can no longer observe. `confirmNew` is the student's explicit re-creation; it
 // is the only way past the watermark, never another device's silent retry.
 staleCreate(owner,record){
  const horizon=this.planMeta(owner).prunedThrough;
  if(!horizon)return false;
  const evaluated=Date.parse(record?.plan?.evaluatedAt??'');
  return Number.isFinite(evaluated)&&evaluated<Date.parse(horizon);
 }
 planRows(owner){return this.db.prepare('SELECT id,version,updated_at,deleted,request_id,data FROM plans WHERE owner=? ORDER BY updated_at DESC,id').all(owner);}
 planView(row){return {id:row.id,version:row.version,updatedAt:row.updated_at,deleted:!!row.deleted,record:row.data?JSON.parse(row.data):null};}
 planRow(owner,id){return this.db.prepare('SELECT id,version,updated_at,deleted,request_id,data FROM plans WHERE owner=? AND id=?').get(owner,id)??null;}
 listPlans(uid){return this.planRows(this.owner(uid)).map(row=>this.planView(row));}
 exportPlans(uid){return this.db.prepare('SELECT data FROM plans WHERE owner=? AND deleted=0 ORDER BY updated_at DESC,id').all(this.owner(uid)).map(row=>JSON.parse(row.data));}
 putPlan(uid,id,input){
  this.assertWritable(uid);
  if(!isPlanId(id))throw new DocumentError(404);
  if(!input||typeof input!=='object'||!Number.isSafeInteger(input.version)||input.version<0||!isRequestId(input.requestId)||!isPlanRecord(input.record)||input.record.scholarshipId!==id||planRecordBytes(input.record)>32768)throw new DocumentError(400);
  const owner=this.owner(uid),now=new Date().toISOString();
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const existing=this.planRow(owner,id);
   // A lost response is retried with the same request id. Returning the
   // committed row keeps a retry idempotent instead of bumping the version or
   // reporting a conflict the student would have to resolve.
   if(existing&&existing.request_id===input.requestId){
    const view=this.planView(existing);
    // A retry repeats the committed operation: same expected version and the
    // same record. Reusing the key for another payload is not a replay, and
    // answering it with the old row would hide a lost write.
    const replay=!existing.deleted&&existing.version===input.version+1&&JSON.stringify(view.record)===JSON.stringify(input.record);
    this.db.exec('ROLLBACK');
    return replay?{ok:true,replayed:true,...view}:{ok:false,code:'conflict',current:view};
   }
   if(!existing&&input.version!==0){this.db.exec('ROLLBACK');return {ok:false,code:'conflict',current:null};}
   if(existing&&existing.version!==input.version){const view=this.planView(existing);this.db.exec('ROLLBACK');return {ok:false,code:'conflict',current:view};}
   const creating=!existing||existing.deleted;
   if(creating){
    // An observed tombstone is not a licence to recreate the record. Only the
    // student's explicit confirmation turns a deletion back into a plan.
    if(existing?.deleted&&input.confirmNew!==true){this.db.exec('ROLLBACK');return {ok:false,code:'stale',current:this.planView(existing)};}
    const active=this.db.prepare('SELECT count(*) AS n FROM plans WHERE owner=? AND deleted=0').get(owner).n;
    if(active>=MAX_ACTIVE_PLANS){this.db.exec('ROLLBACK');return {ok:false,code:'limit'};}
    // A tombstone is only pruned once it is old enough that a device which has
    // not synced for that long is already outside the retention promise. The
    // pruning advances the watermark, so the same stale device is still refused
    // after the row is gone.
    this.prunePlanTombstones(owner);
    if(input.confirmNew!==true&&this.staleCreate(owner,input.record)){this.db.exec('ROLLBACK');return {ok:false,code:'stale',current:null};}
   }
   // Refuse a write that would push the shared owner snapshot over its budget.
   // Failing here (before the row changes) is recoverable; failing at the
   // snapshot layer after the mutation would leave the outbox retrying forever.
   // Every other live plan counts, on creation as well as on update; the row
   // being written is excluded so an edit is measured against its new size.
   const existingBytes=Number(this.db.prepare('SELECT COALESCE(SUM(LENGTH(CAST(data AS BLOB))),0) AS b FROM plans WHERE owner=? AND deleted=0 AND id<>?').get(owner,id).b);
   if(existingBytes+planRecordBytes(input.record)>MAX_PLANS_BYTES){this.db.exec('ROLLBACK');return {ok:false,code:'limit'};}
   // A record without a `tasks` field comes from a client that predates
   // personal tasks. The account's tasks are the student's work, so an older
   // copy keeps them; an explicit empty list is how a client removes them.
   let record=input.record;
   if(existing&&!existing.deleted&&existing.data&&record.tasks===undefined){
    const stored=JSON.parse(existing.data);
    if(Array.isArray(stored.tasks)&&stored.tasks.length){
     record={...record,tasks:stored.tasks};
     // The older client's write was valid on its own. Shorten only the audit
     // history, never the student's work, to stay inside the record limit.
     while(planRecordBytes(record)>32768&&record.history.length>1)record={...record,history:record.history.slice(1)};
     if(!isPlanRecord(record)||planRecordBytes(record)>32768)throw new DocumentError(400);
    }
   }
   const version=(existing?.version??0)+1;
   this.db.prepare('INSERT INTO plans VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET version=excluded.version,updated_at=excluded.updated_at,deleted=excluded.deleted,request_id=excluded.request_id,data=excluded.data').run(owner,id,version,now,0,input.requestId,JSON.stringify(record));
   this.db.exec('COMMIT');
   return {ok:true,id,version,updatedAt:now,deleted:false,record};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 deletePlan(uid,id,input){
  this.assertWritable(uid);
  if(!isPlanId(id))throw new DocumentError(404);
  if(!input||typeof input!=='object'||!Number.isSafeInteger(input.version)||input.version<0||!isRequestId(input.requestId))throw new DocumentError(400);
  const owner=this.owner(uid),now=new Date().toISOString();
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const existing=this.planRow(owner,id);
   if(!existing){this.db.exec('ROLLBACK');return {ok:true,id,version:0,updatedAt:null,deleted:false,record:null};}
   if(existing.request_id===input.requestId){
    const view=this.planView(existing);
    // Only the same completed deletion replays. A key reused after a put must
    // not report that a still-live plan was deleted.
    const replay=!!existing.deleted&&existing.version===input.version+1;
    this.db.exec('ROLLBACK');
    return replay?{ok:true,replayed:true,...view}:{ok:false,code:'conflict',current:view};
   }
   if(existing.version!==input.version){const view=this.planView(existing);this.db.exec('ROLLBACK');return {ok:false,code:'conflict',current:view};}
   const version=existing.version+1;
   this.db.prepare('UPDATE plans SET version=?,updated_at=?,deleted=1,request_id=?,data=NULL WHERE owner=? AND id=?').run(version,now,input.requestId,owner,id);
   this.db.exec('COMMIT');
   return {ok:true,id,version,updatedAt:now,deleted:true,record:null};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 savedRow(owner){return this.db.prepare('SELECT version,updated_at,request_id,data FROM saved_scholarships WHERE owner=?').get(owner)??null;}
 savedScholarships(uid){
  const owner=this.owner(uid),row=this.savedRow(owner),erasedAt=this.planMeta(owner).erasedAt;
  return {...(row?{ids:JSON.parse(row.data),version:row.version,updatedAt:row.updated_at}:{ids:[],version:0,updatedAt:null}),...(erasedAt?{erasedAt}:{})};
 }
 updateSavedScholarships(uid,input){
  this.assertWritable(uid);
  if(!input||typeof input!=='object'||Array.isArray(input)||!Number.isSafeInteger(input.version)||input.version<0||!isRequestId(input.requestId))throw new DocumentError(400);
  const ids=parseSavedIds(input.ids);
  const owner=this.owner(uid),now=new Date().toISOString();
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const existing=this.savedRow(owner);
   const erasedAt=this.planMeta(owner).erasedAt??null;
   if((input.erasedAt??null)!==erasedAt){const current=this.savedScholarships(uid);this.db.exec('ROLLBACK');return {ok:false,code:'conflict',current};}
   if(existing&&existing.request_id===input.requestId){
    const current={ids:JSON.parse(existing.data),version:existing.version,updatedAt:existing.updated_at};
    this.db.exec('ROLLBACK');
    return existing.version===input.version+1&&JSON.stringify(ids)===existing.data?{ok:true,replayed:true,...current}:{ok:false,code:'conflict',current};
   }
   if(!existing&&input.version!==0){
    this.db.exec('ROLLBACK');
    return {ok:false,code:'conflict',current:{ids:[],version:0,updatedAt:null}};
   }
   if(existing&&existing.version!==input.version){
    const current={ids:JSON.parse(existing.data),version:existing.version,updatedAt:existing.updated_at};
    this.db.exec('ROLLBACK');
    return {ok:false,code:'conflict',current};
   }
   const version=(existing?.version??0)+1;
   this.db.prepare('INSERT INTO saved_scholarships VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET version=excluded.version,updated_at=excluded.updated_at,request_id=excluded.request_id,data=excluded.data').run(owner,version,now,input.requestId,JSON.stringify(ids));
   this.db.exec('COMMIT');
   return {ok:true,ids,version,updatedAt:now};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 eraseOwner(uid){
  this.assertWritable(uid);
  const owner=this.owner(uid);this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   for(const table of ['documents','profiles','personal_details','ai_consent','profile_history','plans','saved_scholarships'])this.db.prepare(`DELETE FROM ${table} WHERE owner=?`).run(owner);
   // The erasure becomes a watermark, so a device that still holds a copy of
   // the deleted plans cannot migrate it back into the account as if new.
   const now=new Date().toISOString();
   this.setPlanMeta(owner,{prunedThrough:now,erasedAt:now});
   this.db.exec('COMMIT');
   return {deleted:true};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 close(){this.db.close();}
}
