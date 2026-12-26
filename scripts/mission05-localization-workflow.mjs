#!/usr/bin/env node
// Mission 05 human localization review workflow.
//
// Reads the repository's two pending-translation registries (the 371 canonical
// rows in docs/TRANSLATION-REVIEW.json and the 80 supplementary Mission 34 rows
// in docs/mission34/TRANSLATION-REVIEW-MISSION34.json), writes ready-to-use
// Dari/Pashto review packets, and validates completed packets.
//
// This tool NEVER approves a translation and NEVER edits a registry. A machine
// pass, including this tool, cannot approve a row: the validator requires an
// explicit human reviewer identity, attestation, timestamp and (for policy
// text) an owner approval reference, and refuses automated identities.
//
// Usage:
//   node scripts/mission05-localization-workflow.mjs export
//   node scripts/mission05-localization-workflow.mjs export --check
//   node scripts/mission05-localization-workflow.mjs validate --language fa --file docs/mission05/localization/REVIEW-PACKET-DARI.tsv
//   node scripts/mission05-localization-workflow.mjs validate --language ps --kind supplement --file docs/mission05/localization/SUPPLEMENT-MISSION34-PASHTO.tsv --out report.json
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join} from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs/mission05/localization');
const CANONICAL = 'docs/TRANSLATION-REVIEW.json';
const SUPPLEMENT = 'docs/mission34/TRANSLATION-REVIEW-MISSION34.json';
const NOTES = 'docs/mission31/review-notes.json';
const SAFETY = /consent|verify|verification|delete|erase|erasure|issuer|eligible|eligibility|met\b|not met|unknown|privacy|password|sync/i;
const POLICY_SOURCES = new Set([
  'src/legal-copy.js',
  'src/legal-routes.js',
  'src/public-beta-copy.js',
  'src/rate-limit-copy.js',
  'src/research-status.js',
]);
const DECISIONS = new Set(['APPROVE', 'APPROVE_WITH_CORRECTION', 'RETURN_FOR_REVISION']);
const ATTESTATION = 'I_CONFIRM_FLUENT_HUMAN_REVIEW';
const MACHINE_REVIEWER = /\b(ai|bot|automated|machine|llm|gpt|chatgpt|openai|claude|gemini|copilot|deepl|google translate|translation api|machine translation)\b/i;
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

