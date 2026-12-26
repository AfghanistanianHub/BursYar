# Mission 41 — Final defect closure (D-13 to D-21)

Branch: `work/mission41-final-closure` (isolated from PR #195 / `4bfdd761c0202d7e303b0feface4032357cce73b`).
Implementation commit: `3a4966da71f42b47b33b7ac79161ee64642c51ac`.
Review-fix commit: `c93ebee47d539a52374de33e7379bd07c02671a0` (single-photo saved
reader fallback for D-15, reviewer-list reconciliation and stale-doc cleanup).
Local verification is in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).
The Mission 39 audit findings D-01 to D-12 were closed by PR #198 / Mission 40
and are preserved; no Admin Studio or Research Studio code was changed.

## Closure table

| Id | Audit finding | Resolution in this branch | Executable regression / evidence | Status |
| --- | --- | --- | --- | --- |
| D-13 | Per-address limits were not safe to enable and the client-address source was unresolved. | Dispositioned, not enabled. `BURSYAR_CLIENT_ADDRESS_MODE` stays `off` by default; no CIDRs or ingress secret are configured. `createRequestLimits({})` returns mode `off` and the default address-failure allowance remains bounded. Hosted topology measurement/selection stays an owner gate. | `tests/mission41-defect-closure.test.js` (`M41 D-13`), `tests/mission37-proxy-trust.test.js` default/off tests, `verification/mission37-local-probe.mjs` and `docs/mission37/evidence/raw/m37-local-probe.json`. | Dispositioned: off until owner approves hosted topology (see [REMAINING-RELEASE-GATES.md](REMAINING-RELEASE-GATES.md), B34-04). |
| D-14 | Ingress mode could be reached directly, and `/health` was unauthenticated. | `engine/http.js` now checks `ingressAuthorized` before every request when mode is `ingress`; any request without the valid shared secret receives `403 {error:'Ingress authentication required', code:'ingress_required'}`, including `/health`. `engine/request-limits.js` exports `ingressAuthorized` with a SHA-256 digest and `timingSafeEqual`. | `tests/mission37-proxy-trust.test.js` (`ingress mode refuses direct requests...`), `tests/mission41-defect-closure.test.js` (`M41 D-14 D-17...`), probe JSON `fixed.ingress.authorized`. | Fixed in code; not enabled in production. |
| D-15 | Page tabs used an `aria-label` that did not match visible text (axe WCAG 2.5.3); the original page disappeared while pending claims were decided; no enlargement on a narrow screen. | Page tabs no longer set `aria-label`; visible page/confidence/warning text is the accessible name with `sr-only` review text. Added one `<dialog class="document-original-dialog">` shared by preview and saved reader, opened by `Enlarge original page` (and `Enlarge original page` in the saved reader). While pending claims are decided, the original pages from this session stay visible in a saved-reader figure, with per-claim `View original page {page}` and reader enlargement. The preview is held only in memory, is never uploaded or saved, and is cleared on claim review completion, deletion, identity remount and new preview/cancel; closing the enlarge dialog clears only the dialog's image copy, not the retained in-memory page. A single-photo OCR result keeps no saved page provenance, so the reader uses its one retained page 1 for the per-claim `View original page 1` button instead of hiding it. Save/Discard remain the first two preview buttons and `.document-preview-actions` still holds exactly two buttons; the enlarge control follows them. CSS keeps the inline page bounded and the dialog within 96vw/88vh; verified at 1280 px and 320 px. | `verification/mission41-closure-browser.mjs` (en/fa/ps: no `aria-label`, axe WCAG 2.0/2.1/2.2 A/AA on preview, accessible names, dialog open/close, enlarged width > inline width, 320 px fit, saved-reader preview and claim button for both PDF and saved single-photo OCR results, upload body has no `data:image`/`preview`, reload clears retained preview); `verification/mission38-document-intelligence-browser.mjs`; `verification/mission39-scan-fixes-browser.mjs`; `verification/mission40-scan-recovery-browser.mjs`; `npm run test:ocr`. | Fixed and browser-tested. |
| D-16 | A tiny file declaring 12,000 × 12,000 pixels allocated hundreds of MB before rejection. | `src/image-preprocess.js` exports `imageDimensionsFromHeader` to read PNG IHDR and JPEG SOF dimensions. `src/document-extraction.js` calls it before `createImageBitmap` and returns `imageDimensions` when width/height exceed `MAX_IMAGE_SIDE` (6000) or `MAX_PHOTO_PIXELS` (25,000,000). Truncated/unknown headers return `null` and keep the existing decode + post-decode dimension check, preserving old synthetic fixtures. | `tests/mission41-defect-closure.test.js` (`M41 D-16...`) builds 12,000 × 12,000 PNG and JPEG headers, expects `imageDimensions`, and asserts `createImageBitmap` is called 0 times; checks valid 600 × 800 headers parse. | Fixed. |
| D-17 | Ingress mode fell back to the leftmost `X-Forwarded-For` when the explicit client header was absent, allowing header smuggling. | Ingress `clientAddress` now requires a valid `x-bursyar-client-ip` header and never reads `X-Forwarded-For`. Missing or invalid explicit header resolves no address. `x-bursyar-ingress-secret` is still required by `ingressAuthorized`. | `tests/mission37-proxy-trust.test.js` (XFF-only chain resolves `null`; direct `301` HTTP tests with XFF-only never consume the address bucket), `tests/mission41-defect-closure.test.js`; `.env.example` and Mission 37 docs updated. | Fixed. |
| D-18 | IPv6 rate-limit failures were counted per exact address, letting one subscriber rotate within a /64. | Added `clientBucketKey`: IPv4 keeps the exact canonical address; IPv6 uses its canonical /64 network key (for example `2001:0db8:0001:0002::/64`). `clientAddress` still returns the exact canonical address for diagnostics. HTTP address buckets use `clientBucketKey`. | `tests/mission37-proxy-trust.test.js` (`IPv6 failures share one bucket per /64...`), `tests/mission41-defect-closure.test.js` (`M41 D-18...`), probe JSON `fixed.bucket_keys`. | Fixed. |
| D-19 | A valid authenticated student behind a shared/exhausted address was refused before their credential was checked. | `admitIdentity` no longer peeks at the address bucket before authentication. Only a failed check consumes the bucket; an exhausted bucket converts that failure to `429`. Valid students behind an exhausted shared IPv4 address or IPv6 /64 are admitted. `403` policy errors do not consume the bucket. | `tests/mission37-proxy-trust.test.js` (proxied and ingress shared-address tests, IPv6 /64 test), `tests/mission41-defect-closure.test.js`. | Fixed. |
| D-20 | The production backend host `https://bursyar-api.onrender.com` was allowed in the frontend CSP everywhere, contradicting the same-origin API design. | `vercel.json` CSP `connect-src` is now `'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com`. `scripts/release-check.mjs` requires `'self'` and rejects a CSP that names the backend host. Mission 37, release topology, owner packet and OCR docs were updated to describe same-origin API calls. | `tests/release-check.test.js` (CSP backend host rejected), `tests/runbook-drift.test.js`, updated docs; `npm run build` passes. | Fixed. |
| D-21 | (a) Reversed Dari/Pashto student IDs in the synthetic benchmark fixture were scored as missing OCR numbers; benchmark `generatedAt` stayed stale after merging runs; (b) a normalized Dari GPA (Persian digits/decimal separator) was not flagged uncertain; (c) inconsistent IELTS/TOEFL totals were not sufficiently flagged for review. | (a) New `verification/mission38-benchmark-lib.mjs` exports bidi-safe certificate lines with RLM-wrapped identifiers (`\u200f1405-0042\u200f`, `\u200f1405-0077\u200f`), `normalizeText`/`mapDigits`, and `mergeBenchmarkMeta` so the new `generatedAt` wins over old metadata. The benchmark was regenerated: 50 runs (33 accuracy-phase runs across baseline/standard/high, 6 pages-phase runs, plus 11 `standard_best` ablation runs inside the accuracy phase; `meta.phases` lists the two command phases `accuracy` and `pages`), `meta.generatedAt` `2026-12-26T00:15:19.240Z`; both Dari and Pashto IDs now read in order and match 4/4 numeric fields. `docs/mission38/ACCURACY-BENCHMARKS.md` was updated to the new measured numbers. (b) `engine/academic-parser.js` marks localized GPA as `uncertain` when digits or the decimal separator changed (`normalizedDigits !== localizedLine`), while the exact localized form stays non-uncertain. (c) Inconsistent IELTS/TOEFL claims remain `uncertain: true` through extraction and the document store, so they stay pending and unverified. | `tests/mission41-defect-closure.test.js` (`M41 D-21...` parser, store, benchmark lib and metadata tests), `tests/mission40-scan-reliability.test.js` (updated deliberate D-05 choice), `tests/mission38-document-intelligence.test.js`; benchmark commands all exit 0; `docs/mission38/evidence/benchmark-results.json`. | Fixed; residual OCR limit documented (blurry transcript section separators). |

