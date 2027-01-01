import {manualProfileUpdates,validProfileValue} from './profile-schema.js';
import {validatePersonalDetails} from './personal-details.js';
import {validateAiConsentRecord} from './ai-consent.js';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {isAbsolute,dirname} from 'node:path';
import {guardDatabase,rollBack} from './sqlite-guard.js';
import {lstatSync,openSync,closeSync,constants} from 'node:fs';
import {prepareClaims,reviewClaims,mergeProfile} from './profile-staging.js';
import {extractAcademicClaims} from './academic-parser.js';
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
const DOCUMENT_SCHEMA=`PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY, owner TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS profiles(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS personal_details(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS profile_history(owner TEXT NOT NULL,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS majority_transfers(source_owner TEXT PRIMARY KEY,target_owner TEXT NOT NULL, transferred_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS ai_consent(owner TEXT PRIMARY KEY,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS plans(owner TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,updated_at TEXT NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,request_id TEXT,data TEXT,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS plan_meta(owner TEXT PRIMARY KEY, pruned_through TEXT, erased_at TEXT); CREATE TABLE IF NOT EXISTS saved_scholarships(owner TEXT PRIMARY KEY,version INTEGER NOT NULL,updated_at TEXT NOT NULL,request_id TEXT,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS document_tombstones(owner TEXT NOT NULL,id TEXT NOT NULL,request_id TEXT,deleted_at TEXT NOT NULL,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS document_request_tombstones(owner TEXT NOT NULL,request_id TEXT NOT NULL,PRIMARY KEY(owner,request_id));`;
const OCR_LANGUAGES=['auto','eng','fas','pus','mixed'];
const PAGE_STATUSES=['ok','review'];
const MAX_DOCUMENT_TOMBSTONES=50;
// Request-key tombstones are separate from the 50 metadata tombstones above:
// pruning an old document tombstone must not make its upload key usable again.
// Five thousand compact UUID keys stay far below the snapshot ceiling and cover
// more than a lifetime of deletes for one account.
const MAX_DOCUMENT_REQUEST_TOMBSTONES=5000;
const MAX_PAGE_PROVENANCE_BYTES=32768;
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
  if(Object.keys(entry).some(key=>!['page','method','chars','start','end','confidence','status','warnings','language','unreadable'].includes(key)))throw new DocumentError(400);
  if(entry.page!==selectedPages[index]||!['text','ocr'].includes(entry.method))throw new DocumentError(400);
  if(!Number.isInteger(entry.chars)||entry.chars<0||entry.chars>MAX_EXTRACTED_TEXT_BYTES)throw new DocumentError(400);
  if(!Number.isInteger(entry.start)||!Number.isInteger(entry.end)||entry.start<previousEnd||entry.end!==entry.start+entry.chars||entry.end>textLength)throw new DocumentError(400);
  if(index>0&&entry.start!==previousEnd+1)throw new DocumentError(400);
  if(entry.confidence!==undefined&&(typeof entry.confidence!=='number'||!Number.isFinite(entry.confidence)||entry.confidence<0||entry.confidence>100))throw new DocumentError(400);
  if(entry.status!==undefined&&!PAGE_STATUSES.includes(entry.status))throw new DocumentError(400);
  if(entry.language!==undefined&&!OCR_LANGUAGES.includes(entry.language))throw new DocumentError(400);
  if(entry.unreadable!==undefined&&typeof entry.unreadable!=='boolean')throw new DocumentError(400);
  let warnings;
  if(entry.warnings!==undefined){
   if(!Array.isArray(entry.warnings)||entry.warnings.length>20||!entry.warnings.every(code=>typeof code==='string'&&/^[a-z0-9_]{1,64}$/.test(code)))throw new DocumentError(400);
   warnings=[...new Set(entry.warnings)];
  }
  previousEnd=entry.end;
  normalized.push({page:entry.page,method:entry.method,chars:entry.chars,start:entry.start,end:entry.end,
   ...(entry.confidence!==undefined?{confidence:Math.round(entry.confidence*100)/100}:{}),
   ...(entry.status!==undefined?{status:entry.status}:{}),
   ...(warnings!==undefined?{warnings}:{}),
   ...(entry.language!==undefined?{language:entry.language}:{}),
   ...(entry.unreadable!==undefined?{unreadable:entry.unreadable}:{})});
 }
 if(normalized.length&&(normalized[0].start!==0||previousEnd!==textLength))throw new DocumentError(400);
 if(JSON.stringify({pageCount,selectedPages,partial,pages:normalized}).length>MAX_PAGE_PROVENANCE_BYTES)throw new DocumentError(400);
 return {pageCount,selectedPages:[...selectedPages],partial,pages:normalized};
}
// Line numbers the student changed before saving. Like the extraction method it
// is reported by the caller and can only lower how a value is described.
function normalizeEditedLines(input,text){
 if(input===undefined)return new Set();
 const lineCount=text.split('\n').length;
 if(!Array.isArray(input)||!input.every((line,index)=>Number.isInteger(line)&&line>=0&&line<lineCount&&(index===0||line>input[index-1])))throw new DocumentError(400);
 return new Set(input);
}
// Which value lines of a saved document the student typed. Documents edited before the
// lines were stored fall back to their hand-typed pages and marked values.
function savedEditedLines(record){
 if(Array.isArray(record.editedLines))return new Set(record.editedLines);
 const saved=new Set(),textLines=record.text.split('\n');
 const lineAt=offset=>record.text.slice(0,offset).split('\n').length-1;
 for(const page of record.pageProvenance?.pages??[])if(page.warnings?.includes('manual_transcription')){
  for(let line=lineAt(page.start);line<=lineAt(Math.max(page.start,page.end-1));line+=1)saved.add(line);
 }
 for(const claim of record.pending)if(claim.studentEdited===true)textLines.forEach((line,index)=>{if(line.trim()===claim.sourceExcerpt.trim())saved.add(index);});
 return saved;
}
function sourcePageAt(pageProvenance,offset){
 if(!pageProvenance)return undefined;
 const page=pageProvenance.pages.find(entry=>offset>=entry.start&&offset<entry.end);
 return page?.page;
}
function documentTitle(text){
 const first=String(text??'').split(/\r?\n/).map(line=>line.trim()).find(Boolean)??'';
 return [...first].slice(0,80).join('');
}
function storedReviewFacts(record){
 if(record.reviewFacts&&typeof record.reviewFacts==='object'&&!Array.isArray(record.reviewFacts))return record.reviewFacts;
 const history=Array.isArray(record.reviewHistory)?record.reviewHistory:[];
 if(!record.reviewedAt||!Array.isArray(record.pending)||!history.length)return {};
 const decisions={};
 for(const entry of history){
  if(!entry||typeof entry.claimId!=='string')continue;
  const action=entry.decision&&typeof entry.decision==='object'?entry.decision.action:entry.decision;
  if(!['accept','correct','reject'].includes(action))continue;
  decisions[entry.claimId]={action,...(action==='correct'?{value:entry.decisionValue}:{})};
 }
 try{
  const facts=reviewClaims(record.pending,decisions);
  if(['manual_transcription_from_image','manual_transcription_from_pdf'].includes(record.extractionMethod)){
   for(const fact of Object.values(facts)){fact.origin='user_declared';fact.claimIds=[];fact.reviewStatus='corrected_by_user';}
  }
  return facts;
 }catch{return {};}
}
function storedMappedFacts(record){
 return record.mappedFacts&&typeof record.mappedFacts==='object'&&!Array.isArray(record.mappedFacts)?record.mappedFacts:{};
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
 constructor(path,{maxBytes}={}){
  if(!isAbsolute(path))throw Error('Absolute document database path required');
  const parent=lstatSync(dirname(path));
  if(parent.uid!==process.getuid()||!parent.isDirectory()||parent.isSymbolicLink()||(parent.mode&0o077))throw Error('Private document directory required');
  const fd=openSync(path,constants.O_CREAT|constants.O_RDWR|constants.O_NOFOLLOW,0o600);closeSync(fd);
  const file=lstatSync(path);if(file.uid!==process.getuid()||!file.isFile()||(file.mode&0o077))throw Error('Private document file required');
  this.db=new DatabaseSync(path);
  try{this.db.exec(DOCUMENT_SCHEMA);guardDatabase(this.db,{maxBytes});}catch(error){this.db.close();throw error;}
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
  let documents,profile,history,plans,personalDetails,aiConsent,savedScholarships=null,documentTombstones=[],documentRequestTombstones=[];
  try{
   documents=state.documents.map(row=>{
    if(!row||typeof row.id!=='string'||!/^[a-f0-9-]{36}$/.test(row.id)||typeof row.data!=='string'||Buffer.byteLength(row.data)>131072)throw Error('Invalid document');
    const value=JSON.parse(row.data);
    if(!value||typeof value!=='object'||Array.isArray(value)||value.id!==row.id||typeof value.text!=='string'||typeof value.sha256!=='string'||!Array.isArray(value.pending)||createHash('sha256').update(value.text).digest('hex')!==value.sha256)throw Error('Invalid document');
    if(value.pageProvenance!==undefined)normalizePageProvenance(value.pageProvenance,value.text.length);
    return row;
   });
   if(new Set(documents.map(row=>row.id)).size!==documents.length)throw Error('Duplicate document');
   documentTombstones=state.documentTombstones===undefined?[]:state.documentTombstones.map(row=>{
    if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!/^[a-f0-9-]{36}$/.test(row.id))throw Error('Invalid document tombstone');
    if(row.requestId!==null&&row.requestId!==undefined&&(typeof row.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(row.requestId)))throw Error('Invalid document tombstone');
    if(typeof row.deletedAt!=='string'||!Number.isFinite(Date.parse(row.deletedAt)))throw Error('Invalid document tombstone');
    return {id:row.id,requestId:row.requestId??null,deletedAt:row.deletedAt};
   });
   if(documentTombstones.length>MAX_DOCUMENT_TOMBSTONES||new Set(documentTombstones.map(row=>row.id)).size!==documentTombstones.length)throw Error('Invalid document tombstone');
   documentRequestTombstones=state.documentRequestTombstones===undefined?[]:state.documentRequestTombstones;
   if(!Array.isArray(documentRequestTombstones)||documentRequestTombstones.length>MAX_DOCUMENT_REQUEST_TOMBSTONES||!documentRequestTombstones.every(requestId=>typeof requestId==='string'&&/^[a-f0-9-]{36}$/.test(requestId))||new Set(documentRequestTombstones).size!==documentRequestTombstones.length)throw Error('Invalid document request tombstone');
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
   for(const row of documentTombstones)this.db.prepare('INSERT INTO document_tombstones VALUES(?,?,?,?)').run(owner,row.id,row.requestId,row.deletedAt);
   for(const requestId of documentRequestTombstones)this.db.prepare('INSERT OR IGNORE INTO document_request_tombstones VALUES(?,?)').run(owner,requestId);
   for(const row of documentTombstones)if(row.requestId)this.db.prepare('INSERT OR IGNORE INTO document_request_tombstones VALUES(?,?)').run(owner,row.requestId);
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
   rollBack(this.db);
   throw new DocumentError(503);
  }
 }
 snapshot(uid){const owner=this.owner(uid),personalDetails=this.personalDetails(uid),aiConsent=this.aiConsent(uid),savedRow=this.savedRow(owner);return {documents:this.db.prepare('SELECT id,data FROM documents WHERE owner=? ORDER BY rowid').all(owner).map(r=>({...r})),profile:this.db.prepare('SELECT data FROM profiles WHERE owner=?').get(owner)?.data??null,history:this.db.prepare('SELECT data FROM profile_history WHERE owner=? ORDER BY rowid').all(owner).map(r=>r.data),...(Object.keys(personalDetails).length?{personalDetails}:{}),...(aiConsent?{aiConsent}:{}),plans:this.planRows(owner).map(row=>({id:row.id,version:row.version,updatedAt:row.updated_at,deleted:!!row.deleted,requestId:row.request_id??null,record:row.data?JSON.parse(row.data):null})),planMeta:this.planMeta(owner),...(savedRow?{savedScholarships:{version:savedRow.version,updatedAt:savedRow.updated_at,requestId:savedRow.request_id??null,ids:JSON.parse(savedRow.data)}}:{}),documentTombstones:this.db.prepare('SELECT id,request_id,deleted_at FROM document_tombstones WHERE owner=? ORDER BY deleted_at ASC,id ASC').all(owner).map(row=>({id:row.id,requestId:row.request_id??null,deletedAt:row.deleted_at})),documentRequestTombstones:this.db.prepare('SELECT request_id FROM document_request_tombstones WHERE owner=? ORDER BY rowid ASC').all(owner).map(row=>row.request_id)};}
 // The owner's download also holds the earlier profile versions that are kept.
 // A family member's does not: those are values the student replaced.
 export(uid,{includePersonalDetails=true}={}){const profileHistory=includePersonalDetails?this.db.prepare('SELECT data FROM profile_history WHERE owner=? ORDER BY rowid').all(this.owner(uid)).map(row=>JSON.parse(row.data)):[],personalDetails=includePersonalDetails?this.personalDetails(uid):{},aiConsent=this.aiConsent(uid);return {profile:this.profile(uid),...(profileHistory.length?{profileHistory}:{}),...(Object.keys(personalDetails).length?{personalDetails}:{}),...(aiConsent?{aiConsent}:{}),documents:this.list(uid).map(d=>this.get(uid,d.id)),plans:this.exportPlans(uid),...(this.savedScholarships(uid).ids.length?{savedScholarships:this.savedScholarships(uid).ids}:{}),issuerAuthenticated:false};}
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
  const ocrLanguage=input.ocrLanguage??null;
  if(ocrLanguage!==null&&!OCR_LANGUAGES.includes(ocrLanguage))throw new DocumentError(400);
  const editedLines=normalizeEditedLines(input.editedLines,input.text);
  if(input.readFromImage!==undefined&&typeof input.readFromImage!=='boolean')throw new DocumentError(400);
  // Editing can drop the page data of a PDF. Its values then count as read from
  // a picture unless the reader reports that every page had real text.
  const unknownPagesRead=extractionMethod==='local_pdf_text_or_ocr'&&!pageProvenance&&input.readFromImage!==false;
  // A client-generated request identifier makes lost-response retries safe.
  // Legacy callers may omit it; malformed identifiers cannot bypass validation.
  if(input.requestId!==undefined&&(typeof input.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(input.requestId)))throw new DocumentError(400);
  const id=randomUUID(),claims=[],editedValueLines=new Set();
  // Deliberately narrow extraction; preserve full original and exact line evidence.
  // The bounded parser (Mission 38) recognises explicit labels: Degree,
  // IELTS Academic, GPA and TOEFL iBT. Other text is retained for review,
  // never parsed. Tolerant forms are flagged uncertain for human review.
  for(const claim of extractAcademicClaims(input.text)){
   const sourcePage=sourcePageAt(pageProvenance,claim.start);
   const {start,...rest}=claim;
   // Values read from a picture can hold a wrong digit that looks right.
   const readFromImage=extractionMethod==='local_image_ocr'||unknownPagesRead||(sourcePage!==undefined&&pageProvenance.pages.find(page=>page.page===sourcePage)?.method==='ocr');
   const line=input.text.slice(0,start).split('\n').length-1,studentEdited=editedLines.has(line);
   if(studentEdited)editedValueLines.add(line);
   claims.push({...rest,...(studentEdited?{studentEdited:true}:{}),...(sourcePage===undefined?{}:{sourcePage}),...(readFromImage?{readFromImage:true}:{})});
  }
  const duplicate=claims.some((c,i)=>claims.findIndex(x=>x.field===c.field)!==i);
  const record={id,text:input.text,requestId:input.requestId??null,sha256:createHash('sha256').update(input.text).digest('hex'),uploadedAt:new Date().toISOString(),consentVersion:1,extractionMethod,claimParser:'bounded_text_parser',authenticity:'not_verified',translationStatus:'not_assessed',consistency:duplicate?'discrepancy_requires_review':'not_assessed',...(ocrLanguage?{ocrLanguage}:{}),...(pageProvenance?{pageProvenance}:{}),...(editedValueLines.size?{editedLines:[...editedValueLines]}:{}),pending:duplicate?[]:prepareClaims(id,claims)};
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
    // A deleted document must not return through a stale lost-response retry
    // that still carries the old idempotency key.
    if(this.db.prepare('SELECT 1 FROM document_tombstones WHERE owner=? AND request_id=?').get(owner,input.requestId)||this.db.prepare('SELECT 1 FROM document_request_tombstones WHERE owner=? AND request_id=?').get(owner,input.requestId))throw new DocumentError(409);
   }
   // An identical upload is kept as its own consent event, but it is marked so the
   // reader and the library can say a copy already exists: ten silent duplicates
   // would fill the whole document quota with indistinguishable rows.
   for(const row of this.db.prepare('SELECT data FROM documents WHERE owner=?').all(owner)){
    const existing=JSON.parse(row.data);
    const existingMethod=existing.extractionMethod==='bounded_text_parser'?'utf8_text':existing.extractionMethod;
    if(existing.sha256===record.sha256&&existingMethod===record.extractionMethod){record.duplicateOf=existing.id;break;}
   }
   if(this.db.prepare('SELECT count(*) AS n FROM documents WHERE owner=?').get(owner).n>=10)throw new DocumentError(429);this.db.prepare('INSERT INTO documents VALUES(?,?,?)').run(id,owner,JSON.stringify(record));this.db.exec('COMMIT');}catch(e){rollBack(this.db);throw e;}
  return record;
 }
 // Manual transcription of one saved page before review. Replaces only that
 // page's text, keeps all other page offsets valid, and re-extracts pending
 // claims with the changed lines marked as the student's own statement.
 updatePage(uid,id,input){
  this.assertWritable(uid);
  if(!input||typeof input!=='object'||Array.isArray(input)||!Number.isInteger(input.page)||input.page<1||input.page>MAX_PDF_PAGES||typeof input.text!=='string'||!input.text.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/u.test(input.text))throw new DocumentError(400);
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const owner=this.owner(uid),record=this.get(uid,id);
   if(record.reviewedAt||(Array.isArray(record.mapping)&&record.mapping.length))throw new DocumentError(409);
   let updatedText,pages=null,startOffset=0,endOffset=record.text.length;
   if(record.pageProvenance&&Array.isArray(record.pageProvenance.pages)&&record.pageProvenance.pages.length){
    const found=record.pageProvenance.pages.find(entry=>entry.page===input.page);
    if(!found)throw new DocumentError(404);
    updatedText=record.text.slice(0,found.start)+input.text+record.text.slice(found.end);
    if(Buffer.byteLength(updatedText)>MAX_EXTRACTED_TEXT_BYTES)throw new DocumentError(400);
    let cursor=0;
    pages=record.pageProvenance.pages.map((entry,index)=>{
     if(index) cursor+=1;
     const chars=entry.page===input.page?input.text.length:entry.chars;
     const next={...entry,chars,start:cursor,end:cursor+chars};
     if(entry.page===input.page){
      next.status='review';delete next.confidence;delete next.unreadable;
      next.warnings=[...new Set([...(Array.isArray(entry.warnings)?entry.warnings.filter(code=>code!=='ocr_unreadable'&&code!=='ocr_content_rejected'):[]),'manual_transcription'])];
     }
     cursor=next.end;return next;
    });
    if(cursor!==updatedText.length)throw new DocumentError(400);
    startOffset=found.start;endOffset=found.end;
   }else{
    if(input.page!==1)throw new DocumentError(404);
    updatedText=input.text;
    if(Buffer.byteLength(updatedText)>MAX_EXTRACTED_TEXT_BYTES)throw new DocumentError(400);
   }
   const lineAt=offset=>updatedText.slice(0,offset).split('\n').length-1;
   const editedLines=new Set(),firstLine=lineAt(startOffset),lastLine=lineAt(startOffset+input.text.length);
   // Keep earlier edits on the other pages; lines after this page move with it.
   // A page ends where its separator starts, so its closing blank lines count too.
   const previousLastLine=record.text.slice(0,endOffset).split('\n').length-1;
   for(const line of savedEditedLines(record)){
    if(line<firstLine)editedLines.add(line);
    else if(line>previousLastLine)editedLines.add(line+lastLine-previousLastLine);
   }
   for(let line=firstLine;line<=lastLine;line+=1)editedLines.add(line);
   const pageProvenance=pages?{...record.pageProvenance,pages}:null;
   const claims=[],editedValueLines=new Set();
   for(const claim of extractAcademicClaims(updatedText)){
    const sourcePage=pageProvenance?sourcePageAt(pageProvenance,claim.start):undefined;
    const {start,...rest}=claim;
    const sourceEntry=sourcePage===undefined?null:pages.find(page=>page.page===sourcePage);
    const readFromImage=record.extractionMethod==='local_image_ocr'||(record.extractionMethod==='local_pdf_text_or_ocr'&&!pageProvenance)||sourceEntry?.method==='ocr';
    const line=lineAt(start),studentEdited=editedLines.has(line);
    // Values are read line by line, so only lines that hold one need keeping.
    if(studentEdited)editedValueLines.add(line);
    claims.push({...rest,...(studentEdited?{studentEdited:true}:{}),...(sourcePage===undefined?{}:{sourcePage}),...(readFromImage?{readFromImage:true}:{})});
   }
   const duplicate=claims.some((claim,index)=>claims.findIndex(other=>other.field===claim.field)!==index);
   record.text=updatedText;record.editedLines=[...editedValueLines].sort((a,b)=>a-b);
   record.sha256=createHash('sha256').update(updatedText).digest('hex');
   if(pageProvenance)record.pageProvenance=pageProvenance;
   record.consistency=duplicate?'discrepancy_requires_review':'not_assessed';
   record.pending=duplicate?[]:prepareClaims(id,claims);
   delete record.duplicateOf;
   for(const row of this.db.prepare('SELECT data FROM documents WHERE owner=? AND id<>?').all(owner,id)){
    const other=JSON.parse(row.data);const otherMethod=other.extractionMethod==='bounded_text_parser'?'utf8_text':other.extractionMethod;
    if(other.sha256===record.sha256&&otherMethod===record.extractionMethod){record.duplicateOf=other.id;break;}
   }
   this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(record),id,owner);
   this.db.exec('COMMIT');return record;
  }catch(e){rollBack(this.db);throw e;}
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
  catch(error){rollBack(this.db);throw error;}
 }
 withdrawAiConsent(uid){
  const owner=this.owner(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{this.assertWritable(uid);this.db.prepare('DELETE FROM ai_consent WHERE owner=?').run(owner);this.db.exec('COMMIT');return {withdrawn:true};}
  catch(error){rollBack(this.db);throw error;}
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
  }catch(error){rollBack(this.db);throw error;}
 }
 list(uid){return this.db.prepare('SELECT data FROM documents WHERE owner=? ORDER BY rowid').all(this.owner(uid)).map(row=>{
  const r=JSON.parse(row.data);
  const pages=Array.isArray(r.pageProvenance?.pages)?r.pageProvenance.pages:[];
  return {id:r.id,title:documentTitle(r.text),uploadedAt:r.uploadedAt,reviewed:!!r.reviewedAt,consistency:r.consistency,authenticity:r.authenticity,duplicateOf:r.duplicateOf??null,
   pageCount:r.pageProvenance?.pageCount??(['utf8_text','local_image_ocr','manual_transcription_from_image'].includes(r.extractionMethod)?1:null),
   selectedPages:pages.length,
   unreadablePages:pages.filter(page=>page.chars===0||page.unreadable===true||(Array.isArray(page.warnings)&&page.warnings.some(code=>code==='ocr_unreadable'||code==='ocr_content_rejected'))).map(page=>page.page),
   ...(r.ocrLanguage?{ocrLanguage:r.ocrLanguage}:{})};
 });}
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
  }catch(e){rollBack(this.db);throw e;}
 }
 deleteProfile(uid){
  this.assertWritable(uid);const owner=this.owner(uid);this.db.exec('BEGIN IMMEDIATE');try{this.assertWritable(uid);this.db.prepare('DELETE FROM profiles WHERE owner=?').run(owner);this.db.prepare('DELETE FROM profile_history WHERE owner=?').run(owner);for(const row of this.db.prepare('SELECT id,data FROM documents WHERE owner=?').all(owner)){const doc=JSON.parse(row.data);for(const collection of [doc.reviewHistory,doc.mapping])if(Array.isArray(collection))for(const entry of collection)if(entry)entry.previousFact=null;this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(doc),row.id,owner);}this.db.exec('COMMIT');return {deleted:true};}catch(e){rollBack(this.db);throw e;}}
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
   record.reviewedAt=new Date().toISOString();record.reviewHistory=history;record.reviewFacts=structuredClone(updates);
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(this.owner(uid),JSON.stringify(profile));
   this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(record),id,this.owner(uid));
   this.db.exec('COMMIT');return profile;
  }catch(e){rollBack(this.db);throw e;}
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
   record.mapping=[...(record.mapping??[]),...input.fields.map(entry=>({field:entry.field,sourceExcerpt:entry.sourceLine.trim(),mappedAt,value:structuredClone(entry.value),previousFact:current[entry.field]??null}))];
   record.mappedFacts={...(record.mappedFacts??{}),...structuredClone(updates)};
   record.mappedAt=mappedAt;
   this.db.prepare('INSERT INTO profile_history VALUES(?,?)').run(this.owner(uid),JSON.stringify({updatedAt:mappedAt,previous:current,fields:Object.keys(updates)}));
   this.trimProfileHistory(this.owner(uid));
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(this.owner(uid),JSON.stringify(profile));
   this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(record),id,this.owner(uid));
   this.db.exec('COMMIT');return profile;
  }catch(e){rollBack(this.db);throw e;}
 }
 delete(uid,id){
  this.assertWritable(uid);
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const deleted=this.get(uid,id);
   const owner=this.owner(uid),profile=structuredClone(this.profile(uid));
   const remaining=this.db.prepare('SELECT id,data FROM documents WHERE owner=?').all(owner).map(row=>({id:row.id,record:JSON.parse(row.data)})).filter(row=>row.id!==id);
   const remainingIds=new Set(remaining.map(row=>row.record.id));
   const now=new Date().toISOString();
   // Keep facts that another remaining document still supports. The latest
   // stored fact from another document wins, including mapped declarations.
   const evidence=new Map();
   const consider=(field,fact,at)=>{
    if(!field||!fact||typeof fact!=='object'||Array.isArray(fact)||fact.sourceDocumentId===id)return;
    if(fact.sourceDocumentId&&!remainingIds.has(fact.sourceDocumentId))return;
    const previous=evidence.get(field);
    if(!previous||String(at??'')>=String(previous.at??''))evidence.set(field,{fact,at:at??''});
   };
   for(const row of remaining){
    const record=row.record;
    for(const [field,fact] of Object.entries(storedReviewFacts(record)))consider(field,fact,record.reviewedAt??'');
    for(const [field,fact] of Object.entries(storedMappedFacts(record)))consider(field,fact,record.mappedAt??'');
   }
   // If no remaining document supports the field, restore what the deleted
   // document replaced: an earlier manual declaration or another document's
   // fact. A pointer to a missing document is never restored.
   // Starting point: the entry of this document that supplied the given fact, no
   // later than the given moment. A newer entry would point back to the future.
   const suppliedAt=(candidates,fact,before)=>{
    const mapped=fact?.reviewStatus==='mapped_from_document';
    const possible=candidates.filter(entry=>entry.mapped===mapped&&(!before||String(entry.at)<=String(before)));
    const exact=mapped?possible.filter(entry=>entry.sourceExcerpt===fact.sourceExcerpt&&JSON.stringify(entry.value)===JSON.stringify(fact.value)):possible;
    const entry=exact[0]??possible[0];
    return entry?candidates.indexOf(entry):0;
   };
   const previousEntryFor=(record,field,current,before)=>{
    const candidates=[];let known=false;
    const history=Array.isArray(record.reviewHistory)?record.reviewHistory:[];
    for(const [index,entry] of history.entries()){
     if(!entry||entry.field!==field)continue;
     const action=entry.decision&&typeof entry.decision==='object'?entry.decision.action:entry.decision;
     if(!['accept','correct'].includes(action))continue;
     known=true;candidates.push({at:record.reviewedAt??'',index,fact:entry.previousFact,mapped:false});
    }
    const mapping=Array.isArray(record.mapping)?record.mapping:[];
    for(const [index,entry] of mapping.entries())if(entry&&entry.field===field){
     known=true;candidates.push({at:entry.mappedAt??record.mappedAt??'',index:1000+index,fact:entry.previousFact,mapped:true,value:entry.value,sourceExcerpt:entry.sourceExcerpt});
    }
    candidates.sort((a,b)=>String(b.at).localeCompare(String(a.at))||b.index-a.index);
    for(const candidate of candidates.slice(suppliedAt(candidates,current,before))){
     const fact=candidate.fact;
     // Nothing was there just before: the student had cleared it, so look no further back.
     if(fact===null)return {known,fact:null};
     if(!fact||typeof fact!=='object'||Array.isArray(fact))continue;
     if(fact.sourceDocumentId===id|| (fact.sourceDocumentId&&!remainingIds.has(fact.sourceDocumentId)))continue;
     return {known,fact:structuredClone(fact)};
    }
    return {known,fact:null};
   };
   const removedFields=[],restoredFields=[];
   for(const [field,fact] of Object.entries(profile)){
    if(!fact||fact.sourceDocumentId!==id||fact.origin==='issuer_verified')continue;
    const previous=previousEntryFor(deleted,field,fact);
    const replacement=previous.known?previous.fact:(evidence.get(field)?.fact??null);
    if(replacement){profile[field]=structuredClone(replacement);restoredFields.push(field);}
    else{delete profile[field];removedFields.push(field);}
   }
   // Repair facts and history that pointed at the deleted document so future
   // deletions still have an accurate evidence chain.
   for(const row of remaining){
    const other=row.record;let changed=false;
    if(other.duplicateOf===id){delete other.duplicateOf;changed=true;}
    for(const [collection,at] of [[other.reviewHistory,()=>other.reviewedAt],[other.mapping,entry=>entry.mappedAt??other.mappedAt]])if(Array.isArray(collection))for(const entry of collection){
     if(entry?.previousFact?.sourceDocumentId!==id)continue;
     entry.previousFact=previousEntryFor(deleted,entry.field,entry.previousFact,at(entry)).fact;changed=true;
    }
    if(changed)this.db.prepare('UPDATE documents SET data=? WHERE id=? AND owner=?').run(JSON.stringify(other),row.id,owner);
   }
   this.db.prepare('DELETE FROM documents WHERE owner=? AND id=?').run(owner,id);
   this.db.prepare('DELETE FROM profile_history WHERE owner=?').run(owner);
   this.db.prepare('INSERT INTO profiles VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data').run(owner,JSON.stringify(profile));
   // Retain a bounded tombstone for the deleted document's upload key, so a
   // stale lost-response retry cannot recreate what the student deleted.
   this.db.prepare('INSERT INTO document_tombstones VALUES(?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET request_id=excluded.request_id,deleted_at=excluded.deleted_at').run(owner,id,deleted.requestId??null,now);
   if(deleted.requestId)this.db.prepare('INSERT OR IGNORE INTO document_request_tombstones VALUES(?,?)').run(owner,deleted.requestId);
   this.trimDocumentRequestTombstones(owner);
   const tombstones=this.db.prepare('SELECT id FROM document_tombstones WHERE owner=? ORDER BY deleted_at DESC,id DESC').all(owner);
   for(const row of tombstones.slice(MAX_DOCUMENT_TOMBSTONES))this.db.prepare('DELETE FROM document_tombstones WHERE owner=? AND id=?').run(owner,row.id);
   this.db.exec('COMMIT');return {deleted:true,removedFields,restoredFields};
  }catch(e){rollBack(this.db);throw e;}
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
 trimDocumentRequestTombstones(owner){
  const rows=this.db.prepare('SELECT request_id FROM document_request_tombstones WHERE owner=? ORDER BY rowid DESC').all(owner);
  for(const row of rows.slice(MAX_DOCUMENT_REQUEST_TOMBSTONES))this.db.prepare('DELETE FROM document_request_tombstones WHERE owner=? AND request_id=?').run(owner,row.request_id);
 }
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
    rollBack(this.db);
    return replay?{ok:true,replayed:true,...view}:{ok:false,code:'conflict',current:view};
   }
   if(!existing&&input.version!==0){rollBack(this.db);return {ok:false,code:'conflict',current:null};}
   if(existing&&existing.version!==input.version){const view=this.planView(existing);rollBack(this.db);return {ok:false,code:'conflict',current:view};}
   const creating=!existing||existing.deleted;
   if(creating){
    // An observed tombstone is not a licence to recreate the record. Only the
    // student's explicit confirmation turns a deletion back into a plan.
    if(existing?.deleted&&input.confirmNew!==true){rollBack(this.db);return {ok:false,code:'stale',current:this.planView(existing)};}
    const active=this.db.prepare('SELECT count(*) AS n FROM plans WHERE owner=? AND deleted=0').get(owner).n;
    if(active>=MAX_ACTIVE_PLANS){rollBack(this.db);return {ok:false,code:'limit'};}
    // A tombstone is only pruned once it is old enough that a device which has
    // not synced for that long is already outside the retention promise. The
    // pruning advances the watermark, so the same stale device is still refused
    // after the row is gone.
    this.prunePlanTombstones(owner);
    if(input.confirmNew!==true&&this.staleCreate(owner,input.record)){rollBack(this.db);return {ok:false,code:'stale',current:null};}
   }
   // Refuse a write that would push the shared owner snapshot over its budget.
   // Failing here (before the row changes) is recoverable; failing at the
   // snapshot layer after the mutation would leave the outbox retrying forever.
   // Every other live plan counts, on creation as well as on update; the row
   // being written is excluded so an edit is measured against its new size.
   const existingBytes=Number(this.db.prepare('SELECT COALESCE(SUM(LENGTH(CAST(data AS BLOB))),0) AS b FROM plans WHERE owner=? AND deleted=0 AND id<>?').get(owner,id).b);
   if(existingBytes+planRecordBytes(input.record)>MAX_PLANS_BYTES){rollBack(this.db);return {ok:false,code:'limit'};}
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
  }catch(error){rollBack(this.db);throw error;}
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
   if(!existing){rollBack(this.db);return {ok:true,id,version:0,updatedAt:null,deleted:false,record:null};}
   if(existing.request_id===input.requestId){
    const view=this.planView(existing);
    // Only the same completed deletion replays. A key reused after a put must
    // not report that a still-live plan was deleted.
    const replay=!!existing.deleted&&existing.version===input.version+1;
    rollBack(this.db);
    return replay?{ok:true,replayed:true,...view}:{ok:false,code:'conflict',current:view};
   }
   if(existing.version!==input.version){const view=this.planView(existing);rollBack(this.db);return {ok:false,code:'conflict',current:view};}
   const version=existing.version+1;
   this.db.prepare('UPDATE plans SET version=?,updated_at=?,deleted=1,request_id=?,data=NULL WHERE owner=? AND id=?').run(version,now,input.requestId,owner,id);
   this.db.exec('COMMIT');
   return {ok:true,id,version,updatedAt:now,deleted:true,record:null};
  }catch(error){rollBack(this.db);throw error;}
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
   if((input.erasedAt??null)!==erasedAt){const current=this.savedScholarships(uid);rollBack(this.db);return {ok:false,code:'conflict',current};}
   if(existing&&existing.request_id===input.requestId){
    const current={ids:JSON.parse(existing.data),version:existing.version,updatedAt:existing.updated_at};
    rollBack(this.db);
    return existing.version===input.version+1&&JSON.stringify(ids)===existing.data?{ok:true,replayed:true,...current}:{ok:false,code:'conflict',current};
   }
   if(!existing&&input.version!==0){
    rollBack(this.db);
    return {ok:false,code:'conflict',current:{ids:[],version:0,updatedAt:null}};
   }
   if(existing&&existing.version!==input.version){
    const current={ids:JSON.parse(existing.data),version:existing.version,updatedAt:existing.updated_at};
    rollBack(this.db);
    return {ok:false,code:'conflict',current};
   }
   const version=(existing?.version??0)+1;
   this.db.prepare('INSERT INTO saved_scholarships VALUES(?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET version=excluded.version,updated_at=excluded.updated_at,request_id=excluded.request_id,data=excluded.data').run(owner,version,now,input.requestId,JSON.stringify(ids));
   this.db.exec('COMMIT');
   return {ok:true,ids,version,updatedAt:now};
  }catch(error){rollBack(this.db);throw error;}
 }
 eraseOwner(uid){
  this.assertWritable(uid);
  const owner=this.owner(uid);this.db.exec('BEGIN IMMEDIATE');
  try{
   this.assertWritable(uid);
   const now=new Date().toISOString();
   // Keep request-id tombstones for documents removed by erasure too, so an
   // old tab cannot silently recreate a document with a stale retry key.
   for(const row of this.db.prepare('SELECT data FROM documents WHERE owner=?').all(owner)){
    const doc=JSON.parse(row.data);
    if(doc.requestId){
     this.db.prepare('INSERT INTO document_tombstones VALUES(?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET request_id=excluded.request_id,deleted_at=excluded.deleted_at').run(owner,doc.id,doc.requestId,now);
     this.db.prepare('INSERT OR IGNORE INTO document_request_tombstones VALUES(?,?)').run(owner,doc.requestId);
    }
   }
   this.db.prepare('INSERT OR IGNORE INTO document_request_tombstones SELECT owner,request_id FROM document_tombstones WHERE owner=? AND request_id IS NOT NULL').run(owner);
   for(const table of ['documents','profiles','personal_details','ai_consent','profile_history','plans','saved_scholarships'])this.db.prepare(`DELETE FROM ${table} WHERE owner=?`).run(owner);
   this.trimDocumentRequestTombstones(owner);
   const tombstones=this.db.prepare('SELECT id FROM document_tombstones WHERE owner=? ORDER BY deleted_at DESC,id DESC').all(owner);
   for(const row of tombstones.slice(MAX_DOCUMENT_TOMBSTONES))this.db.prepare('DELETE FROM document_tombstones WHERE owner=? AND id=?').run(owner,row.id);
   // The erasure becomes a watermark, so a device that still holds a copy of
   // the deleted plans cannot migrate it back into the account as if new.
   this.setPlanMeta(owner,{prunedThrough:now,erasedAt:now});
   this.db.exec('COMMIT');
   return {deleted:true};
  }catch(error){rollBack(this.db);throw error;}
 }
 close(){this.db.close();}
}
