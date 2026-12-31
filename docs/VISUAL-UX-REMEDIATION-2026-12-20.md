# BursYar — Comprehensive Visual & UX Remediation Report (2026-12-20)

- **Branch**: `work/visual-ux-remediation-2026-12-20`
- **Base Release-Candidate**: `origin/work/rc-final-2026-12-19` (`60dfb0482c`)
- **Scope**: Refinement and coherence remediation preserving BursYar's established warm editorial identity (`#FEFDFB` paper, `#1E3A5F` deep navy, `#3158d8` accent, Newsreader / Inter / Vazirmatn / Noto Naskh Arabic).
- **Non-Mutation Boundaries Honored**: Zero edits to `engine/*`, authentication logic (`src/auth*.js`, `src/account-security.js`, `engine/auth.js`), eligibility rules, policy gates, or production deployment settings (`vercel.json`, `render.yaml`, Firebase Console). Zero file overlap with PR #184 (`security/mission15-audit-fixes-2026-12-20`).

---

## 1. Summary of All 12 Priority Findings & Code Remediations

| # | Priority Finding | Root Cause Found on RC Baseline | Remediation Implemented | Changed Files |
|---|---|---|---|---|
| 1 | **Reduce excessive homepage height** (13,644 px live production / 8,876 px desktop & 13,582 px mobile on RC) | `.bx-walkthrough` added 168 px of dead vertical padding above/below the story; `--story-section` up to 96 px × 2 per chapter; fixed `570px` hero visual; tall internal margins on `.v0-journey-path`, `.v0-ecosystem`, `.v0-evidence-flow`, `.v0-closing-section`, and stacked mobile cards. | Removed dead `.bx-walkthrough` vertical padding; switched all story chapters, support, integrity, opportunities, closing, and footer bands to content-driven responsive spacing (`--story-section: clamp(32px, 3.8vw, 54px)`). Desktop `1440 px` reduced **8,876 → 7,477 px (-15.8% vs RC; -45.2% vs 13,644 px live audit)**; `1920 px` **9,039 → 7,487 px (-17.2%)**; `390 px` mobile **13,582 → 12,281 px (-9.6%)**. | `src/workspace-refinements.css` |
| 2 | **Preserve hero composition; improve illustration contrast, readability, balance & typography** | 21 text elements inside `.v0-story-visual` were `< 11px` (`7px–10px`), `.v0-caption` (`#a2afc1`) and `.v0-index` (`#b1bac9`) had low contrast, fixed `.v0-float` dimensions risked clipping, and the header language `<select>` lost its chevron due to specificity clash. | Raised all hero visual text to `11px–18px` (**21 → 0 tiny `<11px` texts**), darkened secondary labels to `#475569` (≥ 6.5:1 on white/paper), made `.v0-float` fluid with zero overlap against `.v0-card` (`352px`) across EN/FA/PS, removed mobile `transform: scale(.85)` blur, and restored the LTR/RTL dropdown chevron on `.site .language select`. | `src/workspace-refinements.css` |
| 3 | **Align header, main content, navigation & footer to a coherent responsive grid** | `.header` sat at `56px` gutter while hero/footer aligned to `1240px` (`left: 100px` at 1440px, `left: 340px` at 1920px), `.v0-approved-story` was boxed inside `1240px`, and `.v0-story-inner` narrowed further to `1190px`. | Unified `.header`, `.bx-hero-inner`, `.v0-story-thread-inner`, `.v0-story-inner`, `.bx-inner`, `.bx-footer-grid`, `.bx-footer-base`, and desktop `#student-dashboard .dashboard-header` to the exact `var(--page)` (`1240px`) + `var(--gutter)` responsive grid. | `src/workspace-refinements.css` |
| 4 | **Fix sticky-header anchor positioning & focus clarity** | Programmatic route focus painted a distracting full-width focus box around `#bx-workbench-title`; `.skip-link` overlapped behind `.header` (`z-index`); direct `#tools` mounts lacked scroll clearance. | Added `.is-route-focus` suppression on programmatic route arrival (removed on blur and skipped on `.skip-link`, matching `#dashboard-title`), elevated `.skip-link:focus-visible` to `z-index: 120`, and added `scroll-margin-top` clearance on `#tools` mounts. Confirmed `0` occluded back-links/headings across all routes and widths. | `src/task-routes.js`, `src/main.js`, `src/workspace-refinements.css` |
| 5 | **Unify visual language across landing, Find, Check, Prepare, account dialog & dashboard** | Active task panels sat inside boxed `<details>` cards with inconsistent shadows, radii, and paddings relative to the landing page and authenticated dashboard. | Added `data-route-promoted="true"` on the active route panel so `#/find`, `#/check`, and `#/prepare` render on a calm borderless editorial track unified with the homepage and dashboard. | `src/task-routes.js`, `src/workspace-refinements.css` |
| 6 | **Remove unnecessary nested borders, redundant headings & repeated text while preserving safety disclosures** | `#/find` stacked 3 headings (`Scholarships` → `Scholarship catalogue...` → `Scholarship research library`) inside nested frames; `#/prepare` nested bordered cards inside `.workspace` and repeated full sign-in prompts. | Visually hid redundant `#research-title` only when promoted under `<h1>Scholarships</h1>` (preserving `aria-labelledby`), flattened all 5 nested `.workspace` section frames, and kept one full sign-in prompt at Step 01 with compact prompts below. All safety/privacy/source notices remain intact. | `src/workspace-refinements.css` |
| 7 | **Improve scholarship search & filtering so mobile users reach results sooner** | Mobile users scrolled **1,210–1,313 px** on `#/find` past 4 stacked full-width inputs, storage note, and separate export/clear blocks before seeing a single scholarship card. | Grouped result count and export/clear actions into `.research-toolbar`, placed `.research-storage-note` cleanly below the listing (still 100% visible), and switched mobile filters (`<= 767px`) to a compact 2-column country/degree row while preserving the 3-column desktop grid (`>= 1024px`). First card moved up **31–35%** (**1,210 → 827 px** EN 390px; **1,198 → 810 px** FA; **1,207 → 790 px** PS), peeking into the initial mobile viewport. | `src/research-explorer.js`, `src/workspace-refinements.css` |
| 8 | **Consistent hierarchy for primary, secondary, destructive & disabled actions** | Public `.text-button.danger` and `.danger` buttons lacked destructive color styling; disabled buttons in the dialog used `cursor: progress` instead of `not-allowed`. | Unified Primary (`--navy`), Secondary (outline `--line-strong`), Destructive (`--bad` ink/border + `--bad-bg` hover with zero hover layout shift), and Disabled (`cursor: not-allowed`, WCAG AA `#545d6b` contrast; `progress` only under `[aria-busy="true"]`). | `src/workspace-refinements.css` |
| 9 | **Make profile & document workflows visually sequential, accessible & document-first** | `#/prepare` mounted `#profile-mount` and `#academic-evidence-mount` before `#documents-mount`, contradicting the hero CTA ("Start with your documents") and the dashboard order. | Reordered `.workspace` mounts to **document-first sequential order** (`01` Documents → `02` Profile → `03` Academic scores → `04` Academic record → `05` Language evidence) with numbered step badges and hairline dividers. | `src/home-shell.js`, `src/workspace-refinements.css` |
| 10 | **Refine account dialog while preserving verification & auth rules** | Dialog lacked a top header close button, and `"Forgot your password?"` stretched inside a faint full-width box. | Added a clean `.bx-dialog-head` with a `44×44 px` localized `×` close button (while keeping initial focus inside `#account-controls`), styled `.bx-auth-text` as an inline-start text link, accented `.bx-auth-verify` with `--warn` start border, and left all Firebase/verification/auth logic untouched. | `src/home-shell.js`, `src/main.js`, `src/workspace-refinements.css` |
| 11 | **Review EN/FA/PS typography, RTL mirroring, mixed-direction text, icon direction & Afghan Dari/Pashto** | Directional arrows (`↗`, `→`) pointed LTR in Dari/Pashto; `academic-profile.js` used Iranian Persian terms (`فوق لیسانس`, `دکتری پزشکی`, `فنی و حرفه‌ای`); footer used `داشبورد` instead of `پیشخوان`. | Added `.bx-dir-icon` RTL mirroring (`scaleX(-1)`) across hero, story, opportunities, and PathFinder arrows (preserving downward mobile connectors), enforced `letter-spacing: 0` in RTL and `unicode-bidi: isolate` on counters/indices, aligned Afghan Dari academic terms (`ماستری`, `داکتری طب`, `داکتری وترنری`, `تخنیکی و مسلکی`, `انتقال کریدت`), and unified `پیشخوان`. | `src/home-shell.js`, `src/academic-profile.js`, `src/home-copy.js`, `src/workspace-refinements.css` |
| 12 | **Preserve immutable `unknown` semantics, evidence provenance, privacy disclosures & official-source requirements** | Must not weaken or obscure any honesty/provenance safeguard. | Verified all `unknown` states, `.research-notice`, `.research-cautions`, `.research-storage-note`, `.v0-system-disclaimer`, `.v0-clarity-note`, `.v0-integrity-note`, `.bx-hero-note`, `trust-explainer`, and `60/60` eligibility evaluation cases remain intact. | All changed files |

