# Mission 50 final correction to Mission 52B integration handoff

- **Date:** 28 December 2026
- **Mission 50 branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Mission 50 base commit:** `ede8a74552b70f33e400b4a86ad0aac15caecc73`
- **Corrected baseline commit:** `b8d17a9ec78a7412841f67a639df16f55f0406ba` (code and tests; test startup-wait follow-up to `5ff990558139fc74304f34a1c914884b5c30ef70`; closure documents are in a later bookkeeping commit)
- **Status:** Mission 50 code corrections C50-01 to C50-04 and deployment-guard gaps C50-05/C50-06 are closed in code with regression tests. Mission 52B may start from the corrected commit.
- **Hosted authentication acceptance:** **NOT VERIFIED**.
- **Public release:** **NO-GO** and unauthorized.
- **Vercel deployment status for `b8d17a9`:** **failure** (`Deployment has failed`) from the fail-closed hosted-build guard. Vercel Preview Comments check: success.
- **GitHub Actions status for `b8d17a9`:** workflow run `52214400444` completed success for `verify`, `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, `docling-integration`, `presidio-integration`, `trafilatura-integration` and `macos-helper`; `visual-ux` run `52214400437` success. A green GitHub workflow is not a hosted build.

## 1. Inputs reviewed

- `INDEPENDENT-CLEARANCE-REPORT.md` (28 December 2026) in full.
- `proposed-fixes.patch` in full. Each change was reviewed against the current implementation before applying.
- Current Mission 50 code on `ede8a74552b70f33e400b4a86ad0aac15caecc73`.

The authoritative 24-defect Mission 52 report and the latest Mission 52B prompt were **not present in the repository or attachments** of this workspace. This handoff therefore does not invent the missing 24-row list. It pins the known Mission 52B items from the clearance report and this correction request. The coordinator must supply those two documents before full Mission 52B scope is signed off.

## 2. What Mission 50 changed for shared files

| File | Mission 50 auth-security change to preserve |
|---|---|
| `src/account-panel.js` | `firstRender()` waits for the first auth event, stores redirect issues in panel memory across remounts and language switches, opens the dialog for every redirect issue (C50-01), and skips rebuilding a filled form on delayed Firebase start (C50-02). Account linking keeps one pending credential; failed links report separately from sign-in success. |
| `src/auth-status.js` | No Mission 50 final-correction edit. Keep the shared status store, the separate "Signed in, but Google was not linked" outcome (`linkedFailed`) and its `retryLink` action. |
| `src/sign-in-action.js` | No Mission 50 final-correction edit. Preserve server-authoritative capability, host availability checks and localized sign-in failure copy. |
| `src/auth.js` | `identityEndsSession(error, checkedUser, currentUser)` prevents a stale check for account A from signing out account B (C50-03). Also preserves redirect-issue memory, popup recovery on a separate Auth instance, pending Google link memory-only storage and active-provider checks. |
| `src/auth-email.js` | Email cooldown applies equally to known and unknown reset addresses (C50-04). Keep cross-tab lease, continue-URL fallback and quota cooldown behaviour. |
| `src/main.js` | The first signed-out auth event no longer clears panel memory or rebuilds a form that already has typed input (C50-02). |
| `scripts/build.mjs` | Hosted Vercel and Render builds run the deployment guard; `local` is refused on hosted builds and Vercel environment labels cannot be mixed. |
| `scripts/validate-auth-environment.mjs` | Staging/preview contract checks, `RENDER_EXTERNAL_URL` and `BURSYAR_REVIEW_PILOT_UIDS_JSON`, hosted build checks and fail-closed preview behaviour. |
| `engine/auth.js`, `engine/server.js` | Sanitized startup warning when Firebase verification configuration is missing or malformed; fail-closed verifier unchanged. |

## 3. Mission 52B integration order

1. **M52-04 first (document loss after an interrupted download).** It has no file overlap with Mission 50 (`src/stale-build.js` per the clearance report). It can run in parallel, but only one agent may own each file.
2. **M52-03 with C50-01 in `src/account-panel.js`.** Move the sign-in/status line up so redirect and sign-in errors stay visible on small phones (390 x 844), not only in the DOM or at the bottom of a scrollable dialog. Keep one status region so cancellation, cooldown, linking and redirect messages still reach it. Preserve `role="status"`, `aria-live="polite"`, tab order and focus handling. Rerun the Mission 50 auth suite and Mission 22 suite after this edit.
3. **M52-08 optional names first in `src/account-panel.js`.** Current field names `givenName` and `familyName` are used by tests. Keep them and keep both optional.
4. **M52-05 and M52-07 in `src/auth-status.js`.** Keep the separate `linkedFailed` outcome and `retryLink` action. Do not collapse it into "signed in" success.
5. **M52-09 and M52-18 signed-out upload form in `src/sign-in-action.js`.** Rebase on the corrected Mission 50 commit. Do not bypass host availability, capability or closed-pilot checks.
6. **Other 24-defect Mission 52 rows.** Apply only after the authoritative report and prompt are supplied and mapped to files.

## 4. One-owner rule and conflict control

- Only one implementation agent may edit any one file at a time.
- `src/account-panel.js` is the main overlap: C50-01, M52-03 and M52-08 must be handled by one owner in sequence.
- Do not revert or weaken the Mission 50 auth-security tests or fail-closed deployment checks while resolving Mission 52 UI work.
- Do not edit Admin Studio or Research Studio for Mission 52B unless the authoritative Mission 52 report explicitly requires it and the coordinator approves.

## 5. Required verification for Mission 52B changes

- `npm run validate:auth-env`
- `npm run test:mission48`
- `npm run test:mission50` (now includes `tests/mission50-final-correction.test.js`)
- `npm test`
- `npm run test:evaluation`
- `npm run localization:audit`
- `npm run check:research`
- `npm run test:mission50-auth` in Chromium with the pinned browser; WebKit separately when a host can launch the pinned WebKit bundle
- `npm run test:mission50-csp` in Chromium and WebKit
- `npm run test:auth-linking`, `npm run test:auth-feedback`, `npm run test:auth-emulator`, `npm run test:auth-mission22-browser` (and `npm run test:auth-browser` for account UI changes)
- `node verification/document-production-gate-browser.mjs` after a fresh production build
- Build guard fail-closed checks: missing Vercel values, `VITE_AUTH_ENVIRONMENT=local` on Vercel, and unconfigured `RENDER=true`

## 6. Restrictions that still apply

- Do not merge into PR #195 or `main`.
- Do not deploy to staging.
- Do not change Firebase, Render, AWS, Vercel, DNS or databases.
- Do not change Admin Studio or Research Studio.
- Do not re-enable public enrollment.
- Do not disable deployment protection.
- Verify deployment safety before any push.
- Do not fabricate hosted or WebKit test results.
- Hosted authentication acceptance remains **NOT VERIFIED**. Public release remains unauthorized.
