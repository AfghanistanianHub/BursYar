# BursYar execution state

Single entry point for "where the work stands". It records state and points at the
existing registers instead of copying them: confirmed defects live in
`docs/DEFECT-REGISTER.md`, owner actions in `docs/OWNER-UNBLOCK-PACKET.md`, the
earlier remediation narrative in `docs/AUDIT-REMEDIATION.md`.

Branch: `work/academic-profile-workspace` (PR #130), based on
`work/restore-approved-ai-studio-hero`. Candidate source: `6d575fe`, the merge of
`b90d592` and Copilot `abcc861` (PR #132); code-bearing head `8e55236`. The
final docs/test follow-up changes no runtime code. `main` remains `2162be3` and
is not part of this candidate. Baseline commit when this
file was created: `211801c`
(the first published commit of the recovered history).

## 0. Current release-engineering state — 2026-11-30

| Check | Result |
| --- | --- |
| `npm test` | **823/823**, 0 failed; research gate 12 rows / 0 overdue |
| `npm run test:acceptance` | **45/45** focused tests plus seven persona API journeys |
| `npm run test:intelligence` | **21/21**, including PathFinder dedupe with unchanged ids |
| `npm run test:evaluation` | **60/60** offline checks |
| `npm run test:personas:browser` | 27 screenshots, exit 0 |
| `npm run test:workspace` | 27 authenticated scenes, exit 0 |
| `npm run test:emulator` | 58 checks, exit 0; `liveFirebaseVerified:false` |
| `node verification/dashboard-browser.mjs` | passed |
| OCR integration | PASSED, 15.75 s, peak child RSS 499,192 KiB |
| `npm run build` | exit 0, 1.62 s |
| Live backend | `/health` 200 in 26.2 s, build `7dbd75f`; `/api/language` 404; protected routes 401 |
| Live Supabase | `BursYar` ACTIVE_HEALTHY; 3 tables with RLS, server-only quota policy, 4 invoker functions, empty `search_path` |
| Vercel | production alias `dpl_7Da...` (`2162be3`); preview `dpl_GjC5...` (`8e55236`) READY/STAGED; `/` and `/health` 302 to Vercel SSO |
| GitHub `main` | `protected:false`, no rules |
| CI on delivery head | SUCCESS on `8e55236`: runs `46480441207` (PR) and `46480420578` (push), both "BursYar web checks", all 9 check runs green |

Current blockers are the same six in `docs/RELEASE-READINESS.md` section 5:
explicit Render deployment of `6d575fe`, Vercel SSO access, an enrolled live
account for OAuth/persistence, the server-side `main` ruleset, fluent fa/ps
review, and the unimplemented issuer-verification/background-reassessment work.

## 1. Repository continuity

- The handover named commits `79a9b54` (accessibility matrix) and `f1715af`
  (documentation). Neither object exists in this repository: they are not on any
  local or remote ref, and `git cat-file -t` rejects both. They were never fetched
  here, so they cannot be recovered from this clone and no attempt was made to
  recreate them by hash.
- The working branch was **242 commits ahead of the remote** (`b341544`), so the
  previous mission's work had never been published. That history was preserved and
  pushed unchanged; nothing was reset or rewritten.
- The handover's `MASTER-EXECUTION-PLAN.md`, `MASTER-DEFECT-REGISTER.md` and
  `MASTER-EXECUTION-STATE.md` are not in the tree. This file is the replacement for
  the state document; the defect register stays the defect authority.
- Equivalent accessibility coverage that does exist in-tree:
  `verification/browser.mjs` (axe, 3 languages × 5 widths, mid-flow and end-of-flow),
  `verification/audit-remediation-browser.mjs` (axe at 390/1440 with every disclosure
  open, touch targets, duplicate nav targets, visible `h1`, noscript),
  `verification/responsive-probe.mjs` (30 viewport × language renders),
  `verification/typography-probe.mjs`, and axe runs inside the dashboard, research
  and document suites. What was genuinely missing — contrast **during** scroll
  animations and reduced-motion equivalence — is now covered by
  `verification/animation-accessibility.mjs` (scroll sweep in 3 languages at phone and
  desktop width).

## 2. Verification baseline

Recorded with the commands actually run on this branch; a check that was not run is
not listed as passing.

### Earlier 2026-11-30 baseline — 5e0f984 (superseded)

Branch `work/academic-profile-workspace`, HEAD `5e0f984`. The intelligence
workstream (#131, `5abba5c`) was merged into the student-workspace branch at
`cf60eba` with `1294218` as the three-way base; no file conflicted. The full
evidence matrix and the live blockers are in `docs/RELEASE-READINESS.md`.

| Check | Result |
| --- | --- |
| `npm test` | 811/811, research gate 12 rows / 0 overdue |
| `npm run test:evaluation` | 60/60 offline fixtures |
| `npm run test:intelligence` | 19/19 |
| `npm run test:acceptance` | 36 focused tests + seven persona API journeys |
| `npm run test:personas` | seven personas, `{"ok":true}` |
| `npm run test:personas:browser` | 27 screenshots, 0 axe violations, 0 overflow in 18 cells, policy switch to Oxford |
| `node verification/dashboard-browser.mjs` | pass, including Dari at 390px |
| `npm run build` | exit 0 |
| GitHub Actions | **SUCCESS on `ca3d993`** (run `46390899762`): verify, emulator, browser, macos-helper and Vercel Preview Comments; the earlier `18252d7` run also passed |

Merged-contract fixes: the language route now dispatches across UBC, Oxford and
ETH by an allowlisted policy id; the new credential types, classifications,
evidence fields and guidance codes are localized; PathFinder record ids match
the durable plan ids; the request validator accepts only a bounded query; a
reused plan request id can no longer replay a different payload or report a
live plan as deleted.

Live probe this batch: the API host still does not answer (curl 000); Vercel
reports a ready preview build for `23486fa` but enforces SSO on all deployments,
so `/` and `/health` return 302. Production serves an older `main` commit
(`2162be3`). No live Supabase write, OAuth round trip or deployed-backend check
was performed.

### 2026-11-30 — integrated persona batch

Branch `work/academic-profile-workspace` (PR #130), integrated with
`origin/work/language-policy-intelligence` (`1294218`). The numbers in the table
below are the earlier baseline; these supersede them for this revision.

| Check | Result |
| --- | --- |
| `npm test` | 782/782 (`node --test`, including `plan-deletion-durability` 9, `plan-guidance` 7, `language-profile` 9, `document-reader-history` 2) plus the research gate: 12 rows, 0 overdue as of 2026-11-30 |
| `npm run build` | exit 0, includes the `language-profile` chunk |
| `npm run test:personas` | seven personas, full API chain, `{"ok":true}` |
| `npm run test:personas:browser` | seven browser journeys, 27 screenshots, 0 axe violations, 0 overflow in 18 matrix cells, 0 unexpected console errors |
| `npm run release:check` | exit 0; the only FAIL rows are the two RELEASE.md commit rows, which record the earlier release and are expected to differ (the gate's own consistency checks pass). The rehearsal serves the built app, `/` and `/health` answer 200 with no SSO redirect, and frontend and backend both report the tested commit |
| GitHub Actions (BursYar web checks) | **SUCCESS** on `2fbd4e5`: verify (npm test, evaluation, release check, audit), emulator, browser (multilingual suite, dashboard, dashboard-visual 108 shots, document review/library, OCR integration, preview, production gate, animation, responsive probe, audit remediation) and macos-helper all pass; Vercel preview check passes |

Rendered evidence lives in `verification/artifacts/personas/` (git-ignored).
`docs/PERSONA-JOURNEYS.md` lists the personas, the chain and what remains
unproven.

### Earlier live infrastructure probe (superseded)

Superseded by section 0: the API now answers and the Supabase schema was
verified live-read. The table below records the earlier timeout, not current state.

Read-only probes, no deployment attempted:

| Target | Result |
| --- | --- |
| `https://bursyar-api.onrender.com/health` | no response (curl exit 000: the host did not answer within 25 s) |
| `https://bursyar.vercel.app/` and `/health` | `302` to Vercel Authentication ("Protected by Vercel Authentication") |
| Environment variables for Supabase, Firebase, Vercel, OpenAI | none set in this cloud workspace (names checked, no values read) |
| Vercel MCP (owner's MacBook) | offline, so the SSO-protected deployment could not be fetched |

Consequently there is still no live Supabase write, no real Google OAuth round
trip, no deployed-backend compatibility check and no document-issuer verification.
Emulator and mocked-auth verification is unchanged and is not a substitute for
those checks.

| Check | Result |
| --- | --- |
| `npm test` | 632/632 (`node --test` suites plus the research gate) |
| `npm run test:evaluation` | 60 checks pass (offline fixtures; not model accuracy) |
| `npm run build` | exit 0 |
| `npm run test:browser` | 15/15 cases, 0 axe violations, 0 overflow, 374 s wall (549 s before the language-parallel runner) |
| `verification/animation-accessibility.mjs` | 6/6 cases, 0 contrast failures across the scroll sweep |
| Dashboard, research, auth-feedback, document-review/library/OCR/preview, local-pdf, document-production-gate, audit-remediation, journey-audit, responsive-probe, typography-probe | pass |
| `npm run release:check` | all rows, freshness, stamped build and rehearsal smoke pass; the only failure is the gate requiring the recorded commit to be on `main`, which the mission forbids |
| `npm run test:emulator` | 58 checks pass with a Temurin 21 JDK at `JAVA_HOME=/tmp/jdk`: Firestore rules, Auth emulator Google IdP, claims, quota, cross-account isolation |
| `npm run test:workspace` | 27 authenticated scenes rendered from an emulator-backed session the app restored itself after a reload, including upload → reader → approval, a conflicting document, a duplicate copy and its deletion, reviewed catalog → assessment → PathFinder next step, discovery → saved scholarship with its official source, the account/privacy actions, and tablet/phone/reduced-motion variants; 0 axe violations, 0 overflow, 0 unexpected errors |
| `npm run check:research` | Structure gate plus freshness: 12 rows, 0 structural failures, 0 overdue as of 2026-11-27 |
| `verification/animation-accessibility.mjs` (narrative) | Document fragments hold `view()` timelines, ride both lanes, move with scroll, and the connector mirrors exactly in `fa`/`ps` |
| Research card render | `en`/`fa`/`ps` at 1280: every card states `data-eligibility="unreviewed"`, the row with no recorded level prints the unknown-level note instead of an empty slot, no horizontal overflow — `verification/artifacts/research/` |
| Constrained-device measurement | 390×844 at 1.6 Mbit/s / 150 ms: FCP 704 ms, load 1395 ms, 176 KB over 8 requests, 2 JS chunks before interaction, 9.5 MB heap (production build) |
| `node --test tests/workspace-layout-guards.test.js` | 8/8 layout, navigation and copy guards |
| `node --test tests/narrative-scroll-timelines.test.js` | 4/4 narrative guards, including the document fragment lanes and the RTL mirror |
| `verification/animation-accessibility.mjs` | 6/6 cases: 0 contrast failures in the scroll sweep, the paper, markers and document fragments all hold `view()` timelines and move with scroll, and the connector mirrors exactly in `fa`/`ps` |

## 3. Backlog

### Locally testable, actionable

1. **Product end-to-end** — the core journey is covered by `npm run test:workspace` (uploaded document → review → approved profile, a conflicting document, a duplicate copy and its deletion, reviewed catalog → unknown assessment → PathFinder next step → dashboard summary, discovery → saved scholarship with its official source) and by the existing document/OCR/library/preview suites (`verification/document-ocr-integration.mjs` drives PDF, scanned PDF, PNG, JPEG and the empty-OCR manual transcription through the real UI). Nothing in this list is uncovered; the remaining owner-dependent step is a hosted upload, listed below.
2. **Visual/interaction** — the authenticated workspace has now been inspected at 1280 and 390 in en, fa and ps, plus reduced motion (`verification/artifacts/workspace/`), and the defects that surfaced are fixed (DASH-02..05, DOC-02..03). Tablet (768), phone (390) and reduced-motion variants are captured too. The landing narrative's document-fragment transition was implemented and inspected at 1280 and 390 in all three languages (`verification/artifacts/narrative/`, `docs/DESIGN-NARRATIVE-RECOVERY.md`). Still uninspected: the document reader after a manual transcription, and the conflict-state document.
3. **Browser runtime** — 374 s for 15 cases with two workers on 2 vCPU. The remaining
   cost is per-action actionability, so further gains need fewer, not weaker, steps.

Reproducing the emulator run without a system JRE:

```bash
curl -sSL -o /tmp/jdk.tar.gz https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.5%2B11/OpenJDK21U-jdk_x64_linux_hotspot_21.0.5_11.tar.gz
mkdir -p /tmp/jdk && tar -xzf /tmp/jdk.tar.gz -C /tmp/jdk --strip-components=1
JAVA_HOME=/tmp/jdk PATH=/tmp/jdk/bin:$PATH npm run test:emulator
```

### How the authenticated screens are inspected

```bash
JAVA_HOME=/tmp/jdk PATH=/tmp/jdk/bin:$PATH npm run test:workspace
```

It runs inside `firebase emulators:exec`, creates its account in the Auth emulator, signs the
browser in through the emulator with the real SDK, reloads so the app restores the session from
its own persistence, and then captures `verification/artifacts/workspace/*.png` with an axe scan
and an overflow check per scene. `src/auth.js` connects the SDK to the emulator only under
`import.meta.env.DEV`, so a shipped bundle cannot be redirected locally. `WORKSPACE_SCENE=name`
limits the captures without skipping the flow.

### Gaps that are real but not actionable here

- **Application readiness tracker** (`docs/CAPABILITY-MATRIX.md` row 9): there is no
  per-application checklist of collected requirements, only the dashboard summary and
  the PathFinder next actions. Building it honestly requires issuer-verified
  requirements, which is the same blocker as document verification.
- **Export and delete-all in a rendered browser**: the API paths are covered by
  `tests/verification-api.test.js` and the buttons are asserted in workspace scene
  `08`, but the download and the double confirmation have never been clicked through,
  because the harness has no hosted account to erase.

### Owner-dependent (cannot be verified here)

- Live Google sign-in, session restoration across a real reload, and hosted document
  acceptance: requires the owner's Firebase project and an approved test account.
  `docs/OWNER-ACCEPTANCE-CHECKLIST.md` states each missing permission, the safe
  procedure and the expected result.
- Fluent Dari/Pashto semantic review: `docs/TRANSLATION-REVIEW.json` tracks status.
- Production publication: the release gate requires the recorded commit on `main`,
  and this mission forbids merging to `main` or deploying.

### Historical note — Supabase (superseded)

The earlier baseline said this project had no Supabase dependency. The current
candidate does use Supabase for durable document and quota state; section 0
records the live schema and RLS verification. Firebase remains the auth and
catalog layer, and its emulator rules still cover the browser-facing isolation
paths.

## 4. Standing constraints

No paid inference or infrastructure, no Vercel Agent Review, no production
deployment, no merge into `main`, no destructive Git operations, no restored older
designs, and no claimed result that was not measured.

## 5. Application records and account synchronisation — 2026-11-30

Application plans moved from a device-only list to account-synchronised records.
The storage design reuses the private owner snapshot that already holds the
documents, so it needs no new provisioning, table, RLS policy or secret.

- **Implemented**: per-plan rows with version CAS, request-id idempotency,
tombstones, an offline outbox, a three-way merge with explicit conflict markers,
deadline/status/notes/history on the record, deadline ordering, export/erase
coverage, `capabilities.plans`, and a one-time non-destructive v1 migration.
- **Verified locally**: 705/705 Node tests on the merge with the intelligence
branch; `dashboard-browser` runs two browser
contexts (separate storage, same account) and observes the record, a step change
from the other device and the deletion tombstone, with no console errors;
`dashboard-visual` 108 shots; `test:workspace` 27 scenes under the real Auth
emulator.
- **Not verified**: a write to the live Supabase project from the deployed
backend (needs a deploy and a server credential); real Google OAuth; an issuer
verification provider.
- **Contract and limits**: `docs/APPLICATION-PLANS.md`; matrix row 9.

The separate Xingchi/Codespaces dependency remains untouched and unrelated.

## 6. Academic record workspace — 2026-11-30

- **Delivered**: `GET /api/qualification` and `src/academic-profile.js` render the
  Qualification V2 contract (classification, institution, programme, attendance
  calendar, completion, document availability, original marks, conflicts,
  evidence and guidance) with a consent-gated declaration editor. Mounted on the
  workspace documents route and carried into the dashboard documents view.
- **Storage correction in PR #128**: a plan write that would exceed the shared
  snapshot budget is refused before the row changes, the client keeps the device
  copy without blocking the outbox, and tombstones are retained by age (30 days,
  40 maximum) instead of pruned by count.
- **Verified locally**: `npm test` 725/725 (including 4 storage-limit tests, 5
  academic-record tests and the qualification endpoint test); `npm run build`;
  `verification/dashboard-browser.mjs` including the record in English, a saved
  correction, axe, and Dari at 390px.
- **Not verified**: the panel was not added to the 108-shot visual matrix; a
  live Supabase write, real Google OAuth and an issuer verification provider
  remain unavailable. Qualification guidance is not yet plan steps.
