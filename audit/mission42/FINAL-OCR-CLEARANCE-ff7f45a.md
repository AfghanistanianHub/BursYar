# Mission 42: final focused recheck of `ff7f45a`

Date: 2026-12-27. This decision replaces the NO-GO recorded for `3b34a6ab72afc7568a93eb554722b86d8ec77605` in commit `f57562c6a11f2e9ef1222c1811ac49c55f241b4d` (branch `claude/gracious-cori-kdbnoy`).

| | |
| --- | --- |
| **Reviewed commit** | `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28` |
| Draft PR | [#203](https://github.com/AfghanistanianHub/BursYar/pull/203), open, draft, not merged |
| CI on this commit | Runs [52025922803](https://github.com/AfghanistanianHub/BursYar/actions/runs/52025922803), [52025922807](https://github.com/AfghanistanianHub/BursYar/actions/runs/52025922807), [52025929182](https://github.com/AfghanistanianHub/BursYar/actions/runs/52025929182), [52025929209](https://github.com/AfghanistanianHub/BursYar/actions/runs/52025929209): success |
| Not finished | "Amplify Gen 3: bursyar (preview)" was still in progress at 01:03 UTC |

This branch starts from `main`. It holds this report and its evidence only, not the reviewed code.

## Decisions

| | Gate | Decision |
| --- | --- | --- |
| A | Mission 42 OCR clearance | **GO: gate closed** |
| B | Technical integration | **Conditional GO.** No code blocker; two conditions before merging |
| C | Protected staging | **NO-GO**, on owner and infrastructure conditions only |
| D | Mission 43 | **NO-GO to start.** Its OCR condition is met; the staging conditions are not |
| E | Public beta | **NO-GO** |

GO on OCR means that no OCR blocker remains for supervised testing with invented documents. It does not mean that real certificates are read accurately.

**Limit on independence.** The M42-01 to M42-06 fixes were written by the same assistant that made this recheck. It is independent only for the later remediation and the visual merge.

## Results

| # | Check | Result |
| --- | --- | --- |
| 1 | Four original tables | **Pass in EN, FA and PS.** All four tables and the three-page PDF are kept, with GPA 3.52. The repository's table suite passed 23 of 23. |
| 2 | C42-06, hidden direction marks | **Pass.** The marked GPA line gave nothing before and gives 3.27 now, marked uncertain. A damaged number still gives nothing. |
| 3 | Rejected-page warnings | **Pass.** The single-photo warning was seen in all three languages. PDF-page warnings were tested in EN and FA only; the Pashto text exists in the code. |
| 4 | Tables kept, junk rejected | **Pass, with limits.** Digit, letter and grade grids were rejected. See the P3 list. |
| 5 | C42-08, language uncertainty | **Pass for the reported cases.** `pole` and `aly` now mark the page uncertain. |
| 6 | Uncertain evidence | **Partial.** The GPA case is fixed. One rule was missed: C42-09 below. |
| 7 | JPEG size guard | **Pass for the reported case**, with a P3 gap. |
| 8 | Benchmark, pinned setup | **Reproduced:** 87 of 87 fields, 18 of 18 languages. The Dari, Pashto and mixed test images were not byte-identical to the committed ones; the cause was not established. |
| 9 | Visual merge | **Pass.** 345 of 345 visual checks passed. No security-sensitive file changed. The OCR language suite also passes with the old test font, so that font change hides no fault. |
| 10 | Security, storage, erasure | **No regression found.** Account isolation, sign-in refusal, export, erasure and restart checks passed. Unit suite: 1,451 passed, 0 failed, 5 skipped. |

### Benchmark is not real-world accuracy

The benchmark uses clean, computer-made pages. On this audit's own Dari and Pashto pages, drawn in a different font, GPA lines written in local digits were misread and some table rows had errors. No wrong GPA was offered.

One consequence stays open from the previous audit: on a page with an English GPA of 3.27 and a different Dari GPA of 2.91, the Dari line was misread. Only 3.27 was offered, marked uncertain, and **the conflict was not shown**. The student must compare the text with the page.

## New finding: C42-09 (P2, not active today)

An uncertain degree read by OCR can still produce a firm "not met". The remediation report's "Fixed" is therefore incomplete.

- **Reproduce:**
  1. Set the server clock to 29 November 2026.
  2. Upload a scan reading `Degree: Master of Science` and accept the value.
  3. Evaluate `eth-zurich-esop-2027`. Rule `esop-existing-master` returns `not_met`, reason `reviewed_rule_comparison`, and does not mention uncertainty.
- **Why it does not block now:** that scholarship closed on 30 November 2026, so the server refuses to evaluate it (422). No other rule in the shipped catalogue uses this path.
- **Fix:** in `engine/deterministic.js`, return `unknown` with reason `uncertain_evidence_requires_confirmation` in every rule that reads a profile fact directly: `prior_master_exclusion`, `academic_minimum`, `document_available`, `funding_condition` and `documented_exemption`. Add a server-level test.
- **Deadline:** before public beta, before that scholarship reopens, or before a private catalogue uses such a rule.

Evidence: `evidence/final-recheck/uncertain-degree-http.txt`.

## Smaller open items (P3)

- **Speckle noise:** fine noise can still appear as junk text. It is labelled uncertain and gave no claims, the same as in the previous candidate.
- **Rejected tables:** a small marks sheet without headings, and a numbers-only page with a GPA line, were rejected as photos in automatic mode. The warning appears and the text box stays open for typing.
- **Stray words:** a capitalised, longer or separate stray English word can still leave a page labelled clear.
- **JPEG guard:** 17 or more stray bytes skip the early size check. The oversized image was still refused in the browser. Fix: refuse a JPEG whose size cannot be found.
- **Translations:** 387 pending is a minimum. 58 of 71 new or changed Dari and Pashto strings are not in the review register word for word, including the reworded document consent sentence.

## Conditions still open

**Before merging (B)**

1. Someone other than their author reviews the M42-01 to M42-06 fixes.
2. The owner accepts that merging PR #203 automatically publishes to `staging.borsiyeh.com`.

**Before staging and Mission 43 (C and D)**

1. A written choice between the shared Firebase project and a separate one.
2. Confirmed staging server settings: review storage, synthetic accounts only, enrollment closed.
3. A check of who can open the Amplify preview (C42-05).
4. A separate server deployment from this same commit, with rollback to `4bfdd761c0202d7e303b0feface4032357cce73b`.

**Before public beta (E)**

- C42-09 fixed.
- M42-07 tested on physical Android and iPhone devices.
- Human translation reviews (387 pending, 0 approved) and manual screen-reader testing done.
- Accuracy measured on real documents, with consent.
- Legal, backup and monitoring gates closed, including review of the new consent wording.

## Not checked

- The protected preview was not opened, and no cloud setting was read or changed.
- No physical device and no real document was used.
- Any new code commit needs its own short recheck.

## Evidence

Everything is in `evidence/final-recheck/`; all names and documents in it are invented.

| File | Content |
| --- | --- |
| `four-tables-ui.txt` | The four original tables in the three interfaces |
| `suite-tables.txt`, `suite-ocr-language.txt`, `suite-ocr-language-old-font.txt`, `suite-visual.txt`, `unit.txt` | Repository suites |
| `direction-marks.txt`, `mixed-page-and-pdf.txt` | C42-06 and mixed pages |
| `extra-tables-and-junk.txt`, `blurred-numbers-ps.txt` | More tables, junk, noise and blur |
| `uncertain-degree-http.txt` | C42-09 |
| `jpeg-guard.txt` | JPEG guard |
| `benchmark.txt` | Pinned benchmark summary |
| `accounts.txt` | Two-account server checks |
| `scripts/` | The audit's own scripts, run against a checkout of the reviewed commit |
