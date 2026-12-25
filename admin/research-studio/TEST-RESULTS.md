# Test results and evidence

Environment: Node v24.22.1, npm 11.19.1, Linux container, VM date 2026-12-25. Browser tests used Chromium Headless Shell 159.0.8154.6 through Playwright 1.65.2 against the existing disposable in-memory Admin Studio fixture with synthetic identities (`researcher`, `super`). No real or staging accounts were used.

## Summary

| Check | Command | Observed result |
| --- | --- | --- |
| Research + Studio API tests | `node --test admin/research.test.js admin/studio.test.js` | 23 tests: 23 passed, 0 failed (13 research, 10 existing Studio) |
| Full Node suite + research freshness | `umask 022; npm test` | 940 tests: 935 passed, 5 skipped, 0 failed, exit 0. `check-research` passed: every catalog row was inside its freshness window as of 2026-12-25 |
| Studio build | `npm run studio:build` | Exit 0; Vite built 25 modules into `.work/studio` |
| Main site build | `npm run build` | Exit 0; Vite build completed |
| Research browser verification | `npm run studio:research-browser` (with Chromium) | Exit 0; see details below |
| Existing Admin Studio browser regression | `node admin/browser.mjs` (with Chromium + local test edition) | EN 10 of 11 modules × 6 widths and the edition iframe passed, then stopped at the unchanged `audit` view Tab assertion. The unmodified baseline commit `1e91743` fails at the same assertion in this headless Chromium environment (see below) |

## Research server and API tests (`admin/research.test.js`)

Thirteen tests passed:

1. Authorization boundaries: researcher/owner allowed actions, non-research roles 403, unauthenticated 401, cross-role rejection; stale owner token rejected on `mark_read` (403); HTTP fixture boundary.
2. Source URL security: rejects http, credentials, hashes, ports, IP literals, localhost/private hosts, single-label hosts, reserved characters and >2000 chars; custom source submit/pending/approve/retire; human freshness checks with injected clock; unknown requirement with a non-empty source rejected (400).
3. Validation: required EN/FA/PS names, stated requirements need source + evidence, unknown stays unknown with empty value/source/evidence, conflicts and duplicate warnings, data parsing bounds.
4. Cross-researcher isolation: draft/thread/report/links/tasks visibility scoped to owner; other researcher gets 404/403.
5. Full workflow: discover → save → verify → submit → request changes → revise → verify → submit → approve exact version → publish → live projection → reverify → archive; stale versions rejected; live record withdrawn on archive.
6. Feedback, unread indicators and acknowledgements stay scoped; acknowledgement once, owner feedback/correction only, localized notification codes.
7. Tasks: create, assign, transitions, version checks, feedback note required for changes, role restrictions.
8. AI assistant unavailable; suggestion/apply actions rejected; unknown task names 400; nothing stored as evidence.
9. Reports: weekly/monthly/range metrics from recorded events, researcher filter, scope escape 403, invalid range rejected, expired deadlines and outstanding tasks.
10. Access revocation: revoked identity loses research access while approved/published history remains for the owner.
11. Localization, guidelines and onboarding checklist in English, Dari and Pashto; copy completeness checks.
12. Catalog discovery: filters (search, country, level, funding, deadline) use approved catalog data only.
13. Publish gate record validation: a draft with a 1,995-character `applicantRestrictions` value (composed `eligibility` over 2,000 characters) passes verify and submit, shows `record_invalid` in publish checks, and cannot be approved (400); after a change request and a shorter value, the gate clears and approval succeeds.

The existing `admin/studio.test.js` (10 tests) covers role/session/MFA/origin/freshness boundaries, independent review, atomic versions, projection, images, notices, throttling, backup/restore, emergency denial and related Admin Studio behaviour. All passed unchanged.

The independent agent audit findings and their fixes are listed in [SECURITY-REVIEW.md](SECURITY-REVIEW.md). The results above were recorded after those fixes. Backup compatibility was checked with a one-off `copyVerified` run: a core-only database without research tables was accepted, and a database with only one research table was rejected.

## Browser verification (`admin/research-browser.mjs`)

Observed output: `RESEARCH_BROWSER_OK`, exit 0; 61 axe runs; 69 screenshots written to `.work/research-shots` (curated copies in [screenshots/](screenshots/)).