---

## 2. Measured Before / After Homepage Heights

### Total Homepage Height Across All 6 Viewports × 3 Languages

| Viewport | EN Before | EN After | EN Delta | FA Before | FA After | FA Delta | PS Before | PS After | PS Delta |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **320 px** | 14,815 px | 13,693 px | -1,122 px (-7.6%) | 14,396 px | 13,147 px | -1,249 px (-8.7%) | 14,701 px | 13,477 px | -1,224 px (-8.3%) |
| **390 px** | 13,582 px | 12,281 px | -1,301 px (-9.6%) | 13,595 px | 12,258 px | -1,337 px (-9.8%) | 14,007 px | 12,682 px | -1,325 px (-9.5%) |
| **768 px** | 11,063 px | 9,745 px | -1,318 px (-11.9%) | 11,114 px | 9,946 px | -1,168 px (-10.5%) | 11,472 px | 10,267 px | -1,205 px (-10.5%) |
| **1024 px** | 8,168 px | 7,086 px | -1,082 px (-13.2%) | 8,217 px | 7,107 px | -1,110 px (-13.5%) | 8,458 px | 7,348 px | -1,110 px (-13.1%) |
| **1440 px** | 8,876 px | 7,477 px | **-1,399 px (-15.8%)** | 8,950 px | 7,589 px | **-1,361 px (-15.2%)** | 9,093 px | 7,656 px | **-1,437 px (-15.8%)** |
| **1920 px** | 9,039 px | 7,487 px | **-1,552 px (-17.2%)** | 9,114 px | 7,599 px | **-1,515 px (-16.6%)** | 9,257 px | 7,666 px | **-1,591 px (-17.2%)** |

