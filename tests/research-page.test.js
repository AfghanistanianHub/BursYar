import test from 'node:test';
import assert from 'node:assert/strict';
import {readResearchPage,fetchResearchPageForMonitor} from '../scripts/research-page.mjs';
import {SourceFailure} from '../engine/source-fetch.js';
const publicDNS=async()=>[{address:'93.184.216.34',family:4}];
const body='<main><p>Applicants must submit transcripts by January 3, 2027.</p></main>';
test('research follows a validated public redirect and retains the full deadline and final URL',async()=>{
 const calls=[];
 const r=await readResearchPage('https://example.edu/old',{resolve:publicDNS,transport:async(url,address)=>{
  calls.push([url.href,address.address]);
  return url.pathname==='/old'?{redirect:'/new'}:{body};
 }});
 assert.deepEqual(r,{text:'Applicants must submit transcripts by January 3, 2027.',finalUrl:'https://example.edu/new'});
 assert.equal(calls.length,2);
});
test('research refuses non-public destinations, including mixed DNS and redirect targets, before connecting',async()=>{
 for(const addresses of [[{address:'127.0.0.1',family:4}],[{address:'::1',family:6}],[...await publicDNS(),{address:'10.0.0.1',family:4}]]){
  let calls=0;
  const r=await readResearchPage('https://example.edu/old',{resolve:async host=>host==='example.edu'?publicDNS():addresses,transport:async()=>{calls++;return {redirect:'https://other.example/new'};}});
  assert.match(r.error,/blocked_address/);assert.equal(calls,1);
 }
});
test('research refuses non-HTTPS and redirect loops, oversized plain text and stalled DNS',async()=>{
 const redirect=target=>readResearchPage('https://example.edu',{resolve:publicDNS,transport:async()=>({redirect:target})});
 assert.match((await redirect('http://example.edu/')).error,/blocked_url/);
 assert.match((await redirect('https://example.edu/')).error,/redirect_loop/);
 assert.match((await readResearchPage('https://example.edu',{resolve:publicDNS,transport:async()=>({plain:true,body:'x'.repeat(200001)})})).error,/content_too_large/);
 let release,calls=0;const wait=new Promise(r=>release=r);
 const keep=setTimeout(()=>{},100);
 try{
  const result=await readResearchPage('https://example.edu',{resolve:async()=>{await wait;return publicDNS();},transport:async()=>{calls++;return {body};},timeoutMs:20});
  assert.match(result.error,/timeout/);release();await new Promise(r=>setImmediate(r));assert.equal(calls,0);
 }finally{clearTimeout(keep);}
});

test('operator research refuses a soft-404 page even when HTTP answered 200',async()=>{
 const missing='<main><h1>404: We can’t find what you’re looking for!</h1><p>We’re terribly sorry, but the page you are looking for cannot be found.</p></main>';
 for(const transport of [
  async url=>url.pathname==='/old'?{redirect:'/not-found/'}:{body:missing},
  async()=>({body:missing})
 ]){
  const r=await readResearchPage('https://example.edu/old',{resolve:publicDNS,transport});
  assert.match(r.error,/not_found/);
 }
});

test('monitor retries bounded preview size and encoding errors with the same guarded operator transport',async()=>{
 const digest='a'.repeat(64);
 for(const code of ['response_too_large','content_too_large','unsupported_encoding']){
  let calls=0;
  const result=await fetchResearchPageForMonitor('https://example.edu',async()=>{throw new SourceFailure(code);},{resolve:publicDNS,transport:async()=>{calls++;return {body,rawDigest:digest};}});
  assert.equal(result.rawDigest,digest);assert.equal(result.finalUrl,'https://example.edu/');assert.match(result.text,/transcripts/);assert.equal(calls,1);
 }
});
test('monitor does not bypass blocked URLs, DNS policy, challenges or other preview failures',async()=>{
 for(const code of ['blocked_address','blocked_url','challenge','timeout']){
  let calls=0;
  await assert.rejects(fetchResearchPageForMonitor('https://example.edu',async()=>{throw new SourceFailure(code);},{resolve:publicDNS,transport:async()=>{calls++;return {body};}}),error=>error.code===code);
  assert.equal(calls,0);
 }
 const normal={text:'existing preview',finalUrl:'https://example.edu/'};
 assert.equal(await fetchResearchPageForMonitor('https://example.edu',async()=>normal),normal);
});
