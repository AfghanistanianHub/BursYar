#!/usr/bin/env node
// Mission 31 localization reconciliation.
//
// Reads the repository's own pending-translation registry, the Mission 31
// review annotations, and the current source, then writes the reconciliation
// manifest, the two human-review worksheets and SHA256SUMS. It never edits a
// translation and never marks anything reviewed: every row stays
// PENDING_HUMAN_REVIEW.
//
//   node scripts/mission31-localization-audit.mjs
//
// Exit code 1 means a recorded patch could not be found in the source.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, readdirSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join, relative} from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs/mission31');
const read = path => readFileSync(join(root, path), 'utf8');
const write = (name, text) => { writeFileSync(join(out, name), text); return text; };

const registry = JSON.parse(read('docs/TRANSLATION-REVIEW.json'));
const notes = JSON.parse(read('docs/mission31/review-notes.json'));
const rows = registry.pendingStrings ?? [];
const entries = notes.entries ?? {};

const sourceCache = new Map();
const source = path => {
  if (!sourceCache.has(path)) sourceCache.set(path, read(path));
  return sourceCache.get(path);
};

// Copy modules that print numbers or dates. A regression here would put two
// numeral conventions on one screen.
const NUMBER_MODULES = ['src/documents.js', 'src/student-dashboard.js', 'src/verifications.js',
  'src/analysis-workspace.js', 'src/analyzer.js', 'src/source-preview.js',
  'src/research-explorer.js', 'src/main.js'];

const patchResults = (notes.patches ?? []).map(patch => {
  const problems = [];
  for (const file of patch.files ?? []) {
    let text;
    try { text = source(file); } catch { problems.push(`${file}: not readable`); continue; }
    if (patch.verifyPresent && !text.includes(patch.verifyPresent)) problems.push(`${file}: missing after-text`);
    if (patch.verifyAbsent && text.includes(patch.verifyAbsent)) problems.push(`${file}: still contains before-text`);
    if (patch.verifyAbsentModuleScope && !file.endsWith('localized-number.js') && text.includes(patch.verifyAbsentModuleScope)) {
      problems.push(`${file}: formats numbers outside the shared formatter`);
    }
  }
  return {...patch, verified: problems.length === 0, problems};
});

