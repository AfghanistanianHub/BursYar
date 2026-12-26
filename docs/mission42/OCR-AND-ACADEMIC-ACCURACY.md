# Scanning and academic accuracy

**All numbers below come from invented, computer-drawn documents. They do not predict accuracy on real Afghan certificates, stamps, handwriting or phone photos.** No real document was used.

## Accuracy

A fresh set was generated for this audit: new random values, and six faults no earlier mission used (3-degree tilt, heavy blur, black-and-white fax, strong compression, shadow with tilt, tiny print).

| Run | Pages | Character errors | Fields right | Values extracted right | Missing | Wrong |
| --- | --- | --- | --- | --- | --- | --- |
| Known faults, standard | 24 | 0.50% | 167 of 174 | 59 | 7 | 0 |
| Known faults, high accuracy | 24 | 0.42% | 167 of 174 | 59 | 7 | 0 |
| Known faults, second value set | 24 | 0.60% | 166 of 174 | 59 | 7 | 0 |
| New faults, standard | 24 | 0.63% | 170 of 174 | 62 | 4 | 0 |
| New faults, high accuracy | 24 | 0.78% | 170 of 174 | 62 | 4 | 0 |

No wrong value was extracted in these 120 page readings. Mission 40's own set had 1 wrong value, so wrong values are rare, not impossible. High accuracy was not clearly better, and it is slower.

The Mission 38 benchmark was repeated for standard and high accuracy (11 documents each). All ran. The blurry transcript still loses its TOEFL value. High accuracy missed one Pashto value that standard read. The old baseline comparison was not repeated.

**Review of the method.** The fixtures are clean fonts on flat pages with the exact labels the parser expects, and only 6 of 24 pages per run are Dari or Pashto. They measure regressions well. They must not be quoted as product accuracy.

## Documents and limits

| Case | Result |
| --- | --- |
| Selectable, scanned and mixed PDFs | Pass in the PDF suites and the benchmark |
| Password-protected and malformed PDFs | Clear, localized message, nothing saved |
| 19 pages, browser tab limited to 500 MB | 18 s, all 19 pages |
| 19 pages, high accuracy | 39 s, all 19 pages |
| 50 pages at 500 MB, and at 400 MB with "Use less memory" | 50 s and 46 s, all 50 pages each |
| 1.5 Mbit/s (PDF) and 5 Mbit/s (photo), first use | 47 s and 13 s |
| Tab killed while reading | Recovery message in all three languages, low-memory choice preselected, nothing saved |
| Cancel, kept pages, reading one page again, manual correction | Pass in the Mission 38, 39, 40 and 41 browser suites |

These are Linux limits, not phones. iPhone memory behaviour is unknown.

## Can a misreading cause a false result?

- **Before the student decides: no.** Nothing reaches the profile.
- **Impossible or conflicting scores: no.** They give `unknown`.
- **A plausible misreading the student accepts: yes, in principle.** For example 3.80 instead of 3.30. The result then shows no warning (M42-02). No scholarship open today has a rule that uses these values.
- **Read as official evidence: no.** Values stay `not_verified`.

## Weak points for students

M42-01 (reading language), M42-08 (damaged GPA line without a warning) and M42-09 (repeated values withheld) are in the [defect register](DEFECT-REGISTER.md).
