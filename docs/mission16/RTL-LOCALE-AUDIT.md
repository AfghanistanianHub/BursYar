# Mission 16 — RTL & Multilingual Locale Audit

**Locales Audited:** English (`en`, LTR) · Afghan Dari (`fa`, RTL) · Pashto (`ps`, RTL)
**Baseline:** PR #185 (`63508fce8396693671807306219f662e1edf6711`)
**Viewports Tested:** `320`, `390`, `844×390` (landscape), `768`, `1024`, `1440`, `1920` px

---

## 1. Surface-by-Surface RTL Layout Audit

| Surface / Control | RTL Layout Behavior Verified | Mission 16 Changes Applied |
|---|---|---|
| Global header & language selector | Brand aligns inline-start (right in RTL); nav links flow RTL; `.language select` chevron flips to `left 11px center` (`7px` at `<= 430px`) with logical `padding-inline`. | Preserved and verified across all widths. |
| Mobile navigation drawer (`.bx-menu-panel`) | Opens cleanly within viewport with zero horizontal overflow; links keep `min-block-size: 44px`. | Unified editorial surface tokens and 44px link height in `src/workspace-refinements.css`. |
| Homepage hero & visual card | Copy column sits inline-start (right in RTL); hero card mirrors internally (`direction: rtl` in `fa`/`ps`, `direction: ltr` in `en`); numeric ratio `1 / 4` isolated (`dir="ltr"`). | Added `dir="ltr"` to `.v0-index` and `.v0-story-count`; increased visual card clearance above caption/footnote. |
| Sticky chapter thread & 6 story scenes | Chapters flow RTL (`پروفایل` → `گام بعدی`); journey timeline line anchors `inset-inline-end: 14px` on mobile RTL; directional `→` / `↗` icons flip via `.bx-dir-icon` (`transform: scaleX(-1)`). | Verified story progress bar, chapter alignment, and mobile 2-col flow in `fa` and `ps`. |
| Scholarship discovery (`#/find`) | Search input uses `dir="auto"`; count toolbar isolates numeric counts with `<bdi>`; progressive filter drawer chevron stays pointing down (`⌄`) when closed and up (`⌃`) when expanded (fixed physical border rotation bug where `border-inline-end` pointed sideways `<` in RTL!). | Fixed `.research-filter-summary::before` duplicate icon and RTL chevron orientation; verified EN/FA/PS `390px` & `1440px`. |
| Source checking (`#/check`) | `#source-url` carries `dir="ltr"` and `text-align: end` in RTL so URLs never scramble; textarea uses `dir="auto"`. | Added global LTR isolation rule for all `input[type="url"\|"email"\|"date"\|"number"]` with `text-align: end` in RTL. |
| Document preparation (`#/prepare`) | Sequential `01`–`05` badges align inline-start; `.bx-nodoc-skip` border accents `border-inline-start` and mirrors arrow icon. | Added localized EN/FA/PS `.bx-nodoc-skip` guidance with `.bx-dir-icon`. |
| Workspace overview (`#workspace-overview`) | Cards and shortcuts flow RTL. | Replaced bare `' ↗'` strings in `src/workspace-overview.js` with `<span class="bx-dir-icon" aria-hidden="true">↗</span>` so arrows mirror properly in RTL. |
| Authenticated dashboard & sidebar | Sidebar shifts to the right edge in RTL; active accent bar sits on inline-start; readiness count (`۳ / ۴`, `3 / 4`) isolated via `unicode-bidi: isolate`. | Verified via 32 Firebase Auth emulator scenes (`09-home-1280-fa`, `10b-documents-320-fa`, `11-documents-1280-ps`, `11b-documents-390-ps`, `11c-verifications-390-ps-reduced`). |
| Application plans (`src/plan-details.js`) | Deadlines, official URLs, task titles, task notes, and freeform notes coexist cleanly in mixed EN/FA/PS text. | Added `dir="ltr"` on deadline `<time>`, `dateInput`, and `urlInput`; added `dir="auto"` on note `<textarea>` (task titles/notes already had `dir="auto"`). |
| Account dialog | Dialog title sits inline-start (right in RTL); close `×` button sits inline-end (left in RTL); email input stays LTR with end-alignment in RTL; verification alert accents `border-inline-start`. | Verified keyboard focus, Escape restoration, and RTL layout in EN/FA/PS at `390px` and `1440px`. |
| Footer (`.bx-footer`) | Columns flow RTL; mobile 2-column grid mirrors cleanly; copyright/footnote spans use `dir="auto"` + `unicode-bidi: isolate`. | Added `dir="auto"` on `.bx-footer-base span` and CSS bidi isolation. |

---

## 2. Mixed-Direction Bidi Isolation Rules

To guarantee dates, URLs, email addresses, numeric ratios, SHA digests, and academic scores are never reversed inside RTL prose, Mission 16 enforces:

1. **Structured LTR inputs:** `:is(.site, #student-dashboard) :is(input[type="url"], input[type="email"], input[type="date"], input[type="number"])` sets `direction: ltr; unicode-bidi: isolate;` and `html[dir="rtl"] ... { text-align: end; }`.
2. **Explicit DOM attributes:** `dir="ltr"` on `#source-url`, deadline `<time>`, `dateInput`, `urlInput`, `.v0-story-count`, `.v0-index`, and English-original scholarship titles/providers inside `#research-explorer`.
3. **User-generated mixed content:** `dir="auto"` on `#research-search`, `#requirements`, task title/note inputs and list items, plan note textarea and entries, and `.bx-footer-base` spans.
4. **Inline numeric isolation:** `unicode-bidi: isolate` on `time`, `.v0-story-count`, `.v0-index`, `.aw-digest`, `.dashboard-progress-count`, and `<bdi>` around live result/saved counts.

