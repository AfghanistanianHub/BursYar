// Stand-in child for the suite-budget regression test. It behaves like a real
// language run: it takes the requested time, then writes a part report with the
// five cases that language is expected to contribute.
import {writeFileSync} from 'node:fs';

const language = process.env.BROWSER_LANGUAGE ?? 'en';
const report = process.env.BROWSER_REPORT;
const delay = Number(process.env.STUB_CHILD_MS ?? '0');

await new Promise(resolve => setTimeout(resolve, Number.isFinite(delay) ? delay : 0));

if (report) {
 writeFileSync(report, JSON.stringify({
  language,
  mode: 'STUB',
  cases: ['upload', 'extract', 'review', 'save', 'recommend'].map(name => ({name: `${language}:${name}`, ok: true})),
  caseTimings: [{name: `${language}:run`, ms: Number.isFinite(delay) ? delay : 0}],
  localCases: 5
 }, null, 2));
}
process.exit(0);
