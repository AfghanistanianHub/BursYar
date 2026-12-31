# Mission 32 → Mission 30 Handoff (Independent Release Audit)

Date: 2026-12-23 (UTC)
From: Mission 32 final release-candidate integration
To: Mission 30 independent audit

## 1. Audit target

| Item | Value |
| --- | --- |
| Repository | `AfghanistanianHub/BursYar` |
| Candidate branch | `work/mission32-final-release-candidate` |
| Integration base | `work/mission31-localization-integration` at `9e85380f027d2b862bfc622f6564771c23a45700` |
| Implementation commits | `6148818cc448a50ef5e72517227d6cb0952d57bd` (registry/generator/tests); `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure heading focus fix) |
| Documentation/evidence | This directory (`docs/mission32/`) and `docs/mission32/evidence/`; docs commits `32ac1b7`, `757c935` plus a docs-only delivery commit (live head on PR #194) |
| Consolidated draft PR | **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194 (open draft; target `mission24/functional-remediation`) |
| GitHub CI on `757c935` | Push run `51256413131` and pull_request run `51256460838` **success** (all seven jobs green); Mission 31 audit run `51256413153` success (`reconcile`, no bot commit); Vercel status success. See `VERIFICATION-RESULTS.md` section 7 and `evidence/raw/ci-results.md`; a docs-only delivery commit triggers its own runs on the final head. |
| Production baseline | `main` unchanged at `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`; no production deploy or release authorized |

Mission 32 is an integration and stabilization mission, not a feature mission. Audit the whole candidate tree and the attestations in this directory, not only the last commit.

## 2. Change summary to verify

- **Integration base:** cut directly from Mission 31 head `9e85380`; no rebase, squash, cherry-pick or duplicated historical commits. PR #191 (`72d32c6`), Mission 27 (#192, `29aa3d2`), Mission 31 (#193, `9e85380`), Mission 24/25 (#190, `691bc002`), Mission 16 (`69a2bac4`), Mission 19 (`af4df23`), Mission 21 (`3ab48cf1`) and the Mission 18 RC (`fbf4ab6`) are ancestors. Mission 26 audit branch (`9e831f0`) is evidence only, not merged. Details: `PR-RECONCILIATION.md`.
- **Mission 32 implementation (`6148818`, `d0fcdb6`):**
  - `docs/TRANSLATION-REVIEW.json`: added one pending row `src/home-copy.js::instrument.paperAria` (EN/FA/PS exact source strings; `addedInMission32: true`) and a check note. Registry is **317** pending rows, **0 approved**, `reviewers: []`.
  - `scripts/mission31-localization-audit.mjs`: verifies `addedInMission31` and `addedInMission32` rows verbatim against source; supports `registeredAs` when a finding's key is nested; summary says Mission 31/32.
  - `docs/mission31/review-notes.json`: records Mission 32 closure; the `paperAria` finding is marked `registeredAs: instrument.paperAria`; entry keyed by the registry row; no approval or reviewer identity invented. Registry rows keep the existing `status: "PENDING"` marker; the registry file itself declares `PENDING_HUMAN_REVIEW`, and both worksheets render `PENDING_HUMAN_REVIEW`.
  - Generated `docs/mission31/DARI-HUMAN-REVIEW.tsv` and `PASHTO-HUMAN-REVIEW.tsv`: 317 data rows each + header; reviewer decision/identity/timestamp empty, every decision `PENDING_HUMAN_REVIEW`.
  - Generated `docs/mission31/TRANSLATION-RECONCILIATION.json`: `registeredPending: 317`, `approved: 0`, `workbookRows: 317`, `humanDecisions: 0`, `patchesVerified: true`, `registeredRowsVerified: true`, `registeredRowProblems: []`, `unregisteredFindings.unregistered: 0`, `placeholderDrift: []`, Pashto strings with Latin digits: 0.
  - `tests/mission32-release-candidate.test.js`: new gates pinning the 317 count, zero approvals, exact `instrument.paperAria` strings and owner terminology, worksheet shape/emptiness, and source verification. No existing assertion was weakened.
  - `src/student-dashboard.js` (`d0fcdb6`): two lines added to the erasure confirmation heading (`heading.tabIndex = -1` plus comment). `test:mission31-browser` focuses that heading before checking Tab reaches Keep then Discard; without a tabindex, focus stayed at the top of the page and all three locale checks failed. With the fix, all 39 checks pass in EN/FA/PS; `test:mission27-browser` (67 checks) and `dashboard-browser` were re-run and pass. This is the only source change in Mission 32; verify the two-line diff and that the heading remains out of the Tab order while programmatically focusable.
  - `docs/mission32/*`: these deliverables and evidence. No file under `engine/`, `database/`, schema, rules, Firebase/Render/Vercel configuration or workflows is touched by Mission 32.
- **Preserved owner decisions:** server-authoritative evaluation clock; approved Mission 16 design with Mission 19/21 refinements; mandatory email verification; production/review isolation; Persian/Dari `دانشگاه` and Pashto `پوهنتون`; EN LTR and FA/PS RTL; approved document/PDF limits; student ownership of application tasks; unresolved Phase C transitions disabled; no new product features or policy changes.

## 3. Evidence and claims to test

Read and verify:

- `FINAL-INTEGRATION-REPORT.md`, `RELEASE-CANDIDATE.md`, `VERIFICATION-RESULTS.md`, `RELEASE-BLOCKERS.md`, `PR-RECONCILIATION.md`, `HUMAN-ACCEPTANCE-CHECKLIST.md`, `MISSION28-ANTIGRAVITY-HANDOFF.md`, `PROTECTED-PREVIEW-RUNBOOK.md`, `ROLLBACK-RUNBOOK.md`.
- `docs/mission32/evidence/` — raw logs, reports, worksheets/manifest snapshots, screenshots, ancestry/diff output and CI run records.
- Prior mission records: `docs/mission24/`, `docs/mission25/`, `docs/mission26/` (on `origin/audit/mission26-hosted-acceptance`), `docs/mission27/`, `docs/mission29/`, `docs/mission31/`, `docs/mission18/OWNER-APPROVALS.md`, `docs/mission16/`, `docs/mission19/`, `docs/mission21/`.

Claims are categorized as **verified locally**, **verified in GitHub CI**, **verified in hosted environment**, **not yet verified**, or **human approval required**. Challenge any category that is not supported by evidence.

## 4. Suggested verification steps

```bash
# ancestry and tree integrity
git merge-base --is-ancestor 72d32c62caaceaf8d2a4ab7d202a22bf1d349f42 HEAD
git merge-base --is-ancestor 29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3 HEAD
git merge-base --is-ancestor 9e85380f027d2b862bfc622f6564771c23a45700 HEAD
git merge-base --is-ancestor 69a2bac4a90d1b98b72ff401080be7ac291b3a9a HEAD
git merge-base --is-ancestor af4df23f35872c214fad03309ae91b9d1f840821 HEAD
git merge-base --is-ancestor 3ab48cf1f4e1f3b47d33d4775d9a5fb2cc8fa8ea HEAD
git diff 9e85380..d0fcdb6 --stat
git diff 72d32c62caaceaf8d2a4ab7d202a22bf1d349f42..HEAD -- engine/
git diff 9e85380..HEAD -- src/ engine/ database/ firebase.emulator.json firestore.rules render.yaml vercel.json .github/workflows/

# registry and generated artifacts
node -e "const d=require('./docs/TRANSLATION-REVIEW.json'); console.log(d.pendingStrings.length, d.pendingStrings.filter(r=>r.status!=='PENDING').length, d.reviewers.length)"
npm run localization:audit
node --test tests/mission32-release-candidate.test.js tests/mission31-localization.test.js

# core and regression checks
npm ci --no-audit --no-fund
npm test
npm run test:evaluation
npm run test:evaluation:kit
npm run check:research
npm run build
npm audit --omit=dev
```

Follow `VERIFICATION-RESULTS.md` for the emulator/browser commands and exact environment (Firebase emulators, Playwright Chromium, synthetic fixtures). Do not weaken or skip tests. If a discrepancy appears between this handoff and the tree or PR, report the artifact and the evidence.

## 5. Known limitations and honest gaps

Do not treat these as verified:

1. **Hosted acceptance not performed in Mission 32.** Vercel SSO and interactive Google OAuth are human/owner gates; the candidate preview was not exercised. Mission 28 performs hosted acceptance separately.
2. **Human translation approval is 0 rows.** The registry file declares `status: PENDING_HUMAN_REVIEW` and all 317 rows keep row-level `status: PENDING` (both worksheets render `PENDING_HUMAN_REVIEW`); Mission 29 reconciliation was applied by hand from an attachment and the truncated manifest was reconstructed in `docs/mission29/MISSION29-PATCH-MANIFEST.json` — verify the recorded accepted patches against source rather than assuming an automated audit rerun.
3. **Manual screen-reader testing not performed** (M26-B04).
4. **Review backend state not re-probed.** Last observed state is from Mission 26 (`dep-dcldfel9fdbs73f0csig`, commit `72d32c6`, persistent SQLite review storage). The candidate backend tree equals `72d32c6`; the review origin/storage/Firebase-domain prerequisites for the candidate preview are owner actions documented in `PROTECTED-PREVIEW-RUNBOOK.md`.
5. **Optional unit-test skips (5):** real Presidio (2), Crawl4AI (1), Docling (2) require optional toolchains; GitHub CI installs them in separate jobs. Docs/PDF/OCR coverage outside those optional toolchains was run locally.
6. **Mission 17 audit regressions:** scripts are not in the candidate tree. They were extracted from repository history at `audit/mission17` (`227c87e`) and run read-only against this checkout: independent 21/21, final 7/7, auth-probe and pr184-probes identical to the Mission 21 baselines, layout sweep and consent contrast run against the candidate build. Recorded in `docs/mission32/evidence/raw/`.
7. **Dependency advisories:** `npm audit --omit=dev` reports 0 vulnerabilities. Full `npm audit` reports 17 pre-existing advisories (14 moderate, 2 high, 1 critical) in dev tooling (`firebase-tools`/`cross-spawn`, `tar`, `ws`, etc.), outside the production dependency tree; no `npm audit fix --force` was applied.
8. **Amplify Gen 3 preview** fails/skips with `BRANCH_LIMIT_EXCEEDED` (AWS account branch limit), not an application test failure. Vercel preview build is separate.
9. **Optional local-only suites** (live smoke against hosted services, stamped release rehearsal, performance/motion/CLS probes, Python/macOS workflows) were not run locally; CI runs the Python extractor and macOS helper jobs. No result is claimed without evidence.
10. **Research freshness on 2026-12-23:** 13 shipped rows, 0 overdue; rows checked 2026-12-16 fall due 2026-12-30 and rows checked 2026-12-20 fall due 2027-01-03. Release-day recheck is still an owner/release gate; no timestamp-only update was made.
11. **Human/owner gates:** M26-B01 Vercel SSO interactive smoke, M26-B02 live Google OAuth/linking, M26-B03 fluent translation review, M26-B04 manual screen reader, owner visual acceptance, owner authorization for synthetic hosted identities and final production release approval. Production release is not authorized.

## 6. Audit outputs requested

- Verdict for the candidate: **GO / CONDITIONAL GO / NO-GO** with scope stated (protected testing only vs production release).
- Findings ordered by severity, each with reproduction/evidence and file references.
- Confirmation of: ancestry/included PRs; owner-decision preservation; registry count and no fake approvals; no prohibited production/hosting/database changes; accuracy of verification categories and test totals; completeness of Mission 28 handoff and rollback runbook.
- Explicit statement of what you could not verify. Do not modify production, Firebase, Render, Vercel, `main`, or existing PRs during the audit.
