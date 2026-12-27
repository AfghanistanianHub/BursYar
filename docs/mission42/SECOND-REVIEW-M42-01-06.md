# Second review of the Mission 42 fixes M42-01 to M42-06

Date: 2026-12-27. Reviewer: a Claude session that did not write these fixes (the release-checklist thread). This answers condition B1 of `audit/mission42/FINAL-OCR-CLEARANCE-ff7f45a.md` (branch `claude/nice-johnson-hd0y8s`): "Someone other than their author reviews the M42-01 to M42-06 fixes."

Reviewed: the fix commit `c6c2f9a` as written, and its presence in the release head `ff7f45a` (`work/mission41-final-closure`).

## Result

**No blocker found.** All six fixes are present in `ff7f45a`, and `tests/mission42-defects.test.js` plus `tests/mission42-final-remediation.test.js` pass there (33 of 33).

| Fix | Code | Verdict |
| --- | --- | --- |
| M42-01 scanned-PDF values keep their picture warning after an edit | `engine/documents.js` (`unknownPagesRead`), `src/documents.js` | Sound. Without page data the server assumes "read from a picture" unless the reader says otherwise. |
| M42-02 JPEG with phone data after the end marker | `src/document-extraction.js` (`jpegEnds`) | Sound. Walks segments, skips fill bytes and restart markers, scans entropy data after SOS, refuses a file with no end marker. |
| M42-03 one oversized PDF page or the text limit no longer loses the finished pages | `src/document-extraction.js` (`readPdf`) | Sound. Only `imageDimensions` is caught per page; the text limit keeps finished pages and names the reason; nothing is kept if no page had text. |
| M42-04 a value on a line the student changed is their statement | `src/document-intelligence.js` (`editedLineNumbers`), `engine/profile-staging.js` | Sound. The client can only move a value to "your declaration", never raise it; line numbers are checked as sorted, in range integers. |
| M42-05 a damaged PNG is called invalid | `src/document-extraction.js` (`pngIntact`) | Sound. CRC checked only after the browser fails to decode, so a sound file that failed for memory still gets the low-memory path. |
| M42-06 the owner's download includes earlier profile versions | `engine/documents.js` (`export`) | Sound. Left out of a family member's download, as intended. |

## Small notes (P3, not blockers)

1. `readFromImage: false` from the client removes the picture warning for a PDF without page data. The client already reports page methods, so this adds no new trust; noted only because the code comment says these inputs "can only lower" trust.
2. A student-edited line on a picture page becomes "your declaration" and also stays uncertain. That is the safe side; with the C42-09 fix (PR #206) such a value cannot decide a direct-fact rule until the student corrects it.
3. `editedLineNumbers` compares whole lines as a set. A line edited to exactly match another extracted line is not flagged; the result is a duplicate field, which the store already sends to review.
4. `pngIntact` computes CRC byte by byte. It runs only after a decode failure, so the cost (about a second for a very large PNG on a slow phone) is acceptable.

## Also in this branch

- C42-09 fixed (`engine/deterministic.js`, `tests/mission42-c42-09-uncertain-rule-facts.test.js`).
- The flaky test "stalled image OCR terminates its worker and closes the bitmap" fixed: its 10 ms deadline could expire before the mock worker existed on a busy machine (7 of 24 parallel runs failed). It now waits inside `recognize` with a 150 ms deadline and a 1.5 s outer limit (0 of 72 parallel runs failed).
