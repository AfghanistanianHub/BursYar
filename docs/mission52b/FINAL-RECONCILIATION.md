# Mission 52B — Final Reconciliation and Integration

**Date:** 2026-12-28  
**Repository:** `AfghanistanianHub/BursYar`  
**Branch:** `work/mission52b-final-visual-remediation`  
**Draft PR:** [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) (draft; **do not merge**)  
**Final implementation SHA:** `to be recorded in the docs-only handoff commit after CI`  
**Final docs/handoff head and its CI runs:** `see PR #207 checks and the docs-only handoff commit`

## Exact commit lineage

| Ref | SHA | Role |
|---|---|---|
| Target branch `work/mission34-public-beta-readiness` | `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` | PR #207 base; unchanged |
| Audited baseline / integration common ancestor | `ede8a74552b70f33e400b4a86ad0aac15caecc73` | PR #195 baseline plus earlier Mission 50 commits `c99be3e`, `a41da09`, `ede8a74` |
| Mission 52B head before reconciliation | `10d02197b43dee27853f29f935919ff3a578b15d` | First parent of merge |
| Mission 50 corrective branch head | `af27f5fe0a019ee8c186977a3db3c7c122f62337` | Merged branch; preserved intact |
| Mission 50 corrective commits | `5ff9905`, `479798c`, `b8d17a9`, `af27f5fe` | Auth/security corrections, diagnostic startup fix, docs/CI evidence |
| Merge commit | `efc45f207b09fa6b183e15e77c99e19557939a5d` | Parents `10d02197…` + `af27f5fe…` |
| Final implementation commit | `to be recorded in the docs-only handoff commit after CI` | Merge + reconciliation fixes, tests, evidence, six required docs |

No force-push was used. No merge to `main` or `work/mission34-public-beta-readiness`, no staging deployment, no public release.

## What was reconciled

1. **Mission 50 corrective branch merged into Mission 52B** with commit `efc45f2`. The merge preserved all four Mission 50 commits and resolved the C50-01 account-panel visibility expectation in `src/account-panel.js` / `tests/mission50-final-correction.test.js` so every redirect error opens the account dialog. No Mission 50 security rule, hosted guard, validator rule or CSP rule was weakened.
2. **Font-swap layout stability:** added per-weight local DejaVu fallback `@font-face` metric rules (Inter, Newsreader, Vazirmatn, Noto Naskh Arabic) in `src/fonts.css`, updated font stacks in `src/design-system.css` and `src/editorial-design.css`, and converted hero `ch` measures to stable `em`/`rem` units (`h1 max-width: 9em` / FA-PS `12.4em`; `.bx-lead max-width: 28.875rem` / FA-PS `26.25rem`).
3. **WebKit dashboard reflow:** fixed overflow at simulated zoom (1440→1152/960 px) by unfloating the borrowed `.local-step legend` inside `#student-dashboard` (`src/design-system.css`).
4. **Accessibility fixes from matrix testing:** added Tab/Shift+Tab focus trap for the native account dialog (`src/main.js`); Escape close returns focus to the account summary. Raised the FA/PS keep-signed-in note to 13 px on screens ≤768 px (`src/mission52b-public.css`).
5. **Test reliability:** moved `engine/server.js` startup logs into the `listen` callback to remove the `tests/mission34-enrollment.test.js` start-up race; added `identityEndsSession` to auth mocks in `verification/mission52b-dashboard-browser.mjs` and `verification/mission52b-document-loss-browser.mjs` for the auth-feedback surface export check.
6. **Verification tooling:** added `verification/mission52b-final-matrix-browser.mjs` (72 browser/language/width targets across 3 browsers), wired `test:mission52b-stability` and `test:mission52b-matrix` into `package.json` and `.github/workflows/web-checks.yml`. Evidence JSON/screenshots in `docs/mission52b/evidence/after/` were regenerated. Temporary probe scripts were removed.

## Protected-preview-only confirmation (before push)

Confirmed from repository configuration and recorded owner evidence; no deployment or protection setting was changed:

- `.github/workflows/web-checks.yml` contains no deploy step; it runs tests, builds and uploads artifacts only.
- `vercel.json` rewrites `/api/:path*` and `/health` to the production backend only for the production hostname `bursyar.vercel.app`; every other hostname (preview branch aliases and per-deployment URLs) rewrites to the isolated review backend `bursyar-release-review.onrender.com`.
- `render.yaml` has `autoDeploy: false`; `scripts/build.mjs` fails closed for hosted Vercel/Render builds without required environment configuration.
- `docs/mission48/OWNER-ACTIONS.md` OA-01 records the coordinator's 2026-12-27 confirmation: AWS Amplify Gen 3 preview push/PR triggers are disabled, preview access control is enabled for all deployments with restricted IAM Identity Center group, Vercel production branch is `main`, staging is bound to `work/mission34-public-beta-readiness`, and branch pushes create protected previews. One historical legacy Amplify URL remains an owner follow-up and is **not** claimed secure.
- No fresh Vercel/AWS API query was available in this workspace (Vercel MCP required sign-in earlier); the recorded OA-01 confirmation plus repository config above is the basis for this push. No production Firebase config, domain, DNS or deploy key was added.

