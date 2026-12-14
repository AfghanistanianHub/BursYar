import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readSnapshotInput} from './research-snapshot-input.mjs';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

const maxBytes=5*1024*1024;
const script=fileURLToPath(new URL('./docling-pdf-text.py',import.meta.url));

export function readPdfSnapshot(path,executable=process.env.BURSYAR_DOCLING_PYTHON){
 if(!executable || !isAbsolute(executable))return {error:'Configure the absolute Docling Python executable'};
 const {input,error}=readSnapshotInput(path,maxBytes);
 if(error)return {error};
 if(input.toString('ascii',0,5)!=='%PDF-')return {error:'PDF signature missing'};
 const result=spawnSync(executable,['-I','-B',script],{
  env:{LANG:'C.UTF-8'},input,encoding:'utf8',timeout:8000,maxBuffer:1024*1024,killSignal:'SIGKILL',
 });
 if(result.status===3)return {error:'PDF has no embedded text; use human review for scanned pages'};
 const text=result.stdout?.trim();
 if(result.error || result.status!==0 || !text || text.length>200000)return {error:'Docling could not extract this PDF snapshot'};
 return {text,snapshotDigest:createHash('sha256').update(input).digest('hex')};
}
