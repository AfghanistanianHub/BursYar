# Mission 42 — Translation review worksheet (OCR document language)

Status: **PENDING_HUMAN_REVIEW**. Reviewers: none. Approved rows: **0**.

Mission 42 adds 11 messages to `src/documents.js` for the OCR document-language
selector, detection label and uncertain-detection override. They are registered
in `docs/TRANSLATION-REVIEW.json` with `status: "PENDING"` and
`addedInMission42: true`. The registry now has **382** pending rows (371 before
this mission plus these 11). No automated pass approves a translation.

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
