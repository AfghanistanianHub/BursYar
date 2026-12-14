# Dari and Pashto first-pass review, 2026-12-14

Status: **not an approval.** This is an automated first pass by Claude over the
144 strings in `docs/TRANSLATION-REVIEW.json` plus the degree words on the
homepage. A fluent Dari reader and a fluent Pashto reader still have to sign off
every string, as `approvalRule` in `TRANSLATION-REVIEW.json` requires. Nothing
here changes `status`, `reviewers` or any row's `PENDING` state.

## Fixed in this branch (clear errors)

| Where | Lang | Before | After | Why |
|---|---|---|---|---|
| `research-notes.js` gates-cambridge-2027 | fa | ۸ دسامبر | ۸ دسمبر | Iranian month spelling; the same note already uses the Afghan forms جنوری and اکتوبر. |
| `research-notes.js` kaust-2027 | fa | سپتامبر | سپتمبر | Same reason. |
| `research-notes.js` kaust-2027 | fa | آزمایشی اعلام شده | غیرقطعی اعلام شده | "آزمایشی" means experimental or trial; the source says the dates are tentative. |
| `research-notes.js` kaust-2027 | ps | لنډمهاله ښودل شوې | احتمالي ښودل شوې | "لنډمهاله" means short-term, not tentative. |
| `dashboard-copy.js` allDone | fa | … کامل است | … کامل شده‌اند | Plural subject (قدم‌ها) needs a plural verb. |
| `dashboard-copy.js` stateUnavailable, `local-workflow.js` error, `profile-form.js` error and unavailableError | ps | نه شته | نشته | Standard written form; the rest of the copy already uses نشته. |
| `local-workflow.js` nextUnknown | ps | پایله رد نه دی | پایله رد نه ده | پایله is feminine, so the copula is ده. |
| `local-workflow.js` loadFailed | ps | هېڅ شی بدل نه شول | هېڅ شی بدل نه شو | Singular subject; matches `profileTemporary`. |
| `local-workflow.js` degree and evidenceNote, `profile-form.js` degree | ps | لوړ تحصیلي سند | تر ټولو لوړ تحصیلي سند | The English is "Highest degree"; لوړ alone means "high/higher". |
| `profile-form.js` consentRequired | ps | تر ساتلو مخکې … | د پروفایل تر ساتلو مخکې … | The Pashto dropped what is being saved ("your profile"). |
| `academic-evidence-form.js` consentRequired | ps | تر ساتلو مخکې … | د دې نمرو تر ساتلو مخکې … | The Pashto dropped "these scores". |
| `home-copy.js`, `hero-document-demo.js`, `main.js` (homepage sample) | fa | کارشناسی / کارشناسی ارشد | لیسانس / ماستری | Iranian degree terms; every other Dari string, the profile form and the catalog use لیسانس and ماستری. |

## Flagged for the fluent reviewer (not changed)

Dari (fa):

- **مدرک / سند / شواهد are mixed.** "Document" is سند in most strings but مدرک in `dashboard-copy.js` review; "evidence" is شواهد in most strings but مدرک in `planSupply` and `planReturnNote`; "degree" is also مدرک in `local-workflow.js`. Suggest: سند = document, شواهد = evidence, سند تحصیلی (or مدرک تحصیلی) = degree.
- **دانش‌آموز** (`local-workflow.js` student, guardian, planGuardian) is the Iranian word for a school pupil. Dari would use شاگرد (school) or محصل (university). Which one depends on who a guardian supports.
- **پیشخوان** for "dashboard" (sourcePlanFull, planFull, main.js dashboardSignInCopy, navLabel) may read as Iranian; check whether داشبورد or صفحهٔ کاری reads more naturally.
- **مفقود** for "missing" (`unknownResult`, `nextUnknown`) usually means lost (as in a lost person). ناقص or موجود نیست may be clearer.
- **خوانش سند** for "Document reader" reads as "reading of the document"; نمایشگر سند may fit a viewer better.
- **قدم and گام** are both used for "step" (allDone, resultNote, plan-action add/exists/failed use قدم; nextMet/nextNotMet/nextUnknown use گام). Pick one.
- **ریزنمرات** and **کاردانی** on the homepage sample are Iranian. Afghan forms may be نمرات (or ترانسکریپت) and فوق‌بکلوریا; not changed because the right Afghan equivalent of "associate degree" needs a native decision.
- **سوئد** (Sweden, research catalog) is the Iranian spelling; Dari usually writes سویدن.
- **معدل** for GPA is understood in both; some Afghan forms use اوسط نمرات. The glossary already says معدل (GPA).

Pashto (ps):

- **"د رضایت چوکاټ وټاکئ"** (consent strings) literally says "select the consent frame". "Tick the box" may read better as "د رضایت خانه نښه کړئ".
- **پورته نه شو / ونه لوستل شول** are used for "could not be loaded" (loadFailed, profileTemporary, verifications unavailable). پورته usually means up or upload, لوستل means read. راوړل (already used for loading elsewhere) may be clearer.
- **سامانه** (`gap-actions.js` confirm_submission_deadline, `verifications.js` autoNote) is a Persian loan; Pashto copy elsewhere says سیسټم.
- **`verifications.js` autoNote**: "هېڅ مجاز مستقیم اړیکه" — اړیکه is feminine, so the adjectives may need مجازه مستقیمه.
- **سکالرشیپ** in confirm_submission_deadline; the rest of the copy says بورس.
- **نمراتو and نمرو** are both used for "scores"; **ستاسو and ستاسې** are both used for "your" across the app. Both spellings are valid; pick one for consistency.

Both languages:

- **`i18n.js` description** says "English, Farsi and Pashto" / فارسی / فارسي. See the separate proposal commit that relabels the language as Dari.
- **`TRANSLATION-REVIEW.json` row `src/i18n.js` description (ps)** does not match the shipped Pashto string in `src/i18n.js`; the reviewer should review the shipped text.
- **Bidirectional text:** strings that put a Latin token at a clause edge (UTC in the Chevening note, IELTS in eligibility-demo, SHA-256 in analyzer) can reorder next to Persian punctuation in some browsers. Worth checking on screen at 320 px.
