# Defect register

Run scripts from `audit/mission39/scripts/` with Node 24 and prepared checkouts; adjust the local paths at the top of each script. File lines refer to PR #198 head `e8376a0`, or PR #197 head `ae8b848` for D-13, D-14 and D-17 to D-19.

**Totals: P0 0, P1 4, P2 10, P3 7.**

## P1: fix before integration

### D-01 Unreadable scans bypass manual typing; CI is red (PR #198)
- **Where:** `src/documents.js:727-731`, `src/document-extraction.js` (extra OCR attempts).
- **Evidence:** `npm run test:mission25-pdf`; baseline passes, PR fails 5 checks here and 6 on GitHub. `evidence/regression/mission25-*.txt`.
- **Effect:** noise such as `|` and `-` counts as text. The manual transcription screen, offered only for empty text, never opens. Text the student types is saved as `local_pdf_text_or_ocr` and its claims as `document_extracted`, not `user_declared`. This breaks an existing provenance promise.
- **Fix:** treat low-confidence text without real words as empty, and record a full rewrite as the student's own. Do not loosen the test. Correct the PASS claim in the Mission 38 docs.

### D-02 Reprocessing a photo duplicates its text (PR #198)
- **Where:** `src/documents.js:521-526`; `replacePageText` in `src/document-intelligence.js:378`.
- **Evidence:** `node ui-reprocess.mjs image`: 281 characters became 562, with two GPA lines. After saving, the two readings disagreed: `discrepancy_requires_review`, no claims.
- **Cause:** photos have no page provenance, so the old text is taken as empty and the new text is inserted at position 0.
- **Fix:** give photos a one-page provenance, and refuse to insert when the old text is empty but the box is not. The current browser test uses a fake extractor and PDFs only.

### D-03 Long scans lose all finished pages, and crash sooner (PR #198)
- **Where:** `src/document-extraction.js:13`, `readPdf`.
- **Evidence:** `node pages.mjs combined 50 25 0` failed at 302.9 s on page 45 with no text; baseline finished in 111.4 s. With 700 MB allowed, 19 pages crashed the tab; baseline finished with 500 MB.
- **Note:** discarding partial work predates the PR. The PR's threefold slowdown makes it reachable.
- **Fix:** return finished pages as a labelled partial result; reduce memory for long scans.

### D-04 Larger models break photo reading on slow links, without a gain (PR #198)
- **Where:** `scripts/prepare-ocr-assets.mjs:26-34`; 60 s limit in `src/document-extraction.js:13`.
- **Evidence:** `node slow-net.mjs 1500 jpg`: baseline works in 39.6 s, PR fails. The model comparison gave the same scores on all 11 fixtures.
- **Fix:** return to `4.0.0_best_int`, and keep the download outside the reading limit.

## P2: fix before beta students use it

| ID | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- |
| D-05 | The tolerant parser offers values that are not the student's: GPA marked "minimum required", "projected", "not final", "class average" or "(out of 100: 62)"; values under "Admission requirements"; a father's or supervisor's degree. It misses negation on the next line ("Status: NOT COMPLETED"). `05 / 5` becomes 5/5. The tolerant forms are flagged uncertain and need acceptance. | `parser-adversarial.mjs`: 20 of 49 cases fail, baseline 8. The PR also fixes 2 conflict cases the baseline missed. | Refuse a GPA line with an unexpected trailing qualifier; check the heading above and the line below |
| D-06 | High mode misread a legible GPA 3.93 as 3.83; page "ok" at 89%, not flagged uncertain. PDF claims do show a general OCR warning. | `heldout.mjs`, `ui-warn-a11y.mjs warn` | Treat every OCR number as needing comparison; flag it when two attempts disagree |
| D-07 | Dropped lines are not reported. Dari pages missing their first line and shadowed pages missing their end were marked "ok". | `evidence/ocr/heldout-standard.log` | Compare detected ink area with recognised lines |
| D-08 | After an edit and one reprocess, reprocessing a third, untouched page is refused as "This page was edited". The edit itself is kept. `src/documents.js:538-539` | `ui-reprocess.mjs edited` | Track the original text per page |
| D-09 | Reprocessing cannot be cancelled and shows no progress. `src/documents.js:516` | `ui-reprocess.mjs image` | Pass the abort signal and show the cancel button |
| D-10 | Keyboard focus drops to the page body each time a page tab is chosen, because the tabs are rebuilt. `src/documents.js:466-475` | `evidence/browser/en.txt`, `fa.txt`, `ps.txt` | Update tabs in place or restore focus |
| D-11 | The uncertainty flag is lost once a claim is accepted. `engine/profile-staging.js:19-40` | `eligibility-safety.mjs` | Keep the flag on the stored fact and show it beside results |
| D-12 | Returning browsers keep the old OCR model indefinitely. | `stale-model.mjs` | Put a version in the language path; delete the old key |
| D-13 | Per-address limits are off by default (PR #197, documented). | `proxy-adversarial.mjs` | Measure the hosted chain, then set the mode |
| D-14 | The application does not enforce origin isolation (PR #197). | `proxy-adversarial.mjs` | Restrict at the network, or refuse requests without the secret |

## P3: improvements and documented limits

| ID | Finding |
| --- | --- |
| D-15 | Page tabs hide the confidence and warning sign from their accessible name (axe `label-content-name-mismatch`, WCAG 2.5.3 level A). The original page is not visible while claims are decided, and at phone width the preview is about 290 px wide with no enlarge control. |
| D-16 | A 17.6 KB, 12,000 x 12,000 image allocates about 550 MB before refusal. Predates the PR. Read the size from the file header first. |
| D-17 | Ingress mode trusts the first forwarded address when the explicit header is missing. |
| D-18 | IPv6 limits apply per address, not per /64. |
| D-19 | Shared addresses share one limit. |
| D-20 | CSP names the production API host in every environment. |
| D-21 | Benchmark and labelling issues: reversed student IDs in the Dari and Pashto references; a re-run can keep the old `generatedAt`; normalized Dari values are not flagged uncertain although the docs say so; inconsistent IELTS or TOEFL totals are not flagged at review, though eligibility correctly returns `unknown`. |

D-15 is a level A mismatch, but the visible page number is still in the name, so it is graded P3.
