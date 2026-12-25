# Limitations, cost and release decision

## Known limitations

- **Isolated local milestone.** No production, staging, hosting, DNS, Firebase project, real accounts or public-site routing were touched. PR #199 is untouched; this branch has its own draft PR.
- **AI assistant unavailable.** No approved AI provider is configured. The assistant view explains this and accepts no content. Planned capabilities (`summary`, `extract`, `compare`, `translate`, `missing`, `conflicts`, `questions`) are not implemented. Deterministic checks are not AI.
- **No automatic ingestion.** Research Studio never fetches URLs or documents. All source evidence is entered by a human who read the official page. There is no OCR, crawler, scraper or automatic deadline extraction in this workspace.
- **Real authentication not exercised here.** Browser/API tests use the synthetic fixture identities permitted by the existing Admin Studio design. Real Firebase sign-in and live MFA/revocation were not run because the Auth emulator needs Java, which is not installed in this container. The production server still starts locked and refuses fixture or emulator tokens.
- **Source trust is human.** The URL validator blocks unsafe schemes/hosts, but it cannot prove a website is official. Owner approval and human source checks are the trust boundary. There is one owner role; no two-person source approval.
- **Single-instance SQLite.** Same process, same private file and same limitations as Admin Studio: no distributed quota, no immutable external audit sink, no retention policy, no media/history purge. History lists in the workbench are capped (versions 50, events 100, notes 50) and the database is not bounded overall.
- **Legacy researcher path.** The `researcher` role still has the legacy unstructured `kind: 'scholarship'` Admin Studio capability from PR #199 (existing tests depend on it). The researcher UI hides it, and legacy drafts still need independent owner approval and publication under Admin Studio gates. Re-scoping this legacy path should be decided with PR #199 role changes; it is listed as a staging item below.
- **Large single-file closures.** `admin/research.js` and `admin/web/research-ui.js` are large closures; splitting them into modules and sharing one publication helper between `store.change()` and the research callbacks is recommended before hosted use. This is an internal quality item and does not change the external behaviour described here.
- **Local test edition only.** Publishing writes the existing `scholarship` live revision, which is visible through the existing local test-edition server when configured. The public site, SEO, analytics and production pipeline are unchanged.
- **Language and accessibility review pending.** Interface strings are authored separately in English, Dari and Pashto and RTL layout is supported. Native review is still required. Automated checks cover view rendering, keyboard focus/Tab movement, horizontal overflow at six widths and axe A/AA tags at 375/1440 for 10 views × 3 languages, plus one end-to-end browser flow; they do not prove full WCAG 2.2 conformance or cover every deep editing state.
- **Reports are event-based.** Counts reflect recorded research events and state, with default ranges of this week/month/last 30 days (max 366 days). There is no cross-workspace analytics, billing or time tracking.
- **Browser verification environment.** The container lacked Chromium system libraries and fonts. For this run, Playwright's headless Chromium was downloaded to the user cache and required libraries/fonts were extracted locally under `.work/apt` (ignored, not committed). The committed browser script itself only needs Playwright plus a Chromium binary (`CHROMIUM` or Playwright cache) on a normal review machine.
- **No migration or backup of real data.** Backup integrity checks in `admin/ops.mjs` include the new tables, but no production migration, cutover, load test or restore drill was performed on real data.

## Cost and dependency report

| Item | Cost / dependency impact |
| --- | --- |
| npm packages | None added. `package.json` dependencies and `package-lock.json` are unchanged. Only a script alias `studio:research-browser` was added. |
| Runtime | Existing Node.js 24 built-ins and existing Admin Studio SQLite database. No new service, container or background worker. |
| AI / OCR / paid APIs | None. AI assistant is unavailable; no outbound calls. |
| Firebase / Google Cloud | No new project, credentials, rules, billing or quota. Uses the existing bearer token verification and role claims. |
| Hosting / infrastructure | Not configured or changed. No deployment was performed. |
| New environment variables | None. Existing Studio variables (`FIREBASE_PROJECT_ID`, `STUDIO_HOME`, `CHROMIUM`) apply unchanged. |
| Repository size | About 7.1 MB of curated verification screenshots added under `admin/research-studio/screenshots/` (42 PNG files: 33 view captures across EN/FA/PS plus 9 workflow captures). Source and docs are small text files. |
| Operational effort | Owner review of submitted drafts, source approvals/checks and task decisions; researcher data entry with evidence for every stated requirement. |

Browser access during verification used the existing Playwright dev dependency. The local system-package workaround used for this container is not part of the project dependency graph and is not needed for normal CI or developer machines.

## GO / NO-GO

**NO-GO for production, public hosting, real accounts or connecting the public site.**
**GO for isolated local review/demo of the Research Studio milestone on this branch.**

Reasons for the production NO-GO:

1. Real Firebase authentication, live TOTP MFA, revocation and staging configuration were not executed in this environment.
2. Single-instance SQLite, no distributed abuse controls, no immutable external audit archive and no production migration/backup rehearsal.
3. No independent human security review, native Dari/Pashto review, assistive-technology audit or owner sign-off.
4. Source officialness and evidence accuracy still depend on human verification; no automated source-content verification exists.
5. AI assistance is intentionally unavailable; no approved provider or data-processing agreement exists.
6. PR #199 (Admin Studio) is itself not merged or hosted; this branch is stacked on it.

Conditions before requesting a later staging decision:

- [ ] Owner authorises a dedicated non-production Firebase project, named test operators, hosting budget and staging review.
- [ ] Run real sign-in/MFA/revocation/role-change tests in that isolated staging environment (`studio:auth` plus live staging checks) and verify emergency denial.
- [ ] Independent security review of the combined Admin + Research Studio change set; address findings.
- [ ] Native Dari/Pashto copy review and assistive-technology/WCAG 2.2 AA audit; address findings and confirm evidence warning handling.
- [ ] Backup/restore drill with research tables and a documented migration path off single-instance SQLite for any hosted use.
- [ ] Written source-verification policy naming who may approve sources and how officialness is checked; decide whether a two-person rule is required.
- [ ] Decide with PR #199 whether the researcher role keeps the legacy unstructured `scholarship` kind; re-scope or remove it so researchers have one structured path.
- [ ] If AI assistance is ever desired, approve a provider, data-processing terms, budget and a suggestion-only workflow that never turns AI output into evidence.
- [ ] Re-run full tests, builds, browser verification and evaluation on the final merged base, then obtain owner sign-off.
