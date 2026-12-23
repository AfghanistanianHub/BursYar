# Mission 29 Reconciliation — Attached Audit vs. Current Source

The Mission 29 Google AI Studio audit was supplied as an attachment to Mission 31. It audited snapshot `691bc002e412ad19a5eba8ce337f627cccdd4911` (117 files) and listed 287 registered pending entries, 112 proposed revisions, 175 preservation recommendations and 34 unregistered findings, with a JSON patch manifest truncated inside its last records.

## How each part was reconciled

| Audit part | Count | Reconciliation against the Mission 27 + Mission 31 source |
| --- | ---: | --- |
| Registered entries | 287 | Each row compared with the current dictionary and the registry: text still shipped → kept as a review row; text Mission 31 already repaired (`showLabel`, `planTaskMarkDone`, `planTaskMarkOpen`, erasure date, Pashto numerals) → Mission 31 value retained; remaining accepted revisions applied (see below); every row stays `PENDING` |
| Proposed revisions | 112 | Accepted where the current source confirmed the defect and the change did not conflict with a Mission 31 repair or the owner's terminology decision. Applied fixes are recorded with before/after text in `docs/mission29/MISSION29-PATCH-MANIFEST.json` and mirrored as `M31-P05`–`M31-P11` in `review-notes.json`. Proposals that rewrite a settled terminology choice (see `TERMINOLOGY-REGISTER.md` §3) were kept as reviewer decisions, not substituted globally |
| Preservation recommendations | 175 | All preserved; no row edited. Each remains `PENDING_HUMAN_REVIEW` |
| Unregistered findings | 34 | Semantic, grammar, spelling and accessibility-label defects confirmed and repaired or listed: `U01`–`U05`, `U10`–`U13`, `U19` etc. are reflected in the applied fixes or already-shipped corrections; `U06`–`U09` and other gender items in `academic-profile.js` are recorded as remaining reviewer items rather than applied blindly in this pass |
| Truncated patch manifest | — | Reconstructed in `docs/mission29/MISSION29-PATCH-MANIFEST.json` from the complete comparison table, with the applied patches carrying exact before/after text |

## Owner terminology decision applied

- **Persian/Dari: دانشگاه** — `پوهنتون` must not appear in `fa`.
- **Pashto: پوهنتون** — `دانشگاه` must not appear in `ps` (outside the bilingual issuer matcher in `src/document-public-evidence.js`).
- Kabul University: دانشگاه کابل / کابل پوهنتون.
- Mission 29 rows that proposed `پوهنتون` for Persian are **adjusted**: Persian keeps `دانشگاه` (for example `radboud-2027` keeps `شهریهٔ … دانشگاه می‌گوید …` and, with the accepted فیس تحصیلی wording, becomes `فیس تحصیلی ۲٬۷۷۱ یورو موقت است: دانشگاه می‌گوید این مبلغ هنوز باید تأیید شود.`).
- Pinned by `tests/mission31-localization.test.js` and `tests/mission27-regressions.test.js`.

## Registry after reconciliation

- Pending rows: **314** (287 baseline + 17 registered by Mission 31 for Mission 27 copy + 10 registered in this pass: `referenceHint`, `verifiedLocked`, `planTaskMarkDone`, `planTaskMarkOpen`, `createdEmailFailed`, `signedIn`, `verifySendFailed`, `timeout`, `hostNote`, `retryAction`).
- Approved rows: **0**.
- Every row stays `PENDING`; no human reviewer has signed any row.

## What remains open

1. Fluent Dari and Pashto review of all 314 rows, including every string applied in this pass.
2. Mission 29 proposals that change a settled terminology choice: dashboard (داشبورد / پیشخوان / کاري پاڼه), link (پیوند / لینک), email address (ایمیل / آدرس ایمیل), step (گام / قدم), GPA words, country spellings — held for the owner/reviewer, not substituted.
3. The hardcoded English screen-reader label in `src/hero-instrument.js` (line 25) is still English in all locales and logged as an unregistered accessibility finding, not silently rewritten.
4. Remaining unregistered copy in files outside the original registry is listed in `review-notes.json` and is not claimed as registered.
5. The erasure-confirmation flow is now checked at 320 px in EN, FA and PS by `verification/mission31-erasure-320-browser.mjs` (`npm run test:mission31-browser`, wired into the browser job). Manual screen-reader testing is still not performed and is not claimed.
