# Privacy check

| Check | Result | Evidence |
| --- | --- | --- |
| Requests outside the app while reading | None | `test:mission40-browser` fails on any such request; also the audit's harness under the production security headers |
| File bytes or page pictures sent | None. Only the reviewed text is sent, after consent, when the student saves | same test checks the body of every request |
| Text, file name or picture stored in the browser | None in session storage, local storage, IndexedDB or caches | same test |
| New browser storage | One session mark, `bursyar-reading-active` = `1` | `src/scan-session.js` |
| Reading model stored in the browser | Yes, as before: public model files, now named by version | `src/ocr-model.js` |
| Outside OCR or paid AI | None | no such code or address |
| Extracted values used before the student decides | No | test `M40 D-06 and D-11` |

The session mark exists because a browser closes a tab that runs out of memory
without warning. It says only that a reading was running. It is removed when the
reading ends or the page is left, and disappears with the tab.

**Finished pages of a tab that the browser closed are lost.** Keeping them would
mean writing the student's document text to the device, which needs a privacy
review and the owner's approval, so it was not built.

New fields saved with a document: `readFromImage` on a proposed value and
`uncertain` on an accepted one. Both are true/false marks about the reading.