*(Compared against the live production audit baseline of ~13,644 px on English desktop, `7,477 px` represents a **-6,167 px / -45.2% reduction**.)*

### Per-Section Heights (English Desktop `1440 px`)

| Section | Before | After | Delta |
|---|---:|---:|---:|
| Header (`.header`) | 70 px | 70 px | 0 px |
| Hero (`.bx-hero`) | 721 px | 611 px | -110 px (-15.3%) |
| Hero visual (`.v0-story-visual`) | 570 px | 496 px | -74 px (-13.0%) |
| Sticky story nav (`.v0-story-thread`) | 62 px | 56 px | -6 px (-9.7%) |
| Chapter 1 — Profile (`#how`) | 986 px | 885 px | -101 px (-10.2%) |
| Chapter 2 — Requirements (`#requirements-story`) | 942 px | 825 px | -117 px (-12.4%) |
| Chapter 3 — Clarity (`#clarity`) | 688 px | 563 px | -125 px (-18.2%) |
| Chapter 4 — Evidence (`#evidence`) | 575 px | 486 px | -89 px (-15.5%) |
| Chapter 5 — Uncertainty (`#uncertainty`) | 553 px | 470 px | -83 px (-15.0%) |
| Chapter 6 — Next steps (`#journey`) | 717 px | 562 px | -155 px (-21.6%) |
| Evidence support (`.v0-support-section`) | 805 px | 671 px | -134 px (-16.6%) |
| Assessment integrity (`.v0-integrity-section`) | 865 px | 758 px | -107 px (-12.4%) |
| Selected opportunities (`#editorial-selected`) | 719 px | 653 px | -66 px (-9.2%) |
| Closing CTA (`.v0-closing-section`) | 576 px | 485 px | -91 px (-15.8%) |
| Footer (`.bx-footer`) | 375 px | 327 px | -48 px (-12.8%) |
| **Total English `1440 px` Homepage** | **8,876 px** | **7,477 px** | **-1,399 px (-15.8%)** |

