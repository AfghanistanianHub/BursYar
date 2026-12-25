# Mission 19 — Visual Audit (`VISUAL-AUDIT.md`)

- **Repository**: `AfghanistanianHub/BursYar`
- **Baseline Branch**: `work/mission18-release-ready-2026-12-20`
- **Verified Baseline SHA**: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Working Branch**: `work/mission19-final-visual-refinement`
- **Audit Scope**: Targeted visual quality, responsive UX, accessibility, and trilingual (EN/FA/PS) typography refinement across `320`, `360`, `390`, `430`, `768`, `1024`, `1440`, and `1920` px viewports.

---

## 1. Baseline Audit Method

Before editing any file, the unmodified Mission 18 release-candidate baseline (`fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) was built (`npm run build`) and audited in Chromium Playwright across:

- **8 viewport widths**: `320`, `360`, `390`, `430`, `768`, `1024`, `1440`, `1920` px
- **3 locales**: English (`en`, LTR), Afghan Dari (`fa`, RTL), Pashto (`ps`, RTL)
- **Routes & states**: Homepage (`/`), Scholarship Discovery (`#/find` collapsed & expanded filters), Source Review (`#/check`), Document & Profile Preparation (`#/prepare`), Mobile Navigation Drawer (`.bx-menu`), Account Dialog (`details.account > dialog`), and 200% root text zoom (`font-size: 200%` at `1440px`)
- **66 paired baseline screenshots** (`mission19-before/*.png`) were captured and visually inspected alongside programmatic DOM/layout/axe metrics (`mission19-before/metrics.json`).

---

## 2. Reproduced Baseline Defects (VIS-01 through VIS-10)

| ID | Area | Exact Baseline Finding on `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` | Evidence / Measurement |
| :--- | :--- | :--- | :--- |
| **VIS-01** | Multilingual typography | Orphaned single-word prepositions in story chapter & closing headings: Dari `«با»` alone above `<br><em>آنچه دارید شروع کنید.</em>` (`src/approved-story-copy.js` L102, L190); Pashto `«له»` alone above `<br><em>هغه څه پیل کړئ چې لرئ.</em>` (L198, L287). Missing space before `<br>` in `src/home-shell.js` also concatenated words in `textContent` / screen readers (`باآنچه`, `لههغه`, `withwhat`). | `headingOrphans.fa_390.docHeading.words = 1` (`"با"`), `ps_390.docHeading.words = 1` (`"له"`), `home_how_fa_390.png` |
| **VIS-02** | Homepage illustration readability | `.v0-story-visual` readiness card used `11px` muted `#475569` secondary labels, plain-text `Example analysis` label that lacked visual badge separation from live analysis headers, and tight vertical clearance between `.v0-card` and `.v0-caption`. | `src/workspace-refinements.css` L719–L824, `home_hero_en_1440.png` |
| **VIS-03** | Document-first mobile usability | On `390×844` `#/prepare`, lengthy privacy copy, a `268px`-tall sign-in block, a 4-stage box, and the format `<details>` block pushed `#document-upload-form` to `979px` (`1,005px` FA / `958px` PS), `input[type=file]` to `1,109px` (`1,131px` FA / `1,084px` PS), and the manual-profile alternative `.bx-nodoc-skip` to `1,875px` (`1,901px` FA / `1,820px` PS). | `prepareMetrics.en_390`: `formY = 979`, `fileInputY = 1109`, `noDocSkipY = 1875`; `prepare_en_390.png` |
| **VIS-04** | Scholarship filters | `.research-filters` remained 2-column down to `320px`, compressing `#research-country` to **`133px`** at `390px` (`98px` at `320px`) and visibly truncating `"همهٔ کشورها و مناطق"` to `"همهٔ کشورها و منا"` in Dari. | `findMetrics.fa_390`: `countryWidth = 133`, `filterCols = 2`; `find_filters_fa_390.png` |
| **VIS-05** | Scholarship card hierarchy | Institution/programme, status pill, funding label, dates, and caution list had uniform weight and borders, reducing scan speed across multilingual cards while preserving mandatory research warnings. | `find_en_390.png`, `find_fa_390.png`, `src/design-system.css` L905–L920 |
| **VIS-06** | Workbench design coherence | Nested spacing and surface contrast varied between homepage editorial sections and `#tools` (`#assistant`, `#documents`, `#research-explorer`, `#pathfinder`). | `check_fa_390.png`, `prepare_en_390.png`, `find_en_390.png` |
| **VIS-07** | Source review & AI availability | In `src/ai-consent.js`, `title` (`Optional AI reading with Amazon Bedrock`) and the full 5-line AWS privacy paragraph rendered whenever `section.hidden = false` — including during `offer.checking` and `offer.blocked` (`loadError` / `notEnrolled`) states before any AI offer was confirmed. | `src/ai-consent.js` L79–L88 |
| **VIS-08** | True RTL & bilingual content | `src/workspace-refinements.css` L1421 forced `text-align: end` on `input[type="url"]`, `input[type="email"]`, `input[type="date"]`, and `input[type="number"]` in RTL locales, pushing `https://` to the right edge in `#source-url` and right-aligning email entry in Dari/Pashto. | `checkMetrics.fa_390.urlTextAlign = "end"`, `accountMetrics.fa_320.emailTextAlign = "end"`, `check_fa_390.png`, `account_fa_320.png` |
| **VIS-09** | Mobile navigation & account dialog | At `320px` RTL, `.bx-menu-panel` (`min(260px, ...)`) floated away from the viewport edge leaving an awkward gap; `.account-dialog` reached `788–790px` height on mobile without an explicit `max-block-size` scroll cap; `.bx-password-toggle` (`72px` min) crowded narrow `320px` password fields. | `nav_mobile_fa_320.png`, `account_fa_320.png`, `accountMetrics.en_320.dialogH = 789` |
| **VIS-10** | Accessibility & 200% text zoom | At `200%` root text zoom (`1440px` EN), `.site .header` did not wrap, causing `.header-tools` and `.header-start` to overflow horizontally by **`160px`** (`scrollWidth = 1600` vs `clientWidth = 1440`). | `zoom200.home_en_1440.overflow = 160` |

---

## 3. Preserved Invariants Verified Before Editing

- Warm editorial palette (`#FEFDFB` paper, `#1A1A1A` ink, `#1E3A5F` navy, `#D8D0C8` neutral border, `#3158D8` accent) preserved.
- Newsreader, Inter, Vazirmatn, and Noto Naskh Arabic typography stacks preserved.
- Zero modifications to `engine/`, authentication/verification engine logic, Firebase settings, Phase C policies, research warnings, or evaluation clocks.