---

## 3. Pashto Typography & Arabic-Script Verification

- **Font stack:** Vazirmatn (`fa`) and Noto Naskh Arabic (`ps`) preserved without artificial Latin-style uppercase or letter-spacing transforms.
- **Zero letter-spacing enforcement:** Added explicit `html[lang="ps"] :is(body, h1, h2, h3, h4, p, li, a, button, label, input, select, textarea, summary) { letter-spacing: 0; }` and `html[dir="rtl"] .site :is(..., .editorial-opportunity-meta, .research-card-meta, .dashboard-kicker) { letter-spacing: 0; text-transform: none; }` so connected Arabic/Pashto ligatures never break apart.
- **Safe line-height & vertical clearance:** Set `html[lang="ps"] .site :is(h1, h2, h3) { line-height: 1.5; }` and preserved `html[lang=ps] .site .v0-approved-story { --story-label: .9375rem; --story-small: 1.0625rem; --story-lead: 1.1875rem; }`.
- **Visual confirmation:** Inspected `hero_ps_1440.png`, `find_ps_390.png`, `11-documents-1280-ps.png`, and `11c-verifications-390-ps-reduced.png` — Pashto-specific characters (`ښ`, `ځ`, `څ`, `ڼ`, `ډ`, `ټ`, `ګ`, `ې`, `ۍ`) render cleanly with no clipping or broken cursive joins.

---

## 4. Translations Requiring Fluent Native-Speaker Review

> **Status:** Per repository policy (`// fa/ps copy is UNREVIEWED pending fluent human review`), NO AI-authored or updated Dari/Pashto strings are claimed as natively approved. The following items MUST be reviewed by fluent Afghan Dari and Pashto native speakers before public launch.

### 4.1 New Strings Introduced in Mission 16 (Unreviewed)

| File & Key | English Source | Afghan Dari (`fa`) — Needs Review | Pashto (`ps`) — Needs Review | Review Notes |
|---|---|---|---|---|
| `src/research-copy.js` `filtersToggle` | `Filters` | `فیلترها` | `چاڼونه` | Verify whether Afghan Dari students prefer `فیلترها` and Pashto students prefer `چاڼونه` vs `فلټرونه`. |
| `src/research-copy.js` `filtersActive` | `Filters ({n})` | `فیلترها ({n})` | `چاڼونه ({n})` | Confirm parenthesis & digit rendering with Persian/Pashto numerals. |
| `src/research-copy.js` `resetFilters` | `Reset filters` | `پاک کردن فیلترها` | `چاڼونه پاک کړئ` | Confirm natural phrasing (`پاک کردن` vs `لغو کردن` / `حذف فیلترها`). |
| `src/home-copy.js` `workbench.noDocsNote` | `No document ready yet? You can still enter your profile manually — missing evidence stays honestly marked as unknown.` | `هنوز سند آماده ندارید؟ می‌توانید پروفایل خود را دستی وارد کنید — شواهد موجودنبوده صادقانه نامشخص می‌مانند.` | `لا تر اوسه سند چمتو نه لرئ؟ بیا هم کولای شئ خپل پروفایل په لاسي ډول ولیکئ — نشت شواهد به په رښتیني ډول نامعلوم پاتې شي.` | **High-priority review:** `شواهد موجودنبوده` (FA) and `نشت شواهد` (PS) should be smoothed by a native editor (e.g., `شواهد موجود نباشد` / `د شواهدو نه شتون`). |
| `src/home-copy.js` `workbench.noDocsAction` | `Continue to profile` | `ادامه به پروفایل` | `پروفایل ته دوام ورکړئ` | Confirm idiomatic CTA wording. |

### 4.2 Pre-Existing Vocabulary Inconsistencies Flagged for Afghan Dari Harmonization

These strings existed prior to Mission 16 and were intentionally left unchanged so existing copy/regression tests remain intact, but should be harmonized in a dedicated native-speaker copy pass:

| File | Current `fa` Term | Observation / Afghan Dari Consideration |
|---|---|---|
| `src/home-copy.js` | `ریزنمرات` (transcript), `مدرک` (document) | `ریزنمرات` is standard Iranian Persian; Afghan Dari students typically use `ترانسکریپت` or `جدول نمرات`, and `سند / اسناد` (already used in `workspace-overview.js`) rather than `مدرک / مدارک`. |
| `src/home-copy.js` / `src/dashboard-copy.js` | `پیشخوان` (dashboard), `دانشجویان` (students) | Afghan Dari commonly uses `محصلین / محصلان` alongside `دانشجویان`; confirm whether `پیشخوان` vs `صفحهٔ کاری` is clearer for Afghan university applicants. |
| `src/home-shell.js` | `اصلي تګلاره` (PS `navLabel`: "Main navigation") | `تګلاره` can mean "policy/strategy"; native Pashto reviewer should confirm `اصلي لارښود` or `اصلي مینو` for screen-reader `aria-label`. |
