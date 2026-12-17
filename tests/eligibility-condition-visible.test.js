import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Each "My eligibility" result names its own condition. Before this, the
// condition sat inside a closed "Reasons and evidence" section, so a reading
// with many conditions showed a column of identical "cannot determine" boxes.
test('each eligibility result shows its source condition outside the closed details',()=>{
 const source=readFileSync(new URL('../src/eligibility-demo.js',import.meta.url),'utf8');
 const item=/assessment\.results\.map\(r=>`<li[\s\S]*?<\/li>`\)/.exec(source)?.[0];
 assert.ok(item,'eligibility result template found');
 const condition=item.indexOf('class="eligibility-condition"'),details=item.indexOf('<details>');
 assert.ok(condition>0&&condition<details,'condition comes before the details section');
 assert.match(item,/<p>\$\{escape\(t\.state\[r\.status\]\)\}<\/p><blockquote class="eligibility-condition" dir="auto">\$\{escape\(r\.source\.excerpt\)\}<\/blockquote>/,'status stays the first paragraph; the excerpt is escaped');
 assert.equal((item.match(/r\.source\.excerpt/g)??[]).length,1,'the excerpt is shown once');
 const css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8');
 assert.match(css,/#eligibility-details \.eligibility-condition\{/);
});
