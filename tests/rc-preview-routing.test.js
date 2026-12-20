import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rewriteFor} from '../scripts/release-check.mjs';
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
const production='bursyar.vercel.app';
const reviewHost='bursyar-release-review.onrender.com';
const paths={'/health':'/health','/api/:path*':'/api/plans'};

// Every hostname that is not the production alias is a preview of some branch.
// A preview used to reach the production backend through the catch-all row, so
// signing in on a preview could write to production student data.
const previews=[
 'bursyar-git-work-rc-integration-20-2641a1-afghan-hub-s-projects.vercel.app',
 'bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app',
 'bursyar-git-work-aws-security-hard-c67526-afghan-hub-s-projects.vercel.app',
 'bursyar-git-work-research-maintena-3332b0-afghan-hub-s-projects.vercel.app',
 'bursyar-git-main-afghan-hub-s-projects.vercel.app',
 'bursyar-7qelkpyyz-afghan-hub-s-projects.vercel.app',
 // A branch that does not exist yet: the guard is not a list of known names.
 'bursyar-git-work-next-integration-000000-afghan-hub-s-projects.vercel.app'
];

for(const source of Object.keys(paths)){
 const path=paths[source];
 const expected=`https://bursyar-api.onrender.com${path}`;
 test(`production ${source} reaches the production backend`,()=>{
  const match=rewriteFor(config.rewrites,{host:production,path});
  assert.ok(match,`no rewrite matched ${source} for ${production}`);
  assert.equal(new URL(match.destination).hostname,'bursyar-api.onrender.com');
  assert.equal(match.destination,expected,'the production path is kept exactly');
 });
 for(const host of previews)test(`preview ${source} reaches the review backend, never production`,()=>{
  const match=rewriteFor(config.rewrites,{host,path});
  assert.ok(match,`no rewrite matched ${source} for ${host}`);
  assert.equal(new URL(match.destination).hostname,reviewHost,`${host} ${source}`);
 });
}
test('a host-scoped production row is matched before the preview catch-all',()=>{
 const rows=config.rewrites;
 const productionIndex=rows.findIndex(row=>row.has?.some(condition=>condition.value===production));
 const fallbackIndex=rows.findIndex(row=>row.source==='/health'&&!row.has);
 assert.ok(productionIndex===0&&fallbackIndex>productionIndex,'first match wins in declaration order');
});
