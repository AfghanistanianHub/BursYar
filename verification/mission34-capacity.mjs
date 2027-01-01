// Measures this server on this machine with synthetic accounts: latency, memory
// and what the default limits allow. It is not a measurement of hosted capacity.
//   npm run test:mission34-capacity
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'bursyar-m34-capacity-'));
const here = path => JSON.stringify(new URL('../' + path, import.meta.url).href);
writeFileSync(join(dir, 'server.mjs'), `
import {createInferenceServer} from ${here('engine/http.js')};
import {DocumentStore} from ${here('engine/documents.js')};
import {createScholarshipCatalog} from ${here('engine/deterministic.js')};
import {defaultCatalog} from ${here('engine/default-catalog.js')};
const projectId='demo-bursyar';
const verify=async token=>({uid:token,aud:projectId,iss:'https://securetoken.google.com/'+projectId,email:token+'@example.test',email_verified:true,bursyarDemo:true,email_verified:true,firebase:{sign_in_provider:'password'}});
const server=createInferenceServer({verify,projectId,origin:'http://localhost',documents:new DocumentStore(${JSON.stringify(join(dir, 'd.sqlite'))}),catalog:createScholarshipCatalog(defaultCatalog,{now:()=>Date.parse('2026-12-24T12:00:00Z')}),quota:{reserve(){throw Error('no');}},infer:async()=>{throw Error('no');},diagnose(){}});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));`);
const child = spawn(process.execPath, ['--max-old-space-size=384', join(dir, 'server.mjs')], {stdio: ['ignore', 'pipe', 'inherit']});
const port = Number(await new Promise(resolve => child.stdout.once('data', data => resolve(String(data).trim()))));
const rss = () => Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${child.pid}/status`, 'utf8'))[1]) / 1024);
const call = async (user, path, method = 'GET', body) => { const at = performance.now(); const response = await fetch(`http://127.0.0.1:${port}${path}`, {method, headers: {authorization: 'Bearer ' + user, 'content-type': 'application/json'}, ...(body ? {body: JSON.stringify(body)} : {})}); await response.arrayBuffer(); return {status: response.status, ms: performance.now() - at}; };
const summary = results => { const ms = results.map(x => x.ms).sort((a, b) => a - b), at = q => Math.round(ms[Math.floor((ms.length - 1) * q)]); return {requests: results.length, p50: at(.5), p95: at(.95), max: at(1), statuses: Object.fromEntries([...new Set(results.map(x => x.status))].map(s => [s, results.filter(x => x.status === s).length]))}; };
const load = ['/api/me', '/api/profile', '/api/qualification', '/api/language', '/api/documents', '/api/plans', '/api/scholarships'];
try {
 console.log('idle memory MiB', rss());
 const text = `SYNTHETIC\nDegree: bachelor\n${'Synthetic transcript line. '.repeat(300)}`.slice(0, 11500);
 for (const students of [25, 100, 200]) {
  const started = performance.now();
  const results = (await Promise.all(Array.from({length: students}, async (_, i) => {
   const user = `s${students}-${i}`, out = [];
   out.push(await call(user, '/api/documents', 'POST', {mime: 'text/plain', consent: true, text}));
   out.push(...await Promise.all(load.map(path => call(user, path))));
   out.push(await call(user, '/api/evaluate', 'POST', {scholarshipId: 'cambridge-jameel-phd'}));
   return out;
  }))).flat();
  const seconds = (performance.now() - started) / 1000;
  console.log(`${students} students at the same moment`, JSON.stringify({...summary(results), perSecond: Math.round(results.length / seconds), memoryMiB: rss()}));
 }
 const one = []; for (let i = 0; i < 300; i++) one.push(await call('greedy', '/api/profile'));
 console.log('one account, 300 requests in a row', JSON.stringify(summary(one)));
 assert.ok(one.some(x => x.status === 429)); assert.equal((await call('neighbour', '/api/profile')).status, 200);
 assert.ok(rss() < 450, 'stays inside a 512 MB service');
} finally { child.kill(); rmSync(dir, {recursive: true, force: true}); }
