// Mission 05 localization workflow tests: all canonical rows are present and
// pending, packets are deterministic, and the validator refuses blank, partial
// or machine-filled rows while accepting a fully completed human fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel, parseTsv, validatePacket, exportPackets, packetFor} from '../scripts/mission05-localization-workflow.mjs';

const now = Date.parse('2026-12-26T12:00:00Z');

test('workflow covers all 371 canonical pending rows plus the 80 supplementary rows', () => {
  const model = buildModel();
  assert.equal(model.canonicalRegistry.rows, 371);
  assert.equal(model.canonicalRegistry.approved, 0);
  assert.equal(model.supplementRegistry.rows, 80);
  assert.equal(model.supplementRegistry.approved, 0);
  assert.equal(model.totalPendingRows, 451);
  for (const row of model.rows) {
    assert.equal(row.registryStatus, 'PENDING');
    assert.equal(row.row_id.length, 5);
    assert.ok(row.row_sha256.length === 64);
    assert.ok(row.batch);
    assert.ok(row.priority === 'safety-critical' || row.priority === 'standard');
    // Policy copy needs an owner approval reference: legal, public-beta,
    // rate-limit and research-status rows (all 80 supplementary rows).
    assert.equal(row.policyOwnerRequired, row.kind === 'supplement' ? 'YES' : 'NO');
  }
  const {files} = exportPackets({check: true});
  const fa = parseTsv(files['REVIEW-PACKET-DARI.tsv']);
  const ps = parseTsv(files['REVIEW-PACKET-PASHTO.tsv']);
  assert.equal(fa.error, null);
  assert.equal(ps.error, null);
  assert.equal(fa.rows.length, 371);
  assert.equal(ps.rows.length, 371);
  assert.ok(fa.rows.every(row => row.reviewer_decision === '' && row.reviewer_name === '' && row.human_attestation === ''));
  assert.equal(parseTsv(files['SUPPLEMENT-MISSION34-DARI.tsv']).rows.length, 80);
});

test('blank packets fail validation and never look approved', () => {
  const {files} = exportPackets({check: true});
  const report = validatePacket({text: files['REVIEW-PACKET-DARI.tsv'], language: 'fa', now});
  assert.equal(report.ok, false);
  assert.equal(report.status, 'NOT_APPROVED_VALIDATION_FAILED');
  assert.equal(report.checked, 371);
  assert.ok(report.errors.some(error => error.code === 'decision_required'));
  assert.equal(report.counts.approve, 0);
});

test('validator rejects machine reviewers, missing attestation, partial rows and placeholder drift', () => {
  const model = buildModel();
  const {files} = exportPackets({check: true});
  const parsed = parseTsv(files['REVIEW-PACKET-DARI.tsv']);
  const rows = parsed.rows.map(row => ({...row}));
  for (const row of rows) {
    row.reviewer_decision = 'APPROVE';
    row.reviewer_name = 'Fluent Reviewer';
    row.reviewer_qualification = 'Native Dari speaker';
    row.reviewed_at_iso = '2026-12-26T10:00:00Z';
    row.human_attestation = 'I_CONFIRM_FLUENT_HUMAN_REVIEW';
  }
  rows[0].reviewer_name = 'ChatGPT automated reviewer';
  rows[1].human_attestation = '';
  const removed = rows.pop();
  rows[2].reviewer_decision = 'APPROVE_WITH_CORRECTION';
  rows[2].corrected_translation = 'متن اصلاح‌شده بدون متغیر';
  const header = parsed.header.join('\t');
  const text = [header, ...rows.map(row => parsed.header.map(name => row[name]).join('\t'))].join('\n') + '\n';
  const report = validatePacket({text, language: 'fa', model, now});
  assert.equal(report.ok, false);
  assert.ok(report.errors.some(error => error.rowId === rows[0].row_id && error.code === 'machine_reviewer'));
  assert.ok(report.errors.some(error => error.rowId === rows[1].row_id && error.code === 'attestation_required'));
  assert.ok(report.errors.some(error => error.rowId === removed.row_id && error.code === 'missing_row'));
  const driftRow = model.rows.find(row => /\{\w+\}/.test(row.en));
  assert.ok(driftRow, 'fixture needs a placeholder row');
  const drift = validatePacket({
    text: [header, ...parseTsv(files['REVIEW-PACKET-DARI.tsv']).rows.map(row => {
      const out = {...row, reviewer_decision: 'APPROVE', reviewer_name: 'Fluent Reviewer', reviewer_qualification: 'Native Dari speaker', reviewed_at_iso: '2026-12-26T10:00:00Z', human_attestation: 'I_CONFIRM_FLUENT_HUMAN_REVIEW'};
      if (out.row_id === driftRow.row_id) {
        out.reviewer_decision = 'APPROVE_WITH_CORRECTION';
        out.corrected_translation = 'متن بدون توکن';
      }
      return parsed.header.map(name => out[name] ?? '').join('\t');
    })].join('\n') + '\n',
    language: 'fa', model, now,
  });
  assert.ok(drift.errors.some(error => error.rowId === driftRow.row_id && error.code === 'placeholder_drift'));
});

