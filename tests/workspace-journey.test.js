import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {planActionCopy, stepNote} from '../src/plan-action.js';
import {localWorkflowCopy} from '../src/local-workflow.js';
import {MAX_TASK_NOTE} from '../src/plan-record.js';

const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const main = read('main.js');
const dashboard = read('student-dashboard.js');
const shape = value => typeof value === 'string' ? 'string' : Object.fromEntries(Object.keys(value).sort().map(key => [key, shape(value[key])]));

test('the assessment link names a form that exists and a mount that can open it', () => {
  assert.match(dashboard, /link\.href = '#local-assessment'/);
  assert.match(read('local-workflow.js'), /form\.id='local-assessment'/);
  assert.match(main, /'local-assessment':'local-workflow-mount'/);
  assert.match(dashboard, /'#local-assessment': \{route:'assessments', target:'#local-workflow-mount', mount:'offline'\}/);
});

test('every in-dashboard tool link points at a container the shell renders', () => {
  const shell = read('home-shell.js');
  const block = dashboard.match(/const toolLinks = \{([\s\S]*?)\n\};/)[1];
  const targets = [...block.matchAll(/target:'#([^']+)'/g)].map(match => match[1]);
  assert.ok(targets.length >= 8);
  for (const id of targets) assert.ok(shell.includes(`id="${id}"`), `#${id} is not in the shell`);
});

test('a plan with unsent changes is never labelled as synced', () => {
  assert.match(dashboard, /lastSync\?\.status === 'synced' && loadOutbox\(storage\(\), account\)\.length \? null : lastSync/);
});

test('plan action and assessment copy exist in all three languages', () => {
  for (const copy of [planActionCopy, localWorkflowCopy]) {
    assert.deepEqual(shape(copy.fa), shape(copy.en));
    assert.deepEqual(shape(copy.ps), shape(copy.en));
  }
});

test('a step copied into a task note drops its label and fits the limit', () => {
  assert.equal(stepNote('Next: confirm the deadline.'), 'confirm the deadline.');
  assert.equal(stepNote('Confirm the deadline.'), 'Confirm the deadline.');
  assert.equal(stepNote('x'.repeat(MAX_TASK_NOTE + 50)).length, MAX_TASK_NOTE);
});

test('the public header and the signed-in workspace share one logo mark', () => {
  assert.ok(existsSync(new URL('../src/logo-mark.js', import.meta.url)));
  for (const source of [read('home-shell.js'), dashboard]) {
    assert.match(source, /import \{logoMark\} from '\.\/logo-mark\.js'/);
    assert.match(source, /\$\{logoMark\}/);
  }
});
