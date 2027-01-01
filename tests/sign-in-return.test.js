import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SIGN_IN_RETURN_MS,claimDocumentReturn,forgetDocumentReturn,rememberDocumentReturn} from '../src/sign-in-return.js';

const useStorage=()=>{const items=new Map();globalThis.sessionStorage={getItem:key=>items.get(key)??null,setItem:(key,value)=>items.set(key,String(value)),removeItem:key=>items.delete(key)};return items;};

test('the return is used once, and holds briefly while the panel rebuilds',()=>{
 useStorage();forgetDocumentReturn();
 assert.equal(claimDocumentReturn(1000),false,'no intent, no return');
 rememberDocumentReturn(1000);
 assert.equal(claimDocumentReturn(2000),true);
 assert.equal(claimDocumentReturn(3000),true,'a second rebuild of the same sign-in');
 assert.equal(claimDocumentReturn(60000),false,'not a later, unrelated sign-in');
});
test('an old, future, foreign or broken record is ignored',()=>{
 const items=useStorage();
 for(const value of [JSON.stringify({target:'documents',at:0}),JSON.stringify({target:'documents',at:9e15}),JSON.stringify({target:'https://example.test',at:SIGN_IN_RETURN_MS}),'{broken','{}','null']){
  forgetDocumentReturn();items.set('bursyar:sign-in-return:v1',value);
  assert.equal(claimDocumentReturn(SIGN_IN_RETURN_MS+1),false,value);
 }
});
test('signing out forgets it, and only a fixed word and a time are stored',()=>{
 const items=useStorage();rememberDocumentReturn(5);
 assert.deepEqual([...items.values()].map(value=>JSON.parse(value)),[{target:'documents',at:5}]);
 forgetDocumentReturn();assert.equal(items.size,0);assert.equal(claimDocumentReturn(6),false);
 assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/if\(wasSignedIn\)forgetDocumentReturn\(\);/);
});
test('blocked storage never breaks sign-in',()=>{
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw Error('blocked');}});
 assert.doesNotThrow(()=>{rememberDocumentReturn();forgetDocumentReturn();});assert.equal(claimDocumentReturn(),false);
 delete globalThis.sessionStorage;
});
test('the prompt gives a reason in all three languages',()=>{
 // documents.js needs a browser to load, so read the copy block itself.
 const block=/export const documentSignInCopy=(\{[\s\S]*?\n\});/.exec(readFileSync(new URL('../src/documents.js',import.meta.url),'utf8'))[1];
 const documentSignInCopy=Function(`"use strict";return (${block});`)();
 for(const language of ['en','fa','ps'])for(const key of ['signInTitle','signInWhy'])assert.ok(documentSignInCopy[language][key].length>15,`${language} ${key}`);
 assert.match(documentSignInCopy.en.signInWhy,/personal details/);assert.match(documentSignInCopy.en.signInWhy,/without signing in/);
});
