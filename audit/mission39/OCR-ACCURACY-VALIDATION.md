# OCR accuracy validation (Mission 38)

## Conclusion

The improvement is real for blurred, low-resolution and shadowed pages and for pages with a broken text layer. It is much smaller than the published headline on documents the benchmark had not seen, and it is not caused by the larger models.

## 1. Published benchmark, run again

Same harness, 33 runs. CER is the character error rate; lower is better.

| | Published | This audit | This audit without `en_poor_text_layer` |
| --- | --- | --- | --- |
| Baseline mean CER | 12.72% | 12.32% | **4.11%** |
| Standard mean CER | 1.12% | 1.18% | **1.30%** |
| High mean CER | not compared | 1.22% | 1.34% |
| Numeric fields: baseline, standard | 64/81, 78/81 | 69/81, 78/81 | |
| Claims, standard | 26/27 | 25/27 | |

One built fixture, a readable scan carrying a deliberately broken text layer, supplies about 70% of the baseline error. The case is legitimate, but the "about 91%" reduction should be quoted together with the 68% reduction that remains without it.

**Bias checks**

| Question | Finding |
| --- | --- |
| Different normalization per version? | No. The same scorer is used for all variants. |
| Relaxed assertions? | None found in the benchmark. The baseline's claims are scored with the new parser, which the docs disclose. |
| Biased fixtures? | Partly. Pages are clean canvas drawings in fonts the product ships. "Low resolution" is small text on a normal-size page. Numeric fields count if they appear anywhere in the text, not beside their label. |
| Claimed test pass? | `VERIFICATION-RESULTS.md` reports the Mission 25 suite as PASS. It fails on both GitHub runs and here (D-01). |

## 2. The "remaining incorrect numeric fields"

Published as three. Two are errors in the fixtures, not in the OCR:

- **Dari and Pashto student IDs.** The reference says `1405-0077`, but the page itself shows `0077-1405`, because right-to-left layout swaps the two groups. The OCR read what is printed. See `evidence/ocr/published-pashto-fixture.jpg`.
- **Low-resolution page, real error.** The TOEFL overall score `90` was read as `=280`. The parser refused it, so no claim was made.
- **High mode, real errors.** Pashto `3.40` was read as `3.,40`, and a listening score lost its separator. Neither became a claim.

## 3. Twenty-four unseen pages

Other fonts (Liberation, Carlito, Caladea, DejaVu, FreeSerif), wording and random values, at real low resolution, with fax threshold, phone shadow with tilt, and heavy JPEG compression. A value counts only on its own labelled line. Script: `scripts/heldout.mjs`.

| Group (3 pages each) | Baseline CER, fields | Standard CER, fields | High CER, fields |
| --- | --- | --- | --- |
| Clean serif, 200 DPI | 0.1%, 26/27 | 0.1%, 26/27 | 0.5%, 24/27 |
| Carlito, 100 DPI | 0.0%, 27/27 | 0.0%, 27/27 | 0.0%, 27/27 |
| Small monospaced text | 3.1%, 16/27 | 1.2%, 18/27 | 1.1%, 19/27 |
| Phone shadow and tilt | 36.2%, 10/27 | **20.2%, 20/27** | 24.8%, 18/27 |
| Fax, black and white | 0.2%, 25/27 | 0.6%, 24/27 | 0.6%, 22/27 |
| Heavy JPEG | 0.0%, 27/27 | 0.2%, 27/27 | 0.2%, 27/27 |
| Dari | 2.5%, 5/6 | **18.8%**, 5/6 | 1.8%, 5/6 |
| Pashto | 6.1%, 4/6 | 4.8%, 4/6 | 1.0%, 5/6 |
| **All** | **6.0%, 140/174** | **5.8%, 151/174** | **3.7%, 147/174** |
| Claims right / missing / **wrong** | 45 / 20 / **1** | 50 / 16 / **0** | 50 / 14 / **2** |

This is a small sample. It shows direction and failure types, not a population accuracy.

- **Silent omissions (D-07).** Standard mode dropped the first line of two Dari pages and the end of shadowed pages, yet marked them "ok" at 88 to 92% confidence. Confidence describes the text found, not the text missed.
- **High accuracy is not always more accurate (D-06).** It produced two wrong GPAs on fax pages: 2.89 read as 2.85, and 3.93 read as 3.83. The second page is easily readable and was marked "ok" at 89%. The original is `evidence/ocr/heldout-fax-gpa-3.93.jpg`.
- Standard mode sometimes reads `=` as `==`, which loses a correct IELTS claim.

## 4. The model change adds size, not accuracy

| English data | Old `4.0.0_best_int` | New `4.0.0` |
| --- | --- | --- |
| Download | 2,952,873 bytes | 10,923,060 bytes |
| Unpacked | 5.2 MB | 23.5 MB |
| LSTM network | 1,487,596 bytes | 1,487,588 bytes, 99% of bytes identical |
| LSTM word lists and character sets | same | same |

The extra size is data for Tesseract's older engine, which the shipped LSTM-only core does not use. On all 11 published fixtures the Mission 38 pipeline gave the **same** CER, word error rate, numeric fields and claims with either set. The published note of a Pashto gain (5.15% to 3.86%) was not reproduced: both gave 4.29%. The gains come from the new image pipeline.

## 5. Can an uncertain value cause a false eligibility result?

| Test | Result |
| --- | --- |
| Before the student decides | Always `unknown` |
| Review without a valid explicit decision | Refused (400) |
| Rejected claim | Nothing stored |
| Conflicting GPA values | Nothing offered; discrepancy shown |
| Dates in the document | Never become claims |
| IELTS overall 9.0 with bands of 6.0, accepted | `unknown`, inconsistent scores |
| GPA 3.30 misread as 3.80, **accepted by the student** | GPA rule reports `met` |
| "GPA: 3.80/4.0 (minimum required)", **accepted** | GPA rule reports `met` |

The safeguard is the student's explicit review, and `requiresHumanReview` stays true. It is weakened because a clean-looking misread has no uncertainty flag, the original page is no longer visible when claims are decided, and the flag is dropped after acceptance (D-06, D-11).
