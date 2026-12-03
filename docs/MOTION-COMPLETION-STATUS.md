# Motion recovery and completion status

Mission: recover, verify and finish the approved-homepage Motion remediation.
Branch: `work/restore-approved-ai-studio-hero`.
Last updated by the recovery mission on 2026-12-03.

This file is the resume point. Do not mark an item complete without re-running
the named evidence command on the commit under test.

## 1. Recovery snapshot

| Item | Value |
| --- | --- |
| Local HEAD on arrival | `31ddc2c` (`Fix scroll CLS and complete motion integration`) |
| Origin HEAD on arrival | `f6de0d8` (`Cross-check saved research HTML with Crawl4AI`) |
| Action taken | Fast-forwarded the clean local branch to `f6de0d8`; no work discarded |
| Previous remediation commit | `31ddc2c` — homepage CLS fix, PathFinder stagger, detail morph, CI gates |
| Recovery fix commit | `fd9410e` — this mission's audit and test-stability fix |
| Working tree | Clean after `fd9410e`; only gitignored evidence remains |

The previous mission's code and tests were present and valid. Nothing was reset
or overwritten.

## 2. Newly identified defects (this mission)

| ID | Severity | Defect | Resolution |
| --- | --- | --- | --- |
| R1 | High | `f6de0d8` failed CI `verify`: `npm audit --omit=dev` reported high-severity `websocket-driver <0.8.2`. | Added `"websocket-driver": "^0.8.3"` to `overrides`; lockfile updated; `npm audit --omit=dev` now reports 0 vulnerabilities. |
| R2 | Medium | `verification/pathfinder-map-browser.mjs` used a fixed 320 ms sleep and intermittently read an empty animation list before React mounted the map. | Replaced the sleep with `waitForFunction` for the observed opacity animation; reduced-motion still waits then asserts zero animations. No assertion was weakened. |

## 3. Requirement verification

Status vocabulary: VERIFIED COMPLETE / IMPLEMENTED BUT UNVERIFIED /
PARTIALLY COMPLETE / FAILED / NOT STARTED / BLOCKED.

### A. Scroll layout stability — VERIFIED COMPLETE

- Root cause: below-fold workflows and the assistant source form mounted after
  first paint, and lazy workflow height was not reserved, so the document grew
  while the reader scrolled.
- Fixes: `src/main.js` (mount source form before paint, reserve lazy workflow
  height, mount below-fold workflows after idle), `src/homepage-flow.css`,
  `src/style.css`.
- Enforced threshold: `verification/full-page-cls.mjs` asserts `cls <= 0.10`
  across en/fa/ps × 320/390/768/1024/1440/1920, plus no horizontal overflow and
  no page errors. `verification/motion-story-smoke.mjs` independently asserts
  initial and scroll CLS `< 0.1`.
- Result on `fd9410e`: 18/18 combos pass; maximum CLS **0.0465**; every recorded
  shift is at `scrollY = 0` (initial paint), so scroll-induced CLS is **0**.
  Repeated twice more with the same pass and maximum under 0.05.
- Before/after (same probe, pre-fix commit `1fa0bff` vs fixed build):

| Locale | Width | Before | After |
| --- | --- | --- | --- |
| en | 1440 | 0.1764 (first baseline run, failed threshold) | 0.0025 |
| en | 1920 | 0.0532 | 0.0009 |
| fa | 320 | 0.1416 | 0.0018 |
| fa | 768 | 0.1103 | 0.0101 |
| fa | 1440 | 0.0534 | 0.0029 |
| ps | 390 | 0.0468 | 0.0465 |

  Pre-fix values vary with lazy-mount timing and include runs above 0.10; the
  fixed build stayed below 0.05 on every measured run.

### B. Motion primitives — VERIFIED COMPLETE

- The previously unused vendored component `components/motion-primitives/in-view.tsx`
  is now integrated by `src/pathfinder-map.js` (one-time opacity reveal on the
  React Flow map), keeping the upstream MIT notice and blob reference.
