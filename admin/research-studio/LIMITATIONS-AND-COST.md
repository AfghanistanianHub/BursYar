# Limitations, cost and release decision

## Known limitations

- **Isolated local milestone.** No production, staging, hosting, DNS, Firebase project, real accounts or public-site routing were touched. PR #199 is untouched; this branch has its own draft PR. `admin/runtime.js` keeps `stagingProject = null`.
- **Emulator evidence only.** Firebase Auth, Firestore rules and Storage rules passed local disposable emulators. Auth emulator evidence uses role-claim gating and the emulator's phone second-factor challenge; public sign-up disabling and TOTP enrollment/challenge are not verified by the emulator. Live Firebase project settings, live token revocation, hosted deployment and staging checks are not verified because no staging project or owner authorization exists.
- **Real account lifecycle disabled outside emulator.** `admin/accounts.js` only operates against `demo-bursyar` with the local Auth emulator (`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`); it returns 503 otherwise. Real collaborator onboarding/offboarding needs an owner-approved Auth Admin runbook or a separately reviewed feature.
- **Read-only reviewer not implemented.** A read-only reviewer role was not required and is not implemented. Unknown role `reviewer` is rejected with 403 (default deny). If the owner wants a read-only reviewer, that is a separate scoped change and test set.
- **Legacy legacy/Admin closure works, other Admin roles unchanged.** `content`, `translator`, `support`, `analyst`, `auditor` keep their PR #199 Admin Studio kinds; they have no research or scholarship access. All roles, including owner, are denied the legacy unstructured `kind: 'scholarship'` Admin Studio kind and legacy search route.
- **AI assistant unavailable.** No approved AI provider is configured. The assistant view explains this and accepts no content. Planned capabilities (`summary`, `extract`, `compare`, `translate`, `missing`, `conflicts`, `questions`) are not implemented. Deterministic checks are not AI.
- **No automatic ingestion.** Research Studio never fetches URLs or documents. All source evidence is entered by a human who read the official page. There is no OCR, crawler, scraper or automatic deadline extraction in this workspace.
- **Source trust is human.** The URL validator blocks unsafe schemes/hosts, but it cannot prove a website is official. Supervisor/owner approval and human source checks are the trust boundary. There is one owner role; no two-person source approval rule.
- **Single-instance SQLite.** Same process, same private file and same limitations as Admin Studio: no distributed quota, no immutable external audit sink, no retention policy, no media/history purge. History lists in the workbench are capped (versions 50, events 100, notes 50) and the database is not bounded overall.
- **Large single-file closures.** `admin/research.js` and `admin/web/research-ui.js` are large closures; splitting them into modules and sharing one publication helper between `store.change()` and research callbacks is recommended before hosted use.
- **Local test edition only.** Publishing writes the existing `scholarship` live revision, which is visible through the local test-edition server when configured. The public site, SEO, analytics and production pipeline are unchanged.
- **Language and accessibility review pending.** Interface strings are authored separately in English, Dari and Pashto and RTL layout is supported. Native review is required, including for the new Dari Verification Lead onboarding package. Automated checks cover view rendering, keyboard focus/Tab, horizontal overflow at six widths and axe A/AA tags, plus browser workflows; they do not prove full WCAG 2.2 conformance or cover every deep editing state.
- **Reports are event-based.** Counts reflect recorded research events and state, with default ranges of this week/month/last 30 days (max 366 days). There is no cross-workspace analytics, billing or time tracking.
- **Skipped tests.** Five pre-existing tests that require optional local Presidio, Crawl4AI or Docling runtimes are skipped in this environment. They are listed in TEST-RESULTS.md and are not claimed as passed.
- **No migration or backup of real data.** Backup compatibility checks cover pre-research backups, partial research table rejection and full restore with synthetic data. No production migration, cutover, load test or restore drill was performed on real data.

## Cost and dependency report

