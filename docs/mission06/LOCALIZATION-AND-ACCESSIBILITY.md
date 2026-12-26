# Mission 06 — Localization, OCR and accessibility verification

Status date: 2026-12-26 (UTC). No translation was approved by machine or by Mission 06. **451 rows remain PENDING; 0 approved.** Physical devices and real screen readers were not run.

**Scope:** these counts and checks apply to the PR #204 snapshot (PR #203 at `4e03bf3`). Live PR #203 (`3b34a6ab`, 18 Mission 42 commits not in PR #204) has a different canonical registry of **382 pending / 0 approved** (11 added rows). That registry, its audit script change and its OCR language work were not reviewed or validated here; owner reconciliation is M06-B14. Do not mix the two row counts.

## 1. Human localization status (preserved)

| Registry | Rows | Approved | Safety-critical | Batch distribution |
| --- | ---: | ---: | ---: | --- |
| `docs/TRANSLATION-REVIEW.json` (canonical) | 371 | 0 | 73 | B01 16, B02 98, B03 2, B04 61, B05 68, B06 60, B07 58, B08 8 |
| `docs/mission34/TRANSLATION-REVIEW-MISSION34.json` (supplement) | 80 | 0 | 11 | S01 48, S02 32 |
| **Total** | **451** | **0** | **84** | — |

`node scripts/mission05-localization-workflow.mjs export --check` → exit 0:
```text
pending rows: 371 canonical + 80 supplement = 451
approved in registries: 0 canonical, 0 supplement
review packets are up to date and all rows remain PENDING
```

`node --test tests/mission05-localization-workflow.test.js` → **5/5 pass** (coverage, blank/machine/partial/placeholder rejections, proposal-language, full human fixture + policy owner requirement).

## 2. Reviewer workflow prepared for fluent Dari and Pashto speakers

Packets are committed under `docs/mission05/localization/`:

| File | Purpose |
| --- | --- |
| `REVIEW-MANIFEST.json` | 451 rows with IDs `C-001…C-371` / `S-001…S-080`, batches, priority, SHA-256 row hashes, strings, proposal fields, explanation, policy-owner flag |
| `REVIEW-PACKET-DARI.tsv`, `REVIEW-PACKET-PASHTO.tsv` | 371 canonical rows per language + header |
| `SUPPLEMENT-MISSION34-DARI.tsv`, `SUPPLEMENT-MISSION34-PASHTO.tsv` | 80 supplementary rows per language + header |

Procedure for a named fluent reviewer:

1. Take one batch at a time (B01–B08 for canonical, S01–S02 for supplement) in the reviewer's language packet.
2. For each row select `APPROVE`, `APPROVE_WITH_CORRECTION`, or `RETURN_FOR_REVISION`; fill `corrected_translation` only for corrections and preserve all `{placeholders}`.
3. Fill reviewer name (a human; machine/automated names are rejected), qualification, ISO-8601 timestamp with timezone, and exactly `I_CONFIRM_FLUENT_HUMAN_REVIEW`.
4. Policy rows (80) require `policy_owner_approval_ref` for approval/correction.
5. Validate with:
   ```sh
   node scripts/mission05-localization-workflow.mjs validate --language fa --kind canonical \
     --file docs/mission05/localization/REVIEW-PACKET-DARI.tsv --out .work/fa-canonical-report.json
   ```
   Validation returns `VALIDATED_HUMAN_REVIEW_CANDIDATE_NOT_APPLIED`; it never edits registries. Applying accepted corrections and changing registry status is a separate reviewed code change with reviewer evidence.
6. Mission 06 did not assign real reviewers (no fluent human reviewer was available/performed review) and did not record any approval.

**Proposal-language fix independently verified:** `packetFor` uses `row.proposals[language]`, so future Dari packets get Dari proposals and Pashto packets get Pashto proposals. The real `docs/mission31/review-notes.json` currently has 27 entries with context/explanation/preserve only and no proposals, so today's packets have empty proposal columns (0 proposal mismatches). Injected-note checks for canonical and supplement rows confirmed correct language routing; the regression test passes 5/5. Details: [FINAL-CANDIDATE-VALIDATION.md](FINAL-CANDIDATE-VALIDATION.md) section 3.

## 3. The 80 policy rows requiring owner references

All 80 supplementary rows require `policy_owner_approval_ref` for approval or correction. Exact identification:

| Source | Batch | Row IDs | Count |
| --- | --- | --- | ---: |
| `src/legal-copy.js` | S01 | S-028 … S-070 (contiguous) | 43 |
| `src/legal-routes.js` | S01 | S-023 … S-027 | 5 |
| `src/public-beta-copy.js` | S02 | S-001 … S-021 | 21 |
| `src/rate-limit-copy.js` | S02 | S-022 | 1 |
| `src/research-status.js` | S02 | S-071 … S-080 | 10 |
| **Total** | — | — | **80** |