// Placeholder parity: a token that exists in English but not in a translation
// renders the literal "{date}" (or drops the value) in that language.
const tokens = value => [...String(value ?? '').matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
const placeholderDrift = rows.filter(row => tokens(row.en) !== tokens(row.fa) || tokens(row.en) !== tokens(row.ps))
  .map(row => ({source: row.source, key: row.key, en: tokens(row.en), fa: tokens(row.fa), ps: tokens(row.ps)}));

// Script and digit conventions inside the registered strings themselves.
const EASTERN_DIGITS = /[۰-۹]/g;
const LATIN_DIGITS = /[0-9]/g;
const count = (value, pattern) => (String(value ?? '').match(pattern) ?? []).length;
const numerals = rows.reduce((acc, row) => {
  for (const lang of ['fa', 'ps']) {
    acc[lang].strings += 1;
    if (EASTERN_DIGITS.test(row[lang] ?? '')) acc[lang].withEasternDigits += 1;
    if (LATIN_DIGITS.test(row[lang] ?? '')) acc[lang].withLatinDigits += 1;
    EASTERN_DIGITS.lastIndex = 0; LATIN_DIGITS.lastIndex = 0;
  }
  return acc;
}, {fa: {strings: 0, withEasternDigits: 0, withLatinDigits: 0}, ps: {strings: 0, withEasternDigits: 0, withLatinDigits: 0}});

const terminology = (notes.terminology ?? []).map(term => {
  const countAll = (lang, list) => list.reduce((sum, word) => sum + rows.reduce((inner, row) => inner + (String(row[lang] ?? '').split(word).length - 1), 0), 0);
  return {
    id: term.id,
    concept: term.concept,
    rule: term.rule,
    fa: {approved: term.fa, approvedCount: countAll('fa', term.fa), competing: term.faCompeting, competingCount: countAll('fa', term.faCompeting)},
    ps: {approved: term.ps, approvedCount: countAll('ps', term.ps), competing: term.psCompeting, competingCount: countAll('ps', term.psCompeting)}
  };
});

const registered = new Set(rows.map(row => `${row.source}::${row.key}`));
const unregistered = (notes.unregisteredChecks ?? []).map(check => {
  // The string is captured from the source instead of being retyped, so the
  // manifest can never describe copy the repository does not contain. A copy
  // entry appears once per language in file order: en, fa, ps. Dictionary
  // entries are written with single quotes, double quotes or template literals,
  // sometimes behind a small `email =>` helper.
  const pattern = new RegExp(`${check.key}\\s*:\\s*(?:[\\w$]*\\s*=>\\s*)?['"\`]([^'"\`]*)['"\`]`, 'g');
  let captures = [];
  try { captures = [...source(check.source).matchAll(pattern)].map(match => match[1]); } catch { captures = []; }
  const shaped = captures.length === 3
    && !/[\u0600-\u06ff]/.test(captures[0])
    && /[\u0600-\u06ff]/.test(captures[1])
    && /[\u0600-\u06ff]/.test(captures[2]);
  return {
    ...check,
    registered: registered.has(`${check.source}::${check.key}`)
      || Boolean(check.registeredAs && registered.has(`${check.source}::${check.registeredAs}`)),
    captured: shaped ? {en: captures[0], fa: captures[1], ps: captures[2]} : null,
    captureProblem: shaped ? null : `expected three single-quoted strings in en/fa/ps order, found ${captures.length}`
  };
});

// Rows this mission registered must exist verbatim in their source file,
// otherwise the registry would describe copy the application never renders.
const registeredRowProblems = rows
  .filter(row => row.addedInMission31 || row.addedInMission32 || row.addedInMission41 || row.addedInMission42 || row.addedInMission42Remediation || row.addedInMission48 || row.addedInMission52B || row.addedInMission58 || row.addedInMission59)
  .flatMap(row => {
    let text;
    try { text = source(row.source); } catch { return [`${row.source}::${row.key}: source not readable`]; }
    const missing = ['en', 'fa', 'ps'].filter(language => !text.includes(row[language]));
    return missing.length ? [`${row.source}::${row.key}: not found verbatim in source (${missing.join(', ')})`] : [];
  });

// Safety-relevant rows sort first: a mistranslation there could misstate a
// guarantee, a decision or a deletion.
const SAFETY = /consent|verify|verification|delete|erase|erasure|issuer|eligible|eligibility|met\b|not met|unknown|privacy|password|sync/i;
const workbook = rows.map(row => {
  const note = entries[`${row.source}::${row.key}`] ?? null;
  return {
    source: row.source,
    key: row.key,
    en: row.en,
    fa: row.fa,
    ps: row.ps,
    registryStatus: row.status ?? 'PENDING',
    priority: SAFETY.test(String(row.en ?? '')) ? 'safety-critical' : 'standard',
    reviewedInMission31: Boolean(note),
    // A preserved row keeps the shipped string; a revision names the language
    // and the replacement. Neither is a human decision.
    preserved: Boolean(note?.preserve),
    proposals: note?.proposals ?? {},
    context: note?.context ?? '',
    explanation: note?.explanation ?? ''
  };
});

const tsv = (language, proposalKey) => {
  const header = ['File', 'Key', 'UI context', 'Original English', 'Existing translation', 'Proposed translation',
    'Explanation of changes', 'Priority', 'Reviewer decision', 'Reviewer identity', 'Reviewer timestamp'];
  const cell = value => String(value ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const lines = [header.join('\t')];
  for (const row of workbook) {
    lines.push([
      row.source, row.key, row.context || 'Not recorded in the registry',
      row.en, row[language], row.preserved ? '' : (row.proposals[proposalKey] ?? ''),
      row.explanation, row.priority,
      // A machine pass can propose; only a qualified human can decide.
      'PENDING_HUMAN_REVIEW', '', ''
    ].map(cell).join('\t'));
  }
  return `${lines.join('\n')}\n`;
};

write('DARI-HUMAN-REVIEW.tsv', tsv('fa', 'fa'));
write('PASHTO-HUMAN-REVIEW.tsv', tsv('ps', 'ps'));

const bySource = rows.reduce((acc, row) => {
  acc[row.source] = (acc[row.source] ?? 0) + 1;
  return acc;
}, {});

const reconciliation = {
  status: 'PENDING_HUMAN_REVIEW',
  generatedBy: 'scripts/mission31-localization-audit.mjs',
  baseline: notes.baseline,
  auditNote: notes.auditNote,
  registry: {
    file: 'docs/TRANSLATION-REVIEW.json',
    registeredPending: rows.length,
    registryDeclaredStatus: registry.status,
    reviewers: registry.reviewers ?? [],
    approved: rows.filter(row => (row.status ?? 'PENDING') !== 'PENDING').length,
    bySource
  },
  review: {
    workbookRows: workbook.length,
    annotatedInThisPass: workbook.filter(row => row.reviewedInMission31).length,
    preserved: workbook.filter(row => row.reviewedInMission31 && row.preserved).length,
    proposedRevisions: workbook.filter(row => Object.keys(row.proposals).length > 0).length,
    humanDecisions: 0
  },
  patches: patchResults,
  patchesVerified: patchResults.every(patch => patch.verified),
  unregisteredFindings: {
    checked: unregistered.length,
    unregistered: unregistered.filter(item => !item.registered).length,
    captured: unregistered.filter(item => item.captured).length,
    items: unregistered
  },
  registeredRowsVerified: registeredRowProblems.length === 0,
  registeredRowProblems,
  placeholderDrift,
  numerals,
  terminology,
  worksheets: ['docs/mission31/DARI-HUMAN-REVIEW.tsv', 'docs/mission31/PASHTO-HUMAN-REVIEW.tsv'],
  approvalRule: 'An authorized fluent human must supply reviewer identity and timestamp per row. No automated pass, including this one, approves a translation.'
};
write('TRANSLATION-RECONCILIATION.json', `${JSON.stringify(reconciliation, null, 2)}\n`);

// SHA256SUMS over the Mission 31 deliverables, so a reviewer can prove the
// worksheet they read is the one this manifest describes.
const deliverables = readdirSync(out)
  .filter(name => statSync(join(out, name)).isFile() && name !== 'SHA256SUMS')
  .sort();
write('SHA256SUMS', `${deliverables.map(name => {
  const digest = createHash('sha256').update(readFileSync(join(out, name))).digest('hex');
  return `${digest}  ${relative(root, join(out, name)).replaceAll('\\', '/')}`;
}).join('\n')}\n`);

const summary = [
  `registered pending entries: ${rows.length}`,
  `added in Mission 31/32/41/42/48/52B/58/59 (incl. remediation): ${rows.filter(row => row.addedInMission31 || row.addedInMission32 || row.addedInMission41 || row.addedInMission42 || row.addedInMission42Remediation || row.addedInMission48 || row.addedInMission52B || row.addedInMission58 || row.addedInMission59).length} (verified against source: ${registeredRowProblems.length === 0})`,
  `worksheet rows: ${workbook.length}`,
  `annotated in this pass: ${reconciliation.review.annotatedInThisPass}`,
  `patches verified: ${patchResults.filter(patch => patch.verified).length}/${patchResults.length}`,
  `unregistered findings checked: ${reconciliation.unregisteredFindings.checked} (unregistered: ${reconciliation.unregisteredFindings.unregistered}, captured: ${reconciliation.unregisteredFindings.captured})`,
  `placeholder drift rows: ${placeholderDrift.length}`,
  `pashto strings with Latin digits: ${numerals.ps.withLatinDigits}`,
  `files written: ${deliverables.join(', ')}`
];
console.log(summary.join('\n'));
if (registeredRowProblems.length) {
  for (const problem of registeredRowProblems) console.error(`registry row not verified: ${problem}`);
  process.exitCode = 1;
}
if (!reconciliation.patchesVerified) {
  for (const patch of patchResults.filter(item => !item.verified)) {
    console.error(`patch ${patch.id} not verified: ${patch.problems.join('; ')}`);
  }
  process.exitCode = 1;
}
