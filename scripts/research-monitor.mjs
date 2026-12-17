#!/usr/bin/env node
// Official-source research monitor for BursYar's public scholarship leads.
//
//   npm run research:monitor -- --dry-run
//   npm run research:monitor -- --only=chevening-2027 --dry-run --json
//   npm run research:monitor -- --all-sources --state=artifacts/research-monitor/state.json
//
// It reads the public catalog and data/research-verifications.json, fetches
// official HTTPS pages through the existing SSRF-guarded source fetcher, and
// writes a state snapshot, an append-only JSONL audit trail and a human-review
// queue under artifacts/research-monitor/ (gitignored). It never edits the
// catalog, never advances a check date, and never sends student data anywhere.
import {appendFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {researchScholarships} from '../src/research-catalog.js';
import {createSourceFetcher} from '../engine/source-fetch.js';
import {fetchResearchPageForMonitor} from './research-page.mjs';
import {isIsoDay} from './research-recheck-lib.mjs';
import {
  assertValidVerificationLedger,
  prepareMultilingualContent,
  runMonitor,
  sha256
} from './research-monitor-lib.mjs';

const args=process.argv.slice(2);
const flag=name=>{const hit=args.find(value=>value===`--${name}`||value.startsWith(`--${name}=`));return hit===undefined?undefined:hit.includes('=')?hit.slice(name.length+3):true;};
if(flag('help')){
  console.log('Usage: node scripts/research-monitor.mjs [--dry-run] [--json] [--now=YYYY-MM-DD] [--only=id,id] [--all-sources] [--state=path] [--audit=path] [--queue=path] [--max-attempts=1..3]');
  process.exit(0);
}
const today=new Date().toISOString().slice(0,10);
const nowArg=flag('now');
const nowDate=nowArg&&nowArg!==true?String(nowArg):today;
if(!isIsoDay(nowDate)){
  console.error(`research:monitor — --now expects YYYY-MM-DD, got ${JSON.stringify(nowArg)}`);
  process.exit(2);
}
const now=new Date(`${nowDate}T00:00:00.000Z`);
const dryRun=Boolean(flag('dry-run'));
const jsonOutput=Boolean(flag('json'));
const allSources=Boolean(flag('all-sources'));
const statePath=resolve(String(flag('state')&&flag('state')!==true?flag('state'):'artifacts/research-monitor/state.json'));
const auditPath=resolve(String(flag('audit')&&flag('audit')!==true?flag('audit'):'artifacts/research-monitor/audit.jsonl'));
const queuePath=resolve(String(flag('queue')&&flag('queue')!==true?flag('queue'):'artifacts/research-monitor/human-review-queue.json'));
const maxAttemptsArg=flag('max-attempts');
const maxAttempts=maxAttemptsArg&&maxAttemptsArg!==true?Number(maxAttemptsArg):3;
if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>3){
  console.error('research:monitor — --max-attempts must be an integer from 1 to 3');
  process.exit(2);
}
const only=flag('only')&&flag('only')!==true?String(flag('only')).split(',').map(value=>value.trim()).filter(Boolean):null;
const rows=only?researchScholarships.filter(row=>only.includes(row.id)):researchScholarships;
if(!rows.length){
  console.error(`research:monitor — --only matched no shipped row (${only?.join(', ')})`);
  process.exit(2);
}

let ledger;
try{
  ledger=JSON.parse(readFileSync('data/research-verifications.json','utf8'));
}catch(error){
  console.error(`research:monitor — cannot read data/research-verifications.json: ${error.message}`);
  process.exit(2);
}
try{
  assertValidVerificationLedger(ledger,{rows:researchScholarships,now:new Date()});
}catch(error){
  console.error(String(error.message));
  process.exit(2);
}

let state={schemaVersion:1,rows:{}};
if(existsSync(statePath)){
  try{
    const parsed=JSON.parse(readFileSync(statePath,'utf8'));
    if(parsed?.schemaVersion!==1||!parsed.rows||typeof parsed.rows!=='object'){
      console.error(`research:monitor — state file ${statePath} has an unsupported schema`);
      process.exit(2);
    }
    state=parsed;
  }catch(error){
    console.error(`research:monitor — cannot read state file ${statePath}: ${error.message}`);
    process.exit(2);
  }
}

