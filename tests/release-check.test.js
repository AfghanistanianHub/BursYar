import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {hostnameAgreement,manifestSmokeTarget,renderServiceVars} from '../scripts/release-check.mjs';

const read=name=>readFileSync(fileURLToPath(new URL(`../${name}`,import.meta.url)),'utf8');
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8'}).trim();
const repoFiles=()=>({
 vercelJson:read('vercel.json'),
 renderYaml:read('render.yaml'),
 releaseMd:read('RELEASE.md'),
 smokeSource:read('scripts/release-smoke.mjs')
});

function candidateSha(markdown,label){
 const line=markdown.split('\n').find(row=>row.includes(label));
 assert.ok(line,`missing release row: ${label}`);
 const tokens=[...line.matchAll(/`([0-9a-f]{7,40})`/g)].map(match=>match[1]);
 assert.ok(tokens.length>0,`no commit SHA in release row: ${label}`);
 return tokens[0];
}

test('the checked-in release configuration agrees on its hostnames',()=>{
 const verdict=hostnameAgreement(repoFiles());
 assert.deepEqual(verdict.failures,[]);
 assert.ok(verdict.checks.length>=10,`expected the guard to check its whole set, got ${verdict.checks.length}`);
});

test('a smoke target that is not the frontend host is rejected',()=>{
 const files=repoFiles();
 files.releaseMd=files.releaseMd.replace(
  'node scripts/release-smoke.mjs https://bursyar.vercel.app',
  'node scripts/release-smoke.mjs https://preview.example.dev');
 const verdict=hostnameAgreement(files);
 assert.ok(verdict.failures.some(label=>/one frontend host/.test(label)),verdict.failures.join('; '));
});

test('a /health rewrite pointing at another backend is rejected',()=>{
 const files=repoFiles();
 files.vercelJson=files.vercelJson.replace(
  '"https://bursyar-api.onrender.com/health"',
  '"https://other-api.example.dev/health"');
 const verdict=hostnameAgreement(files);
 assert.ok(verdict.failures.some(label=>/one backend host/.test(label)),verdict.failures.join('; '));
});

test('a CSP connect-src that names the backend host is rejected',()=>{
 const files=repoFiles();
 files.vercelJson=files.vercelJson.replace("connect-src 'self'","connect-src 'self' https://bursyar-api.onrender.com");
 const verdict=hostnameAgreement(files);
 assert.ok(verdict.failures.some(label=>/connect-src does not allow the backend host/.test(label)),verdict.failures.join('; '));
 assert.ok(verdict.checks.some(check=>check.ok&&check.label==="the CSP connect-src includes 'self'"));
});

test('a render CORS origin that is not the frontend is rejected',()=>{
 const files=repoFiles();
 files.renderYaml=files.renderYaml.replace(
  'value: https://bursyar.vercel.app',
  'value: https://staging.example.dev');
 const verdict=hostnameAgreement(files);
 assert.ok(verdict.failures.some(label=>/CORS origin/.test(label)),verdict.failures.join('; '));
});

test('the previous catch-all-to-production routing no longer passes',()=>{
 // The shape before this change: two preview hosts went to the review backend
 // and every other hostname — including every new preview — reached
 // production, so signing in on a preview could write to production data.
 const files=repoFiles();
 files.vercelJson=JSON.stringify({rewrites:[
  {source:'/api/:path*',has:[{type:'host',value:'bursyar-git-work-rc-integration-20-2641a1-afghan-hub-s-projects.vercel.app'}],destination:'https://bursyar-release-review.onrender.com/api/:path*'},
  {source:'/health',has:[{type:'host',value:'bursyar-git-work-rc-integration-20-2641a1-afghan-hub-s-projects.vercel.app'}],destination:'https://bursyar-release-review.onrender.com/health'},
  {source:'/api/:path*',destination:'https://bursyar-api.onrender.com/api/:path*'},
  {source:'/health',destination:'https://bursyar-api.onrender.com/health'}
 ]});
 const verdict=hostnameAgreement(files);
 assert.ok(verdict.failures.some(label=>/does not reach the production backend/.test(label)),verdict.failures.join('; '));
});

// A preview row that points at the production backend is the ordinary way this
// regresses: someone adds an alias row for one branch. The structural check
// catches it from any alias, and the probe catches it when it is the host the
// probe stands for.
test('a preview host-scoped rewrite that targets production is rejected',()=>{
 const other='bursyar-git-work-rc-integration-20-2641a1-afghan-hub-s-projects.vercel.app';
 const probed='bursyar-git-work-new-preview-000000-afghan-hub-s-projects.vercel.app';
 for(const [host,expects] of [
  [other,['no preview hostname rewrite targets the production backend']],
  [probed,['no preview hostname rewrite targets the production backend','a new preview hostname reaches one backend host']]
 ]){
  const files=repoFiles();
  const config=JSON.parse(files.vercelJson);
  config.rewrites.unshift({
   source:'/api/:path*',
   has:[{type:'host',value:host}],
   destination:'https://bursyar-api.onrender.com/api/:path*'
  });
  files.vercelJson=JSON.stringify(config);
  const verdict=hostnameAgreement(files);
  for(const label of expects){
   assert.ok(verdict.failures.some(entry=>entry.includes(label)),`${host}: ${label} not reported — ${verdict.failures.join('; ')}`);
  }
 }
});

test('the release-smoke command in RELEASE.md is found',()=>{
 assert.equal(manifestSmokeTarget(read('RELEASE.md')),'https://bursyar.vercel.app');
});

test('render env vars are read without treating sync:false as a value',()=>{
 const vars=renderServiceVars(read('render.yaml'));
 assert.equal(vars.BURSYAR_ORIGIN,'https://bursyar.vercel.app');
 assert.equal(vars.META_API_KEY,undefined);
 assert.equal(vars.BURSYAR_DOCUMENT_SUPABASE_URL,undefined);
});

test('release-control documents name one resolvable candidate commit',()=>{
 const release=read('RELEASE.md');
 const candidates=[
  candidateSha(release,'Last verified development commit'),
  candidateSha(release,'Branch relationship'),
  candidateSha(read('docs/AUDIT-REMEDIATION.md'),'Working branch `work/restore-approved-ai-studio-hero`'),
  candidateSha(read('docs/OWNER-UNBLOCK-PACKET.md'),'Candidate branch `work/restore-approved-ai-studio-hero`')
 ];
 const canonical=candidates.find(sha=>sha.length===40)||candidates[0];
 for(const sha of candidates){
  assert.equal(sha.slice(0,7),canonical.slice(0,7),`release records disagree: ${candidates.join(', ')}`);
 }
 let shallow='false';
 try{shallow=git('rev-parse','--is-shallow-repository');}catch{}
 if(shallow==='true')return;
 assert.equal(git('cat-file','-t',canonical),'commit');
 assert.doesNotThrow(()=>git('merge-base','--is-ancestor',canonical,'HEAD'));
});

test('render.yaml keeps the per-user daily reading limit within the global daily limit', () => {
  const yaml = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8');
  const value = key => Number(yaml.match(new RegExp(`key: ${key}\\n\\s+value: "(\\d+)"`))?.[1]);
  assert.equal(value('BURSYAR_USER_DAY'), 5);
  assert.ok(value('BURSYAR_USER_DAY') <= value('BURSYAR_GLOBAL_DAY'));
  assert.equal(value('BURSYAR_LIFETIME_UNITS'), 5000000);
});
