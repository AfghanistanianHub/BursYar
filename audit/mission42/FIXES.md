# Fixes for the Mission 42 findings

Based on #198 (`cfc9098`). #197 is **not** included. The same author wrote the audit and these fixes, so they still need an independent review.

| ID | Result | What changed |
| --- | --- | --- |
| M42-01 | Fixed | After an edit, the page still tells the server that the text was read from a picture. If page data is missing and nothing is said, the server assumes it was |
| M42-02 | Fixed | The end of a JPEG is found by reading its structure, so extra bytes are accepted. A photo that was cut off is still refused |
| M42-03 | Fixed | A page that is too large is skipped. At the text limit, reading stops. Finished pages are kept, and the message names the unread pages and the reason |
| M42-04 | Fixed | A value on a line the student changed is stored as `user_declared` and shown as "Your declaration". If it came from a picture, it keeps its check mark |
| M42-05 | Fixed | A PNG that fails its own checksums is called invalid. An undamaged PNG that will not open still offers the low-memory option |
| M42-06 | Fixed | The student's download includes the earlier profile versions as `profileHistory`. A family member's download does not |
| M42-07 | **Open** | See below |

## Good to know

- **M42-04 looks at whole lines.** Correcting a label on a line also makes its value the student's own statement. This is the cautious choice.
- **Records saved before these fixes are not changed.**
- **The text limit rule changed on purpose.** Two older tests expected everything to be discarded. They now expect whole pages and a named list of unread pages. No page is cut in the middle.
- **No new wording to translate.** The new messages reuse existing Dari and Pashto text.

## M42-07, the Pashto layout jump

The jump happens when the Pashto font replaces the device's own font. Its size depends on that font. The test computer has no proper Arabic-script font, so tuning it there could make real phones worse. Measure it on a real Android phone and an iPhone first.

## Tests

- `tests/mission42-defects.test.js`: 15 tests. Eleven failed before the fixes; four are guards that already passed.
- `test:mission40-browser`: three new checks in a real browser, with the real reader and server.
- The document suites were rerun locally. GitHub Actions runs the complete set on the pushed commit.