Researcher workspace:

- Opened as synthetic `researcher`; landed on `research-dashboard`; header reads `Research Studio`; workspace switch hidden; zero `nav [data-kind]` Admin Studio modules; `nav [data-research]` equals the 10 views plus Sign out.
- For each of EN, FA, PS and each of the 10 views (dashboard, tasks, discover, database, queue, sources, assistant, messages, reports, guidelines):
  - Document `dir` is `ltr` for EN and `rtl` for FA/PS.
  - Clicking the nav button loads the view (`main[data-loaded="research-<view>"]`).
  - Focus moves to `MAIN`; Tab moves focus when the view has focusable controls.
  - At widths 320, 375, 390, 768, 1024 and 1440 px there is no horizontal page overflow (180 width checks).
  - At 375 and 1440 px a full-page screenshot is taken and axe runs with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`: 60 runs, 0 violations.
- End-to-end UI flow for the seeded catalog draft (Radboud 2027):
  - Researcher opens the draft in the editor. The populated editor is also checked in Dari: RTL direction, no horizontal overflow at 1440 px, and one additional axe run (0 violations), then the language returns to English.
  - Researcher opens the Verification workbench, sends to verification, then submits for review; state badge shows `Submitted for review`.

Owner workspace:

- Opened as synthetic `super`; Admin Studio overview loaded with all 11 `nav [data-kind]` modules; header reads `Admin Studio`.
- Clicked `Open Research Studio`; dashboard loaded in research workspace; zero Admin Studio modules shown.
- Reports recovery: entered an invalid range (`2026-12-31` to `2026-12-01`), applied it, saw the localized error and confirmed both date inputs stayed rendered; then applied `2026-12-01` to `2026-12-25` and confirmed the weekly report heading returned without the error.
- Queue → workbench → both confirmation checkboxes → `Approve exact version` → `Publish to test edition` with confirmation → state `Published`.
- Scholarship Database published section shows the catalog record title; screenshot captured.
- Opened the published draft workbench from the database; requested reverification → state `Reverification`; archived with confirm dialog → state `Archived`; published section no longer contains the title.

Researcher messages:

- After publication/reverification/archive, messages view shows the archived notification; opening the thread shows published/reverification/archive notifications; unread state present; `Mark as read` removes the unread action and badge.

Screenshots in [screenshots/](screenshots/): 33 view captures (10 views per language for EN/FA/PS; Dashboard at both 375 and 1440 px, all other selected views at 375 or 1440 px) and 9 flow captures (`flow-en-*`: editor, researcher workbench, owner dashboard, owner workbench, published owner, published database, researcher messages, reverification owner; plus `flow-fa-editor-1440.png` for the populated Dari editor).

## Not run in this environment

- `npm run studio:auth` (Firebase Auth emulator: requires Java 21, not installed here). Real Firebase sign-in, live TOTP enrolment/challenge, live revocation against Identity Toolkit and hosted deployment remain unverified.
- `npm run test:emulator` and Firestore rules emulator (also require Java).
- `npm run test:evaluation` was not rerun after the last edits; the public site code it evaluates was not changed by this work.
- Existing `npm run studio:browser` did not complete in this container. Before stopping it produced 60 screenshots (EN, 10 of 11 modules at six widths; the embedded edition iframe check passed) and failed at the `assert.ok(document.activeElement !== document.body)` check after pressing Tab on the `audit` module. That module renders only read-only articles with no focusable descendants, so focus leaves the page in this headless Chromium build. The same failure was reproduced on an unmodified checkout of baseline commit `1e91743` (60 screenshots, same assertion), so it is not caused by the Research Studio changes. No research-related Admin Studio assertion failed.

Container note: Chromium system libraries and fonts were absent from the review container. Playwright's headless Chromium was downloaded to the user cache and required Ubuntu packages were extracted under ignored `.work/apt/` and passed through `LD_LIBRARY_PATH`/`FONTCONFIG_FILE`; a shell wrapper added `--no-sandbox --disable-dev-shm-usage --disable-gpu`. Nothing from that workaround is committed or needed on a normal review machine with Chromium installed.
