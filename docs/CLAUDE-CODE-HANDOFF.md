# Claude Code handoff

## Release point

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