const readJson = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
const sanitize = value => String(value ?? '').replace(/[\t\r\n]+/g, ' ').trim();
const placeholders = value => [...String(value ?? '').matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
const digestRow = row => createHash('sha256')
  .update(JSON.stringify({source: row.source, key: row.key, en: row.en, fa: row.fa, ps: row.ps}))
  .digest('hex');

const HEADERS = [
  'row_id', 'batch', 'priority', 'row_sha256', 'source', 'key', 'ui_context',
  'english', 'current_translation', 'proposed_translation', 'proposal_explanation',
  'policy_owner_required', 'reviewer_decision', 'corrected_translation',
  'reviewer_name', 'reviewer_qualification', 'reviewed_at_iso', 'human_attestation',
  'notes', 'policy_owner_approval_ref',
];

function batchesFor(rows, prefix) {
  const bySource = new Map();
  for (const row of rows) {
    if (!bySource.has(row.source)) bySource.set(row.source, []);
    bySource.get(row.source).push(row);
  }
  const ordered = [...bySource.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const batches = [];
  let current = [], count = 0;
  for (const [source, list] of ordered) {
    if (current.length && count + list.length > 60) {
      batches.push(current); current = []; count = 0;
    }
    current.push(...list); count += list.length;
  }
  if (current.length) batches.push(current);
  const map = new Map();
  batches.forEach((batch, index) => {
    const id = `${prefix}${String(index + 1).padStart(2, '0')}`;
    for (const row of batch) map.set(`${row.source}::${row.key}`, id);
  });
  return map;
}

export function buildModel({notes = readJson(NOTES)} = {}) {
  const registry = readJson(CANONICAL);
  const supplement = readJson(SUPPLEMENT);
  const entries = notes.entries ?? {};
  const canonicalRows = registry.pendingStrings ?? [];
  const supplementRows = supplement.pendingStrings ?? [];
  const canonicalBatches = batchesFor(canonicalRows, 'B');
  const supplementBatches = batchesFor(supplementRows, 'S');
  const make = (kind, rows, batches, prefix) => rows.map((row, index) => {
    const note = entries[`${row.source}::${row.key}`] ?? {};
    const proposals = note.proposals ?? {};
    return {
      row_id: `${prefix}-${String(index + 1).padStart(3, '0')}`,
      kind,
      batch: batches.get(`${row.source}::${row.key}`) ?? `${prefix}-1`,
      priority: SAFETY.test(String(row.en ?? '')) ? 'safety-critical' : 'standard',
      row_sha256: digestRow(row),
      source: row.source,
      key: row.key,
      ui_context: note.context ?? 'Not recorded in the registry',
      en: row.en,
      fa: row.fa,
      ps: row.ps,
      proposals: {
        fa: row.fa && proposals.fa ? proposals.fa : '',
        ps: row.ps && proposals.ps ? proposals.ps : '',
      },
      explanation: note.explanation ?? '',
      policyOwnerRequired: POLICY_SOURCES.has(row.source) ? 'YES' : 'NO',
      registryStatus: row.status ?? 'PENDING',
      current: {fa: row.fa, ps: row.ps},
    };
  });
  const canonical = make('canonical', canonicalRows, canonicalBatches, 'C');
  const supplementary = make('supplement', supplementRows, supplementBatches, 'S');
  return {
    status: 'PENDING_HUMAN_REVIEW',
    approvalRule: 'Only a named fluent human reviewer can approve a row. Machine or automated review is not human approval. Policy text also needs the owner approval reference.',
    canonicalRegistry: {
      file: CANONICAL,
      declaredStatus: registry.status,
      rows: canonical.length,
      approved: canonicalRows.filter(row => (row.status ?? 'PENDING') !== 'PENDING').length,
    },
    supplementRegistry: {
      file: SUPPLEMENT,
      declaredStatus: supplement.status,
      rows: supplementary.length,
      approved: supplementRows.filter(row => (row.status ?? 'PENDING') !== 'PENDING').length,
    },
    totalPendingRows: canonical.length + supplementary.length,
    rows: [...canonical, ...supplementary],
  };
}

export function packetFor(model, kind, language) {
  const label = language === 'fa' ? 'Dari' : 'Pashto';
  const rows = model.rows.filter(row => row.kind === kind);
  const lines = [HEADERS.join('\t')];
  for (const row of rows) {
    lines.push([
      row.row_id, row.batch, row.priority, row.row_sha256, row.source, row.key,
      row.ui_context, row.en, row[language], row.proposals?.[language] ?? '', row.explanation,
      row.policyOwnerRequired, '', '', '', '', '', '', '', '',
    ].map(sanitize).join('\t'));
  }
  if (!rows.length) throw Error(`no rows for ${kind}/${label}`);
  return {label, text: `${lines.join('\n')}\n`, rows};
}

function filesFor(model) {
  const files = {
    'REVIEW-MANIFEST.json': `${JSON.stringify(model, null, 2)}\n`,
  };
  for (const language of ['fa', 'ps']) {
    const canonical = packetFor(model, 'canonical', language);
    const supplement = packetFor(model, 'supplement', language);
    const suffix = canonical.label.toUpperCase();
    files[`REVIEW-PACKET-${suffix}.tsv`] = canonical.text;
    files[`SUPPLEMENT-MISSION34-${suffix}.tsv`] = supplement.text;
  }
  return files;
}

export function exportPackets({check = false} = {}) {
  const model = buildModel();
  const files = filesFor(model);
  const problems = [];
  if (model.canonicalRegistry.approved !== 0 || model.supplementRegistry.approved !== 0) {
    problems.push('a registry already contains non-PENDING rows; review status changed outside this workflow');
  }
  for (const row of model.rows) {
    if (row.registryStatus !== 'PENDING') problems.push(`${row.source}::${row.key} is ${row.registryStatus}, not PENDING`);
  }
  if (!check) mkdirSync(outDir, {recursive: true});
  for (const [name, text] of Object.entries(files)) {
    const target = join(outDir, name);
    if (check) {
      const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
      if (current !== text) problems.push(`${name} is out of date; run node scripts/mission05-localization-workflow.mjs export`);
    } else {
      writeFileSync(target, text);
    }
  }
  if (problems.length) throw Object.assign(Error(problems.join('; ')), {problems});
  return {model, files};
}

export function parseTsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.length > 0);
  if (!lines.length) return {header: [], rows: [], error: 'empty file'};
  const header = lines[0].split('\t');
  if (header.join('\t') !== HEADERS.join('\t')) {
    return {header, rows: [], error: `header must match: ${HEADERS.join(', ')}`};
  }
  const rows = [];
  for (let index = 1; index < lines.length; index++) {
    const cells = lines[index].split('\t');
    if (cells.length !== header.length) {
      rows.push({__line: index + 1, __error: `expected ${header.length} columns, found ${cells.length}`});
      continue;
    }
    const row = {};
    header.forEach((name, i) => { row[name] = cells[i].trim(); });
    row.__line = index + 1;
    rows.push(row);
  }
  return {header, rows, error: null};
}

