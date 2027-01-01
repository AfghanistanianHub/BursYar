# Defect closure validation

"Before" is the original Mission 38 commit `e8376a0`. "Now" is the combined tree `807e05f`. "Own probe" was run for this audit; "suite" means the project's own test was rerun here. All documents were invented.

## Mission 39 findings

| ID | Before | Now | Result |
| --- | --- | --- | --- |
| D-01 unreadable scans | `test:mission25-pdf` fails 5 checks | Passes; two noise photos open an empty typing box | **Closed** |
| D-02 photo reprocessing duplicates text | 1 GPA line became 2 | Still 1 after two reprocesses | **Closed** |
| D-03 long scans | 19 pages at 700 MB: tab crashed on page 9 | 19 pages at 700 MB: 19 read, peak 462 MB. 50 pages at 500 MB: 50 read in 50 s | **Partly closed**: see M42-03 |
| D-04 slow connections | 1.5 Mbit/s: failed at 60 s | Read in 40 s, 7.0 MB downloaded | **Closed** |
| D-05 values that are not the student's | 20 of 49 cases fail | 3 of 49, each an accepted difference (below) | **Closed** |
| D-06 wrong digit, high confidence | Reported by Mission 39; not seen in this audit's set | No wrong value in 48 new scans; picture-read values carry a warning, except after the edit in M42-01 | **Reduced**. OCR can never exclude it |
| D-07 dropped lines | 5 of 24 pages had errors but were marked "ok" | 1 of 48 | **Closed**, with a limit: one missing word is not detected |
| D-08 third page after an edit | Not rerun | Suite passes | **Closed** |
| D-09 stop reprocessing | Not rerun | Suite passes | **Closed** |
| D-10 keyboard focus | Not rerun | Suite passes | **Closed** |
| D-11 check mark lost on acceptance | Lost for all three values | Kept for unedited PDFs and for photos. **Lost for an edited scanned PDF** | **Partly closed**: see M42-01 |
| D-12 old reading model kept | Not rerun | Suite passes | **Closed** |
| D-13 address limits off by default | — | 700 bad tokens, no address limit | **Open**, by design until measured |
| D-14 direct server access not refused | — | A request without the secret is served | **Open** |
| D-15 page-tab names | — | The confidence and warning are now in the name; the preview size was not checked | **Open**, reduced |
| D-16 huge image uses memory before refusal | — | 12,000 × 12,000: 170 MB rose to 754 MB, then refused | **Open** |
| D-17 ingress mode trusts first address | — | Reproduced | **Open**; harmless while the mode is off |
| D-18 IPv6 counted per address | — | 500 addresses in one /64 gave 500 counters | **Open** |
| D-19 shared addresses share a limit | — | Reproduced | **Open**, documented limit |
| D-20 production address in every CSP | — | Still in `vercel.json` | **Open** |
| D-21 benchmark labels | — | Not rechecked | Not assessed |

The three remaining D-05 cases: a Persian-digit GPA that converts exactly is not marked, and two conflicting-value cases are offered but marked for checking. Mission 40 documents all three.

## Reading accuracy

Fresh random values, two sets of 24 made-up pages, 66 values expected in each set. Standard mode.

| | Before, set A | Now, set A | Now, set B |
| --- | --- | --- | --- |
| Characters wrong (average) | 8.0% | 0.6% | 0.6% |
| Values right | 53 | 58 | 58 |
| Values left empty | 13 | 8 | 8 |
| **Values wrong** | 0 | **0** | **0** |
| Pages with a wrong or missing field but marked "ok" | 5 | 1 | 0 |

The one unmarked page is Dari: the GPA in Persian digits was unreadable, so no GPA was offered. The set uses the Mission 40 page generator with new random seeds, so it is not fully independent of the project. Clean generated pages are also easier than real scans.

## Eligibility

Checked with `eligibility-safety.mjs` on the combined tree.

| Check | Result |
| --- | --- |
| Values used before the student decides | None |
| Invalid decision | Refused (400) |
| Missing or inconsistent evidence | `unknown`, never "met" |
| Conflicting GPAs in one document | Flagged as a discrepancy, no values offered |
| "Minimum required" GPA | Not offered |
| Accepted but uncertain value | Can meet its own rule; the overall result stays `unknown` and needs human review |

M42-01 matters here: the uncertain mark is the only sign that such a value came from a picture.

## Damaged and unusual files

| File | Result |
| --- | --- |
| JPEG cut in half, HEIC renamed to .jpg | Refused clearly |
| JPEG with extra bytes at the end | **Wrongly refused** (M42-02) |
| PNG with a damaged body | Refused, misleading message (M42-05) |
| PDF whose third page image is damaged | Two pages kept; page 3 marked ⚠ and reported as blank |
| PDF with an oversized third page | **All pages lost** (M42-03) |
| Long PDF over 48 KB of text | **All pages lost** (M42-03); the message suggests fewer pages |
