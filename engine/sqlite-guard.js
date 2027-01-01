// Shared protection for the private SQLite files: a size ceiling, so one database
// cannot fill the disk it shares with its own journal and its backups, and an
// integrity check on open, so a damaged file is never served or written to.
const DEFAULT_MAX_BYTES=400*1024*1024,MIN_BYTES=1024*1024,MAX_BYTES=64*1024**3;
// Invalid values stop startup: guessing a capacity could fill the disk.
export function sqliteCapacity(value,name='BURSYAR_DOCUMENT_DB_MAX_BYTES'){
 if(value===undefined||value==='')return DEFAULT_MAX_BYTES;
 const bytes=/^\d{1,12}$/.test(String(value).trim())?Number(value):NaN;
 if(!(bytes>=MIN_BYTES&&bytes<=MAX_BYTES))throw Error(`${name} must be a whole number of bytes between ${MIN_BYTES} and ${MAX_BYTES}`);
 return bytes;
}
export function assertIntact(db,{full=false}={}){
 let rows;
 try{rows=db.prepare(full?'PRAGMA integrity_check(1)':'PRAGMA quick_check(1)').all();}
 catch{throw Error('Private database failed its integrity check');}
 if(rows.length!==1||Object.values(rows[0])[0]!=='ok')throw Error('Private database failed its integrity check');
}
// The ceiling belongs to the connection, not the file, so an older release opens
// the same database unchanged. SQLite never sets it below the current size: an
// oversized file stays readable, and deletions still work.
export function guardDatabase(db,{maxBytes=DEFAULT_MAX_BYTES}={}){
 assertIntact(db);
 const pageSize=db.prepare('PRAGMA page_size').get().page_size;
 db.exec(`PRAGMA max_page_count=${Math.max(1,Math.floor(maxBytes/pageSize))}`);
}
// A full or failing disk makes SQLite roll back by itself. A second ROLLBACK
// would then throw and hide the real reason from the caller and the log.
export function rollBack(db){if(db.isTransaction)db.exec('ROLLBACK');}
// Names the storage faults an operator must act on; null for anything else.
export function storageProblem(error){
 if(error?.code!=='ERR_SQLITE_ERROR')return null;
 const primary=error.errcode&0xff;
 return primary===13?'storage_capacity_reached':primary===11||primary===26?'storage_corrupt':primary===10?'storage_io_error':null;
}
