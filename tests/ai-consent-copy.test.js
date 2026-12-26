import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../src/ai-consent.js',import.meta.url),'utf8');
const analyzer=readFileSync(new URL('../src/analyzer.js',import.meta.url),'utf8');

test('AI consent copy exists in English, Dari and Pashto with the same keys', async () => {
 const {aiConsentCopy}=await import('../src/ai-consent.js');
 const keys=Object.keys(aiConsentCopy.en).sort();
 for(const language of ['fa','ps']){
  assert.deepEqual(Object.keys(aiConsentCopy[language]).sort(),keys,language);
  for(const key of keys)assert.match(aiConsentCopy[language][key],/[؀-ۿ]/u,`${language}.${key}`);
 }
 for(const language of ['en','fa','ps']){assert.match(aiConsentCopy[language].note,/Amazon Bedrock/);assert.doesNotMatch(JSON.stringify(aiConsentCopy[language]),/Groq/);}
});

test('the consent panel only talks to its own route and never submits the analyzer form', () => {
 assert.match(source,/'\/api\/ai-consent'/);
 assert.doesNotMatch(source,/innerHTML/);
 assert.equal((source.match(/\.type='button'/g)??[]).length,2);
 assert.match(analyzer,/mountAiConsent\(form\.querySelector\('#analysis-consent'\),language\)/);
 assert.match(source,/setAttribute\('form',''\)/);
 assert.match(analyzer,/aiConsent\.cleanup\(\)/);
});

// Minimal DOM stand-in: enough for the panel's own elements.
function fakeDocument(){
 const make=tag=>{
  const node={tag,children:[],attributes:{},listeners:{},hidden:false,textContent:'',value:'',checked:false,
   append(...items){node.children.push(...items);},
   replaceChildren(...items){node.children=items;},
   before(item){node.inserted=item;},
   remove(){node.removed=true;},
   setAttribute(k,v){node.attributes[k]=v;},removeAttribute(k){delete node.attributes[k];},
   addEventListener(type,fn){node.listeners[type]=fn;}};
  return node;
 };
 return {createElement:make};
}
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
const text=node=>[node.textContent,...(node.children??[]).map(text)].join(' ');
const offer={available:true,provider:'bedrock',version:1,regions:['AF','CA'],consent:null};
const json=(status,body)=>({ok:status<300,status,json:async()=>body});

test('the consent panel appears once Firebase reports a signed-in account, and asks for sign-in after sign-out', async () => {
 const {mountAiConsent,aiConsentCopy}=await import('../src/ai-consent.js');
 let authCallback,unsubscribed=false,calls=0;
 const anchor={before(node){anchor.panel=node;}};
 const panel=mountAiConsent(anchor,'fa',{
  doc:fakeDocument(),
  onAuth:async callback=>{authCallback=callback;return ()=>{unsubscribed=true;};},
  getToken:async()=>'token',
  fetchImpl:async(url,options)=>{calls++;assert.equal(url,'/api/ai-consent');if(!options.headers)return json(200,{available:true,signedIn:false});assert.equal(options.headers.authorization,'Bearer token');return json(200,offer);},
 });
 await flush();
 assert.equal(panel.section.hidden,true);
 assert.equal(calls,0);
 // Firebase restores the session after the analyzer has already rendered.
 authCallback({uid:'student'});
 await panel.ready;await flush();
 assert.equal(calls,1);
 assert.equal(panel.section.hidden,false);
 // Signing out swaps the form for the sign-in line, asked of the server without a token.
 authCallback(null);
 await flush();await flush();
 assert.equal(calls,2);
 assert.equal(panel.section.hidden,false);
 assert.match(text(panel.section),new RegExp(aiConsentCopy.fa.signIn));
 panel.cleanup();
 assert.equal(unsubscribed,true);
});

test('a server without the offer keeps the panel hidden for a signed-in student', async () => {
 const {mountAiConsent}=await import('../src/ai-consent.js');
 const panel=mountAiConsent({before(){}},'ps',{doc:fakeDocument(),onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>json(200,{available:false})});
 await panel.ready;await flush();
 assert.equal(panel.section.hidden,true);
});