- DOM-native adaptation `src/motion-story.js` uses `motion`'s `animate`, `frame`
  and `inView`. No new dependency was added.
- Retained animations are observed executing by
  `verification/motion-story-smoke.mjs` (detail panel, morph outline, in-view
  targets, PathFinder delays) and by `verification/pathfinder-map-browser.mjs`
  (vendored `InView` opacity call).
- Bundle budget `verification/motion-bundle-budget.mjs` (limit 100 KiB gzip,
  Motion kept out of the static entry):

| Asset | Gzip |
| --- | --- |
| Static entry | 57,637 B (56.3 KiB) |
| `motion-story` chunk | 4,364 B (4.26 KiB) |
| Deferred Motion closure incl. shared chunk | 23,336 B (22.8 KiB) |
| Optional budget | 102,400 B (100 KiB) — **22.8% used** |

### C. PathFinder stagger — VERIFIED COMPLETE

- `src/motion-story.js` staggers `.pathfinder-index` targets with increasing
  delays (`index * 0.11`); the map is separate and lazy.
- `verification/motion-story-smoke.mjs` records real `Element.animate` delays for
  en/fa/ps at 390/768/1440 and asserts at least five steps with strictly
  increasing delays under `no-preference` and zero under `reduce`.
- `verification/pathfinder-map-browser.mjs` proves the vendored `InView` runs in
  en/fa, is bypassed for ps/reduced motion, renders 5 nodes, keeps 24×24 links,
  and opens the linked disclosure.
- Result on `fd9410e`: motion smoke 18/18 pass; PathFinder map 3/3 locales pass.

### D. Responsive morphing transitions — VERIFIED COMPLETE

- `src/motion-story.js` captures the source card rect at click time and animates
  an inert outline (`aria-hidden`, `pointer-events:none`) to the panel rect, so
  readable text is never duplicated or scaled. A bounded panel transform is
  used only for small distances. Scroll/resize/dismiss/reduced-motion remove the
  temporary layer.
- `verification/motion-story-smoke.mjs` verifies, for en/fa/ps at 390/768/1440:
  morph executes and is observed; the outline is removed after completion;
  styles are restored; Escape and close dismiss; focus is restored to the
  trigger; `aria-expanded` toggles; reduced motion performs no morph and leaves
  no inline opacity/transform. Both desktop and compact widths are covered.

### E. Professional visual quality — VERIFIED COMPLETE

- Editorial, document-first layout preserved; no humans, no decorative imagery.
- `verification/responsive-probe.mjs`: 30/30 locale × viewport combinations pass
  (en/fa/ps × 320/360/390/430/768/1024/1280/1440/1728/1920), with zero horizontal
  overflow, zero nav collisions, zero clipped transcript text and zero console
  errors.
- Screenshots at 320, 390, 768, 1024, 1440 and 1920 were visually inspected in
  en/fa/ps. Typography, hierarchy, RTL mirroring and spacing are intact.
- Evidence: `verification/artifacts/responsive/*.png` and `report.json`
  (gitignored, uploaded by CI where applicable).

### F. Protected preview — PARTIALLY COMPLETE (deployment READY; browser BLOCKED)

- Branch preview alias:
  `https://bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`.
- For audited commit `31ddc2c` GitHub reports Vercel deployment status `success`
  (“Deployment has completed”) and “Vercel Preview Comments” success.
- The alias answers `302` to `vercel.com/sso-api`; deployment protection is
  enabled. Unauthenticated browser inspection is therefore not possible, and SSO
  was deliberately **not** disabled.
- Blocked action: authorized browser verification needs an existing Vercel Team
  session or automation bypass token. Provide one through the existing secret
  store; do not commit or paste it.

## 4. Regression results (commit `fd9410e`)

