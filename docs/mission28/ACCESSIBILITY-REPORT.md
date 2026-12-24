# Mission 28 — Accessibility Acceptance Report

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Raw Evidence: [`evidence/raw/suite5-visual-a11y-perf.json`](evidence/raw/suite5-visual-a11y-perf.json)

---

## 1. Honest Status of Manual Screen-Reader Testing (`M26-B04`)

- **Manual VoiceOver / NVDA Screen-Reader Acceptance:** **`NOT TESTED`**
- **Reason:** Neither macOS VoiceOver nor Windows NVDA is installed or available in this headless Ubuntu Linux remote environment.
- **Policy Compliance:** Automated checks, programmatic focus assertions, and DOM accessibility-tree inspections below **do not** substitute for real manual screen-reader testing. Gate `M26-B04` remains **OPEN** and must be completed manually with VoiceOver or NVDA before public release.

---

## 2. Automated & Keyboard Accessibility Checks Executed (Live-Service Local Browser)

| Check | Outcome | Observed Detail |
| --- | --- | --- |
| Page landmarks & skip link (`a11y-01`) | **PASS** | Verified `header`/`banner`, `nav`/`navigation`, `main`, and skip-to-main-content link present (`landmarks: { header: true, nav: true, main: true, skipLink: true }`). |
| Hero transcript accessible name (`instrument.paperAria`, Mission 32 row #317) | **PASS** | Verified exact `svg[role="img"][aria-label]` in all 3 locales:<br>• EN: `"Sample academic transcript from Kabul University"`<br>• FA: `"نمونهٔ ترانسکریپت تحصیلی از دانشگاه کابل"`<br>• PS: `"د کابل پوهنتون د تحصیلي کارنامې بېلګه"` |
| Auth dialog keyboard open (`Enter`), `Escape` close & focus return (`a11y-02`) | **PASS** | Focusing `.site details.account > summary`, pressing `Enter` opened `.account-dialog`; pressing `Escape` closed the dialog and returned focus to `SUMMARY`. |
| 200% text zoom & reflow (`a11y-03`, WCAG 1.4.4 / 1.4.10) | **PASS** | Setting `document.documentElement.style.fontSize = '200%'` at both `1024 px` and `1440 px` produced **0 px** horizontal overflow (`zoomOverflows: []`). |
| `prefers-reduced-motion: reduce` (`a11y-04`) | **PASS** | Reduced-motion media query matched and rendered cleanly without errors. |
| Unlabeled visible buttons across 114 responsive cells | **PASS** | `unlabeledButtonCount === 0` across all 27 public cells and 87 dashboard cells. |
| **Erasure confirmation heading (`#dashboard-saved-reconcile-title`) & Tab order (`a11y-05`, Mission 32 `d0fcdb6`)** | **PASS (Programmatic Focus) / OPEN HUMAN GATE (Auto-Focus Arrival)** | Tested live at **`320 px`** in **EN, FA (RTL), and PS (RTL)** (`evidence/screenshots/m28-erasure-focus-ps-320.png`):<br>1. `#dashboard-saved-reconcile-title` has `tabindex="-1"` (programmatically focusable, kept out of natural Tab order).<br>2. After programmatic `.focus()` on `#dashboard-saved-reconcile-title`, `Tab` → `[data-saved-reconcile-keep]`, `Tab` → `[data-saved-reconcile-discard]` passed in **EN, FA, and PS**.<br>3. **Critical Observation (matching Mission 32 handoff):** When the erasure prompt first appears on `#dashboard/saved`, `document.activeElement.id` is **`"dashboard-title"`**, **not** `"dashboard-saved-reconcile-title"`. Production code does not automatically move keyboard focus to the newly rendered erasure prompt; it relies on `aria-live="polite"` on `.dashboard-saved-reconcile`. Real screen-reader announcement and keyboard arrival experience must therefore be verified manually with VoiceOver/NVDA (`M26-B04`). |

---

## 3. Manual Screen-Reader Checklist Deferred to Human Tester (`M26-B04`)

When running VoiceOver (macOS Safari) or NVDA (Windows Chrome/Firefox), the human accessibility reviewer must manually verify:
1. Landmarks (`banner`, `navigation`, `main`, `contentinfo`) and skip link announcement in EN, FA, and PS.
2. Auth dialog open, form field labels, wrong-password `role="alert"` announcement, and `Escape` focus return.
3. Document upload file picker, consent checkbox label, PDF progress live region, and PDF reader controls.
4. Eligibility status (`unknown` vs `not_met` vs `met`) and student-owned task toggle announcements.
5. **Erasure confirmation prompt:** Confirm whether VoiceOver/NVDA announces `.dashboard-saved-reconcile` (`aria-live="polite"`) reliably when focus is on `#dashboard-title`, and whether a keyboard-only user can immediately reach Keep and Discard in EN, FA (RTL), and PS (RTL).
6. Hero transcript image accessible name (`instrument.paperAria`) and AI consent / unavailable-provider heading announcements.