test('a signed-in account outside the pilot sees why AI reading is missing', async () => {
 const {mountAiConsent,aiConsentCopy}=await import('../src/ai-consent.js');
 const refused=mountAiConsent({before(){}},'fa',{doc:fakeDocument(),onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>json(403,{error:'Sign in with an approved account',code:'account_not_enrolled'})});
 await refused.ready;await flush();
 assert.equal(refused.section.hidden,false);
 assert.match(text(refused.section),new RegExp(aiConsentCopy.fa.notEnrolled));
 const broken=mountAiConsent({before(){}},'en',{doc:fakeDocument(),wakeMs:0,onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>json(503,{error:'AI consent unavailable'})});
 await broken.ready;await flush();
 assert.equal(broken.section.hidden,false);
 assert.match(text(broken.section),/Could not check AI reading/);
 // A host that answers /api with its own page (not the BursYar server) is shown as an error.
 const wrongHost=mountAiConsent({before(){}},'en',{doc:fakeDocument(),wakeMs:0,onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>({ok:true,status:200,json:async()=>{throw SyntaxError('html');}})});
 await wrongHost.ready;await flush();
 assert.equal(wrongHost.section.hidden,false);
 assert.match(text(wrongHost.section),/Could not check AI reading/);
 // Signed out and the server unreachable (for example Vercel's login wall): say so, never an empty gap.
 const signedOut=mountAiConsent({before(){}},'en',{doc:fakeDocument(),wakeMs:0,onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>{throw Error('Sign in required');},fetchImpl:async()=>{throw Error('unexpected');}});
 await signedOut.ready;await flush();
 assert.equal(signedOut.section.hidden,false);
 assert.match(text(signedOut.section),/Could not check AI reading/);
 // While the first answer is pending the panel already says it is checking.
 let release;const pending=new Promise(resolve=>{release=resolve;});
 const slow=mountAiConsent({before(){}},'en',{doc:fakeDocument(),onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>{await pending;return json(200,{available:false});}});
 await flush();
 assert.equal(slow.section.hidden,false);
 assert.match(text(slow.section),new RegExp(aiConsentCopy.en.checking));
 release();await slow.ready;await flush();
 assert.equal(slow.section.hidden,true);
 const tokenFailed=mountAiConsent({before(){}},'en',{doc:fakeDocument(),onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>{throw Object.assign(Error('network'),{code:'auth/network-request-failed'});},fetchImpl:async()=>{throw Error('unexpected');}});
 await tokenFailed.ready;await flush();
 assert.equal(tokenFailed.section.hidden,false);
 assert.match(text(tokenFailed.section),/Could not check AI reading/);
 const noAuth=mountAiConsent({before(){}},'en',{doc:fakeDocument(),onAuth:async()=>{throw Error('Firebase sign-in is not configured');},getToken:async()=>{throw Error('Firebase sign-in is not configured');},fetchImpl:async()=>{throw Error('unexpected');}});
 await noAuth.ready;await flush();
 assert.equal(noAuth.section.hidden,true);
 // Signed out with Groq offered: the panel asks for sign-in instead of hiding.
 const invite=mountAiConsent({before(){}},'fa',{doc:fakeDocument(),onAuth:async callback=>{callback(null);return ()=>{};},getToken:async()=>{throw Error('unexpected');},fetchImpl:async(url,init)=>{assert.equal(init.headers?.authorization,undefined);return json(200,{available:true,signedIn:false});}});
 await invite.ready;await flush();
 assert.equal(invite.section.hidden,false);
 assert.match(text(invite.section),new RegExp(aiConsentCopy.fa.signIn));
 const notOffered=mountAiConsent({before(){}},'en',{doc:fakeDocument(),onAuth:async callback=>{callback(null);return ()=>{};},getToken:async()=>{throw Error('unexpected');},fetchImpl:async()=>json(200,{available:false,signedIn:false})});
 await notOffered.ready;await flush();
 assert.equal(notOffered.section.hidden,true);
});

