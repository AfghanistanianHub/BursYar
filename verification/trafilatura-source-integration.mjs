// Exercises the real optional Python worker. The source URLs, DNS answers, and
// retrieval responses are synthetic; no external scholarship page is fetched.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createSourceFetcher} from '../engine/source-fetch.js';
import {createTrafilaturaExtractor} from '../engine/trafilatura.js';

const worker = createTrafilaturaExtractor();
assert.ok(worker, 'Set BURSYAR_TRAFILATURA_PYTHON to the absolute Python executable from the installed venv');

const cases = [
 ['en', 'Applicants must submit official transcripts before 30 April 2027. A separate English language certificate is not required for this scholarship.'],
 ['fa', 'داوطلبان باید مدارک تحصیلی رسمی را تا ۳۰ آوریل ۲۰۲۷ بفرستند. برای این بورسیه ارائهٔ مدرک جداگانهٔ زبان انگلیسی الزامی نیست.'],
 ['ps', 'غوښتونکي باید خپل رسمي تحصیلي اسناد د ۲۰۲۷ کال د اپرېل تر ۳۰ پورې وسپاري. د دې بورس لپاره د انګلیسي ژبې جلا سند اړین نه دی.'],
];
const url = 'https://example.com/synthetic-scholarship';
const uid = 'synthetic-trafilatura-test';
const source = (body, extractFallback = worker) => createSourceFetcher({
 resolve: async () => [{address:'93.184.216.34',family:4}],
 transport: async () => ({body}),
 extractFallback,
});
let count = 0;
for (const [locale, text] of cases) {
 for (const [tag, expected] of [['p','trafilatura_article'],['div','body_without_navigation']]) {
  const html = `<!doctype html><html lang="${locale}"><body><nav>Navigation ignored</nav><${tag}>${text}</${tag}><script>Hidden script ignored</script></body></html>`;
  const fixture = source(html);
  const start = performance.now();
  const result = await fixture.fetchSource(url,{uid});
  assert.equal(result.extraction,expected,`${locale} ${tag} preservation gate`);
  assert.equal(result.text,text,`${locale} ${tag} must preserve every condition, including negation`);
  assert.equal(fixture.verify(result.receipt,result.text,url,uid).extraction,expected);
  assert.throws(() => fixture.verify(result.receipt,result.text+' extra',url,uid),{code:'invalid_receipt'});
  console.log(`PASS ${locale} ${expected} ${Math.round(performance.now()-start)}ms`);
  count++;
 }
}

const en = cases[0][1];
const unavailable = source(`<p>${en}</p>`, createTrafilaturaExtractor('/nonexistent/bursyar-python'));
const fallback = await unavailable.fetchSource(url,{uid});
assert.equal(fallback.text,en);
assert.equal(fallback.extraction,'body_without_navigation');
console.log('PASS unavailable worker preserves built-in extraction');
count++;

assert.equal(await worker('<p>'+en+'</p>',AbortSignal.abort()),null);
assert.equal(await worker('x'.repeat(512*1024+1)),null);
console.log('PASS cancelled and oversized input are not sent to the Python worker');
count++;

console.log(`Trafilatura integration: ${count}/${count} passed`);
