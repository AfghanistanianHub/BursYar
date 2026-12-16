import test from 'node:test';
import assert from 'node:assert/strict';
import {readResearchPage} from '../scripts/research-page.mjs';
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