test('proposal text follows the packet language for Dari and Pashto', () => {
  const base = buildModel();
  const canonical = base.rows.find(row => row.kind === 'canonical');
  const supplement = base.rows.find(row => row.kind === 'supplement');
  assert.ok(canonical && supplement);
  const fixtures = [
    {row: canonical, kind: 'canonical', fa: 'پیشنهاد دری', ps: 'د پښتو وړاندیز', explanation: 'Canonical proposals for both languages'},
    {row: supplement, kind: 'supplement', fa: 'پیشنهاد دری دوهم', ps: 'دوهم پښتو وړاندیز', explanation: 'Supplement proposals for both languages'},
  ];
  const notes = {
    entries: Object.fromEntries(fixtures.map(fixture => [
      `${fixture.row.source}::${fixture.row.key}`,
      {
        context: `${fixture.kind} proposal fixture`,
        proposals: {fa: fixture.fa, ps: fixture.ps},
        explanation: fixture.explanation,
      },
    ])),
  };
  const model = buildModel({notes});
  for (const fixture of fixtures) {
    const modelRow = model.rows.find(row => row.row_id === fixture.row.row_id);
    assert.deepEqual(modelRow.proposals, {fa: fixture.fa, ps: fixture.ps});
    const faRow = parseTsv(packetFor(model, fixture.kind, 'fa').text).rows.find(row => row.row_id === fixture.row.row_id);
    const psRow = parseTsv(packetFor(model, fixture.kind, 'ps').text).rows.find(row => row.row_id === fixture.row.row_id);
    assert.equal(faRow.proposed_translation, fixture.fa);
    assert.equal(psRow.proposed_translation, fixture.ps);
    assert.equal(faRow.proposal_explanation, fixture.explanation);
    assert.equal(psRow.proposal_explanation, fixture.explanation);
  }
});

test('a fully completed human fixture passes and policy rows require owner approval', () => {
  const model = buildModel();
  const {files} = exportPackets({check: true});
  const parsed = parseTsv(files['SUPPLEMENT-MISSION34-DARI.tsv']);
  const complete = raw => {
    const rows = parseTsv(raw).rows.map(row => ({
      ...row,
      reviewer_decision: 'APPROVE',
      reviewer_name: 'Fluent Human Reviewer',
      reviewer_qualification: 'Native Dari speaker',
      reviewed_at_iso: '2026-12-26T10:00:00Z',
      human_attestation: 'I_CONFIRM_FLUENT_HUMAN_REVIEW',
      ...(row.policy_owner_required === 'YES' ? {policy_owner_approval_ref: 'OWNER-POLICY-2026-12'} : {}),
    }));
    return [parsed.header.join('\t'), ...rows.map(row => parsed.header.map(name => row[name]).join('\t'))].join('\n') + '\n';
  };
  const ok = validatePacket({text: complete(files['SUPPLEMENT-MISSION34-DARI.tsv']), language: 'fa', kind: 'supplement', model, now});
  assert.equal(ok.ok, true, JSON.stringify(ok.errors.slice(0, 3)));
  assert.equal(ok.counts.approve, 80);
  assert.equal(ok.status, 'VALIDATED_HUMAN_REVIEW_CANDIDATE_NOT_APPLIED');
  const missingOwner = complete(files['SUPPLEMENT-MISSION34-DARI.tsv']).split('\n').map(line => line.includes('OWNER-POLICY-2026-12') ? line.replaceAll('OWNER-POLICY-2026-12', '') : line).join('\n');
  const ownerFail = validatePacket({text: missingOwner, language: 'fa', kind: 'supplement', model, now});
  assert.ok(ownerFail.errors.some(error => error.code === 'policy_owner_approval_required'));
});
