# Mission 16 — Final Visual, Mobile & Multilingual UX Refinement

**Repository:** `AfghanistanianHub/BursYar`
**Baseline Branch / PR:** `work/visual-ux-remediation-2026-12-20` (PR #185, commit `63508fce8396693671807306219f662e1edf6711`)
**Working Branch:** `work/mission16-final-ux-refinement`
**Target Integration Branch:** `work/visual-ux-remediation-2026-12-20` (draft PR; `main` and production untouched)

---

## 1. Executive Summary

Mission 16 resolves the remaining high-priority frontend UX, mobile density, multilingual RTL, and keyboard-focus defects identified after Mission 08B (PR #185) without altering the eligibility engine, authentication/verification security boundaries (PR #183), V4 policy gates, or backend/Firebase infrastructure.

| Priority Goal | PR #185 Baseline (`63508fce`) | Mission 16 After | Delta | Target | Status |
|---|---:|---:|---:|---|---|
| Homepage height — EN Desktop `1440px` | 7,477 px | **5,150 px** | -2,327 px (-31.1%) | ~4,500–5,500 px | Met |
| Homepage height — FA Desktop `1440px` | 7,589 px | **5,261 px** | -2,328 px (-30.7%) | ~4,500–5,500 px | Met |
| Homepage height — PS Desktop `1440px` | 7,656 px | **5,423 px** | -2,233 px (-29.2%) | ~4,500–5,500 px | Met |
| Homepage height — EN Mobile `390px` | 12,281 px | **7,959 px** | -4,322 px (-35.2%) | ~6,500–8,000 px | Met |
| Homepage height — FA Mobile `390px` | 12,258 px | **7,793 px** | -4,465 px (-36.4%) | ~6,500–8,000 px | Met |
| Homepage height — PS Mobile `390px` | 12,682 px | **8,154 px** | -4,528 px (-35.7%) | ~6,500–8,000 px | Near target (see note below) |
| `#/find` first scholarship card Y (`390×844`, EN) | 827 px | **506 px** | -321 px | < 650 px | Met |
| `#/find` first scholarship card Y (`390×844`, FA) | 810 px | **522 px** | -288 px | < 650 px | Met |
| `#/find` first scholarship card Y (`390×844`, PS) | 826 px | **503 px** | -323 px | < 650 px | Met |
| Account dialog initial focus (`en/fa/ps × 390/1440`) | `.bx-dialog-close` (bug) | **`.bx-auth-primary` inside `#account-controls`** | Fixed (6/6) | Intentional primary control | Met |
| Horizontal overflow (`320–1920px`, 3 langs) | 0 | **0** | Maintained | 0 | Met |
| WCAG 2.2 AA automated axe violations | 0 | **0** | Maintained | 0 | Met |

> **Pashto mobile height note:** Pashto at `390px` measures `8,154 px` (`154 px` above `8,000 px`) because BursYar enforces a larger Pashto typography floor (`15px` caption / `17px` body, verified by `public-route-matrix.mjs`) and generous `line-height` so Arabic-script diacritics and Pashto characters (`ښ`, `ځ`, `څ`, `ڼ`, `ډ`, `ټ`, `ګ`, `ې`, `ۍ`) never clip. Reducing Pashto font size solely to shave `154 px` would compromise readability and fail the typography floor.

---

## 2. P0 — Homepage Vertical Consolidation

### 2.1 Before vs After Per-Section Breakdown (English)

| Section | EN `1440px` Before | EN `1440px` After | Delta | EN `390px` Before | EN `390px` After | Delta |
|---|---:|---:|---:|---:|---:|---:|
| Header (`.header`) | 70 px | 70 px | 0 px | 62 px | 62 px | 0 px |
| Hero (`.bx-hero`) | 611 px | 563 px | -48 px | 974 px | 905 px | -69 px |
| Story chapter bar (`.v0-story-thread`) | 56 px | 50 px | -6 px | 56 px | 50 px | -6 px |
| `#how` (Profile & 4-stage walkthrough) | 885 px | 608 px | -277 px | 1,692 px | 1,092 px | -600 px |
| `#requirements-story` (Reasoning flow) | 825 px | 564 px | -261 px | 1,503 px | 995 px | -508 px |
| `#clarity` (Requirement verdicts) | 563 px | 407 px | -156 px | 974 px | 762 px | -212 px |
| `#evidence` (Evidence flow) | 486 px | 320 px | -166 px | 581 px | 396 px | -185 px |
| `#uncertainty` (Honest unknowns) | 470 px | 326 px | -144 px | 715 px | 556 px | -159 px |
| `#journey` (Student path & ecosystem) | 562 px | 368 px | -194 px | 843 px | 631 px | -212 px |
| `#evidence-support` (Support levels) | 671 px | 374 px | -297 px | 1,212 px | 503 px | -709 px |
| `#assessment-integrity` (Scope + `#trust-explainer`) | 758 px | 466 px | -292 px | 1,298 px | 799 px | -499 px |
| `#editorial-selected` (3 starting leads) | 653 px | 465 px | -188 px | 1,168 px | 454 px | -714 px |
| `#start-assessment` (Closing CTA) | 485 px | 249 px | -236 px | 420 px | 234 px | -186 px |
| Footer (`.bx-footer`) | 327 px | 267 px | -60 px | 756 px | 493 px | -263 px |
| **Total Homepage Height** | **7,477 px** | **5,150 px** | **-2,327 px** | **12,281 px** | **7,959 px** | **-4,322 px** |

### 2.2 Complete Width × Language Matrix (Homepage Total Height)

| Viewport | EN Before | EN After | FA Before | FA After | PS Before | PS After |
|---|---:|---:|---:|---:|---:|---:|
| `320px` (Portrait) | 13,693 px | **8,760 px** | 13,147 px | **8,353 px** | 13,477 px | **8,706 px** |
| `390px` (Portrait) | 12,281 px | **7,959 px** | 12,258 px | **7,793 px** | 12,682 px | **8,154 px** |
| `844×390` (Landscape) | 9,455 px | **7,317 px** | 9,720 px | **7,555 px** | 10,007 px | **7,891 px** |
| `768px` (Tablet) | 9,745 px | **7,675 px** | 9,946 px | **7,855 px** | 10,267 px | **8,156 px** |
| `1024px` (Small Desktop) | 7,086 px | **5,176 px** | 7,107 px | **5,154 px** | 7,348 px | **5,441 px** |
| `1440px` (Desktop) | 7,477 px | **5,150 px** | 7,589 px | **5,261 px** | 7,656 px | **5,423 px** |
| `1920px` (Wide Desktop) | 7,487 px | **5,154 px** | 7,599 px | **5,265 px** | 7,666 px | **5,427 px** |

### 2.3 Structural Consolidations Implemented

- Preserved all 6 `[data-story-scene]` chapters (`#how`, `#requirements-story`, `#clarity`, `#evidence`, `#uncertainty`, `#journey`), all safety/provenance disclosures, `#trust-explainer`, scroll-linked narrative timeline, and `.v0-evidence-flow` desktop width (`>= 850px`).
- Removed decorative opportunity index numerals (`01`, `02`, `03` in `src/home-shell.js`), redundant `.bx-walk-head .bx-eyebrow` and repeated `.bx-walk-lead`, redundant `.v0-support-example` badge-duplication label, repeated per-card `.editorial-opportunity-compare` boilerplate (the section heading already states leads are unverified), and decorative closing glyph `✳`.
- Laid out `#evidence-support` and `#assessment-integrity` headers in a compact 2-column desktop band (`>= 860px`).
- On mobile (`<= 680px`), compacted `.bx-walk-steps` into a 2×2 grid, `.v0-system-flow` into a 2-column flex-wrap chip flow, `.v0-integrity-grid` into a 2+1 static grid (zero scrollable-region axe violation), `.bx-footer-grid` into a 2-column link grid under the brand intro, and interactive card groups (`.v0-support-grid` and `.editorial-opportunities`, each containing keyboard-focusable controls) into horizontal scroll-snap strips with zero document overflow.

---

## 3. P0 — Mobile Scholarship Discovery (`#/find`)

Implemented in `src/research-explorer.js`, `src/research-copy.js`, and `src/workspace-refinements.css`:

- **Compact search bar** (`#research-search` inside `.research-search-bar`, `dir="auto"`) remains mounted across keystrokes so mobile keyboards and IME composition never reset.
- **Compact status toolbar** (`.research-toolbar`) displays live result & saved counts (`role="status"`) alongside an inline `Reset filters` action whenever any filter is active.
- **Accessible progressive-disclosure filter drawer** (`<details class="research-filter-drawer" id="research-filter-drawer">`):
  - Collapsed by default on mobile (`< 768px`) when 0 filters are active; open by default on tablet/desktop (`>= 768px`) or whenever 1+ filter is active.
  - Displays a high-contrast active-filter count badge (`.research-active-badge`) and single downward/upward chevron consistent across LTR and RTL.
  - Resets the inherited `#research-explorer .research-filters > label:first-child { grid-column: 1 / -1 }` from `src/workspace-theme.css` so desktop displays a balanced 3-column row (`Country`, `Study level`, `Funding`) and mobile displays a clean 2+1 grid.
- **Secondary action placement** (`.research-footer-bar`): moved `#research-export`, `#research-clear`, and `.research-storage-note` below `.listing` so administrative actions never push scholarship cards below the mobile fold.
- **All freshness, source-provenance, and re-verification disclosures remain visible on every card and above search.**

| Discovery Metric (`#/find`) | Baseline (`63508fce`) | Mission 16 After | Improvement |
|---|---:|---:|---:|
| First scholarship card Y (`390×844`, EN) | 827 px | **506 px** | -321 px |
| First scholarship card Y (`390×844`, FA) | 810 px | **522 px** | -288 px |
| First scholarship card Y (`390×844`, PS) | 826 px | **503 px** | -323 px |
| First scholarship card Y (`320×900`, EN) | 888 px | **563 px** | -325 px |
| First scholarship card Y (`320×900`, FA) | 846 px | **520 px** | -326 px |
| First scholarship card Y (`320×900`, PS) | 846 px | **520 px** | -326 px |

---

## 4. P1 — Consistent Warm Editorial Design & Student Workflow Usability

- **Identity preserved:** `#FEFDFB` paper, `#1A1A1A` ink, `#1E3A5F` navy, `#D8D0C8` border, `#3158D8` accent; Newsreader, Inter, Vazirmatn, and Noto Naskh Arabic typography retained across homepage, workbench routes (`#/find`, `#/check`, `#/prepare`), account dialog, mobile nav drawer, and authenticated student dashboard.
- **Non-blocking document-first workflow:** Added `.bx-nodoc-skip` inside `#tools .workspace` (`src/home-shell.js`, `src/home-copy.js`, `src/workspace-refinements.css`) right between Step 01 (`#documents-mount`) and Step 02 (`#profile-mount`) so students who do not have documents ready can proceed directly to manual profile entry while unverified evidence remains honestly marked `unknown`.
- **Zero illustrative eligibility percentages:** Confirmed via `public-route-matrix.mjs` (`not.toContainText('87%')`) and authenticated dashboard scenes (`workspace-visual.mjs`, 32 scenes).
- **Student-owned task preservation across reassessment:** Re-verified via `npm run test:evaluation:kit` (`PAIR-01..03`, 2/2 unrelated task IDs preserved) and `verification/plan-tasks-browser.mjs` (EN/FA/PS desktop & mobile).

---

## 5. Scope Integrity & Conflict Analysis

- **Zero edits** to `engine/*`, authentication/verification logic (`src/auth*.js`, `src/account-security.js`, `engine/auth.js`), Firebase configuration, V4 policy gates, database/storage, or deployment configs.
- **PR #183 (email-verification security hotfix):** Untouched (`engine/auth.js`, `engine/http.js` unmodified).
- **PR #184 (independent engine remediation):** Zero file overlap (`engine/*`, `tests/evaluation-v4*`, `docs/mission15/*` untouched).
- **`main` and production:** Completely untouched.

### Changed Files (vs `63508fce8396693671807306219f662e1edf6711`)

- `src/home-copy.js` — localized EN/FA/PS no-documents workflow guidance strings (`noDocsNote`, `noDocsAction`).
- `src/home-shell.js` — removed decorative `.editorial-opportunity-num`, isolated numeric ratio `dir="ltr"`, added `.bx-nodoc-skip` shortcut, added `dir="auto"` to `.bx-footer-base`.
- `src/main.js` — replaced DOM-order `firstDialogFocus` selector with explicit sequential priority inside `#account-controls` and synchronous initial focus after `dialog.showModal()`.
- `src/plan-details.js` — added `dir="ltr"` on deadline `<time>`, `dateInput`, and `urlInput`, and `dir="auto"` on note textarea.
- `src/research-copy.js` — added localized `filtersToggle`, `filtersActive`, and `resetFilters` template strings for EN/FA/PS.
- `src/research-explorer.js` — implemented compact search bar, compact count/reset toolbar, progressive-disclosure `<details id="research-filter-drawer">` with active-filter badge, and `.research-footer-bar` below `.listing`.
- `src/task-routes.js` — cleared `.is-route-focus` on both `blur` and `keydown`.
- `src/workspace-overview.js` — wrapped directional `↗` arrows in `<span class="bx-dir-icon" aria-hidden="true">`.
- `src/workspace-refinements.css` — homepage consolidation, mobile discovery styles, `.bx-nodoc-skip`, mobile nav/empty-state polish, and full RTL/bidi/Pashto rules.
- `verification/research-browser.mjs` — updated mobile `390×844` checks for collapsed filter drawer, active-filter badge, inline reset, and `< 650px` first-card assertion.
- `tests/mission16-ux.test.js` — new unit regression suite covering Mission 16 contracts.
- `verification/account-dialog-focus.mjs` — new Playwright keyboard/focus/rerender/Escape regression test across EN/FA/PS × 390/1440.
- `docs/mission16/*.md` — Mission 16 reports.

---

## 6. Remaining Defects / Open Items

1. **Native-speaker review of unreviewed Afghan Dari and Pashto copy:** All newly added strings (`filtersToggle`, `filtersActive`, `resetFilters`, `noDocsNote`, `noDocsAction`) and legacy Iranian-Persian vocabulary items documented in `docs/mission16/RTL-LOCALE-AUDIT.md` remain flagged for fluent native-speaker review before public launch.
2. **Real assistive-technology testing:** Automated axe-core and Playwright keyboard verification passed with zero violations, but a live macOS VoiceOver / Windows NVDA pass is still required on physical hardware (procedure documented in `docs/mission16/ACCESSIBILITY-REPORT.md`).
3. **Pashto `390px` homepage height (`8,154 px`):** Exceeds `8,000 px` by `154 px` due to the mandatory `15px`/`17px` Pashto readability floor; acceptable trade-off to avoid Arabic-script glyph crowding.
