# Independent OCR evidence

Commit `3b34a6ab72afc7568a93eb554722b86d8ec77605`. Production build with the real security headers, real PDF.js and Tesseract, the real server and saved records. Only sign-in was simulated. All documents were invented for this audit and are not Freebuff's fixtures.

Everything here was **reproduced** unless marked as reported. These are clean synthetic pictures, so they do not measure accuracy on real certificates.

## C42-01: automatic mode discards transcript tables (P1)

English interface, automatic mode unless stated. Same pictures in each column.

| Transcript layout | Automatic | English chosen by hand | Automatic, check removed |
| --- | --- | --- | --- |
| Code, credits, grade, points | **0 characters, GPA lost** | 315, GPA found | 314, GPA found |
| Number, title, marks, maximum, credits, grade | **0 characters, GPA lost** | 461, GPA found | 461, GPA found |
| Code, title, credits, grade, points | 500, GPA found | 500 | 500 |
| Title, credits, grade | 351, GPA found | 351 | 351 |
| 3-page PDF with the first table on page 2 | 274, **page 2 and its GPA missing** | not run | 586, GPA found |

The same loss occurs in all three interfaces:

| Picture | EN auto | FA auto | PS auto | Baseline `4e03bf3`, EN default |
| --- | --- | --- | --- | --- |
| Transcript table with GPA | 0 | 0 | 0 | 283, GPA 3.52 extracted |
| Table continuation page | 0 | 0 | 0 | 209 |
| Marks sheet | 0 | 0 | 0 | 68 |

**Cause.** The recognition itself is good. The same three-language model returned 279 characters and the right GPA when "mixed" was chosen by hand. The automatic check then empties any page where fewer than 40% of the tokens contain two or more letters in a row. In a table, credits, points and single-letter grades do not count. The failing layouts score 0.32 to 0.35.

**The check appears unnecessary.** In a scratch copy without it, every table was read, the Mission 25 faint-scan suite still passed, and all 1,432 unit tests passed. The other new check, in `hasReadableText`, was still active.

**Disclosure.** Freebuff's validation report says "an unusual genuine page" of mostly numbers could be cleared. Such a page is not unusual here: it is a common transcript layout.

**Workaround.** Choose English, or "mixed", as the reading language. The message does not tell the student this.

**Needed.** Freebuff should remove or redesign the check, then add tests with table transcripts in all three interfaces and inside a multi-page PDF.

## What works

| Document | EN by hand | FA auto | PS auto | Claims |
| --- | --- | --- | --- | --- |
| English certificate | 171 characters | 171, identical | 171, identical | Bachelor, 3.27/4 |
| IELTS report | 127 | 127 | 127 | 6.5 with four correct sections |
| Faded English print | 109 | 109 | 109 | Bachelor, 3.27/4 |
| English and Dari on one page | English part correct | English part correct | English part correct | Bachelor, 3.27/4 from the English lines |

So the original defect, where English could not be read under Dari or Pashto, is fixed for these documents.

## Weak areas that failed safely

| Document | Result |
| --- | --- |
| Dari certificate | The GPA `۳٫۶۱` was misread and the degree line was lost in automatic mode. No claim was made. Choosing Dari by hand recovered the degree line, but not the GPA. |
| Pashto certificate | The GPA `۳٫۱۸` was misread as `۳۱۱۸`. No claim was made. Choosing Pashto did not help. |
| Dari table | Several rows were damaged in both modes. No false value was saved. |
| Two different GPAs, English 3.27 and Dari 2.91 | The Dari line was misread, so only 3.27 was offered, marked uncertain. **The conflict was not shown.** |
| Arabic script with no Dari or Pashto marker | Language shown as uncertain, no claim. One of four lines was missing. |

Dari and Pashto documents were labelled with a confident language even where lines were damaged. The label describes the language, not the accuracy. Freebuff's 100% field result for its own Dari and Pashto fixtures is **reported** and does not carry over to these pictures. The font and size differed.

## Uncertainty and provenance

- Every saved claim from a picture was marked uncertain and `not_verified`. No invented value appeared.
- Random specks gave an empty page, not noise. A picture that was 40% noise ended with "unavailable or took too long" while other tests were running, and nothing was saved.
- After an unrelated edit to a scanned PDF or photo, all values kept their check mark.
- Changing the GPA from 3.41 to 3.98 stored it as the student's own statement, still uncertain, with no document claim.
- 30-page text PDF over the limit: 25 whole pages kept, pages 26 to 30 named. An oversized third page: the first two pages kept.
- A photo with extra trailing bytes was read. Damaged JPEG and PNG files were reported as invalid.
- No request left the site and no security policy violation occurred in the language matrix.

These four fix areas were written by this auditor, so they still need another reviewer.

## Also confirmed

One stray byte before the size marker of a JPEG hides its size from the check made before decoding (`evidence/consolidated/jpeg-header.txt`). The other audit reported this first and graded it P3.

## Files

Raw results and scripts are in `evidence/consolidated/`. To repeat, build with `evidence/scripts/build-dist.mjs`, set `AUDIT_ROOT` and `AUDIT_DIST`, and put the scripts from both folders in one directory.
