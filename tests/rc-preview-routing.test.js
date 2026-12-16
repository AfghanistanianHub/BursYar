import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
const reviewHost='bursyar-git-work-rc-integration-20-2641a1-afghan-hub-s-projects.vercel.app';
for(const source of ['/api/:path*','/health']){
 test('RC preview '+source+' is isolated from production routing',()=>{
  const matching=config.rewrites.filter(r=>r.source===source);
  const route=matching.find(r=>r.has?.some(h=>h.type==='host'&&h.value===reviewHost));
  const fallback=matching.find(r=>!r.has);
  assert.ok(route&&fallback);
  assert.equal(new URL(route.destination).hostname,'bursyar-release-review.onrender.com');
  assert.equal(new URL(fallback.destination).hostname,'bursyar-api.onrender.com');
  assert.ok(matching.indexOf(route)<matching.indexOf(fallback));
 });
}
