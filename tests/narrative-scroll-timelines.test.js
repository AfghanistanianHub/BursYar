import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shellSource} from './helpers/shell-source.js';

const css=readFileSync(new URL('../src/v0-integration.css',import.meta.url),'utf8');
const block=selector=>{
 const start=css.indexOf(selector);
 assert.ok(start>=0,`missing ${selector}`);
 return css.slice(start,css.indexOf('}',start)+1);
};

test('the evidence picture is the hero, not a separate scroll scene', () => {
 // The walkthrough no longer repeats the transcript: it lives in the hero only.
 assert.doesNotMatch(css,/by-story-scene/);
 assert.match(css,/\.v0-story-visual \{[^}]*direction:\s*ltr/s);
});

const keyframes=name=>{
 const start=css.indexOf(`@keyframes ${name}`);
 assert.ok(start>=0,`missing @keyframes ${name}`);
 let depth=0;
 for(let i=css.indexOf('{',start);i<css.length;i++){
  if(css[i]==='{')depth++;
  else if(css[i]==='}'&&--depth===0)return css.slice(start,i+1);
 }
 assert.fail(`unterminated @keyframes ${name}`);
};

test('the v0 visual keeps document nodes and evidence lanes', () => {
 assert.match(css,/\.v0-line \{[^}]*height:\s*1px/s);
 assert.match(css,/\.v0-float-a \{[^}]*top:\s*70px/s);
 assert.match(css,/@keyframes v0-float \{[^}]*translateY/s);
 assert.match(css,/prefers-reduced-motion:reduce[^}]*\{[^}]*\.v0-float/s);
});

test('the story markup carries the v0 readiness card and document nodes', () => {
 const markup=shellSource();
 assert.match(markup,/v0-story-visual/);
 assert.match(markup,/v0-card/);
 for(const lane of ['v0-line-a','v0-line-b','v0-line-c','v0-line-d'])assert.match(markup,new RegExp(lane));
 assert.match(markup,/v0-float-a/);
 assert.match(markup,/v0-float-b/);
 assert.match(markup,/v0-float-c/);
});

test('v0 entrances keep card text opaque', () => {
 assert.match(css,/\.v0-card[^}]*overflow:\s*hidden/s);
 assert.match(css,/@keyframes v0-float \{[^}]*translateY/s);
});
