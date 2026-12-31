#!/usr/bin/env node
// Registers every interface string Mission 34 added, for fluent human review.
// It is a supplement: docs/TRANSLATION-REVIEW.json keeps its own rows. The
// script never marks a string as approved. Usage:
//   node scripts/mission34-translation-registry.mjs          write the files
//   node scripts/mission34-translation-registry.mjs --check  fail if they are out of date
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {publicBetaCopy} from '../src/public-beta-copy.js';
import {rateLimitCopy} from '../src/rate-limit-copy.js';
import {legalCopy} from '../src/legal-copy.js';
import {legalLinkCopy} from '../src/legal-routes.js';
import {researchStatusCopy,researchStatusNotes} from '../src/research-status.js';

const sources=[
 ['src/public-beta-copy.js',publicBetaCopy],
 ['src/rate-limit-copy.js',{en:{text:rateLimitCopy.en},fa:{text:rateLimitCopy.fa},ps:{text:rateLimitCopy.ps}}],
 ['src/legal-routes.js',legalLinkCopy],
 ['src/legal-copy.js',legalCopy],
 ['src/research-status.js',researchStatusCopy,'copy.'],
 ['src/research-status.js',researchStatusNotes,'notes.']
];
function flatten(value,path='',out=new Map()){
 if(typeof value==='string')out.set(path,value);
 else for(const [key,item] of Object.entries(value??{}))flatten(item,path?`${path}.${key}`:key,out);
 return out;
}
export function collectRows(){
 const rows=[];
 for(const [source,copy,prefix=''] of sources){
  const [en,fa,ps]=['en','fa','ps'].map(language=>flatten(copy[language]));
  for(const other of [fa,ps])if(JSON.stringify([...other.keys()])!==JSON.stringify([...en.keys()]))throw new Error(`${source}: the three languages do not have the same strings`);
  for(const [key,text] of en)rows.push({source,key:prefix+key,en:text,fa:fa.get(key),ps:ps.get(key),status:'PENDING'});
 }
 return rows;
}
const cell=value=>value.replace(/[\t\r\n]+/g,' ');
export function buildFiles(rows=collectRows()){
 const register={
  status:'PENDING_FLUENT_HUMAN_REVIEW',
  scope:'Strings added by Mission 34. Supplements docs/TRANSLATION-REVIEW.json, whose rows are unchanged.',
  reviewers:null,
  languages:['fa','ps'],
  approvalRule:'Only a named fluent human reviewer may approve a row. Policy text also needs the owner’s approval.',
  pendingStrings:rows
 };
 const sheet=language=>['source\tkey\tenglish\ttranslation\tstatus\treviewer\tcorrection',...rows.map(row=>[row.source,row.key,row.en,row[language],row.status,'',''].map(cell).join('\t'))].join('\n')+'\n';
 return {
  'TRANSLATION-REVIEW-MISSION34.json':JSON.stringify(register,null,2)+'\n',
  'TRANSLATION-WORKSHEET-DARI.tsv':sheet('fa'),
  'TRANSLATION-WORKSHEET-PASHTO.tsv':sheet('ps')
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=fileURLToPath(new URL('../docs/mission34/',import.meta.url));
 const files=buildFiles();let stale=0;
 for(const [name,text] of Object.entries(files)){
  if(process.argv.includes('--check')){let current='';try{current=readFileSync(directory+name,'utf8');}catch{}if(current!==text){stale++;console.error(`${name} is out of date`);}}
  else writeFileSync(directory+name,text);
 }
 console.log(`${collectRows().length} strings, all PENDING`);
 process.exit(stale?1:0);
}
