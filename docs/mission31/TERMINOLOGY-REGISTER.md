# Mission 31 — Terminology Register

Scope: the owner-approved terminology carried into the trilingual release candidate, with the counts that show where the shipped copy agrees and where it does not. Counts are taken over the **316 registered strings** in `docs/TRANSLATION-REVIEW.json` by `npm run localization:audit`; they are a map of the copy, not a verdict on it.

**Owner decision applied after the Mission 29 audit was reconciled:** Persian/Dari uses **دانشگاه** and Pashto uses **پوهنتون**. Mission 29 rows that proposed `پوهنتون` for Persian are adjusted to `دانشگاه`; the accepted corrections of this mission use the same rule. `tests/mission31-localization.test.js` and `tests/mission27-regressions.test.js` pin it in both directions.

Status of every row: **PENDING_HUMAN_REVIEW**. No row below is approved, and no AI pass in this branch claims native-speaker review.

## 1. Owner-mandated rule

The Persian/Dari interface stays natural Persian for Afghan readers. Persian words are not replaced with Pashto words to make the interface look more Afghan, and the two languages keep their own institution vocabulary.

| Concept | Persian/Dari | Pashto | Rule |
| --- | --- | --- | --- |
| University | **دانشگاه** | **پوهنتون** | Mandatory. `پوهنتون` must not appear in `fa`; `دانشگاه` must not appear in `ps` |
| Kabul University | **دانشگاه کابل** | **کابل پوهنتون** | Mandatory. Official institution names stay in their source language when quoted from a source |
| Scholarship | بورس تحصیلی / بورسیه | بورس | Review preference; the shipped compound is kept |
| Bachelor | لیسانس | لیسانس / لېسانس | Review preference; `کارشناسی` is the Iranian form |
| Master | ماستری | ماسټري | Review preference; `کارشناسی ارشد` is the Iranian form |
| Doctorate | دوکتورا | دوکتورا | Review preference |
| Dashboard | داشبورد | ډشبورډ | Review preference |
| GPA | اوسط نمرات (GPA) | اوسط نمره (GPA) | Review preference; `معدل` stays where the glossary already uses it |
| Tuition fee | فیس تحصیلی | د زده‌کړې فیس | Review preference; `شهریه` is the Iranian form |
| Transcript | ترانسکریپت نمرات | ترانسکریپټ | Review preference; `ریزنمرات` is the Iranian form |
| Email address | آدرس ایمیل | برېښنالیک | Review preference |
| Link | لینک | لینک | Review preference; Persian currently ships `پیوند` |
| Password | رمز عبور | پټنوم | Review preference |
| National ID | تذکره | تذکره | Review preference |

## 2. Verification of the mandatory rule

The mandatory pair is checked mechanically, not by eye:

- `tests/mission27-regressions.test.js` already asserted that the Mission 27 `fa` copy contains no `پوهنتون`.
- `tests/mission31-localization.test.js` asserts it for the whole of `translations`, `dashboardCopy` and `authCopy` in both directions (`پوهنتون` absent from `fa`, `دانشگاه` absent from `ps`), so a new string cannot reintroduce the substitution.
- The generator counts both terms in every registered row and writes the totals into `TRANSLATION-RECONCILIATION.json` (`terminology`).

A manual pass over the source found no Persian string using `پوهنتون` and no Pashto string using `دانشگاه` outside the deliberate bilingual matcher in `src/document-public-evidence.js`, which must recognise both spellings because it reads issuer labels from documents in either language. That matcher is a parser, not interface copy, and is excluded from the rule.

## 3. Where the shipped copy differs from the preference

These are recorded, not changed. Each would be a copy rewrite across dozens of strings, and each needs a fluent reviewer to decide the Afghan form rather than an automated substitution.