| Item | Cost / dependency impact |
| --- | --- |
| npm packages | None added or upgraded. `package.json` dependencies, `package-lock.json` and `node_modules` baseline are unchanged except scripts `studio:firestore`, `studio:storage`; existing `parse5@8.0.1` advisory remains an owner/CI blocker. |
| Runtime | Existing Node.js 24 built-ins and existing Admin Studio SQLite database. No new service, container or background worker. |
| AI / OCR / paid APIs | None. AI assistant is unavailable; no outbound calls. |
| Firebase / Google Cloud | No new project, credentials, rules deployment, billing or quota. Uses existing bearer token verification and role claims. Local emulators use demo project only. |
| Production dependency audit | Inherited `parse5@8.0.1` high advisory GHSA-wp8c-jm64-5g84 makes `npm audit --omit=dev` and GitHub `verify` fail. Suggested `parse5@8.1.1` is outside the pinned range; not upgraded without owner approval. Owner security/dependency decision required. |
| Hosting / infrastructure | Not configured or changed. No deployment performed. |
| New environment variables | None active. Staging template variables are documented in STAGING.md and are placeholders only; `stagingProject = null`. |
| New files | `admin/firestore-emulator.mjs`, `admin/storage-emulator.mjs`, `storage.rules`, staging template, onboarding packages and docs. |
| Repository size | About 7 MB of curated verification screenshots under `admin/research-studio/screenshots/` (unchanged set; refreshed local run output is in ignored `.work/`). |
| Local verification tooling | Java 21 JRE and Playwright Chromium/libraries were placed under ignored `.work/` or the user cache only; nothing is committed. |
| Staging estimate | $5–$45/month for a private staging setup using free-tier Firebase and a small private compute/proxy; see STAGING.md. Non-binding estimate, owner budget approval required. |
| Operational effort | Owner review of submitted drafts, source approvals/checks and decisions; Verification Lead supervision of sources, review feedback and tasks; researcher evidence entry. |

Browser access during verification used the existing Playwright dev dependency. The local system-package workaround is not part of the project dependency graph and is not needed for normal CI or developer machines.

## Remaining blockers

1. **Owner authorization for staging:** dedicated non-production Firebase project ID, exact staging HTTPS origin, ingress/access-control owner, service credentials, budget ceiling and named test identities. Staging deployment stops at this boundary.
2. **Staging code gate:** `stagingProject` in `admin/runtime.js` and `origin` in `admin/server.js` are intentionally fixed to local values. They require an owner-approved reviewed change; do not enable by env alone.
3. **Real account lifecycle:** account operations are emulator-only by code. Real collaborator onboarding/offboarding needs owner-authored Auth Admin runbook or separately reviewed feature.
4. **Live Firebase verification:** live TOTP enrollment/challenge, public sign-up disabled setting, live token revocation, live Identity Toolkit and hosted staging behavior are unverified until staging exists.
5. **Human review:** independent human security review, native Dari/Pashto review, assistive-technology/WCAG 2.2 audit and owner sign-off are outstanding.
6. **PR stack:** PR #199 (Admin Studio) is not merged or hosted; this branch is stacked on it. Merge order and conflict points are documented in MISSION-02.md.
7. **CI `verify` red:** inherited `parse5@8.0.1` audit advisory; also the PR #201 body could not be updated through the GitHub integration (HTTP 403 token scope), so evidence lives in the pushed commit and MISSION-02.md.
8. **Code quality follow-up:** `admin/research.js` and `admin/web/research-ui.js` remain large closures with duplicated capability checks; splitting and centralizing the capability table is recommended before hosted expansion.

## GO / NO-GO

- **Local review: GO.** Local fixture tests, builds, browser suites, accessibility checks, Auth emulator, Firestore rules emulator, Storage rules emulator and existing emulator suite passed. Evidence is local/emulator only.
- **Protected staging: NO-GO until owner authorization.** Configuration is prepared and fail-closed, but no owner-approved project, origin, credentials or budget exist. Do not deploy.
- **Real collaborator onboarding: NO-GO.** Requires staging verification, real account lifecycle runbook, native-language review, owner approval and named collaborators.
- **Production release: NO-GO.** Requires staging verification, live Firebase verification, human security review, native-language/accessibility review, production migration/backup/rollback rehearsal, budget/monitoring plan, merged PR #199 base and owner sign-off.

Conditions before requesting a later staging decision:

- [ ] Owner authorizes the dedicated non-production Firebase project, exact staging origin, access path, budget and named test identities per STAGING.md.
- [ ] Reviewed code change sets `stagingProject` and the exact `origin`; staging starts only with `STUDIO_MODE=staging`, no emulator host and no production data.
- [ ] Run staging sign-in/MFA/revocation/role-change checks and staged browser checks; record exit codes and date.
- [ ] Approve a real collaborator onboarding/offboarding runbook (dual control, verified email, MFA enrollment, token revocation, fresh sign-in check).
- [ ] Independent security review of the combined Admin + Research Studio change set; address findings.
- [ ] Native Dari/Pashto copy review (including ONBOARDING-LEAD-FA.md) and assistive-technology audit.
- [ ] Backup/restore drill on staging with synthetic data and a migration plan off single-instance SQLite for any hosted multi-user use.
- [ ] Written source-verification policy naming who may approve sources and how officialness is checked; decide whether a two-person rule is required.
- [ ] Decide whether a read-only reviewer role is needed; if yes, specify read scope and tests before implementation.
- [ ] If AI assistance is ever desired, approve a provider, data-processing terms, budget and suggestion-only workflow that never turns AI output into evidence.
- [ ] Re-run full tests, builds, browser verification and evaluation on the final merged base, then obtain owner sign-off.