| Suite | Command | Result |
| --- | --- | --- |
| Production build | `npm run build -- --manifest` | PASS |
| Unit/integration | `npm test` | 729 tests: 724 passed, 0 failed, 5 skipped, 0 todo |
| Offline evaluation | `npm run test:evaluation` | 60/60 checks pass (offline fixtures, not live inference) |
| Full browser suite | `npm run test:browser` | 15/15 cases pass (en/fa/ps × 5 widths), wall 485 s |
| Motion smoke | `node verification/motion-story-smoke.mjs` | 18/18 pass |
| Full-page CLS | `node verification/full-page-cls.mjs` | 18/18 pass, max 0.0465 |
| PathFinder map | `node verification/pathfinder-map-browser.mjs` | 3/3 locales pass |
| Responsive probe | `node verification/responsive-probe.mjs` | 30/30 pass |
| Motion budget | `node verification/motion-bundle-budget.mjs` | 22.8 KiB / 100 KiB |
| Security audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Release pre-flight | `npm run release:check` | All steps pass except “clean tree” before commit; rehearsal passes |

The 5 skipped unit tests require optional external tools and are covered by
dedicated CI jobs that passed on `f6de0d8`: Presidio (×2), Crawl4AI, Docling and
PDF research recheck.

## 5. Laboratory measurements (not field INP)

From `motion-evidence/metrics.json` and `motion-evidence/full-page-cls.json`
(gitignored; uploaded as CI artifacts by
`.github/workflows/motion-primitives-install.yml`):

- LCP: ~204–456 ms typical; one cold-start 1336 ms outlier. Laboratory only.
- Initial CLS: max 0.0514 (ps 390). Scroll CLS: 0 in every case.
- Observed interaction duration: 40–136 ms (laboratory interaction latency,
  **not** field INP).
- JavaScript transferred: 98,040 B reduced-motion; 121,976 B with Motion.
- Fonts awaited with `document.fonts.ready` before measurement; no font-swap
  layout shift appears in the recorded shifts.

## 6. Remaining issues / exact blockers

1. **Protected preview browser verification (Medium, BLOCKED).** Requires an
   existing authorized Vercel session or automation bypass token. Do not disable
   SSO. Everything else about the deployment is verified as READY.
2. **Field INP not measured (Low, NOT STARTED BY DESIGN).** Only laboratory
   interaction latency is available; no production RUM exists for this branch.
3. **Before/after CLS baseline is timing-sensitive (Low).** Pre-fix runs vary but
   include violations above 0.10; the fixed build is stable below 0.05. The
   committed test enforces the threshold, so future regressions fail CI.

## 7. Final CI and preview verification

Code + evidence commit `30cc2ca` (fix commit `fd9410e`):

- GitHub check runs: **10/10 success** — `verify` (×3), `browser`,
  `emulator`, `macos-helper`, `presidio-integration`, `docling-integration`,
  `trafilatura-integration`, `Vercel Preview Comments`.
- Workflows: “BursYar web checks”, “BursYar recovery verification” and “Motion
  Primitives regression” all completed successfully.
- Motion artifact uploaded:
  `motion-evidence-30cc2ca905287b3f583acd6407e18774425380fb` (2,535,751 bytes,
  not expired), containing the screenshots, `metrics.json`, `full-page-cls.json`
  and `bundle.json`.
- Vercel deployment for `30cc2ca` reports `success` / “Deployment has
  completed” (deployment `tSbrY9WfAZsgNVa8n8r6Schaw4VT`). The branch alias is
  still SSO-protected (`302` to `vercel.com/sso-api`), which is intentional.
- Later commits that touch only this document do not change the verified code
  commit; re-run the resume commands if code changes.

## 8. Resume instructions

```bash
git switch work/restore-approved-ai-studio-hero
git pull --ff-only
npm ci
npm run build -- --manifest
node verification/motion-bundle-budget.mjs
node verification/motion-story-smoke.mjs
node verification/full-page-cls.mjs
node verification/pathfinder-map-browser.mjs
node verification/responsive-probe.mjs
npm run test:browser
npm test && npm run test:evaluation
```

Preserve `motion-evidence/` and `verification/artifacts/` for review; they are
generated and intentionally not committed.
