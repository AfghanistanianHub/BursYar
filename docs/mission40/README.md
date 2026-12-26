# Mission 40: scan memory, mobile reliability and release readiness

Code tested: `da1ad32fb36afb38321e35c5aa4aab30fa325705` on
`claude/project-thread-x63of0` (draft PR #200, based on PR #198).

## Recommendation

| Decision | Recommendation |
| --- | --- |
| Merge PR #200 into PR #198 | **GO**, once every required check is green and the owner approves |
| Release document scanning to the public, or merge into main | **NO-GO** until the three conditions below are met |

Conditions for release:

1. Read a long scan on a real, older Android phone and on a real iPhone. All
   measurements here come from desktop browsers on a server. A memory limit on a
   server is not a phone.
2. A fluent Dari speaker and a fluent Pashto speaker approve the messages in
   [TRANSLATION-REVIEW.md](TRANSLATION-REVIEW.md).
3. The owner runs the original 19-page PDF with
   [PRIVATE-PDF-PROCEDURE.md](PRIVATE-PDF-PROCEDURE.md). It has **not** been
   tested by anyone in this work.

## Main results

- The 19-page scan that crashed a 500 MB tab now finishes, and so does a 50-page
  scan. Both finished in 3 of 3 repeat runs in 12 to 13 s and 32 s.
- High accuracy finishes 19 and 50 pages at 500 MB. It crashed on page 1 or 2 before.
- On a fresh set of 24 made-up scans, characters read wrongly fell from 6.78%
  (PR #200 before this work) to 0.59%.
- D-05 to D-12 are fixed, with the limits in [DEFECT-MATRIX.md](DEFECT-MATRIX.md).
- One wrong value remains in that set: a GPA of 3.16 was read as 3.6. The page
  and the line were marked for checking. OCR can still misread a clear digit, so
  the student's comparison with the original stays essential.

## Reports

- [Low-memory work](LOW-MEMORY.md)
- [Benchmarks](BENCHMARKS.md)
- [Defect matrix, D-01 to D-12](DEFECT-MATRIX.md)
- [GitHub CI](CI-RESULTS.md)
- [Browsers and devices](COMPATIBILITY.md)
- [Privacy check](PRIVACY.md)
- [Translation review](TRANSLATION-REVIEW.md)
- [Private procedure for the owner's PDF](PRIVATE-PDF-PROCEDURE.md)
- [Raw records and scripts](evidence/)

## Known limits

- A tab limited to 350 MB crashed on a 50-page scan, even with "Use less
  memory". It finished 19 pages at 350 MB, and 50 pages at 400 MB.
- Text of a tab that the browser closed is lost. See [PRIVACY.md](PRIVACY.md).
- A missing single word inside a line is not detected.
- "Use less memory" had one imperfect page in 24 that was not marked for
  checking. The general "compare every number" note is always shown.
- The "uncertain" mark shows in the profile, academic and language views, not
  beside every eligibility result.
- At 0.6 Mbit/s a first photo takes about 95 seconds, mostly downloading.
- One colour-contrast warning appeared on the existing "submit" button of the
  reader in 2 of 9 accessibility runs, at different widths and languages. The
  cause was not established.
- Findings from D-13 onward are closed in Mission 41: D-13 stays off until the
  hosted topology is measured; D-14 to D-21 are fixed or dispositioned. See
  [Mission 41 final defect closure](../mission41/FINAL-DEFECT-CLOSURE.md).

## Existing tests that were changed

| Test | Change | Reason |
| --- | --- | --- |
| `document-extraction`, failed reader | Expects two clean-ups, not one | A failed page is now tried a second time with less memory, and both attempts must be released |
| `mission39-scan-fixes`, high accuracy density | Uses a 400 DPI scan, and also requires a 100 DPI scan to stop at 200 DPI | Drawing beyond a scan's own detail used memory without improving it |
| `mission39-scan-fixes-browser`, failing reader | Counts pages across readers | The second attempt starts a new reader, so a count per reader never reached the fault |
| `mission24-remediation-browser`, cancelling | Expects the finished pages to stay on screen and page 9 to be listed as unread; still requires that nothing is written | Mission 40 asks for finished pages to be kept when a reading is cancelled. The old text said that everything was discarded |

No test was removed, skipped or loosened to hide a failure.