Machine-readable copy of these 80 rows (row ID, batch, source, key, priority, English/Dari/Pashto current text, `policy_owner_approval_ref` set to `PENDING_OWNER_REFERENCE`) is committed at `docs/mission06/localization/POLICY-OWNER-ROWS.tsv` (81 lines including header; derived from the manifest; no approval). Owner reference must come from the policy owner (not the reviewer) and apply to the approved policy copy. No policy row was approved; public beta and legal policy remain closed by default.

## 4. Multilingual OCR regression tests (executed)

| Check | Result |
| --- | --- |
| `node --test tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js` | **PASS, exit 0 — 27/27 tests** |
| `node --test admin/session-policy.test.js admin/webauthn-policy.test.js admin/staging.test.js admin/research-architecture.test.js` | PASS 17/17 (not OCR but affected by Mission 06 code) |
| `npm run test:mission38` | PASS 18/18 |
| `node verification/mission05-multilingual-ocr.mjs` | **PASS, exit 0 — 30 unique checks** (60 PASS lines; EN/FA/PS) |
| `npm run test:ocr` | **PASS, exit 0 — `OCR REAL-INTEGRATION PASSED`** |
| `npm run test:mission41-browser` | **PASS, exit 0** — tabs, enlargement, mobile dialog, retained PDF and single-photo source preview in EN/FA/PS |

Multilingual OCR script checks: RTL/html lang+dir for fa/ps; default selector `fas`/`pus`; text-layer PDF reads without OCR model; scanned English PNG under `fas`/`pus` default extracts full English text via fallback `fas|pus → eng` from first-party `/ocr/lang/`; saved photo stored as `local_image_ocr`, `authenticity=not_verified`, pending claims; upload JSON body 186 bytes with no image preview; localized original-page control; scanned English PDF fallback with cached English model; local-script OCR; no off-origin requests; no page errors; explicit `eng` in Pashto loads only `eng` model.

Known limit: Pashto local OCR read synthetic `لېسانس` as `لبسانس` again; script accepts either. Synthetic fixtures only; no real-document accuracy claim.

## 5. RTL/LTR and accessibility in both Studios (automated, local/emulator)

| Suite | Result | Coverage |
| --- | --- | --- |
| `npm run studio:browser` (with local edition preview server on 4191) | **PASS, exit 0** | Admin Studio: EN/FA/PS × 10 kinds (edition, services, page, notice, theme, image, translation, account, report, audit) × 6 widths (320/375/390/768/1024/1440); `dir=ltr` EN, `dir=rtl` FA/PS; no horizontal overflow; keyboard focus; axe scans at 375/1440; mobile draft/review; exit 0 |
| `npm run studio:research-browser` | **PASS, exit 0 — `RESEARCH_BROWSER_OK`** | Research Studio: EN/FA/PS × 10 views (dashboard, tasks, discover, database, queue, sources, assistant, messages, reports, guidelines) × 6 widths; **61 axe runs**; researcher/read-only lead/owner flows; expired session and in-flight logout; **30 view/language checks** |
| `npm run test:auth-browser` | **PASS, exit 0** | 102 checks, 24 axe scans, 39 screenshots; EN/FA/PS phone + desktop, local Auth emulator |
| `npm run test:mission34-public-beta` | **PASS, exit 0** | 88 checks, 30 axe scans, 0 violations; EN/FA/PS |

Notes:
- Admin Studio `studio:browser` needs the local public edition server (`node admin/public-server.mjs` with `FIREBASE_PROJECT_ID=demo-bursyar`) on port 4191; this is test harness setup, not a product change.
- Hosted RTL/LTR and axe verification on `https://studio-staging.borsiyeh.com` is **NOT RUN** (no staging environment).

## 6. Physical-device and real screen-reader tests — NOT RUN

- No physical iOS/Android/desktop device and no real screen reader (VoiceOver, TalkBack, NVDA, JAWS, Orca) was used in Mission 06.
- Automated Chromium + axe results are separate evidence and do not replace real-device/AT testing.
- The Mission 05 test plan remains applicable: [DEVICE-AND-SCREEN-READER-TEST-PLAN.md](../mission05/DEVICE-AND-SCREEN-READER-TEST-PLAN.md). Owner must assign testers or formally accept the risk for local scope; hosted staging and production need real evidence before release.

## 7. Phase 4 verdict

Localization workflow and proposal-language behavior verified; **451 rows remain pending and 0 approved**; 80 policy rows identified; OCR regressions pass; both Studios pass automated RTL/LTR + axe locally. Human review, real-device/screen-reader testing and hosted accessibility checks remain open and are not claimed as completed.
