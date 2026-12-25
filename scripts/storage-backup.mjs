#!/usr/bin/env node
// Operator command for the private SQLite databases. Every path is an argument;
// nothing is read from the server's environment. See
// docs/mission34/STORAGE-BACKUP-RESTORE.md before using it.
import {readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {backupDatabase,parseErasures,pruneBackups,readErasures,restoreDatabase,verifyBackup} from '../engine/storage-backup.js';
const usage=`Usage:
  storage-backup.mjs backup    --kind documents|verifications|quota --source FILE --directory DIR
  storage-backup.mjs verify    --backup FILE
  storage-backup.mjs erasures  --source DOCUMENTS_FILE --out FILE
  storage-backup.mjs restore   --backup FILE --target NEW_FILE (--erasures FILE | --accept-missing-erasures)
  storage-backup.mjs prune     --kind KIND --directory DIR --max-age-days N [--keep-at-least N]`;
try{
 const {values:o,positionals}=parseArgs({allowPositionals:true,options:{kind:{type:'string'},source:{type:'string'},directory:{type:'string'},backup:{type:'string'},target:{type:'string'},out:{type:'string'},erasures:{type:'string'},'accept-missing-erasures':{type:'boolean'},'max-age-days':{type:'string'},'keep-at-least':{type:'string'}}});
 const command=positionals[0];let result;
 if(positionals.length!==1)throw Error(usage);
 if(command==='backup')result=(await backupDatabase(o)).manifest;
 else if(command==='verify')result=await verifyBackup(o.backup);
 else if(command==='erasures'){
  const rows=readErasures(o.source);
  if(!o.out)throw Error(usage);
  writeFileSync(o.out,JSON.stringify(rows)+'\n',{mode:0o600,flag:'wx'});
  result={erasures:rows.length};
 }
 else if(command==='restore')result=await restoreDatabase({backup:o.backup,target:o.target,erasures:o.erasures?parseErasures(JSON.parse(readFileSync(o.erasures,'utf8'))):undefined,acceptMissingErasures:o['accept-missing-erasures']===true});
 else if(command==='prune')result=pruneBackups({directory:o.directory,kind:o.kind,maxAgeDays:Number(o['max-age-days']),...(o['keep-at-least']?{keepAtLeast:Number(o['keep-at-least'])}:{})});
 else throw Error(usage);
 console.log(JSON.stringify(result,null,1));
}catch(error){console.error(error.message);process.exitCode=1;}
