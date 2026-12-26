# Mission 42: final independent clearance decision

Date: 2026-12-26. This is the final decision. It extends FINAL-CONSOLIDATED-AUDIT.md, which covered the same commit.

| | |
| --- | --- |
| **Reviewed commit** | `3b34a6ab72afc7568a93eb554722b86d8ec77605` |
| Code | Same as `6cf3b896d28f678a2ced187de2e73723ecd1e6ab`; only files under `docs/` differ |
| Draft PR | [#203](https://github.com/AfghanistanianHub/BursYar/pull/203), open, not merged |
| CI on this exact commit | [Push](https://github.com/AfghanistanianHub/BursYar/actions/runs/51908678408) and [pull request](https://github.com/AfghanistanianHub/BursYar/actions/runs/51908682020): success |
| Protected preview | `dpl_7WQNDKJ1QcEVudL6grCWrUVEWxyG`, built from this commit, Preview only |

## Decision

| Gate | Decision |
| --- | --- |
| Technical integration | **NO-GO** |
| Protected staging | **NO-GO** |
| Mission 43 | **NO-GO** |
| Public beta | **NO-GO** |

**OCR clearance is not given.** The owner authorized Mission 43 on condition of independent OCR clearance, so that condition is not met.

The reason is C42-01. In the default mode, common English transcript tables are read correctly and then discarded, including the GPA. Nothing false is saved, but the main document type this feature is for can come back empty. The code has not changed since this was first reported.

## Remaining verified defects

| ID | Grade | Defect |
| --- | --- | --- |
| C42-01 | **P1, blocks clearance** | Automatic mode empties pages where fewer than 40% of tokens contain two or more letters in a row. 2 of 4 transcript layouts returned nothing. Choosing English by hand read all 4. Reproduced again today. |
| C42-06 | **P2, new** | In a mixed English and Dari page, the GPA line was read exactly but **no GPA was offered**, in all three interfaces. OCR wrapped the line in invisible direction marks (U+200E, U+200F) and the parser does not accept them. The student gets no warning. The same line without the marks works. |
| C42-02 | P2 | No clear message when a page inside a PDF is emptied. |
| C42-03 | P2 | No test or benchmark document contains a transcript table, so C42-01 passes every check. |
| C42-08 | P3, new | On Dari and Pashto pages, automatic mode sometimes inserted invented English words ("pole", "aly"). The Pashto page was still labelled as clear. Choosing Pashto by hand read that line correctly. No claim resulted. |
| Reported by the other audit as M42-02 | P2 | An uncertain value can decide an eligibility rule, and the result does not say so. |
| Reported by the other audit as M42-06 | P3 | One stray byte hides a JPEG's size from the early check. |
| **M42-07** | Open | Pashto home page jump. **Needs physical Android and iPhone tests.** |

## The 13 checks

"Today" means run for this decision. "Earlier" means run by this auditor on the same commit for the previous report.

| # | Check | Result | When |
| --- | --- | --- | --- |
| 1 | Six Mission 42 fixes present | Present and working. This auditor wrote them, so another person must review them. | Earlier |
| 2 | OCR language independent of interface | **Pass.** Default is `auto` in all three. | Today |
| 3 | Full 3 × 5 matrix | Ran all 15. English pages exact in 6 of 6. Mixed pages exact, but GPA not offered (C42-06). Dari and Pashto pages had errors in 1 or 2 of 5 lines. | Today |
| 4 | English under Dari and Pashto | **Pass** for certificates and simple transcripts. **Fail** for tables (C42-01). | Today |
| 5 | Manual medium-confidence numbers stay inspectable | **Pass.** A blurred number page stayed visible and editable. A GPA read as `341/400` was not turned into a claim. | Today |
| 6 | Manual mixed does not settle ambiguous Arabic text | **Pass.** Label stays "uncertain". | Today |
| 7 | Illegible scans fall back to typing | **Pass.** | Today |
| 8 | Uncertain OCR never becomes verified | **Pass.** Every document stayed `not_verified` and every claim was marked uncertain. | Today |
| 9 | Pages, provenance, edits, 19 and 50 pages | **Pass.** 19 of 19 and 50 of 50 scanned pages read and saved, each with its own page record. Edit protection passed. | Today; edits earlier |
| 10 | Sign-in, isolation, erasure, security, eligibility | **Pass**, 27 of 27 account checks, with the eligibility gap above. | Earlier |
| 11 | Benchmark reproducible | **Not exactly.** See below. | Today |
| 12 | Memory and speed on phones | Desktop measurements only. See below. | Today |
| 13 | Staging isolation and Mission 43 conditions | Data isolation is sound by design. Conditions are not all met. | Read-only |

The full unit and browser suites were run earlier on this commit: 1,432 passed, 0 failed, 5 skipped. They were not repeated, because the code is identical.

## Benchmark

| | Freebuff | Reproduced |
| --- | --- | --- |
| Fields found, automatic mode | 75 of 75 (100%) | **72 of 75 (96%)** |
| Fields found, old behaviour | 38 of 75 | 37 of 75 |
| Correct language | 15 of 15 | 15 of 15 |

The three missing fields are the Pashto degree line, once per interface. The likely cause is a difference in fonts or browser build; this was not confirmed.

The improvement is real, but "100%" should not be quoted. It covers five clean synthetic pages without tables. It says nothing about accuracy on real certificates.

## Memory and speed

Measured in desktop Chromium on a server, as the browser tab's peak memory. **These are not phone results.**

| Case | Time | Peak memory |
| --- | --- | --- |
| 12-megapixel photo, 360 px screen, English | about 1 s | 371 MB |
| Same photo, automatic | about 1 s | 395 MB |
| 19 scanned pages, automatic, 360 px screen | 12 s | 446 MB |
| 50 scanned pages, automatic | 24 s | 490 MB |

Pages were simple, with four lines each. Low-memory phones may close a tab that uses this much memory. A physical phone test is needed.

## Mission 43 staging prerequisites

1. Freebuff fixes C42-01 and adds table tests in all three interfaces and inside a PDF. C42-06 should be fixed in the same change.
2. CI passes on that new commit, and an independent recheck of OCR passes on it. Another full audit is not needed if nothing else changes.
3. Someone other than their author reviews the six Mission 42 fixes.
4. The owner chooses in writing: share the existing Firebase project for one supervised test with owner-controlled synthetic accounts, or approve a separate project. Sharing means the test accounts are real production sign-in accounts.
5. The owner confirms on the staging server: `BURSYAR_ORIGIN=https://staging.borsiyeh.com`, `BURSYAR_STORAGE_SCOPE=review`, storage on `/var/data` or the review database, `BURSYAR_REVIEW_PILOT_UIDS_JSON` with only synthetic accounts, and `FIREBASE_PROJECT_ID` matching the website.
6. `BURSYAR_CLIENT_ADDRESS_MODE` stays off, enrollment stays closed, and Vercel login stays on.
7. The owner checks who can open the AWS Amplify preview. Its state is still "in progress" and its settings could not be read.
8. The owner confirms this candidate may use `staging.borsiyeh.com`. **Merging PR #203 publishes there automatically.** The server must be deployed separately, from the same commit.
9. Synthetic accounts and invented documents only, deleted afterwards.
10. The deployment names the exact cleared commit. Rollback for website and server: `4bfdd761c0202d7e303b0feface4032357cce73b`.

The staging server still runs `4bfdd76`. Staging server settings, Firebase settings and Amplify were **not verified**.

## Kept open

- M42-07, for physical devices
- All 382 pending human translation reviews, with 0 approved
- Legal, backup, monitoring and accuracy gates in REMAINING-BLOCKERS.md

No code, cloud setting, deployment, Admin Studio or Research Studio was changed.

Raw results: `evidence/consolidated/` (`matrix-3x5.txt`, `direction-marks.txt`, `numeric-illegible-arabic.txt`, `benchmark-rerun.*`, `scripts/`).