test('the panel waits for a sleeping server to wake instead of giving up', async () => {
 const {mountAiConsent,aiConsentCopy}=await import('../src/ai-consent.js');
 // The host shows its own loading page twice, then the server answers.
 let clock=0,calls=0;const waits=[];
 const loadingPage={ok:true,status:200,json:async()=>{throw SyntaxError('html');}};
 const waking=mountAiConsent({before(){}},'en',{doc:fakeDocument(),now:()=>clock,sleep:async ms=>{waits.push(ms);clock+=ms;},onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>++calls<3?loadingPage:json(200,offer)});
 await waking.ready;await flush();
 assert.equal(calls,3);
 assert.deepEqual(waits,[5000,5000]);
 assert.equal(waking.section.hidden,false);
 assert.match(text(waking.section),new RegExp(aiConsentCopy.en.give));
 // Signed out: the public check waits the same way.
 let signedOutCalls=0;
 const invite=mountAiConsent({before(){}},'en',{doc:fakeDocument(),now:()=>0,sleep:async()=>{},onAuth:async callback=>{callback(null);return ()=>{};},getToken:async()=>{throw Error('unexpected');},fetchImpl:async()=>{if(++signedOutCalls<2)throw TypeError('Failed to fetch');return json(200,{available:true,signedIn:false});}});
 await invite.ready;await flush();
 assert.equal(signedOutCalls,2);
 assert.match(text(invite.section),new RegExp(aiConsentCopy.en.signIn));
 // A server that never wakes is shown as an error once the wait runs out.
 let late=0,tries=0;
 const asleep=mountAiConsent({before(){}},'en',{doc:fakeDocument(),now:()=>late,sleep:async ms=>{late+=ms;},onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>{tries++;return json(502,null);}});
 await asleep.ready;await flush();
 assert.equal(tries,19);
 assert.match(text(asleep.section),/Could not check AI reading/);
 // A real answer from the server, such as a refused account, is not asked again.
 let refusedCalls=0;
 const refused=mountAiConsent({before(){}},'en',{doc:fakeDocument(),now:()=>0,sleep:async()=>{throw Error('should not wait');},onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>{refusedCalls++;return json(403,{code:'account_not_enrolled'});}});
 await refused.ready;await flush();
 assert.equal(refusedCalls,1);
 assert.match(text(refused.section),new RegExp(aiConsentCopy.en.notEnrolled));
});

test('saving or withdrawing consent is sent once, never repeated', async () => {
 const {mountAiConsent,aiConsentCopy}=await import('../src/ai-consent.js');
 let puts=0;
 const panel=mountAiConsent({before(){}},'en',{doc:fakeDocument(),now:()=>0,sleep:async()=>{},onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async(url,init)=>{if(init.method==='PUT'){puts++;throw TypeError('Failed to fetch');}return json(200,offer);}});
 await panel.ready;await flush();
 const find=(node,pred)=>pred(node)?node:(node.children??[]).map(child=>find(child,pred)).find(Boolean);
 find(panel.section,n=>n.name==='ai-consent-adult').checked=true;
 find(panel.section,n=>n.name==='ai-consent-agree').checked=true;
 find(panel.section,n=>n.name==='ai-consent-country').value='AF';
 const give=find(panel.section,n=>n.tag==='button'&&n.textContent===aiConsentCopy.en.give);
 for(const name of ['ai-consent-adult','ai-consent-agree','ai-consent-country'])assert.equal(find(panel.section,n=>n.name===name).attributes.form,'');
 assert.equal(give.attributes.form,'');
 give.listeners.click();
 await flush();await flush();
 assert.equal(puts,1);
});

test('the consent text names the provider the server actually offers', async () => {
 const {mountAiConsent,consentCopyFor}=await import('../src/ai-consent.js');
 for(const language of ['en','fa','ps']){
  assert.match(consentCopyFor('bedrock',language).agree,/Amazon Bedrock/);
  assert.match(consentCopyFor('groq',language).agree,/Groq/);
  assert.match(consentCopyFor('groq',language).note,/Groq/);
  assert.doesNotMatch(consentCopyFor('groq',language).note,/Bedrock/);
 }
 for(const provider of ['groq','bedrock']){
  const anchor={before(node){anchor.panel=node;}};
  const panel=mountAiConsent(anchor,'fa',{doc:fakeDocument(),onAuth:async callback=>{callback({uid:'student'});return ()=>{};},getToken:async()=>'token',fetchImpl:async()=>json(200,{...offer,provider})});
  await panel.ready;await flush();
  const shown=text(panel.section);
  const name=provider==='groq'?'Groq':'Amazon Bedrock';
  assert.match(shown,new RegExp(name));
  assert.doesNotMatch(shown,new RegExp(provider==='groq'?'Bedrock':'Groq'));
  panel.cleanup?.();
 }
});
