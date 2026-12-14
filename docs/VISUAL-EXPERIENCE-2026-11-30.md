# BursYar visual experience pass — 30 November 2026

**Working branch:** `work/astra-visual-experience`
**Integrated base:** `6b52006` — current head of PR #130 (`work/academic-profile-workspace`), containing merged PR #132. The visual commit was rebased onto it.
**Delivery:** pushed and open as PR [#134](https://github.com/AfghanistanianHub/BursYar/pull/134); visual implementation commit `a88cdf5`; Vercel preview [`bursyar-git-work-astra-visual-experience-afghan-hub-s-projects.vercel.app`](https://bursyar-git-work-astra-visual-experience-afghan-hub-s-projects.vercel.app) (Vercel Authentication; owner sign-in required). See section 8.

The supplied Vercel preview (`bursyar-fnudba3qa-…`) redirects to Vercel Authentication, and no homepage screenshot was attached to this conversation. The baseline was therefore rendered locally from the same base commit with the project's own Chromium, over the production build, at every viewport and language listed below. No claim in this document depends on the deployed preview.

---

## 1. What the baseline actually looked like

The rendered baseline (see `before-hero-*.jpg`, `before-instrument-en-1440.jpg`, `before-page-en-1440.jpg`) had these concrete deficiencies:

1. **The canopy was an icon ring.** Twelve generic outline icons (person, microphone, envelope, globe, monitor, document) on a semicircle, with two pulsing rings around the emblem. It communicated "network" rather than "documents read against requirements", and the repetitions competed with the headline.
2. **The canopy was disconnected from the hero.** It was a full-width decorative band above a two-column statement/instrument, with a tiny caption that did not explain the relationship.
3. **The interactive demonstration read as an administrative form.** A 152 × 90 px transcript thumbnail fed a select, two status rows and a "next step" box. The document was too small to establish credibility and the relationship between source, evidence and requirement was hidden.
4. **The Dari reader clipped its own document.** A flex item with a fixed 152 px width and a longer RTL button label collapsed the transcript; the screenshot showed a sliver of page text.
5. **The hero was vertically unbalanced.** The statement was centred against a much taller card, leaving a large accidental void under the canopy; on mobile the demonstration started far below the first screen.
6. **The interior carried a second identity.** `workspace-theme.css` overrode the warm-paper palette with a cool slate palette (`#f5f7fb` / `#385675`) and 12–14 px card radii, while the landing page used `#FEFDFB` / `#1E3A5F`.
7. **The scroll narrative had no shared chapter language.** Two strong editorial scenes existed, but the reader had no visible sequence connecting documents → evidence → requirements → next step.

---

## 2. What was implemented

### 2.1 The canopy: a document frieze with an evidence path

`src/hero-cables-reference.js` / `.css`

- Twelve **miniature paper sheets** replace the icon circles. Student records on the left are cream sheets with ruled lines, a warm evidence band or a portrait/identity mark; published sources on the right are cooler sheets carrying a navy seal, paragraph rules, a deadline mark or a source link. Each carries an accessible `<title>`.
- Four secondary records drop out on phones, leaving eight; the geometry, tested hub radius, emblem, band crop and mobile aspect ratio are unchanged.
- The two pulsing emblem rings are gone. The emblem is a measured instrument: a single fine ring, an inner rule and four tick marks. A soft halo remains to hold the centre.
- **Two evidence dots travel the wings toward the hub** — documents in, published requirements in — and the sheet nearest each dot receives a quiet emphasis. The documents themselves no longer orbit; the motion describes the relationship rather than shuffling decoration.
- The **pause control is inside the legend row**, labelled "Pause evidence flow" (localized), with a 44 px target. It is no longer loose punctuation at the edge of the arc.
- The legend and caption now state the relationship: *Student records — your records, read against published requirements — Published sources.*
- The dot motion stops under `prefers-reduced-motion`. The diagram is complete without animation.

### 2.2 The hero: one four-stage reading instrument

`src/hero-document-demo.js`, `src/evidence-instrument.css`, `src/hero-cables-reference.css`

The hero now has one instrument with explicit stages, and the statement column aligns with its top edge instead of floating in the middle of the row.

- **01 Original document.** A 216 px-wide portrait transcript facsimile (254 px on phones) with a university letterhead, student identity, programme, five courses with credits and grades, GPA, an awarded-degree band, a drawn registrar seal and three numbered annotation leaders. It is labelled `SAMPLE · NOT AN OFFICIAL DOCUMENT`, `SAMPLE DATA` and "Issued for demonstration only · sample data". The document is a Latin-script facsimile because the documents students hold are; the surrounding interface is fully localized.
- **02 Evidence recognised.** Three extracted facts — institution, degree awarded, field — are numbered to match the annotation leaders, with a source line ("Page 1 of 2 · highlighted line") and an honest note that nothing is sent to a university.
- **03 Institutional comparison.** A clearly labelled *sample programme* requirement ("A master's programme asks for a completed bachelor's degree", tagged "Sample, not a live scholarship") sits above the editable qualification example. The verdict now carries a **reason**: "This qualification meets the sample bachelor's requirement" / "An associate degree sits below this sample bachelor's requirement". The language requirement remains `Not determined` with its own explanation; the sample never asserts language evidence it does not contain.
- **04 Next educational action.** A distinct next-step block derived from the comparison: check accepted language tests when the degree meets the sample requirement, otherwise check the programme's minimum degree requirement.
- A labelled hand-off rule ("Evidence extracted ↓") connects stages 02 and 03. After reading, the connector and degree band change state.
- The select is still disabled until "Read sample" is used; the interaction, `aria-live`, focus handling and hint behaviour are preserved. The heading is now a real `<h2>` for screen-reader navigation.
- The claim is deliberately **"Illustrative logic · not AI or issuer verification"**. No new AI capability is implied.

The statement column gains a compact **01 Document · 02 Evidence · 03 Requirements · 04 Next step** rail that ties the headline to the instrument and uses the otherwise empty lower measure. It is hidden below 760 px, where the instrument already numbers its own stages and screen space is scarce.

### 2.3 Story chapter rail

`src/main.js`, `src/evidence-instrument.css`

- The approved evidence and discovery scenes are **preserved**, including their scroll-driven styles, static fallbacks and reduced-motion rules.
- A four-chapter rail (`Documents / Evidence / Requirements / Next step`, localized) sits inside the navy evidence scene, with chapter 02 marked `aria-current="step"` and a fine gold rule. It gives the reader the sequence the two scenes always implied without adding a carousel, pinning or invented interaction.

### 2.4 Interior design tokens

`src/workspace-theme.css`

- The interior slate palette is replaced by the approved identity: `#FEFDFB` page, `#FFFDF8` surface, `#1A1A1A` ink, `#5F5B55` muted, `#D8D0C8` rules, `#1E3A5F` navy, warm accent `#8A5A18`.
- Panel and form radii move from 12–14 px to 2 px; card, source panel, academic fieldset, language rows and options share the editorial corner. The document dropzone keeps its own dashed-paper language.
- The document, PathFinder and research surfaces were re-captured on the unified palette. This is a **system alignment**, not a redesign of every authenticated screen; see limitations.

### 2.5 Responsive and RTL

- The hero is a two-column spread from 1024 px, a single column below; the instrument is capped at 640 px on portrait tablets.
- The source sheet and extracted facts use an explicit grid (`minmax(160px,216px) minmax(0,1fr)`) instead of a flex row with a fixed thumbnail. The RTL clipping is fixed by construction: the sheet has a stable column, `min-width:0` on the fact column, and `overflow-wrap:anywhere` on values. The sheet remains `direction:ltr` because the document is Latin.
- The facts, headline, rail, connector and next-step block all use logical properties and mirror naturally in Dari and Pashto. The arrow in the RTL read button is mirrored; the document and its annotation numbers are not.
- At 320–380 px the site navigation wraps with a 12 px gap instead of crushing against the logo.
- Phones hide the duplicate stage rail, stack the sheet above its facts, and make the read action full-width. The comparison and next action remain one column.
- The full 3 language × 9 width matrix (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920) measured **0 horizontal overflow and 0 offending elements**. See `responsive-matrix.json`.

---

## 3. Before and after evidence

All images are in the same folder. The baseline and final renders use the same Chromium, production build, language preference and viewport; screenshots are viewport captures unless marked full page.

| # | Viewport | Language | Component | Before | After | Original weakness → design decision |
|---|---|---|---|---|---|---|
| 1 | 1440 × 900 | en | Hero | [before](design/visual-experience-2026-11-30/before-hero-en-1440.jpg) | [after](design/visual-experience-2026-11-30/after-hero-en-1440.jpg) | Icon ring and form-like card → document frieze and four-stage instrument; statement aligned to the instrument top; stage rail fills the lower measure. |
| 2 | 1440 × 900 | fa | Hero / RTL | [before](design/visual-experience-2026-11-30/before-hero-fa-1440.jpg) | [after](design/visual-experience-2026-11-30/after-hero-fa-1440.jpg) | Transcript clipped to a sliver → stable source column; mirrored instrument, facts and rail; Legal RTL spacing. |
| 3 | 1440 × 900 | ps | Hero / RTL | [before](design/visual-experience-2026-11-30/before-hero-ps-1440.jpg) | [after](design/visual-experience-2026-11-30/after-hero-ps-1440.jpg) | Same clipping and balance defects in Pashto → full source sheet, localized stage rail, native reading direction. |
| 4 | 390 × 844 | en | Hero | [before](design/visual-experience-2026-11-30/before-hero-en-390.jpg) | [after](design/visual-experience-2026-11-30/after-hero-en-390.jpg) | Centred statement, detached form, duplicate controls → aligned copy, full-width primary action, stacked instrument, hidden duplicate rail. |
| 5 | 390 × 844 | fa | Hero | [before](design/visual-experience-2026-11-30/before-hero-fa-390.jpg) | [after](design/visual-experience-2026-11-30/after-hero-fa-390.jpg) | RTL document clipped; CTA labels crowded → stable sheet, comfortable wrapping, mirrored controls. |
| 6 | 390 × 844 | ps | Hero | [before](design/visual-experience-2026-11-30/before-hero-ps-390.jpg) | [after](design/visual-experience-2026-11-30/after-hero-ps-390.jpg) | Same → full-width sample sheet and localized facts. |
| 7 | 1440 × ~960 crop | en | Instrument | [before](design/visual-experience-2026-11-30/before-instrument-en-1440.jpg) | [after](design/visual-experience-2026-11-30/after-instrument-en-1440.jpg) | Thumbnail + select → transcript with annotations, extracted facts, reasoned comparison and next action. |
| 8 | 1440 full page | en | Homepage | [before](design/visual-experience-2026-11-30/before-page-en-1440.jpg) | [after](design/visual-experience-2026-11-30/after-page-en-1440.jpg) | Canopy, hero and story lacked one visual language → shared paper, navy and serif system, chapter rail. |
| 9 | 390 full page | en | Homepage | — | [after](design/visual-experience-2026-11-30/after-page-en-390.jpg) | Mobile composition checked end to end. |
| 10 | 1440 × 900 | en | Evidence story | — | [after](design/visual-experience-2026-11-30/after-story-en-1440.jpg) | Adds the four-chapter rail; preserves the approved scene and its motion. |
| 11 | 1440 × 900 | en | PathFinder | — | [after](design/visual-experience-2026-11-30/after-pathfinder-en-1440.jpg) | Unified paper/navy tokens, square panels, editorial timeline. |
| 12 | 1440 × 900 | en | Documents / profile | — | [after](design/visual-experience-2026-11-30/after-documents-en-1440.jpg) | Removes the cool slate second identity; the document reader keeps its dotted-paper and line-art language. |
| 13 | 1440 × 900 | en | Research listing | — | [after](design/visual-experience-2026-11-30/after-research-en-1440.jpg) | Warm surface and navy rules replace the slate system. |

**Interactive evidence:** after pressing "Read sample", the instrument reports `data-status="met"`, the reason "This qualification meets the sample bachelor's requirement", and the next action "Check accepted language tests" in English, Dari and Pashto. The same interaction was verified in the three languages at 1440. The degree select remains editable and switches to `not_met` with the associate option.

---

## 4. Accessibility

- **axe-core (WCAG 2.0/2.1 A and AA): 0 violations** in 6 cases — en/fa/ps × 1440/390. The first pass found one 4.34:1 contrast failure on the stage index; it was corrected to `#1E3A5F` and the suite re-run clean. Raw JSON is available in the working evidence folder.
- **Reduced motion:** the evidence dots stop, the pause control is hidden, and all four stages remain complete and readable. No information depends on animation.
- **Pause control:** 44 px minimum target, visible label, keyboard operable, focus ring; it preserves state across a language re-render.
- **No horizontal overflow:** 27/27 language × width cells (320–1920).
- **Semantics:** the comparison is a real `<h2>`; the sample transcript is a labelled figure with presentational SVG; verdicts are in a live region; the select is described by its hint; the read button controls the select.
- **Color is not the only signal:** each verdict pairs a label with a written reason; unknown is explicitly "Not determined"; the sample requirement is tagged separately from a live scholarship.

---

## 5. Performance (indicative, local production builds)

Median of 3 fresh loads, same machine, same local static server, before (`8e55236`) and after (final build). These are build-to-build comparisons in this environment, **not production Lighthouse claims**.

| Lang | Viewport | LCP before → after | CLS before → after | Transfer before → after | Load before → after |
|---|---|---|---|---|---|
| en | 1440 | 128 → 124 ms | 0.0092 → 0.0133 | 277 → 282 KB | 99 → 106 ms |
| en | 390 | 104 → 108 ms | 0.0009 → 0.0010 | 277 → 282 KB | 102 → 113 ms |
| fa | 1440 | 124 → 136 ms | 0.0019 → 0.0023 | 390 → 394 KB | 137 → 145 ms |
| fa | 390 | 112 → 124 ms | 0.0066 → 0.0019 | 390 → 394 KB | 120 → 134 ms |
| ps | 1440 | 140 → 144 ms | 0.0022 → 0.0021 | 540 → 545 KB | 155 → 150 ms |
| ps | 390 | 112 → 128 ms | 0.0055 → 0.0040 | 540 → 545 KB | 133 → 141 ms |

The implementation adds about 5 KB and no new runtime dependency; LCP moves within 0–16 ms. CLS remains far below the 0.1 "good" threshold; the one increase (en 1440, 0.0092 → 0.0133) is font-swap/hero layout, not a layout jump visible to the reader. The hero is taller because the instrument now contains the document, evidence, comparison and next action; the earlier card hid that work.

---

## 6. Verification actually run

| Check | Result |
|---|---|
| `npm test` | **825 / 825 pass**, 0 fail (includes the research gate) |
| `npm run build` | exit 0; entry 167.43 kB (gzip 50.18), PDF runtime 365.18 kB (gzip 107.81) |
| Focused visual contracts (`hero-geometry`, `editorial-storytelling`, `mission-07`, `mission-14`) | pass |
| `verification/typography-probe.mjs` | **6 / 6 cases pass**, no external font requests, transcript Inter + localized facts in the language face |
| axe-core 3 languages × 2 widths | 0 violations |
| Responsive overflow matrix 3 languages × 9 widths | 0 overflow, 0 offenders |
| Read-sample interaction | met/reason/next in en, fa, ps |
| Visual captures | 3 languages × 9 widths + full pages, story, PathFinder, documents, research |

**Not run:** `verification/browser.mjs` (needs the API/emulator harness and a running backend), the full persona browser matrix, and authenticated document/profile/dashboard journeys. The browser test file was updated for the new motion contract but has not been executed in this environment. CI will be the first full-harness run once the branch is pushed.

### Test-contract updates (intentional, not weakened)

- `tests/hero-geometry.test.js`: the old test required the pause control to be absolutely positioned and the transcript to be a fixed 152 px flex item. The new composition integrates the control into the legend, anchors the documents, moves the evidence dots, and gives the sheet a grid column. The rewritten tests assert those new invariants and still check the geometry, band crop, emblem and touch target.
- `tests/mission-07-visual.test.js`: the old assertion locked the interior to the cool slate tokens. It now asserts the approved paper/navy identity and 2 px panel radius, plus the existing `theme-color` agreement.
- `verification/browser.mjs`: the motion assertion now checks that the evidence dot moves and freezes on pause, instead of requiring the documents themselves to orbit.
- `verification/typography-probe.mjs`: reads the transcript row (Inter) and the localized extracted fact separately, so it now verifies both the Latin facsimile and the language-specific interface face.

---

## 7. Limitations and not yet delivered

- **Delivered, not merged.** The visual implementation is pushed on `work/astra-visual-experience` and open as PR #134 against `work/academic-profile-workspace`. It is not merged; `main` and production are untouched.
- **No pixel verification of the deployed preview.** Vercel Authentication protects the preview; deployment integrity was verified from Vercel metadata (branch, exact visual commit `a88cdf5`, READY/STAGED), while rendered verification used local production builds. The owner must sign in to see the deployed page.
- **Interior:** the palette and corner system are unified, and the public documents/PathFinder/research surfaces were re-captured. The authenticated document reader, academic profile, dashboard and assessment screens were not redesigned screen by screen; that remains the next visual batch.
- **Scroll narrative:** the approved evidence/discovery scenes and their motion are preserved and now carry a chapter rail. The full seven-scene rebuild suggested in the brief was not attempted.
- **Dari and Pashto:** layout, mirroring, truncation and font coverage were verified in the browser; the new and existing copy has **not** been reviewed by a fluent human reviewer. No such validation is claimed.
- **No physical-device testing.** Viewports were emulated in Chromium (320–1920); iOS Safari and low-end Android performance are not measured.
- **No production deployment, no main-branch change, no force-push, no paid inference, no paid assets, no Vercel Agent Review.**

---

## 8. Delivery record

Delivered on 30 November 2026 from the cloud worktree:

- **Feature branch:** `work/astra-visual-experience`, pushed explicitly (no implicit destination, no force push).
- **Integrated base:** `6b52006` (PR #130 head, including merged PR #132); the visual commit was rebased onto it.
- **Visual implementation commit:** `a88cdf5` — the commit that contains every source, test, evidence and image change described here.
- **Pull request:** [#134](https://github.com/AfghanistanianHub/BursYar/pull/134), base `work/academic-profile-workspace`, 34 files, +1,553/−414.
- **Vercel preview:** `https://bursyar-git-work-astra-visual-experience-afghan-hub-s-projects.vercel.app` — branch alias for deployment `dpl_6CHGnjGB4cYikVrQ2iygokhjeXJj`, built from `a88cdf5` and observed READY/STAGED. SSO protection remains enabled (`deploymentType: all`); the owner must be signed in to the Vercel team. A 302 to the login from an unauthenticated client is the protection response, not a failed deployment.
- **CI:** `BursYar web checks` run `46525517677` on `a88cdf5`; the final check status is attached to PR #134. Locally, `npm test` (825/825), `npm run build`, the typography probe (6/6), the 30-cell responsive probe and the animation/accessibility gate (6/6) all pass on this tree.
- **Remaining:** owner visual review and merge. This branch is not merged and `main` is untouched.

A later docs-only commit adds this delivery record; it does not change runtime code or the visual implementation.
