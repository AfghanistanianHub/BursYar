# Mission 42 — Final independent recheck handoff

Candidate branch: `work/mission41-final-closure`, draft PR [#203](https://github.com/AfghanistanianHub/BursYar/pull/203).
Audited baseline: `3b34a6ab72afc7568a93eb554722b86d8ec77605`.
Independent audit source: commit `f57562c6a11f2e9ef1222c1811ac49c55f241b4d`
(`audit/mission42/FINAL-INDEPENDENT-CLEARANCE.md` and
`audit/mission42/evidence/consolidated/`), read only; the Claude branch was
not merged and no audit source was modified.

This handoff asks for an independent recheck of the Mission 42 remediation on
the exact commit that contains this file. PR #203 remains **draft and
unmerged**. Only protected branch previews may be generated. No deployment to
`staging.borsiyeh.com`, no merge to `main`, no cloud/Firebase/Vercel setting
change, no public enrollment, and no Admin Studio or Research Studio change
was made.

## Finding disposition

| Finding | Severity | Disposition | Where recorded |
| --- | --- | --- | --- |
| C42-01 transcript table gate | **P1, blocking** | **Fixed** — prose OR exported evidence-based tabular academic gate (strong labels/course codes/subject rows/grade rows; generic headers rejected); illegible guard kept; manual fallback preserved | [FINAL-OCR-REMEDIATION.md](FINAL-OCR-REMEDIATION.md), [TRANSCRIPT-TABLE-REGRESSIONS.md](TRANSCRIPT-TABLE-REGRESSIONS.md) |
| C42-06 bidi GPA parser | P2 | **Fixed** — 12 bidi controls stripped only for matching; raw excerpt/offsets preserved; diacritics still uncertain | [BIDI-PARSER-VALIDATION.md](BIDI-PARSER-VALIDATION.md) |
| C42-02 missing-page feedback | P2 | **Fixed** — localized rejected-page block with page, reason, recovery; successful pages kept; per-page override | [EVIDENCE-INTEGRITY-VALIDATION.md](EVIDENCE-INTEGRITY-VALIDATION.md) |
| C42-03 benchmark coverage | P2 | **Fixed** — four table layouts, marks, EN/FA/PS tables, mixed/bidi, PDF table, faint/noise, 19/50 pages, pinned metadata | [TRANSCRIPT-TABLE-REGRESSIONS.md](TRANSCRIPT-TABLE-REGRESSIONS.md), [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) |
| C42-08 stray Latin | P3 | **Fixed** — short stray Latin on Arabic lines flags uncertainty and suppresses minority `eng`; contact addresses/URLs ignored; raw text unchanged | [EVIDENCE-INTEGRITY-VALIDATION.md](EVIDENCE-INTEGRITY-VALIDATION.md) |
| Uncertain evidence eligibility (audit M42-02) | P2 | **Fixed** — uncertain primary/credential/completion/testExpiry/language/waiver/offer/instruction facts yield `unknown` with visible reason; Afghan interpretation never reports an award from uncertain data; unknown semantics preserved | [EVIDENCE-INTEGRITY-VALIDATION.md](EVIDENCE-INTEGRITY-VALIDATION.md) |
| JPEG pre-decode guard (audit M42-06) | P3 | **Fixed** — bounded stray-byte skip before SOF; malformed/truncated/oversized protections kept | [EVIDENCE-INTEGRITY-VALIDATION.md](EVIDENCE-INTEGRITY-VALIDATION.md) |
| M42-07 Pashto home page jump | Open | **Open** — needs physical Android and iPhone tests | not changed |

## Reproduction scripts

```sh
# focused unit regressions (18 tests, including C42-01/02/06/08, eligibility, JPEG)
node --test tests/mission42-final-remediation.test.js

# real OCR + UI regressions (23 cases; pinned fonts/models/hashes in JSON)
npm run test:mission42-tables

# extended real OCR benchmark (EN/FA/PS before-after + 15 remediation cases)
npm run benchmark:mission42

# full local suite and required checks
npm test
npm run build
npm run test:evaluation
npm run test:evaluation:kit
npm run test:ocr
npm run test:mission25-pdf
npm run test:mission38-browser
npm run test:mission39-browser
npm run test:mission40-browser
npm run test:mission41-browser
npm run test:mission42-browser
npm run localization:audit
npm run check:research
npm audit --omit=dev
npm run release:check
```

Browser scripts use the project Playwright Chromium (CI installs it with
`npx playwright install chromium`). The WebKit CI job runs
`BROWSER=webkit npm run test:mission40-browser`. Emulator and auth commands use
the Firebase emulators and Java 21 (CI uses `actions/setup-java` Java 21).

## Local verification results on this candidate

| Check | Result |
| --- | --- |
| `npm test` | Pass — 1,456 tests, 1,451 pass, 0 fail, 5 skipped |
| `npm run build` | Pass (production build) |
| `npm run test:evaluation` | Pass — 60 checks |
| `npm run test:evaluation:kit` | Pass — 5/5 |
| `npm run test:ocr` | Pass — `OCR REAL-INTEGRATION PASSED` (first-party models, offline, RTL/language) |
| `npm run test:mission25-pdf` | Pass — `MISSION 25 PDF REGRESSIONS PASSED` (50-page provenance, privacy, no console errors) |
| Mission 38 browser suite | Pass in en/fa/ps (review, high-accuracy, per-page reprocess, edit protection, RTL) |
| Mission 39 browser suite | Pass — `MISSION 39 SCAN FIXES PASSED` (en/fa/ps interrupted scan retention) |
| Mission 40 browser suite (Chromium 159.0.8154.6) | Pass — `MISSION 40 SCAN RECOVERY PASSED` (warnings, oversized page, extra phone metadata, cut/damaged images) |
| Mission 40 browser suite (WebKit 27.2) | Pass — `MISSION 40 SCAN RECOVERY PASSED [webkit 27.2]` |
| Mission 41 browser suite | Pass in en/fa/ps (tabs, enlargement, mobile dialog, retained previews) |
| Mission 42 browser suite | Pass — `MISSION 42 OCR LANGUAGE BROWSER PASSED`; 3 × 5 matrix (5 document types × EN/FA/PS) plus 320px checks |
| `npm run test:mission42-tables` | Pass — 23/23 cases, 16 fixtures, 4 layouts, 19/50-page PDFs; [evidence JSON](evidence/transcript-table-regressions.json) |
| `npm run benchmark:mission42` | Completed — after 87/87 fields, 18/18 detected, 0 failed, mean confidence 90.5; remediation 12 readable matched, 3 rejected as expected; [evidence JSON](evidence/ocr-language-benchmark.json) |
| `npm run test:emulator` (Java 21) | Pass — 58 checks (local emulators, fake model) |
| `npm run test:auth-emulator` (Java 21) | Pass — 40 checks (synthetic accounts, merged linking) |
| `npm run test:auth-browser` (Java 21 + Chromium) | Pass — 102 checks, 39 screenshots, 24 axe scans, EN/FA/PS phone/desktop |
| `npm run test:auth-mission22-browser` (Java 21 + Chromium) | Pass — 37 checks, 20 screenshots, 4 scenarios EN/FA/PS |
| `npm run localization:audit` | Pass — 387 pending entries, source verification `true`, 12/12 patches, 0 placeholder drift, 0 Pashto Latin digits |
| `npm run check:research` | Pass — research freshness gate |
| `npm audit --omit=dev` | Pass — 0 vulnerabilities |
| `npm run release:check` | Pass — clean committed tree, release rows, hostname agreement, research freshness, HEAD build stamp and 4-scenario rehearsal smoke; `release_check` `passed: true` |
| GitHub Actions CI on the exact commit that adds this file | Must be checked on PR #203; all required jobs awaited before final handoff |

The new table regression report was generated on Chromium 159.0.8154.6, Node
v24.22.1, Linux, Tesseract.js 5.1.1 with `4.0.0_best_int` models `eng`, `fas`,
`pus` (manifest hashes all matched), pinned Inter 400/700, Vazirmatn 400/700
and Noto Naskh Arabic 400/700 fonts. Font SHA-256, fixture SHA-256 and per-page
PDF hashes are in the JSON. All OCR fixtures are synthetic and invented.

## Preserved behaviour confirmed

- Manual and automatic OCR language selection; medium-confidence numeric
  review; mixed-language uncertainty; unreadable-scan manual fallback.
- Page provenance, per-page reprocessing and student edit protection.
- OCR claims stay `uncertain: true` / `not_verified`; accepted photo numbers
  keep their warning; visible grid/noise rejections never invent text.
- Authentication, account isolation, persistent storage and erasure, export
  authorization, server-authoritative evaluation clock, local-only OCR.
- EN LTR and FA/PS RTL; Persian دانشگاه and Pashto پوهنتون.
- Existing eligibility policy and student-owned review workflows; no Phase C
  policy flags enabled.

## Translation status

`docs/TRANSLATION-REVIEW.json` now has **387 pending** rows, **0 approved**,
reviewers empty. The 382 original rows are unchanged; the 5 new remediation
rows (`rejectedManual`, `ocr_content_rejected`, `ocr_unreadable`,
`uncertain_evidence_requires_confirmation` in analysis workspace and language
profile) carry `addedInMission42Remediation: true` and remain
`PENDING_HUMAN_REVIEW` / UNREVIEWED. Mission 31 worksheets were regenerated and
verified verbatim; no automated pass claims human approval.

## Limits and remaining gates

- The 100% figure in the benchmark covers 18 pinned synthetic runs only and
  must not be quoted as universal OCR accuracy. The auditor's unpinned five-page
  set reproduced 72/75 (96%). Real documents, handwriting, stamps, unusual
  fonts and phone photos remain probabilistic.
- OCR memory/speed on phones is not measured here; desktop Chromium timings are
  in [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md). M42-07 stays open for
  physical Android and iPhone testing.
- Staging prerequisites from the independent clearance (owner choices,
  staging settings, synthetic accounts, deploy decision) are outside this
  remediation and unchanged. This candidate does not authorize staging,
  integration, Mission 43 or public beta.
- No legal, backup, monitoring or accuracy gates in `REMAINING-BLOCKERS.md`
  were closed by this change.

## Audit evidence index

- [FINAL-OCR-REMEDIATION.md](FINAL-OCR-REMEDIATION.md) — per-finding
  reproduction, severity, fix, evidence and disposition.
- [TRANSCRIPT-TABLE-REGRESSIONS.md](TRANSCRIPT-TABLE-REGRESSIONS.md) — C42-01/
  C42-03 layouts, gate rules, 23-case real OCR suite and benchmark.
- [BIDI-PARSER-VALIDATION.md](BIDI-PARSER-VALIDATION.md) — C42-06 controls,
  offsets/excerpts and diacritic uncertainty.
- [EVIDENCE-INTEGRITY-VALIDATION.md](EVIDENCE-INTEGRITY-VALIDATION.md) —
  C42-02, C42-08, uncertain eligibility, JPEG guard and translation status.
- [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) — pinned environment,
  before/after results, limits.
- `docs/mission42/evidence/transcript-table-regressions.json` and
  `docs/mission42/evidence/ocr-language-benchmark.json` — machine-readable raw
  results.
