# D-01 to D-12: what was done

Findings are from the independent audit (`audit/mission39/DEFECT-REGISTER.md` on
branch `claude/project-thread-dn1mqc`). Each was reproduced on PR #198 or #200
before it was changed. "Blocks release" is this mission's assessment.

| Id | Finding | Reproduced with | Blocks release | Status | Fix | Regression test |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | Unreadable scans gave noise instead of manual typing | `mission25-pdf-regressions-browser` | Yes | Fixed in PR #200, still passes | see `docs/mission39/SCAN-FIXES.md` | `mission39-scan-fixes`, `test:mission25-pdf` |
| D-02 | Reprocessing a photo doubled its text | `ui-reprocess image` | Yes | Fixed in PR #200, still passes | same | `test:mission39-browser` |
| D-03 | Long scans lost finished pages and crashed | `pages.mjs` at 500 MB | Yes | Fixed. PR #200 kept finished pages; the 500 MB crash is fixed here | [LOW-MEMORY.md](LOW-MEMORY.md) | `mission40-scan-reliability`, `test:mission40-browser` |
| D-04 | Larger models timed out on slow links | `slow-net.mjs` | Yes | Fixed in PR #200, still passes | same | `mission39-scan-fixes` |
| D-05 | Values that are not the student's result were offered | `parser-adversarial.mjs`: 20 of 49 cases failed | Yes: a wrong value could be accepted by mistake | Fixed: 3 cases differ from the audit's expectation on purpose (below) | Unknown notes after a GPA, "not completed" on a following line, requirement headings and other people's records are refused. Scores that do not add up are flagged | 3 tests named `D-05` |
| D-06 | A legible digit was misread with high confidence and not flagged | `heldout.mjs`, `ui-warn-a11y.mjs warn` | Yes | Reduced and always disclosed. No OCR can rule this out | Every page and value read from a picture now asks for a comparison, photos included. Numbers that two readings disagree on, or that contain stray marks, are listed | 2 tests named `D-06`, `test:mission40-browser` |
| D-07 | Dropped lines were not reported | held-out set | Yes | Fixed for whole lines and lines cut short; a missing single word is not detected | Print that no recognised line covers is counted and reported | `D-07`, `test:mission40-browser` |
| D-08 | After an edit, a third page could not be reprocessed | `ui-reprocess.mjs edited` | No | Fixed | Each page keeps its own text | `test:mission40-browser` |
| D-09 | Reprocessing could not be stopped and showed no progress | `ui-reprocess.mjs image` | No | Fixed | Progress bar and "Stop reprocessing" | `test:mission40-browser` |
| D-10 | Keyboard focus was lost on each page choice | audit browser evidence | No (accessibility) | Fixed | The page buttons are kept, not rebuilt | `test:mission40-browser` |
| D-11 | The "uncertain" flag was lost on acceptance | `eligibility-safety.mjs` | No | Fixed | The flag stays on the stored value until the student corrects it, and shows in the profile, academic and language views | 2 tests named `D-11`, `test:mission40-browser` |
| D-12 | Returning browsers kept the old reading model | `stale-model.mjs` | No | Fixed | The stored model is named after its version; older copies are deleted | `D-12`, `test:mission40-browser` |

## Where the D-05 fix differs from the audit's expectation

- A second GPA or degree line that cannot be read flags the readable one instead
  of blocking both as a conflict. The same transcript often states a GPA twice
  on different scales, and blocking it would remove a correct value.
- Mission 40 did not flag a GPA in Persian digits because the digits convert
  exactly. Mission 41 (D-21) reverses that choice: normalized localized GPA
  lines are flagged uncertain because the audit expects any normalization to be
  visible to the student; letter-swapped lines were already flagged.

Eligibility rules are unchanged: nothing extracted is used before the student
decides, missing values stay unknown, and two readable values that differ are
still a conflict. The "uncertain" flag informs the student and does not change
a result.

## Not addressed here

- D-13 (per-address limits, PR #197) stays off until the hosted proxy chain is
  measured, as instructed; Mission 41 keeps the default `off` and dispositioned
  it pending owner gate B34-04.
- D-14 and later findings in the audit register are addressed in Mission 41
  (fixed or dispositioned); see
  [Mission 41 final defect closure](../mission41/FINAL-DEFECT-CLOSURE.md).

## Found during this work

- **Default iPhone photos were refused.** Photos above 12,000,000 pixels gave
  "Image dimensions are unsupported". A 4032 x 3024 photo has 12,192,768. Photos
  up to 25 megapixels are now accepted and drawn within the existing limits.
  This raises an intake limit, so please confirm it.