### Mobile Scholarship Discovery (`#/find` — Y-offset to First Scholarship Card)

| Viewport × Locale | Before | After | Improvement |
|---|---:|---:|---:|
| `320 px` EN | 1,313 px | 888 px | **-425 px (-32.4%)** |
| `390 px` EN | 1,210 px | 827 px | **-383 px (-31.7%)** |
| `390 px` FA | 1,198 px | 810 px | **-388 px (-32.4%)** |
| `390 px` PS | 1,207 px | 790 px | **-417 px (-34.5%)** |
| `768 px` EN | 928 px | 782 px | **-146 px (-15.7%)** |

---

## 3. Automated Verification & Accessibility Results

All verification checks ran against the production `vite build` output on `work/visual-ux-remediation-2026-12-20`:

1. **`npm run build`**: Passed (`507` modules transformed, clean bundle).
2. **`npm test`**: Passed (**all unit tests + new `tests/visual-ux-remediation.test.js` + research freshness 13/13 OK**).
3. **`npm run test:evaluation`**: Passed (**60/60** eligibility evaluation cases across EN/FA/PS).
4. **Custom Playwright Before/After Visual-UX Audit (`320, 390, 768, 1024, 1440, 1920 px` × `en, fa, ps`)**:
   - **48 before + 48 after screenshots** captured across Homepage, `#/find`, `#/check`, `#/prepare`, Account Dialog, and Dashboard.
   - **Horizontal overflow**: `0` violations across all widths/locales/views.
   - **Clipped navigation**: `0` violations.
   - **Sticky-header back-link / heading occlusion**: `0` violations.
   - **Tiny `<11px` hero visual text**: `21 → 0`.
   - **axe-core WCAG 2.1 AA**: `0` violations.
   - **Keyboard navigation**: Verified Tab order, visible focus outlines, Skip-to-content targeting `#bx-workbench-title` / `#top`, and Escape closing the account dialog with focus returned to `.account > summary`.
5. **`node verification/animation-accessibility.mjs`**: Passed (`6/6` cases — scroll-driven contrast sweep across EN/FA/PS at `390px` and `1440px`, reduced-motion compliance).
6. **`node verification/public-route-matrix.mjs`**: Passed (**72 screenshots** across 4 routes × 3 locales × 6 widths, WCAG 2.2 AA axe, touch targets ≥ 24px, reflow, reduced motion, keyboard & dialog focus).
7. **`node verification/research-browser.mjs`**: Passed (EN, FA, PS — search, save, reload, export, clear, strict filters, mobile layout, axe, zero POST requests).
8. **`node verification/signed-out-browser.mjs`**: Passed (`signedOut`, `notConfigured`, `offline` × EN/FA/PS).
9. **`node verification/audit-remediation-browser.mjs`**: Passed.
10. **Authenticated Student Dashboard (`firebase emulators:exec --only auth "node verification/workspace-visual.mjs"`)**: Passed (**32/32 scenes** across EN, FA, PS at `320`, `390`, `768`, `1280 px` with axe WCAG 2.1 AA and zero overflow).
