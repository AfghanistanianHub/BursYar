# Claude Code handoff

## Checkpoint: funding limits, wording and consistency (2026-12-13)

- **Twente and Radboud.** `src/research-notes.js` states Twente's one-year amount and Radboud's provisional fee in EN/FA/PS on the catalog card, dashboard leads and saved list. Both facts are in `RESEARCH-RECHECK-2026-11-22.md` and were still printed on the official pages on 2026-12-13. **No check date was moved**: all 12 rows stay overdue.
- **Freebuff five-record patch: not applied.** The ZIP was not in the Codespace, on PR #136 or in the connected Drive. `src/research-data.js` is untouched so the patch can be checked against it. Until then the Twente title still reads “/year”; the note beneath it gives the one-year limit.
- **Wording.** Persian now uses the formal "you" in the dashboard, «پلان» for a saved plan and «نامشخص» for unknown. Pashto "Admission confirmed" no longer says "decision confirmed". 82 strings were added to `TRANSLATION-REVIEW.json`; a fluent reader has approved none of them.
- **Consistency.** Date fields, field weight and panel titles share one style. The homepage sample card is localized, and its "Missing" and "Unclear" labels no longer use the "Met" colour.
- **Live BY-JOURNEY-004: still open.** It stops at Google sign-in, because no enrolled session is available here.

## Checkpoint: student journeys and one visual system (2026-12-13)

Frontend only; `engine/` and the review backend are unchanged. The branch alias in the next section serves the newest commit. Read the deployed SHA from Vercel and the backend SHA from `/health`.

Defects reproduced and fixed:

- **Empty plan → assessment.** "Assess a scholarship" landed on the homepage story. At `hashchange` the form was still held by the dashboard, so the shell did not find it in `#tools`. The dashboard now opens its own tools, and returns borrowed nodes before the shell picks a view.
- **False "Saved to your account".** An earlier sync of an empty list labelled a later, unsent plan as synced. The label now also requires an empty outbox.
- **Lost typing during sync.** The redraw after a background sync dropped focus and half-typed tasks or notes. `src/plan-redraw.js` carries them over, per account.
- **Catalog → checker** kept `#/find` in the address. It now moves to `#/check`, so Back returns to the list.
- **Names.** Empty name fields mean no BursYar name is saved. The Google display name is a separate record; Account now shows both, with "Add your name".
- **Evidence and PathFinder.** A plan requirement links to the tool that records its evidence, with a way back. PathFinder's next step can be added to the plan as a personal task.

Styles: `:root` in `src/design-system.css` owns the palette, including the v0 colours. Tools borrowed by the dashboard sit in `.dashboard-tools.site.bx-workbench` so they keep the public styles.

New suite: `npm run test:empty-plan` (EN/FA/PS at 1440, 390 and 320 px; identity mocked, local API real). New Persian and Pashto strings still need review by a fluent reader.

## Checkpoint: saved-plan sync on the protected preview (2026-12-13)

Supersedes the release point below for deployment state and BY-JOURNEY-004.

| Surface | URL | SHA |
| --- | --- | --- |
| Frontend (application code) | https://bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app/ | `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760` |
| Review backend | https://bursyar-release-review.onrender.com/ | `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760` (deploy `dep-dcf5ulrl550s73831h8g`) |

Later documentation-only commits rebuild the branch alias under their own SHA.

- **Use only the branch alias above for signed-in tests.** `vercel.json` sends `/api` and `/health` to the review backend for that exact host only. Per-deployment URLs, including `bursyar-j3pprxjnr-…`, call the **production** backend (`7dbd75f6889ea09e96c129831bec40c463b6e64e`, which reports no plan storage). Both routes were confirmed from each host's `/health`.
- The review backend was at `a4fb39b`, without task validation or preservation. It was redeployed through its existing manual deploy of this branch, with no settings changed.
- Review plan storage is SQLite under `/tmp`. A restart, redeploy or free-instance spin-down erases it, so a live reopen test must finish while the instance stays up. A missing plan after an idle gap is not evidence of a sync bug.