| Concept | Language | Shipped | Preference | Why it is not changed here |
| --- | --- | --- | --- | --- |
| Dashboard | fa | `پیشخوان` and `داشبورد` both appear | داشبورد | Both are understandable; the split is a style decision across dashboard, plan and source-plan strings |
| Dashboard | ps | `کاري پاڼه` (navigation) and `ډشبورډ` (access notices) | ډشبورډ | The nav label is a deliberate, terse mobile label; changing it changes the approved layout wording |
| Email address | fa | `ایمیل` / `نشانی ایمیل` | آدرس ایمیل | `نشانی ایمیل` already reads naturally in the verification copy; a global swap would touch 20+ rows |
| Link | fa | `پیوند` | لینک | `پیوند` is correct Persian and used consistently; the owner preference is a register choice |
| GPA | fa, ps | `معدل (GPA)` / `اوسط نمره (GPA)` in the mapping form; `اوسط نمرات` elsewhere | اوسط نمرات (GPA) | The glossary pins `معدل (GPA)`; reconciling the two is a reviewer decision |
| Step | fa | `گام` and `قدم` both appear | one form | Both are standard; the split follows the surface, not a mistake |
| Document / evidence | fa | `سند`, `مدرک`, `شواهد` | سند = document, شواهد = evidence | The three are used with different meanings on different screens; a blanket rule would mistranslate some |
| Associate degree | fa | not shipped | needs a native decision | The Afghan equivalent of "associate degree" is unresolved and is not invented |
| Not complete | ps | `نابشپړ` | possibly `بشپړ نه دی` | Understandable; the reviewer may prefer the analytic form |

## 4. Terms whose meaning must not drift

These are not style choices. A translation that blurs them changes what the product claims, so they are listed for the reviewer with the distinction each one carries (see `LOCALIZATION-INTEGRATION.md` §4 and the Mission 27 data-integrity report).

| English | Persian/Dari in use | Pashto in use | Distinction that must survive |
| --- | --- | --- | --- |
| Unknown | نامشخص | نامعلوم | Not assessed. Never "not met" |
| Not met | برآورده نشده | نه دی پوره | The evidence contradicts the requirement |
| Email verification | تأیید ایمیل | برېښنالیک تایید | Proves the address, not pilot membership |
| Pilot enrolment | ثبت در برنامهٔ آزمایشی | په ازمېښتي پروګرام کې ثبت | The gate for private tools |
| Extracted information | اطلاعات استخراج‌شده | راایستل شوي معلومات | What OCR or a parser read |
| Verified evidence | شواهد تأییدشده | تایید شوي شواهد | What an issuer or the student confirmed |
| Eligibility assessment | ارزیابی شرایط | د وړتوب ارزونه | Advice from reviewed rules |
| Admission decision | تصمیم پذیرش | د منلو پرېکړه | The institution's decision |
| Missing document | سند ناقص / ارائه‌نشده | سند نه دی ورکړل شوی | A file is absent |
| Missing information | اطلاعات ناقص | معلومات نیمګړي | A fact is unstated or unconfirmed |
| Available scholarship | بورسیهٔ در دسترس | شته بورس | A listing exists |
| Submitted application | درخواست ارسال‌شده | لېږل شوې غوښتنه | BursYar never submits; only the student's own record says so |
| Explicit consent | رضایت صریح | صریحه رضایت | A recorded choice |
| Automatic synchronization | همگام‌سازی خودکار | اوتومات همغږي | Device-to-account copying, never consent |
| Account erasure | حذف حساب | د حساب ړنګول | The server watermark, not a local clear |
| Restoring local records | بازگرداندن سوابق محلی | محلي سوابق بیرته راوړل | Only after an explicit keep |

## 5. How this register is maintained

`docs/mission31/review-notes.json` holds the term list; `scripts/mission31-localization-audit.mjs` recounts it against the registry on every run and writes the numbers into `TRANSLATION-RECONCILIATION.json`. Adding a term there is enough to make it part of the next audit — no prose edit is required for the counts to stay true.
