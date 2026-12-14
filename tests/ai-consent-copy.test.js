import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../src/ai-consent.js',import.meta.url),'utf8');
const analyzer=readFileSync(new URL('../src/analyzer.js',import.meta.url),'utf8');

test('Groq consent copy exists in English, Dari and Pashto with the same keys', async () => {
 const {aiConsentCopy}=await import('../src/ai-consent.js');
 const keys=Object.keys(aiConsentCopy.en).sort();
 for(const language of ['fa','ps']){
  assert.deepEqual(Object.keys(aiConsentCopy[language]).sort(),keys,language);
  for(const key of keys)assert.match(aiConsentCopy[language][key],/[؀-ۿ]/u,`${language}.${key}`);
 }
 for(const language of ['en','fa','ps'])assert.match(aiConsentCopy[language].note,/Groq/);
});

test('the consent panel only talks to its own route and never submits the analyzer form', () => {
 assert.match(source,/'\/api\/ai-consent'/);
 assert.doesNotMatch(source,/innerHTML/);
 assert.equal((source.match(/\.type='button'/g)??[]).length,2);
 assert.match(analyzer,/mountAiConsent\(form,language\)/);
 assert.match(analyzer,/aiConsent\.cleanup\(\)/);
});