| Check | Result | Kind |
| --- | --- | --- |
| Alias `/health` reports `ba8cd17` with plan storage available | Pass | Live |
| `/api/me` and `/api/plans` refuse unauthenticated calls with 401 | Pass | Live |
| "Sign in with Google" opens Google's account page, desktop and mobile | Pass | Live; no account used |
| Plan record, sync, API, auth and journey tests | 50/50 | Local |
| `npm run test:plan-tasks`, EN/FA/PS on desktop and mobile | 6/6 | Local; mocked identity, real local API |
| Completed sign-in, display name, live plan sync, reopen in a fresh session | **Unverified** | Needs a test account |

The local browser check covers BY-JOURNEY-004: "Portfolio PDF" in progress with "8 of 12 pages drafted" and "Housing research" done survive reassessment, sync and a second browser context; task edits do not change assessment status; RTL, keyboard focus and axe pass. The dashboard is hidden while signed out, so none of this was exercised on the live preview.

**Remaining blocker:** a person must sign in on the branch alias with a test Google account enrolled in the pilot (`bursyarDemo` claim) and repeat BY-JOURNEY-004, including a fresh browser session.

## Previous release point (`890e6a2`)

- Branch: `work/restore-approved-ai-studio-hero`
- Verified application SHA: `890e6a2946ce3973679b7ba2996acacd9bd72989` (the subsequent handoff commit changes documentation only).
- Verified application preview URL: https://bursyar-7qelkpyyz-afghan-hub-s-projects.vercel.app/
- [Vercel deployment metadata](https://vercel.com/afghan-hub-s-projects/bursyar/4tw5Sneb28VYr17bfG4kcKi8kA1f) reports deployment complete for the application SHA. The preview redirects to Vercel SSO, so its rendered content could not be inspected in this session.
- `main` and production were not changed.

## Setup and routes

Use Node `>=24.12 <25` and npm `11.9.0`.

```sh
npm ci
npm run dev
npm run build
npm test
npm run test:evaluation
npm run test:evaluation:kit
npm run test:journey
npm run test:browser
npm run test:ocr
npm run release:check
```

Run verification commands independently: `npm test` and `npm run release:check` currently exit nonzero at the research-freshness gate. Browser checks require Playwright Chromium; release checking expects a clean checkout and a build stamped with its HEAD.

The SPA routes are hash-based: `#top` (home), `#/find` (catalog; mounts `#research-explorer-mount`), `#/check` (assessment; mounts `#assistant`), `#documents-mount` (documents and evidence), `#/prepare` (profile workspace), `#eligibility-mount` (eligibility panel), `#pathfinder`, and `#dashboard` with `#dashboard/documents`, `#dashboard/saved`, `#dashboard/assessments`, `#dashboard/verifications`, and `#dashboard/account` views. `#review-journeys` is a synthetic development-only scenario harness; it is excluded from production assets and is not the real student journey.

## Verification

- Clean `npm ci` installed 824 packages; its production build passed at the app commit before the final test-only follow-up. The final SHA also rebuilt successfully and stamped `890e6a2946ce3973679b7ba2996acacd9bd72989`.
- `npm test`: 754 tests, 749 passed, 0 failed, 5 skipped; command exits 1 only at the intact research-freshness gate.
- `npm run test:evaluation`: 60/60 offline/mock interpretation checks. Core fixture adapter: 19/19 schema-valid and executed against canonical English structured inputs. Six statuses mismatch:
  - `BY-EVAL-008`, `BY-EVAL-013`, `BY-EVAL-018`: expected `met`, actual `unknown`.
  - `BY-EVAL-012`, `BY-EVAL-017`, `BY-EVAL-019`: expected `not_met`, actual `unknown`.
  - The adapter documents these as unsupported rules; do not assume the fixtures or engine are wrong before diagnosis. Locale metadata is not localized input parsing.
- Reassessment pairs `PAIR-01`–`PAIR-03`: status history survives save/reopen, but fixture-specific unrelated task IDs are not represented by the requirement-derived plan model (0/2 preserved per pair).
- `npm run test:journey`: 40 passed, 0 failed, 4 observations; rerun on desktop and mobile. Uses a synthetic identity and local in-process review API, not Google/Firebase cloud.
- `npm run test:browser`: 15/15 cases passed across EN/FA/PS at 320, 390, 768, 1280, and 1440 px; uses mock auth/API.
- `npm run test:ocr`: passed with real local PDF.js/Tesseract and synthetic documents; no paid inference or third-party OCR.
- Reduced-motion smoke: 18/18 locale/viewport/preference combinations passed. Animation accessibility: 6/6; PathFinder map: EN/FA/PS passed; built-app accessibility/tap-target/RTL audit passed.
- Full-page CLS check: 18/18 locale/viewport combinations passed after replacing its stale hero selector; max CLS was 0.0176, with no overflow or page errors.
- `npm run release:check` in a clean detached worktree: clean tree, hostname agreement, build stamp, and rehearsal passed; only the freshness gate failed.
- The identity in journey/browser tests is mocked. Journey tests reach the local in-process profile/document/review API, not the live Firebase cloud; OCR uses real local engines on synthetic documents. No live provider-backed inference or real account sync was verified.

### CI at 2026-12-13 07:01 UTC (application SHA)

- [Recovery verification](https://github.com/AfghanistanianHub/BursYar/actions/runs/49078791560) and the verify job in [web checks](https://github.com/AfghanistanianHub/BursYar/actions/runs/49078791543) failed at the intact freshness gate; the unit suite reported 749 passed, 0 failed, 5 skipped.
- Web checks' browser, emulator, Presidio, Trafilatura, Docling, and macOS helper jobs passed; the [motion workflow](https://github.com/AfghanistanianHub/BursYar/actions/runs/49078791532) also passed. Check for any new docs-commit runs, whose status is not yet known at this snapshot.

### Evidence

- Repository: [fixture cases](../tests/fixtures/evaluation/bursyar-evaluation-cases.json), [fixture instructions](../tests/fixtures/evaluation/README.md), [adapter and known limitations](../tests/helpers/evaluation-adapter.js), and [evaluation tests](../tests/evaluation-kit.test.js).
- Codespace-only, ignored and **not committed**: `/workspaces/BursYar/verification/artifacts/handoff-final/` contains `final-npm-test.log`, `evaluation-report.json`, `clean-install-build.log`, `clean-release-check.log`, browser reports, and desktop/mobile journey logs. Screenshots of the homepage, assessment form/results, and saved plan are in `/workspaces/BursYar/verification/artifacts/handoff-final/journey-screenshots/`; trilingual viewport screenshots are under the same evidence root.
- The previous application's [motion CI artifact](https://github.com/AfghanistanianHub/BursYar/actions/runs/49076322880/artifacts/16660895303) is available subject to GitHub access and retention; it predates the CLS selector fix.

## Blockers and next task

The 12 overdue research IDs remain unchanged: `chevening-2027`, `gates-cambridge-2027`, `nyuad-2027`, `auaf-online`, `auw-bachelor`, `mespom-2027`, `kaust-2027`, `yenching-2027`, `mmeg-us-canada`, `uts-twente-2027`, `adb-jsp`, `radboud-2027`. The source-recheck helper found three requiring a human decision (`kaust-2027`, `yenching-2027`, `mmeg-us-canada`); no dates were advanced without a completed review.

Open work:

- Obtain and integrate the distinct newer approved v0 source bundle when available. The hidden verified upload was byte-identical to `burs-yar-wip (5).zip` (SHA-256 `e1ebac38e70d8b9a39933860a6cd9c9e9448724f9ef1b86dbfab87306229d384`); `bursyar-v0.zip` was older.
- The supplemental kit was absent: its four scenarios remain unrun—task completion versus requirement status, OCR date correction, insufficient evidence, and reassessment with saved-plan preservation.
- With verified Firebase configuration and an authorized test account, test real Google sign-in/name and recommendation → assessment → save → sync → reload. Enable email sign-in only after Firebase configuration and callback are verified; it remains disabled.
- Gemini free-tier smoke test remains unrun. First review [provider safeguards](./MULTI-PROVIDER-IMPLEMENTATION.md), current provider terms, account eligibility and free-tier limits; use synthetic non-private input only, server-side credentials, and no paid inference or service-setting changes without authorization. The current policy placeholder is not proof of a working live provider.
- Recheck overdue catalog claims against official sources and preserve the freshness gate; rerun `npm test` and `npm run release:check`.

**First Claude task:** run `npm run test:evaluation:kit`, reproduce and diagnose `BY-EVAL-008`, `BY-EVAL-012`, `BY-EVAL-013`, `BY-EVAL-017`, `BY-EVAL-018`, and `BY-EVAL-019` individually against the fixtures, adapter, and real engine. Establish the cause of each mismatch before changing the engine or expected results.
