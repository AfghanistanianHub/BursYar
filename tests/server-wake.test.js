import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {waitForServer} from '../src/server-wake.js';
import {analysisFailureCopy} from '../src/analysis-errors.js';

const json = (status, body) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
const html = status => new Response('<!doctype html><title>Service waking up</title>', {status, headers: {'content-type': 'text/html'}});

// A fake clock: sleep advances time instead of waiting.
const clock = () => { let t = 0; return {now: () => t, sleep: async ms => { t += ms; }}; };

test('an awake server answers at once: no waiting message, one probe of /health only', async () => {
 const calls = [];
 let waited = 0;
 const result = await waitForServer({fetchImpl: async (url, init) => { calls.push([url, init.method]); return json(200, {ok: true}); }, onWaiting: () => waited++, ...clock()});
 assert.deepEqual(result, {awake: true});
 assert.deepEqual(calls, [['/health', 'GET']]);
 assert.equal(waited, 0);
});

test('while the server wakes it keeps probing, says so once, then reports awake', async () => {
 const answers = [html(503), html(200), Object.assign(new Error('fetch failed')), html(502), json(200, {ok: true, capabilities: {}})];
 let probes = 0, waited = 0;
 const result = await waitForServer({fetchImpl: async () => { const next = answers[probes++]; if (next instanceof Error) throw next; return next; }, onWaiting: () => waited++, ...clock()});
 assert.deepEqual(result, {awake: true});
 assert.equal(probes, 5);
 assert.equal(waited, 1);
});

test('a server that never answers stops at the wake limit instead of waiting forever', async () => {
 let probes = 0;
 const result = await waitForServer({fetchImpl: async () => { probes++; return html(503); }, wakeMs: 90000, stepMs: 5000, ...clock()});
 assert.deepEqual(result, {awake: false, kind: 'waking'});
 assert.ok(probes >= 18 && probes <= 19, `probes: ${probes}`);
});

test('an expired Vercel sign-in stops at once: waiting would not help', async () => {
 for (const answer of [{type: 'opaqueredirect', status: 0, headers: new Headers()}, html(401), html(403)]) {
  let probes = 0;
  const result = await waitForServer({fetchImpl: async () => { probes++; return answer; }, ...clock()});
  assert.deepEqual(result, {awake: false, kind: 'protection'});
  assert.equal(probes, 1);
 }
});

test('a JSON answer that is not BursYar saying ok is still treated as asleep', async () => {
 const answers = [json(503, {error: 'unavailable'}), json(200, {ok: false}), json(200, {ok: true})];
 let probes = 0;
 const result = await waitForServer({fetchImpl: async () => answers[probes++], ...clock()});
 assert.deepEqual(result, {awake: true});
 assert.equal(probes, 3);
});

test('a cancelled reading stops the wait', async () => {
 const controller = new AbortController();
 const c = clock();
 const pending = waitForServer({fetchImpl: async () => html(503), signal: controller.signal, now: c.now, sleep: async ms => { c.sleep(ms); controller.abort(); }});
 await assert.rejects(pending);
});

test('the analyzer waits for the server before it sends the reading, and sends it once', () => {
 const analyzer = readFileSync(new URL('../src/analyzer.js', import.meta.url), 'utf8');
 const submit = analyzer.slice(analyzer.indexOf("form.addEventListener('submit'"));
 const wait = submit.indexOf('waitForServer(');
 const post = submit.indexOf("fetch('/api/analyze'");
 assert.ok(wait > 0 && post > wait, 'waitForServer runs before the POST');
 assert.equal(submit.split("fetch('/api/analyze'").length - 1, 1, 'the reading is sent from one place only');
 assert.match(submit, /if\(!wake\.awake\)throw/);
 assert.match(submit, /error\.wake\?\{kind:error\.wake/);
});

test('the waiting message exists in every language', () => {
 for (const language of ['en', 'fa', 'ps']) assert.ok(analysisFailureCopy[language].starting?.length > 20, language);
});

test('local dev and demo servers proxy /health to the API, so the wait check reaches it', () => {
 for (const file of ['../vite.config.js', '../verification/start-demo.mjs']) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  assert.match(source, /'\/api':\{target:.*?changeOrigin:false\},'\/health':\{target:/, file);
 }
});

test('a slow network probe is bounded by the overall deadline', async () => {
 const started=performance.now();
 const keep=setTimeout(()=>{},500);
 try{
  const result=await waitForServer({wakeMs:40,stepMs:10,fetchImpl:(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))});
  assert.deepEqual(result,{awake:false,kind:'waking'});
  assert.ok(performance.now()-started<350);
 }finally{clearTimeout(keep);}
});
test('cancellation interrupts the default five-second pause promptly', async () => {
 const controller=new AbortController();
 let notify;
 const entered=new Promise(resolve=>{notify=resolve;});
 const pending=waitForServer({fetchImpl:async()=>html(503),signal:controller.signal,onWaiting:notify});
 await entered;
 const start=performance.now();controller.abort();
 await assert.rejects(pending,{name:'AbortError'});
 assert.ok(performance.now()-start<350);
});
test('a late healthy response cannot exceed the overall clock budget', async () => {
 let elapsed=0;
 const result=await waitForServer({wakeMs:50,stepMs:10,now:()=>elapsed,fetchImpl:async()=>{elapsed=51;return json(200,{ok:true});}});
 assert.deepEqual(result,{awake:false,kind:'waking'});
});
test('an already cancelled request makes no health probe', async () => {
 const c=new AbortController();c.abort();
 let count=0;
 await assert.rejects(waitForServer({signal:c.signal,fetchImpl:async()=>{count++;return json(200,{ok:true});}}),{name:'AbortError'});
 assert.equal(count,0);
});
