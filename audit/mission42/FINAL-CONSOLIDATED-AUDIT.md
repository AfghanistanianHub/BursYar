# Mission 42: final consolidated candidate audit

> The final decision, with further OCR checks on the same commit, is in [FINAL-INDEPENDENT-CLEARANCE.md](FINAL-INDEPENDENT-CLEARANCE.md).

Date: 2026-12-26. Audited: draft [PR #203](https://github.com/AfghanistanianHub/BursYar/pull/203), `work/mission41-final-closure`.

| Item | Exact value |
| --- | --- |
| Audited commit (head when fetched, and again after CI finished) | `3b34a6ab72afc7568a93eb554722b86d8ec77605`, tree `565524344cf8793ed15fb9b27a23473adee4f820` |
| Last code change | `6cf3b896d28f678a2ced187de2e73723ecd1e6ab`. Only files under `docs/` differ from the head. |
| Contains the Mission 41 baseline `4e03bf3` | Yes, by history |
| Contains the remediation commit `a9fc223` | **Not by history.** The fixes were copied in as `5555377`. Checked by content below. |

## Decisions

| Decision | Result |
| --- | --- |
| Consolidated technical integration | **NO-GO** at `3b34a6a` |
| Protected staging deployment | **NO-GO** at `3b34a6a` |
| Mission 43 execution readiness | **NO-GO** |
| Public beta | **NO-GO** |

**Independently cleared commit: none.**

Two reasons:

1. **C42-01 (P1).** The default reading mode throws away correctly read English transcript tables, in every interface language. The Mission 41 baseline read the same picture.
2. **No independent review of the six fixes.** This auditor wrote them. The results below are tests, not approval.

No security or privacy defect blocking staging was found.

## Limits of independence

- This auditor wrote the M42-01 to M42-06 fixes. Someone else must review them: `engine/documents.js`, `engine/profile-staging.js`, and the fix lines in `src/document-extraction.js`, `src/document-intelligence.js` and `src/documents.js`.
- Freebuff's reading-language work, its merge and its Mission 41 fixes were not written by this auditor. Findings on those are independent.
- **Reproduced** means run in this audit on `3b34a6a`. **Reported** means stated by Freebuff or another audit and not repeated here.

## New findings

| ID | Grade | Finding |
| --- | --- | --- |
| C42-01 | **P1** | In automatic mode a page is emptied when fewer than 40% of its tokens contain two or more letters in a row (`plausibleAutoText`, `src/document-extraction.js`). Tables of course codes, credits and grades fall below that. All text is lost, including the GPA. See OCR-INDEPENDENT-EVIDENCE.md. |
| C42-02 | P2 | In a multi-page PDF the emptied page gives no message above the text. Its tab says "Needs check", but nothing says the page's text is missing. For a single picture the message says "OCR could not read this scan", which is wrong: it was read and then discarded. |
| C42-03 | P2 | No test protects against C42-01. Removing the check leaves all 1,432 unit tests passing, and the faint-scan suite it was written for also passes. The benchmark behind "75/75 fields" has no transcript table. |
| C42-04 | P2, process | A second independent audit of `4e03bf3` (branch `claude/project-thread-i9tv4l`, commit `61b2321`) lists 16 findings. Freebuff's reports never mention it, and it reuses the IDs M42-01 to M42-16 for different things. Its open items are in REMAINING-BLOCKERS.md. |
| C42-05 | P2, process | An AWS Amplify app also builds previews of this PR. Freebuff's deployment safety section covers only Vercel. The app's settings could not be read here. |

## The ten checks

| # | Check | Result | Basis |
| --- | --- | --- | --- |
| 1 | Six fixes present and correct | Present, and behave as intended. **Independent review still needed.** | Reproduced: `engine/documents.js` and `engine/profile-staging.js` are identical to `a9fc223`; the original defect probes no longer show the defects; undoing the server fixes makes 6 tests fail |
| 2 | No Mission 41 improvement lost | **Fails** for reading (C42-01). No loss found in security, accessibility or eligibility. | Reproduced: `engine/` differs from `4e03bf3` only by the two fix files; accessibility and browser suites pass |
| 3 | English read correctly under Dari and Pashto | **Partly.** Certificates, IELTS reports and faded print: yes. Table-style transcripts: **no**. | Reproduced |
| 4 | No invented academic claims | Pass on the documents tested. One eligibility gap remains (reported as M42-02 by the other audit). | Reproduced: all 23 runs of the candidate that offered a claim marked every value as uncertain; no false values |
| 5 | Edited values keep their provenance | Pass | Reproduced: a changed GPA is stored as `user_declared`, still uncertain, with no document claim attached |
| 6 | Long documents keep finished pages | Pass for size and text limits. C42-01 can still empty a page inside a document. | Reproduced: 25 of 30 pages kept, pages 26 to 30 named |
| 7 | Export, erasure, authorization, storage isolation | Pass | Reproduced: 27 checks through the real server with two accounts, 0 failures |
| 8 | CI belongs to the exact commit | Pass | Read from GitHub, see below |
| 9 | Deployment mappings unchanged | Vercel and Render: yes. **Amplify: not verified.** | Read-only |
| 10 | Staging isolation enough for synthetic testing | Data: yes, on the evidence available. Sign-in: shared with production, needs a written owner decision. | See STAGING-CLEARANCE.md |

**On check 4:** an accepted uncertain GPA of 2.41 against a minimum of 3.0 gives `not_met`, and the response does not say the value was uncertain (`evidence/consolidated/eligibility.txt`). The value is the student's own, not invented.

## CI for the exact commit

Both runs name `3b34a6a` and all eight jobs passed in each: [push](https://github.com/AfghanistanianHub/BursYar/actions/runs/51908678408) and [pull request](https://github.com/AfghanistanianHub/BursYar/actions/runs/51908682020).

GitHub shows no checks for `6cf3b89` itself. This does not matter, because its code is the same as the audited head.

Green CI did not catch C42-01.

## Reproduced and reported results

| Result | Reproduced here on `3b34a6a` | Reported by Freebuff only |
| --- | --- | --- |
| Unit tests | 1,437 total, 1,432 passed, 0 failed, 5 skipped | Same |
| Build, evaluation, localization audit, capacity, storage, `release:check`, production dependency audit | All pass | Same, except `release:check`, which it could not complete |
| Browser suites for missions 24 (widths), 25, 27, 31, 38, 39, 40, 41, 42 and OCR integration | All pass (Chromium) | Same, for most |
| Safari engine, sign-in emulator, macOS, Docling, Trafilatura, Presidio | Not run here. Read as passed in CI. | From CI |
| Benchmark 75/75 fields, 15/15 language detections | **Not rerun.** Its documents leave out tables. | Reported |
| Translation rows: 382 pending, 0 approved | Audit command passes. Rows not reviewed. | Reported |

`release:check` failed on the first run because earlier suites had rewritten tracked evidence files. It passed on a clean tree.

## M42-07

**Pending physical-device verification.** The Pashto home page layout jump depends on device fonts. It needs one real Android phone and one real iPhone.

## Scope

Nothing was fixed, merged, deployed or changed in any cloud setting.
