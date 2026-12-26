# Mission 39 scan fixes

Fixes the four blockers (D-01 to D-04) the independent audit found in PR #198 at
`e8376a0`. The other audit findings are not addressed here.

| Defect | Cause | Fix |
| --- | --- | --- |
| D-01 Unreadable scans produced noise instead of manual typing | The contrast step measured the darkest 0.5% of the page. Ink covers less than that on a page with a few lines, so dark print was judged faded and paper specks were turned black. Any mark also counted as text. | Measure the darkest 0.05%. A page with only marks or scraps counts as empty. Text typed in place of the extraction is saved as the student's own transcription. |
| D-02 Reprocessing a photo duplicated its text | A photo has no page record, so the old text was taken as empty and the new text was inserted in front of it. | A photo is treated as one page. Text without a known position is never inserted. |
| D-03 Long scans lost finished pages and crashed sooner | Every scan was drawn at 300 DPI, and any stop discarded everything. | Finished pages are kept, labelled partial, and the unread pages are listed. Scans are drawn at their own density (200 to 300 DPI), and at 200 DPI above 10 pages. |
| D-04 Larger models timed out on slow connections | Twice the download, counted inside the 60-second reading limit. | Compact `4.0.0_best_int` models again. The download has its own 5-minute limit and its own message. |

## Measurements

Same machine and audit scripts (`audit/mission39/scripts/`), made-up documents,
single runs. "Before" is `e8376a0`; `n/a` was not measured in this run.

| Check | Before | After |
| --- | --- | --- |
| Audit's held-out set, 24 scans: character error | 5.76% | 1.60% |
| Held-out set: labelled fields read correctly | 151 of 174 | 160 of 174 |
| Held-out set: wrong academic values | 0 | 0 |
| Mission 38 benchmark, numeric fields | 78 of 81 | 78 of 81 |
| 19-page scan, tab limited to 700 MB | crashed at page 9 | finished, 14.8 s |
| 50-page scan at a quarter of one core | failed at 302.9 s (audit) | finished, 157.3 s |
| First photo at 1.5 Mbit/s | failed at 60 s (audit) | 38.8 s |
| First photo at 0.6 Mbit/s | n/a | 95.0 s |

## Limits

Mission 40 has since addressed the first two; see `docs/mission40/`.

- With 500 MB allowed, a 19-page scan still crashes the tab (at page 11 or 12).
  The audit's baseline finished. It finishes with 600 MB.
- High accuracy mode still draws at about 360 to 400 DPI for every page.
- A crashed tab still loses its unsaved pages.
- No real phone, no Safari and not the owner's 19-page PDF were tested.
- The two new Dari and Pashto messages need fluent review.

Checks: `tests/mission39-scan-fixes.test.js` and
`verification/mission39-scan-fixes-browser.mjs` (real OCR, runs in CI).
