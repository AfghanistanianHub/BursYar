# Reading long scans in little memory

## Why the tab crashed

| Cause | Evidence | Fix |
| --- | --- | --- |
| PDF.js decoded scans through the browser's `ImageDecoder`. Each decoded page (about 14 MB) then stayed in the browser's image cache until the tab closed. | Memory rose with every page: 698 MB for 19 pages, 1,005 MB for 50 | `isImageDecoderSupported: false`, so PDF.js decodes into memory that is released with the page |
| Up to eight full-page copies existed at once during clean-up of the image | Peak on a single page | One page at a time, pixels handled in bands, the PDF page released before reading starts |
| The reader received large images and produced layouts nobody used, and its memory never shrinks | Its memory reached 113 MB; now about 28 MB | Smaller grey input and only the output that is used |
| High accuracy drew every page at 360 to 400 DPI | 1,076 MB for 19 pages | Read normally first, then re-read larger only if that page is doubtful |

PDF.js already turns that decoder off in browsers that define `window.chrome`,
which includes desktop Chrome. So the first cause may be weaker on students'
phones than in these tests. The other three do not depend on it.

## What happens now

1. One page is drawn, read and released before the next.
2. If a page fails, it is tried once more with a new reader and less memory.
   If the reader is silent for 120 seconds, it counts as failed.
3. When reading stops for any reason, or the student stops it, finished pages
   stay on screen and the unread pages are listed. Nothing is saved until the
   student saves it.
4. The student can choose "Use less memory". It is chosen for them on a device
   that reports 2 GB or less, and after a reading that the browser killed. Not
   every browser reports its memory; Safari does not.
5. If the device still cannot finish, the app offers less memory, a few pages at
   a time, or typing the text.

## Results

19- and 50-page made-up scans, tab limited with a Linux control group. "Peak" is
the tab's highest resident memory. It includes about 100 MB of shared browser
code that the limit does not count, so it can be higher than the limit.

| Pages, mode, limit | Before Mission 38 | PR #198 | PR #200 before | Now |
| --- | --- | --- | --- | --- |
| 19, standard, none | 6.7 s, 631 MB | 21.6 s, 931 MB | 14.2 s, 698 MB | 13.0 s, 509 MB |
| 19, standard, 700 MB | 7.3 s | crash, page 9 | 14.8 s | 13.4 s |
| 19, standard, 600 MB | 7.1 s | crash, page 4 | crash, page 17 | 12.7 s |
| 19, standard, 500 MB | 6.7 s | crash, page 4 | crash, page 13 | **12.9 s** |
| 50, standard, none | 18.6 s, 828 MB | 61.3 s, 1,232 MB | 40.9 s, 1,005 MB | 36.7 s, 538 MB |
| 50, standard, 700 MB | 18.7 s | crash, page 9 | crash, page 24 | 36.1 s |
| 50, standard, 600 MB | crash, page 21 | crash, page 4 | crash, page 17 | 33.6 s |
| 50, standard, 500 MB | crash, page 16 | crash, page 1 | crash, page 9 | **37.6 s** |
| 19, high, 500 MB | no such mode | not run | crash, page 1 | 38.9 s |
| 50, high, 500 MB | no such mode | not run | crash, page 2 | 85.0 s |
| 19, standard, 500 MB, half a core | 16.4 s | not run | crash, page 13 | 29.8 s |
| 19, standard, 500 MB, quarter core | 34.0 s | not run | crash, page 15 | 66.1 s |

Below the requested limits, the new version also finished 19 and 50 pages at
400 MB. With "Use less memory" at 350 MB it finished 19 pages and crashed at 50.
One page finished in every version at every limit. Five pages did too, except
PR #198 at 500 MB, which crashed on page 3. All runs are in the
[full table](evidence/memory-matrix.txt); the current version was then repeated
three times on the final commit ([repeats](evidence/memory-repeat.txt)).

"Use less memory" lowers the peak only a little on ordinary scans (about 450
against 485 MB for 19 pages), because standard mode is already bounded. It helps
most with phone photos: 287 against 374 MB for a 12-megapixel photo.
