# Mission 42 — Translation review worksheet (OCR document language)

Status: **PENDING_HUMAN_REVIEW**. Reviewers: none. Approved rows: **0**.

Mission 42 adds 11 messages to `src/documents.js` for the OCR document-language
selector, detection label and uncertain-detection override. They are registered
in `docs/TRANSLATION-REVIEW.json` with `status: "PENDING"` and
`addedInMission42: true`. The registry now has **387** pending rows (371 before Mission 42, plus 11
Mission 42 messages and 5 Mission 42 remediation messages). No automated pass
approves a translation.

The Dari and Pashto text below is machine-assisted and **UNREVIEWED**. A fluent
Dari and Pashto reviewer must check meaning, grammar, terminology (Dari
دانشگاه, Pashto پوهنتون) and right-to-left punctuation before release. The
`{language}` placeholder must render correctly in both scripts.

| Source | Key | English | Dari (UNREVIEWED) | Pashto (UNREVIEWED) |
| --- | --- | --- | --- | --- |
| `src/documents.js` | `ocrLanguageAuto` | Detect automatically (English, Dari, Pashto) | تشخیص خودکار (انگلیسی، دری، پښتو) | اتوماتیک تشخیص (انګلیسي، دري، پښتو) |
| `src/documents.js` | `ocrLanguageMixed` | Mixed language (English + Dari + Pashto) | زبان ترکیبی (انگلیسی + دری + پښتو) | ګډه ژبه (انګلیسي + دري + پښتو) |
| `src/documents.js` | `languageNameEnglish` | English | انگلیسی | انګلیسي |
| `src/documents.js` | `languageNameDari` | Dari | دری | دري |
| `src/documents.js` | `languageNamePashto` | Pashto | پښتو | پښتو |
| `src/documents.js` | `languageDetected` | Detected document language: {language} | زبان تشخیص‌داده‌شدهٔ سند: {language} | د سند تشخیص شوې ژبه: {language} |
| `src/documents.js` | `languageDetectedUncertain` | Document language is uncertain: {language} | زبان سند نامطمئن است: {language} | د سند ژبه ناڅرګنده ده: {language} |
| `src/documents.js` | `languageUncertainNote` | The document language could not be confirmed. Check the extracted text or choose the document language and reprocess this page. | زبان سند تأیید نشد. متن استخراج‌شده را بررسی کنید یا زبان سند را انتخاب کنید و این صفحه را دوباره پردازش کنید. | د سند ژبه تایید نه شوه. ایستل شوی متن وګورئ یا د سند ژبه وټاکئ او دا پاڼه بیا پروسس کړئ. |
| `src/documents.js` | `languageOverrideLegend` | Document language | زبان سند | د سند ژبه |
| `src/documents.js` | `languageOverrideAction` | Reprocess this page in the chosen language | پردازش دوبارهٔ این صفحه به زبان انتخاب‌شده | دا پاڼه په ټاکل شوې ژبه بیا پروسس کړه |
| `src/documents.js` | `languageOverridePlaceholder` | Choose a language | یک زبان انتخاب کنید | یوه ژبه وټاکئ |

## Reviewer checks

1. Confirm the automatic selector is described as document language, not
   interface language, in all three languages.
2. Confirm the detection labels read naturally for one language, mixed
   languages and an uncertain result.
3. Confirm the override note tells the student to check the text or reprocess
   the page, and never implies the document is verified.
4. Confirm the reprocess button names the chosen document language without
   implying issuer verification.
5. Confirm right-to-left punctuation and the `{language}` placeholder render
   correctly in Dari and Pashto (browser regression covers layout and axe).

Reviewer decision, identity and timestamp are recorded only in the generated
worksheets under `docs/mission31/` after a fluent human review. Until then every
row stays `PENDING_HUMAN_REVIEW`.

## Mission 42 remediation additions (OCR rejection warnings and uncertain evidence)

These 5 messages were registered during the Mission 42 final remediation with
`addedInMission42Remediation: true`. All remain **PENDING_HUMAN_REVIEW** and
**UNREVIEWED**; no human approval is claimed. The two page warnings use the
`{page}` placeholder in all three languages.

| Source | Key | English | Dari (UNREVIEWED) | Pashto (UNREVIEWED) |
| --- | --- | --- | --- | --- |
| `src/scan-recovery-copy.js` | `rejectedManual` | OCR found text on this scan, but it was rejected because it did not look like readable text. Choose another OCR language above and try again, or type the visible text below. | OCR در این اسکن متنی یافت، اما چون متن خوانا به نظر نمی‌رسید رد شد. زبان OCR دیگری را در بالا انتخاب کنید و دوباره تلاش کنید، یا متن قابل‌دیدن را در پایین بنویسید. | OCR په دې سکن کې متن وموند، خو ځکه چې لوستنی متن نه ښکارېده رد شو. پورته بله د OCR ژبه وټاکئ او بیا هڅه وکړئ، یا لاندې لیدل کېدونکی متن ولیکئ. |
| `src/scan-recovery-copy.js` | `warnings.ocr_content_rejected` | Page {page}: OCR found text, but it was rejected because it did not look like readable text. Type the page text yourself, or choose a language for this page and reprocess it. | صفحهٔ {page}: OCR متن را خواند، اما چون متن خوانا به نظر نمی‌رسید رد شد. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید. | پاڼه {page}: OCR متن ولوست، خو ځکه چې لوستنی متن نه ښکارېده رد شو. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ. |
| `src/scan-recovery-copy.js` | `warnings.ocr_unreadable` | Page {page}: OCR could not read legible text. Type the page text yourself, or choose a language for this page and reprocess it. | صفحهٔ {page}: OCR نتوانست متن خوانا بخواند. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید. | پاڼه {page}: OCR ونه توانید چې لوستنی متن ولولي. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ. |
| `src/analysis-workspace-copy.js` | `reasons.uncertain_evidence_requires_confirmation` | The evidence for this requirement is marked uncertain. Confirm the document value before relying on this result. | شواهد این شرط نامطمئن علامت‌گذاری شده است. پیش از تکیه بر این نتیجه، مقدار سند را تأیید کنید. | د دې شرط شواهد ناڅرګند په نښه شوي دي. له دې پایلې څخه د تکیه کولو مخکې د سند ارزښت تایید کړئ. |
| `src/language-profile.js` | `reason.uncertain_evidence_requires_confirmation` | The recorded language evidence is marked uncertain. Confirm it before this policy can decide. | شواهد زبانی ثبت‌شده نامطمئن علامت‌گذاری شده است. پیش از تصمیم این سیاست، آن را تأیید کنید. | ثبت شوي ژبني شواهد ناڅرګند په نښه شوي دي. له دې تګلارې د پرېکړې مخکې یې تایید کړئ. |