## Mission 40 preservation

- Merge `f3a81e00776acef4824af29104cc040f4e8a719c` incorporates PR #198
  (`cfc90982e7e46ff92872bc9a3eab9c52853b9591`) without editing the frozen PR #198
  branch. Mission 40 fixes D-01 to D-12 are preserved and their tests
  (`tests/mission39-scan-fixes.test.js`, `tests/mission40-scan-reliability.test.js`)
  pass in the full unit run.
- The only intentional behavior change to a Mission 40 test is D-21: the
  localized GPA `مدرک تحصیلی: لیسانس / معدل: ۳٫۸/۴` now reports `gpa?` (flagged)
  instead of `gpa`, as required by the audit; `docs/mission40/DEFECT-MATRIX.md`
  records the override.
- Mission 39 and Mission 40 browser suites pass again after the D-15 control was
  placed after the Save/Discard buttons.

## Localization reconciliation

- `docs/TRANSLATION-REVIEW.json` now has **371** pending rows: the existing 317
  plus 54 newly registered Mission 38–41 messages (34 from
  `src/documents.js`, 20 from `src/scan-recovery-copy.js`). The reviewer-facing
  `docs/mission40/TRANSLATION-REVIEW.md` now also lists the six new Mission 41
  D-15 messages (enlargement, close, view page, tab review and preview note).
