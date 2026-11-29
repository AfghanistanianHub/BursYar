import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const analyzer = readFileSync(new URL('../src/analyzer.js', import.meta.url), 'utf8');

test('the offline fallback requests the lazy workflow before trying to open it', () => {
  assert.match(analyzer, /deterministic-fallback/);
  assert.match(analyzer, /bursyar:open-offline-workflow/);
  assert.match(analyzer, /new MutationObserver/);
  assert.match(analyzer, /#local-workflow-mount/);
});

test('a late workflow mount is reopened instead of replacing the open panel closed', () => {
  const handler = analyzer.slice(analyzer.indexOf("fallback.id='deterministic-fallback'"));
  assert.match(handler, /panel\.open=true/);
  assert.match(handler, /if\(!reveal\(\)\)return/);
  assert.match(handler, /observer\.observe\(mount,\{childList:true,subtree:true\}\)/);
  assert.match(handler, /clearTimeout\(timeout\)/);
});
