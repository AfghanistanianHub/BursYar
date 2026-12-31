# Mission 19 — Pending Native-Speaker Language Review (`LANGUAGE-REVIEW-PENDING.md`)

> **Important disclosure**: No native Afghan Dari or Pashto speaker reviewed the edits during this automated session. **Native-speaker approval is NOT claimed.** Every modified or audited non-English string below is marked `PENDING_NATIVE_REVIEW` and should be confirmed by fluent Afghan Dari and Pashto reviewers before final public launch.

---

## 1. Strings Modified in Mission 19 (Line-Break Regrouping Only — Wording Preserved)

No wording, legal meaning, or eligibility terminology was altered. Only the `<br><em>...</em>` split point between `title` and `accent` was moved in `src/approved-story-copy.js` to eliminate isolated prepositions:

| File & Key | Locale | Before Split (`title` / `accent`) | After Split (`title` / `accent`) | Review Status |
| :--- | :---: | :--- | :--- | :---: |
| `src/approved-story-copy.js` → `fa.documents` | Dari (`fa`) | `با` / `آنچه دارید شروع کنید.` | `با آنچه دارید` / `شروع کنید.` | `PENDING_NATIVE_REVIEW` |
| `src/approved-story-copy.js` → `fa.closing` | Dari (`fa`) | `با` / `آنچه دارید شروع کنید.` | `با آنچه دارید` / `شروع کنید.` | `PENDING_NATIVE_REVIEW` |
| `src/approved-story-copy.js` → `ps.documents` | Pashto (`ps`) | `له` / `هغه څه پیل کړئ چې لرئ.` | `له هغه څه پیل کړئ` / `چې لرئ.` | `PENDING_NATIVE_REVIEW` |
| `src/approved-story-copy.js` → `ps.closing` | Pashto (`ps`) | `له` / `هغه څه پیل کړئ چې لرئ.` | `له هغه څه پیل کړئ` / `چې لرئ.` | `PENDING_NATIVE_REVIEW` |

---

## 2. Unresolved Dari & Pashto Linguistic Conventions for Human Reviewers

During the Mission 19 RTL & trilingual audit, the following existing repository conventions were identified as requiring explicit native-speaker confirmation (not silently rewritten):

1. **Afghan Dari vs. Iranian Persian lexical choices**:
   - Verify consistency between Afghan Dari terms (`پوهنتون` vs. `دانشگاه`, `لیسانس` / `ماستری` vs. `کارشناسی` / `کارشناسی ارشد`, `معدل` vs. `اوسط`, `پلان` vs. `برنامه`, `می‌چسپانید` vs. `جای‌گذاری می‌کنید`) across `src/home-copy.js`, `src/approved-story-copy.js`, `src/documents.js`, `src/ai-consent.js`, and `src/research-copy.js`.
   - Confirm whether `مفقود` (used in `src/home-shell.js` `v0Copy.fa.missing`) is preferred over `ارائه نشده` / `موجود نیست` in the hero readiness card for Afghan students (noting `fa.clarity` uses `ارائه نشده`).
2. **Pashto verb/orthography consistency**:
   - Review `کتنل کېږي…` in `src/sign-in-action.js` (`ps.checking`) — check whether `کتل کېږي…` is the intended spelling.
   - Review `ی` / `ې` / `ۍ` / `ئ` distinction across `src/approved-story-copy.js`, `src/documents.js`, and `src/research-copy.js` (e.g., `ستاسې` vs. `ستاسو` across `approved-story-copy.js` and `home-shell.js` `v0Copy.ps`).
   - Confirm `ناڅرګند` vs. `نامعلوم` consistency across homepage cards and PathFinder outcomes.
3. **Numeral & Date Conventions (Preserved Semantics)**:
   - Numeral values and Gregorian ISO calendar semantics (`YYYY-MM-DD`) were intentionally kept unchanged for legal/deadline clarity (`<bdi>` isolated). Reviewers should confirm whether mixed Eastern Arabic numerals (`۰۱`, `۱۳`) alongside ISO dates (`2026-12-16`) and ASCII file-size units (`12 KB`, `5 MB` in Pashto `documentsCopy.ps`) match the target student audience's preference.
4. **English Institutional & Programme Names in RTL**:
   - Original scholarship titles, university names, and test names (`Chevening Scholarship 2027/28`, `IELTS Academic`, `TOEFL iBT`, `Amazon Bedrock`, `HTTPS`, `UTC`) remain in English with `lang="en" dir="ltr"` or `<bdi>` isolation per BursYar's source-fidelity policy. Confirm readability of inline abbreviations like `UTC` inside Dari/Pashto research notes (`find_fa_390.png`).
5. **Reused Existing Copy in Early Manual-Profile Shortcut**:
   - The new early shortcut pill in `#documents` (`.document-quick-alt`) reuses the existing `homeCopy[lang].workbench.noDocsAction` string (`Continue to profile` / `ادامه به پروفایل` / `پروفایل ته دوام ورکړئ`) with no new untranslated text invented. Confirm that `ادامه به پروفایل` and `پروفایل ته دوام ورکړئ` read naturally as a standalone pill label above the sign-in box.