const ledgerById=new Map((ledger.records??[]).map(record=>[record.id,record]));
function officialUrlsForRow(row){
  const record=ledgerById.get(row.id);
  const urls=[row.sourceUrl,...(record?.sources??[]).map(source=>source.url)];
  return [...new Set(urls.filter(Boolean))];
}
function urlsForRow(row){
  return allSources?officialUrlsForRow(row):[row.sourceUrl];
}

const fetcher=createSourceFetcher({timeoutMs:12000});
async function fetchPage(url,row){
  return fetchResearchPageForMonitor(url,async value=>{
    const result=await fetcher.fetchSource(value,{uid:`research-monitor:${row.id}:${sha256(value).slice(0,8)}`});
    return {text:result.text,finalUrl:result.receipt.sourceUrl,rawDigest:result.receipt.rawDigest};
  });
}

let output;
try{
  output=await runMonitor({
    rows,
    fetchPage,
    state,
    now,
    urlsForRow,
    officialUrlsForRow,
    verification:ledger,
    retry:{maxAttempts,baseDelayMs:250},
    concurrency:2
  });
}catch(error){
  console.error(`research:monitor — run failed: ${error.message}`);
  process.exit(2);
}

const localization=prepareMultilingualContent({rows});
const stateText=JSON.stringify(output.state,null,2)+'\n';
const queueDocument={
  schemaVersion:1,
  generatedAt:output.checkedAt,
  policy:'Human review queue only. Items are not verified facts and never change catalog data automatically.',
  items:output.queue
};
if(!dryRun){
  for(const file of [statePath,auditPath,queuePath])mkdirSync(dirname(file),{recursive:true});
  writeFileSync(statePath,stateText);
  writeFileSync(queuePath,JSON.stringify(queueDocument,null,2)+'\n');
  const auditRecords=[
    {
      type:'run',
      auditId:sha256(`${output.checkedAt}|${stateText}`),
      checkedAt:output.checkedAt,
      rowsChecked:output.results.length,
      eventCount:output.events.length,
      queueCount:output.queue.length,
      duplicatePairs:output.duplicates.length,
      stateDigest:sha256(stateText)
    },
    ...output.events.map(event=>({
      type:'change_event',
      auditId:event.eventId,
      checkedAt:output.checkedAt,
      id:event.id,
      kind:event.kind,
      detectedAt:event.detectedAt,
      evidence:event.evidence
    }))
  ];
  appendFileSync(auditPath,auditRecords.map(record=>JSON.stringify(record)).join('\n')+'\n');
}

if(jsonOutput){
  console.log(JSON.stringify({
    checkedAt:output.checkedAt,
    dryRun,
    results:output.results.map(result=>({
      id:result.id,status:result.status,confidence:result.confidence,requiresHumanReview:result.requiresHumanReview,
      reason:result.reason,expired:result.expired,unchanged:result.unchanged,deadline:result.deadline,
      injection:result.injection,sources:result.sources,sourcesChecked:result.sources.length,eventCount:result.events.length
    })),
    events:output.events,
    queue:output.queue,
    duplicates:output.duplicates,
    discovery:{leads:output.discovery.leads.length,rejected:output.discovery.rejected.length,duplicates:output.discovery.duplicates.length},
    localization:{rows:localization.length,languages:['en','fa','ps'],faStatus:localization[0]?.languages?.fa?.status??null,psStatus:localization[0]?.languages?.ps?.status??null},
    statePath:dryRun?null:statePath,
    auditPath:dryRun?null:auditPath,
    queuePath:dryRun?null:queuePath
  },null,2));
}else{
  for(const result of output.results){
    const mark=result.status==='verified_automated'?'OK  ':result.status==='automated_read_no_deadline'?'INFO':'!!  ';
    const deadline=result.deadlineValue??'none';
    console.log(`${mark}${result.id.padEnd(30)} ${result.status.padEnd(25)} ${result.confidence.padEnd(6)} deadline=${deadline}${result.expired?' EXPIRED':''}${result.reason?'  '+result.reason:''}${result.sources?.[0]?.code?` [${result.sources[0].code}]`:''}`);
  }
  console.log('');
  console.log(`Rows checked: ${output.results.length}; change events: ${output.events.length}; review queue items: ${output.queue.length}; duplicate pairs: ${output.duplicates.length}.`);
  if(dryRun)console.log('Dry run: no state, audit or queue file was written.');
  else console.log(`Wrote state to ${statePath}, queue to ${queuePath}, and appended audit records to ${auditPath}.`);
}
