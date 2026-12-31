# Mission 41 — Integration report

## Branch and bases

- Integration branch: `work/mission41-final-closure`.
- Base baseline: PR #195 — `4bfdd761c0202d7e303b0feface4032357cce73b` (the
  `origin/mission34` / `origin/pr195` head).
- Privileged proxy hardening: PR #197 — `ae8b848137dc3f437a53a722167bbd171b4e9adf`.
- Scan reliability / Mission 40: PR #198 — `cfc90982e7e46ff92872bc9a3eab9c52853b9591`.
- Local merge commits:
  - `3cb22dd5407fd37be20b7c380a251a9bbda988af` — merge PR #197 into the branch
    from PR #195 (parents `4bfdd76`, `ae8b848`; clean).
  - `f3a81e00776acef4824af29104cc040f4e8a719c` — merge PR #198 into the branch
    (parents `3cb22dd`, `cfc9098`; clean).
- Implementation commit: `3a4966da71f42b47b33b7ac79161ee64642c51ac`.
- Review-fix commit: `c93ebee47d539a52374de33e7379bd07c02671a0` (saved single-photo
  OCR claims fall back to the one retained page for the `View original page 1`
  control; reviewer doc now lists the six Mission 41 messages; stale Mission 38
  and Mission 40 status/benchmark text updated).
- The frozen PR #198 branch (`origin/pr198` / `origin/pr198-branch`) was not
  edited, force-pushed or committed to. All Mission 41 edits are on
  `work/mission41-final-closure` only. No Admin Studio or Research Studio file
  is in the diff.

## What was integrated and changed

| Area | Files | Purpose |
| --- | --- | --- |
| Proxy trust / rate limits | `engine/request-limits.js`, `engine/http.js`, `.env.example`, `docs/mission37/*`, `verification/mission37-local-probe.mjs`, `docs/mission37/evidence/raw/m37-local-probe.json` | D-14, D-17, D-18, D-19 fixes; D-13 remains default off; Mission 37 operational docs aligned with mandatory ingress secret and explicit client header. |
| CSP | `vercel.json`, `scripts/release-check.mjs`, `tests/release-check.test.js`, `tests/runbook-drift.test.js`, `docs/OWNER-UNBLOCK-PACKET.md`, `docs/RELEASE-TOPOLOGY-AND-ROLLBACK.md`, `docs/OCR-PIPELINE.md` | D-20 same-origin CSP and release-check enforcement. |
| Image dimension hardening | `src/image-preprocess.js`, `src/document-extraction.js` | D-16 PNG/JPEG header dimension check before `createImageBitmap`. |
| Academic parser | `engine/academic-parser.js` | D-21 normalized localized GPA flagged uncertain; D-05/D-21 consistency. |
| Review/reader UI | `src/documents.js`, `src/style.css`, `package.json`, `.github/workflows/web-checks.yml`, new `verification/mission41-closure-browser.mjs` | D-15 accessible tabs, enlarge dialog, retained in-memory source preview during pending claim review, including the single-photo OCR fallback to page 1; browser regression joins the existing browser CI job. |
| Benchmark | new `verification/mission38-benchmark-lib.mjs`, `verification/mission38-benchmark.mjs`, `docs/mission38/evidence/benchmark-results.json`, `docs/mission38/ACCURACY-BENCHMARKS.md` | D-21 bidi-safe Dari/Pashto IDs, fresh `generatedAt` merge, regenerated 50-run results. |
| Localization | `docs/TRANSLATION-REVIEW.json`, `docs/mission40/TRANSLATION-REVIEW.md`, `scripts/mission31-localization-audit.mjs`, `docs/mission31/{DARI-HUMAN-REVIEW.tsv,PASHTO-HUMAN-REVIEW.tsv,TRANSLATION-RECONCILIATION.json,SHA256SUMS}`, `tests/mission41-localization.test.js`, `tests/mission32-release-candidate.test.js`, `tests/mission34-copy.test.js` | Registered 54 new Mission 38–41 messages (34 `src/documents.js`, 20 `src/scan-recovery-copy.js`); total 371 pending rows, 0 approved; the six new Mission 41 messages are in the Mission 40 reviewer list; worksheets and pinned counts refreshed. |
| Docs consistency | `docs/mission34/PUBLIC-BETA-RELEASE-BLOCKERS.md`, `docs/mission34/VERIFICATION-RESULTS.md`, `docs/mission40/{DEFECT-MATRIX.md,README.md}`, `docs/mission38/VERIFICATION-RESULTS.md` | Current translation row count; Mission 41 D-21 override of the Mission 40 Persian-digit choice; stale “D-13 onward not addressed” statements and old benchmark numbers replaced with Mission 41 results and links. |
| Regression tests | new `tests/mission41-defect-closure.test.js`, new `tests/mission41-localization.test.js`, updated `tests/mission37-proxy-trust.test.js`, `tests/mission40-scan-reliability.test.js`, `tests/release-check.test.js`, `tests/runbook-drift.test.js` | Executable regressions for D-13 to D-21, the reconciled registry and the Mission 40 reviewer-list entries. |

## Merge and conflict handling

Both merges were clean; no manual conflict resolution was needed. The existing
Mission 40 files (`engine/documents.js`, scan fixes, docs/mission40) were kept
from PR #198. Mission 41 changes on top of that merge are limited to the areas
listed above. One intentional test expectation changed: the Mission 40 D-05
test now expects the normalized Dari GPA line to be flagged (`gpa?`) per D-21;
the rest of the Mission 40 regression coverage is unchanged and passing.

## Repository scope checks

- Branch is based on the PR #195 commit and only merges reviewed PR #197/#198
  trees plus the Mission 41 commit.
- No production configuration, environment secret, hosted service, paid
  service, deployment, `main` merge or public-beta setting was changed.
- The new browser script is wired into `npm run test:mission41-browser` and the
  existing `browser` job in `.github/workflows/web-checks.yml`.
- No generated Mission 27 screenshots or unrelated artifacts are included in
  the commit.

## Mission 42 addendum

This branch also carries Mission 42 (implementation commit
`5906c4290f383cfdc7425240a9a6c20ff75c4b44`, reconciliation merge commit
`25b8c8f2401837c702e70a9730870d3c091034db`, merge
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4`, readability fix
`7327813a95fbe145c4e83c6dbca0314f38e84fb7`, merge
`9d598294020f3bf468ea9bb62d7f86984aaa8a67`, final code head
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab`, which also integrates independent
audit fixes M42-01 to M42-06 under `audit/mission42/`): `src/ocr-language.js`,
`src/document-extraction.js`, `src/documents.js`, `src/document-intelligence.js`,
`src/style.css`, the 11 new `addedInMission42` copy rows (registry now **382**
pending, 0 approved), `scripts/mission31-localization-audit.mjs`, refreshed
`docs/mission31/*` outputs, unit tests, the real OCR browser matrix/benchmark
and Mission 42 documentation under `docs/mission42/`. The Mission 41 file list
and 371-row count above remain the Mission 41 historical record. No Admin Studio
or Research Studio code changed.
