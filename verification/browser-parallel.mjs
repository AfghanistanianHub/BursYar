// Runs verification/browser.mjs once per language, in parallel, and merges the
// reports. Each child keeps the full width matrix and its own Vite server, API
// server and temporary document database, so no state is shared and no assertion
// is skipped: the only thing that changes is how long the suite takes.
//
// BROWSER_PARALLEL=1 falls back to the serial suite.
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {assertBrowserBudget,BROWSER_SUITE_BUDGET_MS,childTimeoutFromEnv} from './browser-budget.mjs';

const started=Date.now();
const languages=['en','fa','ps'];
// Fail before spawning anything if the layered limits no longer nest.
assertBrowserBudget();
const parallel=process.env.BROWSER_PARALLEL!=='1';
const reportPath=process.env.BROWSER_REPORT??'verification/artifacts/browser-report.json';
const partPath=language=>process.env.BROWSER_REPORT_DIR?`${process.env.BROWSER_REPORT_DIR}/browser-report-${language}.json`:`verification/artifacts/browser-report-${language}.json`;

if(!parallel){
 const child=spawn(process.execPath,['verification/browser.mjs'],{stdio:'inherit'});
 child.once('error',error=>{console.error(error);process.exitCode=1;});
  child.once('exit',code=>{process.exitCode=code??1;});
}else{
 for(const language of languages)if(existsSync(partPath(language)))rmSync(partPath(language));

 // A child that never exits used to hang the whole suite with no log line: the
 // parent awaited its 'exit' forever. Every child now has a hard deadline, and a
 // timeout is reported as a normal failure with diagnostics.
 const childTimeoutMs=childTimeoutFromEnv();
 const suiteBudgetMs=Number(process.env.BROWSER_SUITE_BUDGET_MS??BROWSER_SUITE_BUDGET_MS);
 if(!Number.isSafeInteger(suiteBudgetMs)||suiteBudgetMs<1000)throw new Error("BROWSER_SUITE_BUDGET_MS must be an integer >= 1000");
 const children=new Set();
 const killTree=child=>{try{process.kill(-child.pid,'SIGKILL');}catch{try{child.kill('SIGKILL');}catch{/* already gone */}}};
 // The child deadline alone cannot bound the suite: a queued language starts
 // after the first wave, so two child deadlines can elapse. This parent budget
 // is the level that guarantees the CI step is never the thing that fires.
 let suiteExpired=false;
 const suiteTimer=setTimeout(()=>{
  suiteExpired=true;
  console.error(JSON.stringify({event:'browser_suite_budget_exceeded',budgetMs:suiteBudgetMs,elapsedMs:Date.now()-started,remaining:[...children].length}));
  for(const child of children)killTree(child);
 },suiteBudgetMs);
 suiteTimer.unref?.();
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{for(const child of children)killTree(child);process.exit(signal==='SIGINT'?130:143);});

 // Two at a time: the reference machine has two cores, and three Chromium
 // instances plus their Vite servers pushed it into swap.
 const queue=[...languages];
 // A stub entry point lets the budget regression test exercise the watchdogs
 // without launching Chromium. Production runs always use the real suite.
 const childEntry=process.env.BROWSER_CHILD_ENTRY??'verification/browser.mjs';
 const requestedWorkers=Number(process.env.BROWSER_PARALLEL_N??2);
  if(!Number.isSafeInteger(requestedWorkers)||requestedWorkers<1)throw new Error("BROWSER_PARALLEL_N must be a positive integer");
  const workers=Math.min(requestedWorkers,languages.length);
 const runLanguage=language=>new Promise(resolve=>{
  const child=spawn(process.execPath,[childEntry],{
   stdio:['ignore','inherit','inherit'],
   detached:true,
   env:{...process.env,BROWSER_LANGUAGE:language,BROWSER_REPORT:partPath(language)}
  });
  children.add(child);
  let settled=false;
  const finish=result=>{
   if(settled)return;
   settled=true;
   clearTimeout(watchdog);
   clearTimeout(slowNotice);
   children.delete(child);
   resolve(result);
  };
  const watchdog=setTimeout(()=>{
   console.error(JSON.stringify({event:'browser_child_timeout',language,timeoutMs:childTimeoutMs}));
   killTree(child);
   finish({language,code:124,error:`child exceeded ${childTimeoutMs}ms`});
  },childTimeoutMs);
  // A healthy run that is merely slow must not be killed early; log when it
  // crosses 60% of its budget so the evidence is in the CI log, not guessed.
  const slowNotice=setTimeout(()=>{
   console.error(JSON.stringify({event:'browser_child_slow',language,elapsedMs:Date.now()-started,budgetMs:childTimeoutMs}));
  },Math.floor(childTimeoutMs*0.6));
  slowNotice.unref?.();
  watchdog.unref?.();
  child.once('error',error=>finish({language,code:1,error:error.message}));
  child.once('exit',(code,signal)=>finish({language,code:code??1,signal}));
 });
 const results=await Promise.all(Array.from({length:workers},async()=>{
  const finished=[];
  for(let language=queue.shift();language;language=queue.shift()){
   if(suiteExpired)break;
   finished.push(await runLanguage(language));
  }
  return finished;
 })).then(groups=>groups.flat());
 clearTimeout(suiteTimer);
 const failed=results.filter(result=>result.code!==0);

 const reports=languages.map(language=>{
  if(!existsSync(partPath(language)))return null;
  try{return JSON.parse(readFileSync(partPath(language),'utf8'));}catch{return null;}
 }).filter(Boolean);
 const merged={
  mode:'BROWSER_WITH_MOCK_AUTH_AND_API',
  liveMetaVerified:false,
  liveGoogleSignInVerified:false,
  parallel:true,
  cases:reports.flatMap(report=>report.cases??[]),
  caseTimings:reports.flatMap(report=>report.caseTimings??[]),
  localCases:reports.reduce((total,report)=>total+(report.localCases??0),0)
 };
 merged.wallMs=Date.now()-started;
 writeFileSync(reportPath,JSON.stringify(merged,null,2));

 if(failed.length){
  console.error(JSON.stringify({event:'browser_parallel',passed:false,suiteExpired,failed},null,2));
  process.exit(1);
 }
 if(suiteExpired){
  console.error(JSON.stringify({event:'browser_parallel',passed:false,reason:`suite budget ${suiteBudgetMs}ms exceeded`},null,2));
  process.exit(1);
 }
 if(merged.cases.length!==15){
  console.error(JSON.stringify({event:'browser_parallel',passed:false,reason:`expected 15 cases, merged ${merged.cases.length}`},null,2));
  process.exit(1);
 }
 const slowest=[...merged.caseTimings].sort((a,b)=>b.ms-a.ms).slice(0,3);
 console.log(JSON.stringify({event:'browser_parallel',passed:true,cases:merged.cases.length,wallSeconds:Math.round(merged.wallMs/1000),slowest}));
}
