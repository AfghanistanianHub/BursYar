#!/usr/bin/env node
// Mission 52B translation registry update.
//
// Finds every EN/FA/PS string that changed or is new in the Mission 52B worktree
// compared with the pinned integration baseline (ede8a74 by default, or the
// first CLI argument / M52B_BASELINE), reads the current value from the source
// module, and records it as PENDING human review in docs/TRANSLATION-REVIEW.json.
// Never marks a row reviewed. Needs full git history for the baseline archive.
import {mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');

// Minimal DOM stubs so copy modules with browser imports can be loaded in Node.
const stubEl = new Proxy(function () {}, {
  get: (_t, p) => ['style', 'dataset', 'classList'].includes(p) ? stubEl
    : ['addEventListener', 'removeEventListener', 'appendChild', 'setAttribute', 'add', 'remove'].includes(p) ? () => {}
      : stubEl,
  apply: () => stubEl,
  set: () => true
});
globalThis.document = new Proxy({}, {
  get: (_t, p) => p === 'documentElement' ? {lang: 'en', dir: 'ltr', dataset: {}, classList: {add() {}, remove() {}}}
    : ['querySelector', 'getElementById', 'createElement'].includes(p) ? () => stubEl
      : p === 'addEventListener' ? () => {} : stubEl
});
globalThis.window = globalThis;
globalThis.localStorage = {getItem() { return null; }, setItem() {}};
globalThis.location = {hash: '', href: 'http://localhost/', pathname: '/'};
globalThis.matchMedia = () => ({matches: false, addEventListener() {}});

const modules = {
  'src/auth-copy.js': ['authCopy'],
  'src/auth-status.js': ['authStatusCopy'],
  'src/dashboard-copy.js': ['dashboardCopy', 'requirementStateCopy'],
  'src/documents.js': ['documentsCopy', 'documentReaderCopy', 'documentSignInCopy', 'libraryCopy', 'mappingCopy'],
  'src/research-copy.js': ['researchCopy'],
  'src/home-copy.js': ['homeCopy'],
  'src/analyzer.js': ['analyzerCopy', 'analyzerCoverage', 'analyzerNoCriteria', 'analyzerInventoryLabels', 'analyzerOxfordNotice'],
  'src/analysis-workspace-copy.js': ['analysisWorkspaceCopy'],
  'src/stale-build.js': ['staleBuildCopy'],
  'src/sign-in-action.js': ['signInActionCopy'],
  'src/public-beta-copy.js': ['publicBetaCopy'],
  'src/approved-story-copy.js': ['approvedStoryCopy'],
  'src/journey-navigation.js': ['journeyNavCopy'],
  'src/verified-programs.js': ['verifiedProgramCopy', 'checkedPrograms']
};

const langs = ['en', 'fa', 'ps'];
const sourceCache = new Map();
const sourceText = source => {
  if (!sourceCache.has(source)) sourceCache.set(source, read(source));
  return sourceCache.get(source);
};

// Load the copy objects from one checkout (current worktree or baseline archive)
// and flatten them to source::key -> {en, fa, ps}.
async function snapshot(base) {
  const found = new Map();
  const add = (source, key, lang, value) => {
    const full = `${source}::${key}`;
    const entry = found.get(full) ?? {source, key, values: {}};
    entry.values[lang] = value;
    found.set(full, entry);
  };
  const walk = (source, prefix, values, lang) => {
    if (typeof values === 'string') { add(source, prefix, lang, values); return; }
    if (typeof values === 'function') {
      // Template copy functions (for example email address sentences): the
      // template body is the student-visible string; keep it verbatim.
      const template = /`([\s\S]*)`/.exec(Function.prototype.toString.call(values));
      if (template) add(source, prefix, lang, template[1]);
      return;
    }
    if (Array.isArray(values)) { values.forEach((item, index) => walk(source, `${prefix}[${index}]`, item, lang)); return; }
    if (values && typeof values === 'object') {
      for (const [key, child] of Object.entries(values)) walk(source, prefix ? `${prefix}.${key}` : key, child, lang);
    }
  };
  for (const [source, names] of Object.entries(modules)) {
    const mod = await import(pathToFileURL(join(base, source)).href);
    for (const name of names) {
      const object = mod[name];
      if (!object || typeof object !== 'object') continue;
      if (langs.some(lang => typeof object[lang] === 'string')) {
        for (const lang of langs) walk(source, '', object[lang], lang);
      } else if (langs.some(lang => object[lang] && typeof object[lang] === 'object')) {
        for (const lang of langs) {
          if (object[lang] === undefined) continue;
          for (const [key, child] of Object.entries(object[lang])) walk(source, key, child, lang);
        }
      }
    }
  }
  return found;
}

// Build a baseline copy from the pinned integration commit so the registry
// stays reproducible after Mission 52B is committed to the branch.
const baselineRef = process.argv[2] || process.env.M52B_BASELINE || 'ede8a74';
execFileSync('git', ['rev-parse', '--verify', `${baselineRef}^{commit}`], {cwd: root, stdio: 'pipe'});
const baseline = mkdtempSync(join(tmpdir(), 'bursyar-m52b-translation-'));
try {
  execFileSync('sh', ['-c', `git archive '${baselineRef.replaceAll("'", "'\\''")}' src engine index.html | tar -x -C '${baseline}'`], {cwd: root});
  symlinkSync(join(root, 'node_modules'), join(baseline, 'node_modules'), 'dir');
  const before = await snapshot(baseline);
  const current = await snapshot(root);
  const rows = [];
  const problems = [];
  for (const [full, entry] of current) {
    const old = before.get(full);
    const {source, key, values} = entry;
    const changed = !old || langs.some(lang => values[lang] !== old.values[lang]);
    if (!changed) continue;
    if (!langs.every(lang => typeof values[lang] === 'string' && values[lang].length > 0)) {
      problems.push(`${full}: missing one language`);
      continue;
    }
    const text = sourceText(source);
    for (const lang of langs) {
      if (!text.includes(values[lang])) problems.push(`${full}: ${lang} string not found verbatim in ${source}`);
    }
    rows.push({source, key, en: values.en, fa: values.fa, ps: values.ps});
  }

// main.js trustCopy is module-local; read its three language lines directly.
const mainText = read('src/main.js');
const trustBlock = /const trustCopy=\{([\s\S]*?)\}\[state\.language\]/.exec(mainText)?.[1] ?? '';
const trust = {en: {}, fa: {}, ps: {}};
for (const lang of langs) {
  const at = trustBlock.indexOf(` ${lang}:{`);
  if (at < 0) continue;
  const start = trustBlock.indexOf('{', at) + 1;
  let depth = 1, end = start;
  for (; end < trustBlock.length && depth > 0; end++) {
    if (trustBlock[end] === '{') depth += 1;
    else if (trustBlock[end] === '}') depth -= 1;
  }
  const body = trustBlock.slice(start, end - 1);
  for (const pair of body.matchAll(/([A-Za-z_]\w*):('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g)) {
    trust[lang][pair[1]] = Function(`"use strict"; return (${pair[2]});`)();
  }
}
for (const key of ['sourceNote', 'ai', 'aiNote', 'offline']) {
  rows.push({source: 'src/main.js', key, en: trust.en[key], fa: trust.fa[key], ps: trust.ps[key]});
}

// Boot splash copy in index.html is static markup, not a module export.
const indexText = read('index.html');
const spanIn = (line, lang) => new RegExp(`<span lang="${lang}" dir="(?:ltr|rtl)">([^<]+)</span>`).exec(line)?.[1] ?? '';
const bootBrandLine = /<p class="boot-splash-brand"[^>]*>(.*?)<\/p>/.exec(indexText)?.[1] ?? '';
const bootStatusLine = /<p class="boot-splash-status"><span lang="en" dir="ltr">Loading BursYar…<\/span>(.*?)<\/p>/.exec(indexText)?.[0] ?? '';
const bootSlowLine = /<p class="boot-splash-status boot-splash-slow"[^>]*>(.*?)<\/p>/.exec(indexText)?.[1] ?? '';
for (const [key, line] of [['bootBrand', bootBrandLine], ['bootLoading', bootStatusLine], ['bootSlow', bootSlowLine]]) {
  const values = Object.fromEntries(langs.map(lang => [lang, spanIn(line, lang)]));
  if (langs.every(lang => values[lang])) rows.push({source: 'index.html', key, ...values});
  else problems.push(`index.html::${key}: missing language span`);
}

// Merge into the registry, never approving anything.
const registryPath = 'docs/TRANSLATION-REVIEW.json';
const registry = JSON.parse(read(registryPath));
const pending = registry.pendingStrings ?? (registry.pendingStrings = []);
const byKey = new Map(pending.map((row, index) => [`${row.source}::${row.key}`, index]));
let added = 0, updated = 0;
for (const row of rows) {
  const full = `${row.source}::${row.key}`;
  if (byKey.has(full)) {
    const existing = pending[byKey.get(full)];
    if (existing.status !== 'PENDING') throw new Error(`refusing to edit non-pending row ${full}`);
    if (langs.some(lang => existing[lang] !== row[lang])) {
      existing.en = row.en; existing.fa = row.fa; existing.ps = row.ps;
      existing.updatedInMission52B = true;
      updated += 1;
    }
    continue;
  }
  const next = {source: row.source, key: row.key, en: row.en, fa: row.fa, ps: row.ps, status: 'PENDING', addedInMission52B: true};
  pending.push(next);
  byKey.set(full, pending.length - 1);
  added += 1;
}
registry.mission52bNote = 'Mission 52B new or changed strings stay PENDING until a qualified human reviewer records a decision.';
writeFileSync(join(root, registryPath), `${JSON.stringify(registry, null, 2)}\n`);
console.log(`Mission 52B translation registry: ${rows.length} changed/new strings found, ${added} rows added, ${updated} existing pending rows refreshed, ${pending.length} total pending rows.`);
if (problems.length) {
  for (const problem of problems) console.error(`problem: ${problem}`);
  process.exitCode = 1;
}
} finally {
  rmSync(baseline, {recursive: true, force: true});
}