## Verification summary on the final candidate

| Area | Observed result |
|---|---|
| Full Node suite (`npm test`) | 1562 tests, 1557 pass, 0 fail, 5 skipped |
| Build / auth env / localization / audit | build exit 0; `validate:auth-env` pass; localization 516 pending rows, 0 drift, 230 verified rows; `npm audit --omit=dev` 0 vulnerabilities |
| Final 3-browser matrix | Chromium 819/819, Firefox 819/819, WebKit 819/819; 24 combos per browser (EN/FA/PS × 320–1920 px) |
| Responsive / RTL / reflow | Chromium 559/559, Firefox 559/559, WebKit 559/559 |
| Stability / CLS / font-swap | Chromium 186/186 pass (max CLS 0.0755 < 0.10); WebKit 156/156 geometry pass; Firefox 84/84 geometry checks pass, **font-swap geometry NOT VERIFIED** (engine ignores `size-adjust` on `local()` fallback faces) |
| Document loss / workspace browser | Chromium 56/56, Firefox 56/56, WebKit 56/56 |
| Auth emulator / CSP / existing auth suites | Mission 52B auth 4 scenarios/130 checks pass in Chromium, Firefox (after test-only innerText fix) and WebKit; Mission 50 auth 11 scenarios/104 checks in Chromium and WebKit; CSP 22 checks/0 violations in Chromium and WebKit; linking 40, feedback 27, Mission 22 auth 37, Mission 33 email 58, auth experience 105 + 24 axe scans — all pass |
| Dashboard browser | Chromium 4/4 combinations passed (`en@320`, `fa@320`, `ps@320`, `fa@1280`), 8 checks, 0 fail |
| Low-bandwidth benchmark | Chromium CDP 19/19 checks pass (`final-reconcile`, 2 runs); cold 400 kbit/s first visible text median EN 478 / FA 480 / PS 512 ms (limit 2500 ms) |
| Fresh CI for final implementation SHA | `see the docs-only handoff commit and PR #207 checks` |

Details and evidence paths are in `VERIFICATION-RESULTS.md`.

## Report-level honesty and missing evidence

- The seven authoritative audit reports (`VISUAL-AUDIT.md`, `DEFECT-REGISTER.md`, `RESPONSIVE-AUDIT.md`, `RTL-LTR-AUDIT.md`, `AUTHENTICATION-UX-AUDIT.md`, `ACCESSIBILITY-AUDIT.md`, `FREEBUFF-IMPLEMENTATION-HANDOFF.md`) were not available. **All 24 report-level findings remain `NOT VERIFIED`**, regardless of local test passes. See `FINAL-DEFECT-CLOSURE.md`.
- The DOC-01/DOC-02 recovery package was not available. **DOC-01 and DOC-02 are `INCOMPLETE`**; no recovery evidence was fabricated. See `DOCUMENT-WORKSPACE-STATUS.md`.
- Translations and university terms remain `PENDING_HUMAN_REVIEW` in `docs/TRANSLATION-REVIEW.json` (516 pending rows; `دانشگاه` Dari / `پوهنتون` Pashto). Automated checks did not approve any translation.

## Remaining unverified items

- Hosted Firebase authentication and staging; all auth evidence is local emulator.
- Real devices, physical phones, iOS Safari/Android browsers, screen readers (NVDA/JAWS/VoiceOver/TalkBack/Orca), OS text scaling, native pickers.
- Firefox font-swap geometry and Firefox CLS API (engine limitation, reported honestly).
- Low-bandwidth timing uses Chromium CDP throttling only.
- Audit-report reconciliation and DOC-01/DOC-02 acceptance criteria/recovery evidence.

## Boundaries and rollback

- No changes were made to Admin Studio, Research Studio, Firebase/Render/Vercel/AWS/DNS, database configuration, deployment protection, or production data.
- Rollback before merge: close draft PR #207 and delete the remote branch; or revert the reconciliation commit(s) in reverse order on this isolated branch. No infrastructure rollback is needed because nothing was deployed. Full procedure is in `INDEPENDENT-REVIEW-HANDOFF.md`.
