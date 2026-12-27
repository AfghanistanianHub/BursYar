# Mission 49: OCR regression clearance

**Result: CLEARED for regressions.** Commit `c353127` keeps the Mission 41 and 42 OCR behaviour, and C42-09 is now fixed. The open limits in section 3 stay open.

## 1. What changed

Between the last OCR audit (`ff7f45a`) and the candidate, no OCR code changed. The only eligibility change is the C42-09 fix in `engine/deterministic.js`.

## 2. Retest results

All tests ran on `c353127` with synthetic documents and the real OCR engine.

| Item | Result | Evidence in `evidence/results/` |
|---|---|---|
| **C42-09** uncertain evidence | **Fixed.** An uncertain "Master" reading now gives `unknown` with `uncertain_evidence_requires_confirmation`. At `ff7f45a` it gave `not_met`. | `c42-09-http.txt` |
| Transcript tables, 4 layouts | Pass. GPA line kept in English, Dari and Pashto interfaces; text length and GPA-line results identical to `ff7f45a` | `ocr-tables-ui.txt` |
| Repository table suite | Pass, 23 of 23, including 19- and 50-page scans | `repo-tables.txt` |
| Repository language suite | Pass, 10 of 10 | `repo-m42.txt` |
| Mission 41 page viewer suite | Pass | `repo-m41.txt` |
| English documents under Dari and Pashto interfaces | Pass. Detected as English; the interface language does not force the OCR language | `repo-m42.txt`, `ocr-tables-ui.txt` |
| Language benchmark | 87 of 87 fields, 18 of 18 languages (synthetic pages only) | `benchmark.txt` |
| GPA with direction marks | Pass. 3.27 offered as uncertain; the original marks are kept in the evidence | `direction-marks.txt` |
| Two GPA values in one document | Safe. Neither is offered, so none can be chosen wrongly | `gpa-conflicts.txt` |
| Damaged or impossible GPA | Safe. Nothing is offered | `gpa-conflicts.txt` |
| JPEG size check | Same as `ff7f45a` | `jpeg-guard.txt` |
| Evidence for each claim | Source line, document and claim ID kept; user approval does not make it "verified" | `c42-09-http.txt` |

**C42-09 detail.** At a clock date of 29 November 2026 the scholarship is open and the rule answers `unknown`. At 27 December 2026 the same request answers 422, "Reviewed scholarship unavailable", which is expected.

## 3. Limits that remain open

These are **not** closed by this clearance.

| Limit | Effect |
|---|---|
| No physical phone or tablet test (M42-07) | Camera photos, memory limits and touch use are unproven |
| Synthetic pages only | Accuracy on real Afghan documents is unknown |
| Dari and Pashto local digits in tables | Digits and rows can be misread. The app asks the user to compare numbers with the page |
| Small marks sheets without a heading, and pages of numbers only | Rejected in automatic mode with a warning; the user must choose a language or type the text |
| The same GPA written twice (English and Dari) | Nothing is offered, although the values agree |
| A second GPA line misread by OCR | Only the readable value is offered, and the conflict is not shown. Seen at `ff7f45a`; the code is unchanged |
| Stray Latin words inside Dari or Pashto text | Often still labelled "clear" |
| JPEG files with 17 or more stray bytes before the size field | They skip the early size check; the browser's later check still refuses very large images |
| Translations | 401 interface texts still await human review |

## 4. Decision

**GO** for OCR regression. This is not approval for real student documents or public use.
