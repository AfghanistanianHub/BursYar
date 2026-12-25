# Mobile performance report

## Method and limits

A production build of each version ran in Chromium at phone width with the real PDF reader and OCR. Processor and memory limits were applied with Linux control groups. "25%" is a quarter of one server core, a rough stand-in for a low-cost phone, **not** a measurement on one. Pages are made-up 200 DPI scans. Runs were made once, some at the same time, so treat differences under about 15% as noise. Script: `scripts/pages.mjs`.

## Scanned PDFs, standard mode

| Pages | Processor | Baseline time, peak tab memory | Combined time, peak tab memory |
| --- | --- | --- | --- |
| 5 | one core | 3.7 s, 365 MB | 8.7 s, 737 MB |
| 19 | one core | 9.1 s, 629 MB | 32.1 s, 1,005 MB |
| 50 | one core | 25.9 s, 880 MB | 78.0 s, 1,253 MB |
| 19 | 25% | 49.0 s, 602 MB | 136.7 s, 922 MB |
| 50 | 25% | 111.4 s, 775 MB | **failed at 302.9 s, page 45 of 50, no text kept** |

The published figures (50 pages: 14.8 s and 771 MiB, now 53.7 s and 1,109 MiB) show the same ratio.

## Memory pressure, 19 pages, one core

| Added memory allowed for the tab | Baseline | Combined |
| --- | --- | --- |
| 700 MB | finished, 12.6 s | **tab crashed at page 11** |
| 500 MB | finished, 12.9 s | **tab crashed at page 3** |

The limit counts memory taken after it was applied, so use these rows to compare the versions, not as a device requirement.

## Slow networks, first photo, empty cache

| Link | Baseline | Combined |
| --- | --- | --- |
| 1 Mbit/s | worked, 57.8 s | **failed at 60 s** |
| 1.5 Mbit/s | worked, 39.6 s | **failed at 60 s** |
| 3 Mbit/s | worked, 20.6 s | worked, 42.3 s |

The 60-second photo limit includes downloading the OCR files: 7.0 MB before, about 15 MB now. The test server sent the engine file uncompressed. Real hosting may compress it, which would move the thresholds. The English model alone (10.9 MB, already compressed) needs about 1.5 Mbit/s for the full minute. While waiting, the student sees "Reading scan page 1 of 1", not that a download is running.

## Text-only PDF, 50 pages

0.5 s and 201 MB before; 1.7 s and 224 MB now, because each page gets a preview. Acceptable.

## Cancel, release and recovery

| Check | Result |
| --- | --- |
| Cancel during a five-page scan, three times | Stopped in about 0.4 s; "Nothing was saved"; no preview; no worker left after 1.5 s |
| Extraction after three cancels | Works; no worker left |
| Memory 3 s after a finished run | 19 pages: 548 MB (baseline 563). 50 pages: 756 MB (baseline 758). No added leak seen |
| Tab killed at page 5+ of 19, then reopened | Saved documents intact, new extraction works, **all finished pages lost** |
| Time limit reached | Clear message, **all finished pages lost** (D-03) |
| Cancel during page reprocessing | **Not possible**: no cancel button or progress, up to 10 minutes for a PDF page (D-09) |

Choosing pages before extraction gives a labelled partial result and remains the safe workaround for long scans.

## Recommendations

1. Keep finished pages when the limit is reached, and label the result partial with the missing pages listed.
2. Return to the smaller models, and count the download separately from the reading time.
3. Lower the resolution or suggest page groups for long scans, and keep previews only for pages being viewed.
4. Test on at least one low-cost Android phone and one iPhone before beta.
