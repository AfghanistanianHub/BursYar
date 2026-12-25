# Benchmarks

| Label | Version | Commit |
| --- | --- | --- |
| Before | Base before Mission 38 | `4bfdd76` |
| #198 | PR #198 | `e8376a0` |
| #200 | PR #200 before this mission | `2af0a85` |
| Now | This mission | `da1ad32` |

All documents are made up. Chromium 159 (headless) on a 4-core cloud server,
Node 24, production build and security headers. Raw output is in
[evidence/](evidence/).

## Accuracy: fresh set

24 scans with fonts, layouts and faults used by no earlier test: shadows, blur,
low density, small print, Dari and Pashto. The set was made after the changes
and nothing was tuned on it. 174 labelled fields. "Wrong" is an academic value
offered to the student that differs from the page.

| Version, mode | Characters wrong | Words wrong | Fields right | Wrong values | Imperfect pages not marked | Time per page |
| --- | --- | --- | --- | --- | --- | --- |
| Before | 7.65% | 13.78% | 133 | 0 | not available | 1.0 s |
| #198 standard | 7.69% | 13.25% | 152 | 1 | 6 | 2.3 s |
| #198 high | 9.88% | 11.90% | 143 | 0 | 5 | 4.6 s |
| #200 standard | 6.78% | 9.03% | 151 | 0 | 6 | 1.6 s |
| #200 high | 8.37% | 11.65% | 142 | 0 | 5 | 4.5 s |
| **Now, standard** | **0.59%** | **1.86%** | **164** | **1** | **0** | **1.3 s** |
| **Now, high** | **0.56%** | **1.63%** | **166** | **0** | **0** | **2.2 s** |
| Now, less memory | 0.27% | 1.31% | 169 | 0 | 1 | 1.1 s |

- The accuracy figures for "Now" were identical when repeated on the final commit.
- The wrong value in standard mode is a GPA of 3.16 read as 3.6. The page and
  the line were marked for checking, and values read from a picture always carry
  a warning.
- Much of the gain comes from shadowed photos and one small serif font. The set
  is small and artificial. Expect lower accuracy on real, damaged documents.
- "Less memory" scored best here. With 24 scans that may be chance, so the
  default was not changed.

## Accuracy: earlier sets

| Set | Before this mission | Now |
| --- | --- | --- |
| Mission 38 benchmark, numeric fields | 78 of 81 | 78 of 81 in both modes |
| Audit's set, standard | 1.60% characters, 160 of 174 fields | 0.57%, 168 of 174, 0 wrong |
| Audit's set, high | 4.22% characters, 153 of 174, 2 wrong | 0.57%, 168 of 174, 1 wrong (marked) |

The audit's set was used while making the changes, so its result is optimistic.

## High accuracy: what density it uses

A page is first read at the scan's own density (200 to 300 DPI). It is read again
at up to 400 DPI only if the first reading is doubtful **and** the scan holds
more detail than was used. A 100 DPI scan stops at 200 DPI. 19 pages took 35.7 s
and 522 MB, against 76.4 s and 1,076 MB in PR #200.

## Memory

See [LOW-MEMORY.md](LOW-MEMORY.md).

## First and second reading on slow connections

Seconds until the text appears. "Second" is a second reading after reloading the
page.

| Speed, file | Before | #198 | #200 | Now |
| --- | --- | --- | --- | --- |
| 5 Mbit/s, photo | 13.6, second 8.3 | 27.0, second 8.0 | 13.9, second 8.5 | 13.5, second 8.1 |
| 5 Mbit/s, PDF | 16.4, second 10.3 | 29.6, second 11.3 | 17.1, second 11.3 | 16.9, second 11.0 |
| 1.5 Mbit/s, photo | 39.6, second 24.1 | failed at 60 | 39.8, second 24.0 | 39.8, second 23.7 |
| 1.5 Mbit/s, PDF | 47.2, second 31.2 | 91.3, second 31.9 | 48.2, second 32.4 | 47.7, second 31.4 |
| 0.6 Mbit/s, photo | failed at 60 | failed at 60 | 95.4, second 55.3 | 95.4, second 55.2 |
| 0.6 Mbit/s, PDF | 113.6, second 73.7 | 221.4, second 74.9 | 113.9, second 74.3 | 113.9, second 74.0 |

The first photo downloads 7.0 MB. The language model (3 MB) is stored by the app
and was not downloaded again. The test server sends no cache information for the
other files, so it sent them again (4.1 MB). A normal host lets the browser
confirm its copy instead, so the second reading should be faster there. That was
not measured.

## Recovery

| Event | Result |
| --- | --- |
| Tab killed at page 5 of 19, then reloaded (EN, FA, PS) | The app explains what happened, selects "Use less memory" and offers typing. The text read so far is lost |
| Reader fails, hangs or cannot be downloaded | Finished pages stay; the matching message and choices appear |
| Student stops the reading | Finished pages stay and unread pages are listed |
| Damaged, disguised or hostile files (12 kinds) | Refused, or read without running anything. No outside request |

## Repeating the measurements

The scripts are in [evidence/scripts/](evidence/scripts/). They build on the
Mission 39 audit scripts (`audit/mission39/scripts/` on branch
`claude/project-thread-dn1mqc`), which also draw the test pages. Paths at the top
of each script must be adapted. Memory limits need Linux with control groups and
root. Accuracy: `SEED=40251207 node heldout2.mjs <checkout> <mode> <label> <out.json>`.