- Every new row has `status: "PENDING"`, `addedInMission41: true`, English,
  Dari and Pashto text verbatim from source, and `{...}` placeholders preserved.
  The registry remains `PENDING_HUMAN_REVIEW` with `reviewers: []` and **0**
  approved rows.
- `scripts/mission31-localization-audit.mjs` was updated to verify the
  `addedInMission41` rows. Its run exits 0 with 371 registered rows, 84 added
  rows verified against source, 12/12 patches verified, 0 placeholder drift,
  0 Pashto strings with Latin digits and 0 unregistered findings. Generated
  worksheets and manifest under `docs/mission31/` were refreshed; the 371-row
  TSVs remain entirely `PENDING_HUMAN_REVIEW`.
- `tests/mission41-localization.test.js`, `tests/mission32-release-candidate.test.js`
  and `tests/mission34-copy.test.js` pin the 371-row, zero-approval state.
  Fluent Dari/Pashto review is still an owner/reviewer gate.

## Mission 42 addendum

This branch also carries Mission 42 (implementation commit
`5906c4290f383cfdc7425240a9a6c20ff75c4b44`, reconciliation merge commit
`25b8c8f2401837c702e70a9730870d3c091034db`, merge
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4`, readability fix
`7327813a95fbe145c4e83c6dbca0314f38e84fb7`, merge
`9d598294020f3bf468ea9bb62d7f86984aaa8a67`, final code head
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab`), which closes the remaining OCR
language-selection defect found by the independent Mission 42 audit: OCR
document language is decoupled from the interface language, English/Dari/
Pashto/mixed documents are recognised with auto detection and a manual
override for uncertain detection. The merge also integrates independent Mission
42 audit fixes M42-01 to M42-06; M42-07 (real-device Pashto layout jump) stays
open. Mission 42 adds 11 pending copy rows (`addedInMission42`), bringing
`docs/TRANSLATION-REVIEW.json` to **382** pending rows with **0 approved**;
Mission 41 historical counts above remain as recorded for that mission.
Current counts, benchmark and verification results are in
`docs/mission42/OCR-LANGUAGE-CLOSURE.md`, `ACCURACY-BENCHMARKS.md` and
`VERIFICATION-RESULTS.md`.
