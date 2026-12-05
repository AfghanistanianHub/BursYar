import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {extractArticle} from '../engine/source-fetch.js';
import {readSnapshotInput} from './research-snapshot-input.mjs';

const script=fileURLToPath(new URL('./crawl4ai-html-text.py',import.meta.url));

export function readHtmlSnapshot(path,sourceUrl,executable=process.env.BURSYAR_CRAWL4AI_PYTHON){
 if(!executable || !isAbsolute(executable))return {error:'Configure the absolute Crawl4AI Python executable'};
 const {input,error}=readSnapshotInput(path,512*1024);
 if(error)return {error};
 let baseline;
 try{
  const html=new TextDecoder('utf-8',{fatal:true}).decode(input);
  baseline=extractArticle(html,sourceUrl,{maxLength:200000}).text;
 }catch{
  return {error:'Snapshot has no readable source content'};
 }
 const result=spawnSync(executable,['-I','-B',script],{
  env:{LANG:'C.UTF-8'},input,encoding:'utf8',timeout:20000,maxBuffer:1024*1024,killSignal:'SIGKILL',
 });
 const cleaned=result.stdout?.trim();
 if(result.error || result.status!==0 || !cleaned)return {error:'Crawl4AI could not extract this HTML snapshot'};
 const normalize=text=>text.replace(/\s+/gu,' ').trim();
 if(normalize(baseline)!==normalize(cleaned))return {error:'Snapshot extractors disagree; review the original HTML'};
 return {text:cleaned,snapshotDigest:createHash('sha256').update(input).digest('hex')};
}
