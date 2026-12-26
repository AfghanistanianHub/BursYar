# Mission 05 — Human localization review workflow

## 1. Scope and counts (registries untouched)

| Registry | Rows | Approved | Notes |
| --- | ---: | ---: | --- |
| `docs/TRANSLATION-REVIEW.json` (canonical) | 371 | 0 | 73 safety-critical rows by keyword screen; all `PENDING` |
| `docs/mission34/TRANSLATION-REVIEW-MISSION34.json` (supplementary) | 80 | 0 | 11 safety-critical; 80 policy-owner-required rows (legal, legal-routes, public-beta, rate-limit, research-status) |
| **Total** | **451** | **0** | All remain PENDING after Mission 05 |

Task 4 names the 371 canonical rows; the workflow also covers the 80 Mission 34 rows so no pending string is omitted. No machine-reviewed translation is marked human-approved. The validator **never edits** either registry or live strings; applying accepted corrections requires a separate reviewed code change.

## 2. Generated deterministic packet files

Committed under `docs/mission05/localization/`:

- `REVIEW-MANIFEST.json` — 451 rows with row IDs (`C-001…C-371`, `S-001…S-080`), batches (`B01…B08`, `S01…S02`), priority, SHA-256 of immutable source/key/English/Dari/Pashto fields, current strings, optional proposals/explanations from `docs/mission31/review-notes.json`.
- `REVIEW-PACKET-DARI.tsv`, `REVIEW-PACKET-PASHTO.tsv` — 371 canonical rows each plus header.
- `SUPPLEMENT-MISSION34-DARI.tsv`, `SUPPLEMENT-MISSION34-PASHTO.tsv` — 80 supplementary rows each plus header.

Packet columns: `row_id`, `batch`, `priority`, `row_sha256`, `source`, `key`, `ui_context`, `english`, `current_translation`, `proposed_translation`, `proposal_explanation`, `policy_owner_required`, then reviewer fields `reviewer_decision`, `corrected_translation`, `reviewer_name`, `reviewer_qualification`, `reviewed_at_iso`, `human_attestation`, `notes`, `policy_owner_approval_ref`.

Regeneration is deterministic; `export --check` verifies hashes/content freshness:

```sh
node scripts/mission05-localization-workflow.mjs export --check
# pending rows: 371 canonical + 80 supplement = 451
# approved in registries: 0 canonical, 0 supplement
# review packets are up to date and all rows remain PENDING  (exit 0)
```

## 3. Human review procedure

1. Assign packets/batches to named fluent Dari or Pashto reviewers (reviewer must be a human; no AI/machine reviewer names).
2. For each row the reviewer selects exactly one `reviewer_decision`:
   - `APPROVE` — current translation is acceptable; `corrected_translation` must be empty.
   - `APPROVE_WITH_CORRECTION` — supply a non-empty `corrected_translation` containing Dari/Pashto script, different from current, preserving all `{placeholders}` from English.
   - `RETURN_FOR_REVISION` — provide `notes` (≥5 chars) explaining what needs revision; no correction required.
3. Every row requires: `reviewer_name` (named human, ≥2 chars), `reviewer_qualification` (native/fluent language, ≥3 chars), `reviewed_at_iso` (ISO-8601 with timezone, 2026-01-01 or later and not more than 5 minutes in the future), and `human_attestation` exactly `I_CONFIRM_FLUENT_HUMAN_REVIEW`.
4. Rows with `policy_owner_required=YES` (80 supplementary legal/public-beta/rate-limit/research-status rows) require `policy_owner_approval_ref` for `APPROVE` or `APPROVE_WITH_CORRECTION`.
5. Validate each completed packet:

```sh
node scripts/mission05-localization-workflow.mjs validate --language fa --kind canonical \
  --file docs/mission05/localization/REVIEW-PACKET-DARI.tsv --out .work/fa-canonical-report.json
node scripts/mission05-localization-workflow.mjs validate --language ps --kind supplement \
  --file docs/mission05/localization/SUPPLEMENT-MISSION34-PASHTO.tsv --out .work/ps-supplement-report.json
```

A passing validation returns `status: "VALIDATED_HUMAN_REVIEW_CANDIDATE_NOT_APPLIED"` and counts; it still does not modify registries. Applying accepted corrections + updating registry status to approved is a separate reviewed change with evidence (reviewer names, attestation, timestamps, policy owner refs).

## 4. Validator denials and tests

The validator rejects: blank/unknown/duplicate/missing rows, changed row hash/text/priority/policy metadata, invalid decision, missing reviewer or qualification, machine/automated reviewer or qualification names (`ai`, `bot`, `automated`, `machine`, `llm`, `gpt`, `chatgpt`, `openai`, `claude`, `gemini`, `copilot`, `deepl`, `google translate`, `translation api`, `machine translation`), missing/invalid timestamp, missing attestation, correction errors (empty, unchanged, no Dari/Pashto script, placeholder drift), unexpected correction on plain `APPROVE`, missing note for return, missing policy-owner reference on policy approval, wrong language/kind.

Tests: `node --test tests/mission05-localization-workflow.test.js` → **5 tests, 5 pass, 0 fail**: coverage 371+80, blank packets fail validation and never look approved, machine/partial/placeholder drift rejected, full human fixture passes with policy-owner requirement, and proposal text follows the packet language (Dari proposals in Dari packets, Pashto proposals in Pashto packets). The test asserts all 80 supplementary policy rows require an owner approval reference. The Mission 05 full-suite run at `a61fc58` covered 1,455 tests; the proposal-language follow-up reran this focused test file.

## 5. Current status and limitations

- **451 rows are still PENDING fluent human review; 0 approved.** Mission 05 prepares the workflow and packets only.
- No fluent Dari/Pashto reviewer performed review in this mission. The 27 rows annotated in `docs/mission31/review-notes.json` are non-native review notes/proposals, not approvals.
- Applying corrections and changing registry statuses is intentionally out of scope; do not treat validator success as registry approval.
- Localization audit (`npm run localization:audit`) passes with 371 worksheet rows, 0 placeholder drift, 0 pashto strings with Latin digits; this is mechanical consistency, not human approval.
- Production/public release remains blocked on either complete fluent human review or a formal owner risk acceptance; public release is prohibited.