export function validatePacket({text, language, kind = 'canonical', model = buildModel(), now = Date.now()}) {
  const errors = [];
  const fail = (rowId, code, message) => errors.push({rowId, code, message});
  if (!['fa', 'ps'].includes(language)) fail('file', 'bad_language', 'language must be fa or ps');
  if (!['canonical', 'supplement'].includes(kind)) fail('file', 'bad_kind', 'kind must be canonical or supplement');
  const parsed = parseTsv(text);
  if (parsed.error) {
    fail('file', 'bad_header', parsed.error);
    return {ok: false, language, kind, checked: 0, errors, counts: {}};
  }
  const expected = model.rows.filter(row => row.kind === kind);
  const byId = new Map(expected.map(row => [row.row_id, row]));
  const seen = new Set();
  let approve = 0, corrections = 0, returned = 0;
  for (const row of parsed.rows) {
    const id = row.row_id ?? '';
    if (row.__error) { fail(id || `line ${row.__line}`, 'bad_row', row.__error); continue; }
    const expectedRow = byId.get(id);
    if (!expectedRow) { fail(id || `line ${row.__line}`, 'unknown_row', 'row id is not in the exported manifest'); continue; }
    if (seen.has(id)) { fail(id, 'duplicate_row', 'row id appears more than once'); continue; }
    seen.add(id);
    if (row.row_sha256 !== expectedRow.row_sha256) {
      fail(id, 'source_changed', 'row hash differs from the manifest; re-export packets and re-review');
    }
    if (row.english !== sanitize(expectedRow.en) || row.current_translation !== sanitize(expectedRow[language])) {
      fail(id, 'text_changed', 'source or current translation differs from the manifest');
    }
    if (row.priority !== expectedRow.priority || row.policy_owner_required !== expectedRow.policyOwnerRequired) {
      fail(id, 'metadata_changed', 'priority or policy flag differs from the manifest');
    }
    const decision = row.reviewer_decision;
    if (!DECISIONS.has(decision)) {
      fail(id, 'decision_required', 'reviewer_decision must be APPROVE, APPROVE_WITH_CORRECTION or RETURN_FOR_REVISION');
      continue;
    }
    if (decision === 'APPROVE') approve++;
    else if (decision === 'APPROVE_WITH_CORRECTION') corrections++;
    else returned++;
    const reviewer = row.reviewer_name;
    if (!reviewer || reviewer.length < 2) fail(id, 'reviewer_required', 'named human reviewer is required');
    if (MACHINE_REVIEWER.test(reviewer)) fail(id, 'machine_reviewer', `automated reviewer identity is not human approval: ${reviewer}`);
    if (!row.reviewer_qualification || row.reviewer_qualification.length < 3) {
      fail(id, 'qualification_required', 'reviewer qualification (native/fluent language) is required');
    }
    if (MACHINE_REVIEWER.test(row.reviewer_qualification)) fail(id, 'machine_qualification', 'qualification names an automated process');
    if (!ISO_WITH_ZONE.test(row.reviewed_at_iso) || Number.isNaN(Date.parse(row.reviewed_at_iso))) {
      fail(id, 'timestamp_required', 'reviewed_at_iso must be an ISO-8601 timestamp with timezone');
    } else {
      const stamp = Date.parse(row.reviewed_at_iso);
      if (stamp < Date.parse('2026-01-01T00:00:00Z') || stamp > now + 5 * 60 * 1000) {
        fail(id, 'timestamp_range', 'review timestamp is outside the allowed range');
      }
    }
    if (row.human_attestation !== ATTESTATION) {
      fail(id, 'attestation_required', `human_attestation must equal ${ATTESTATION}`);
    }
    if (decision === 'APPROVE_WITH_CORRECTION') {
      const correction = row.corrected_translation;
      if (!correction) fail(id, 'correction_required', 'corrected_translation is required');
      else if (correction === row.current_translation) fail(id, 'correction_unchanged', 'correction equals the current translation; use APPROVE');
      else {
        if (!/[\u0600-\u06FF]/u.test(correction)) fail(id, 'correction_script', 'corrected translation does not contain Dari/Pashto script');
        if (placeholders(correction) !== placeholders(expectedRow.en)) {
          fail(id, 'placeholder_drift', `placeholders must match English: ${placeholders(expectedRow.en)}`);
        }
      }
    } else if (row.corrected_translation) {
      fail(id, 'unexpected_correction', 'corrected_translation must be empty unless decision is APPROVE_WITH_CORRECTION');
    }
    if (decision === 'RETURN_FOR_REVISION' && (!row.notes || row.notes.length < 5)) {
      fail(id, 'return_note_required', 'notes must say what needs revision');
    }
    if (expectedRow.policyOwnerRequired === 'YES' && (decision === 'APPROVE' || decision === 'APPROVE_WITH_CORRECTION') && !row.policy_owner_approval_ref) {
      fail(id, 'policy_owner_approval_required', 'policy text needs the owner approval reference');
    }
  }
  for (const row of expected) {
    if (!seen.has(row.row_id)) fail(row.row_id, 'missing_row', `row is missing from the ${language} packet`);
  }
  return {
    ok: errors.length === 0,
    language,
    kind,
    status: errors.length ? 'NOT_APPROVED_VALIDATION_FAILED' : 'VALIDATED_HUMAN_REVIEW_CANDIDATE_NOT_APPLIED',
    note: 'Validation does not change docs/TRANSLATION-REVIEW.json or application strings. A reviewed code change must apply accepted corrections and exceptions.',
    checked: parsed.rows.length,
    expected: expected.length,
    counts: {approve, corrections, returned, errors: errors.length},
    errors,
  };
}

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] ?? '' : fallback;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2] ?? 'export';
  try {
    if (command === 'export') {
      const {model} = exportPackets({check: process.argv.includes('--check')});
      console.log(`pending rows: ${model.canonicalRegistry.rows} canonical + ${model.supplementRegistry.rows} supplement = ${model.totalPendingRows}`);
      console.log(`approved in registries: ${model.canonicalRegistry.approved} canonical, ${model.supplementRegistry.approved} supplement`);
      console.log(process.argv.includes('--check') ? 'review packets are up to date and all rows remain PENDING' : `review packets written to docs/mission05/localization/`);
    } else if (command === 'validate') {
      const language = arg('language');
      const kind = arg('kind', 'canonical');
      const file = arg('file');
      if (!file || !language) throw Error('validate requires --language fa|ps and --file <packet.tsv>');
      const report = validatePacket({text: readFileSync(join(root, file), 'utf8'), language, kind});
      const output = arg('out');
      if (output) writeFileSync(join(root, output), `${JSON.stringify(report, null, 2)}\n`);
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) process.exitCode = 1;
    } else {
      throw Error(`unknown command: ${command}`);
    }
  } catch (error) {
    console.error(error.message);
    if (error.problems) for (const problem of error.problems) console.error(`- ${problem}`);
    process.exitCode = 1;
  }
}
