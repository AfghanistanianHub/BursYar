# BursYar Admin Studio

**Current release decision — no-go for hosting.** See [Mission 02](MISSION-02.md) for current setup commands, capability matrix, API additions, security review, test results and recovery steps. It supersedes the historical baseline below.

The research workspace added on branch `work/bursyar-research-studio` is documented in [Research Studio](research-studio/README.md). It is an isolated local milestone and is not part of a production release.

## Mission 01 • implementation proposal and acceptance gates

Baseline main c0b52e9 (#183). Owner selected main over the historical hero branch and #194. Reviewed the 29 open PR summaries and file lists. Avoid coupling to #198 OCR, #197 proxy trust, #195/#191 admission, #193 language integration, #166 research maintenance and #178 Firebase changes. No AGENTS.md. Vite serves the browser modules on Vercel. Render hosts the Node gateway. Firestore denies client writes, and the private server stores are separate. Reuse engine/auth.js, research freshness functions, approved fonts and EN/FA/PS directions.

A shared /admin SPA route would inherit student scripts, origin and deployment. Choose an independently built site with its own origin, no student cookies, same-origin API and a private local SQLite file outside the web root for single-instance evaluation. Public delivery remains disconnected pending review. Never trust browser claims, draft text, URLs or prior approvals on changed versions.

1. Check baseline tests, evaluation, build, browser and health.
2. Require Firebase revocation verification, verified email and a dedicated role. Deny students, unknown roles and stale writes. Exercise with injected identities only in tests.
3. Validate bounded structured fields, multilingual variables and contrast. Reject executable content. Media needs separate storage review.
4. Reuse freshness gates. Require manual review, retain unknown evidence and exclude administrative records from automated eligibility.
5. Audit access and revisions. Gate identity mutations separately on owner approval, MFA and recovery tests.
6. Publish scheduled notices locally. Report only observed counts. Keep inference and external delivery off.
7. Require separate review, atomic changes, optimistic concurrency and recoverable history.
8. Test role isolation, malicious input, workflow, keyboard, RTL and reflow before protected hosting.
9. Require owner signoff on permissions, backups, native translations, privacy and release. No production rollout.

## Mission 01 review build and operating guide

This is an isolated development milestone. There is no public route, student integration, production connection or enrolled administrator. The standalone server starts locked. The interactive authenticated flows have only been exercised with the test adapter. Never serve the fixture as an application.

From the repository root with Node 24.12–24.x and npm 11, run the following commands. The native canvas PNG decoder and esbuild are currently lockfile transitive packages. Pin direct dependencies before distribution.

```sh
npm ci --no-audit --no-fund --cache /workspace/.npm
node_modules/.bin/vite build admin/web --outDir ../../.work/studio
(umask 022; npm test)
npm run test:evaluation
npm run build
CHROMIUM=/usr/bin/chromium node admin/browser.mjs
STUDIO_HOME=/workspace FIREBASE_PROJECT_ID=demo-bursyar node admin/server.js
```

The final command listens on 127.0.0.1 port 4190. The browser runner uses a random loopback port and a disposable in-memory database. It checks the built sign-in page, then replaces the client authentication adapter for the isolated browser context. It never authenticates against a live account. The server refuses emulator tokens and non-demo project IDs. The demo identifier alone cannot enable sign-in. Real-project integration requires a separately approved staging change, client Firebase configuration, restricted application-default credentials and a verified end-to-end test. Never put service credentials in Vite. No production permissions are requested.

### Owner-controlled bootstrap proposal

Before any staging connection, two owners should record the target project, named operator UID, verified email, TOTP enrollment, recovery contact and expiry in a private approval record. An authorized identity operator outside the Studio must independently confirm the UID, preserve unrelated claims, set only the approved studioRole through the Admin SDK, revoke existing sessions, and record the change. Require fresh sign-in and verify a student denial and removal drill. Provision a distinct reviewer. Revoke sessions on every role change. There is no first-user fallback or in-app claim writer.

### Permissions

| Firebase studioRole | Allowed operations |
| --- | --- |
| content | Read, draft, submit, inspect history and restore pages, PNG media, themes and notices |
| translator | Same editing operations on registered translation keys |
| researcher | Same editing operations on local scholarship listings |
| support | Exact UID lookup with recent MFA, limited to verification, disabled flag and creation time |
| analyst | Local listing counts, pending revisions, shipped research freshness and aggregate Studio activity |
| auditor | Last 100 audit events |
| super | All above, local edition, independent approval, publication and archive with recent MFA |

Select a section, search or filter, and open an entry. Use an immutable ID, or the single brand theme. PNG uploads are limited to 500,000 bytes and 2048 pixels per side, with optional centered square crop. Supply distinct language text and descriptive alternatives. The translation and scholarship JSON import accepts up to 25 new {id,data} entries under 250 KB. It stops at the first error, retaining preceding drafts. Exported existing IDs will conflict. Review missing languages and previews before submission.

Save and reopen the draft. Request review as its author. A different super administrator reviews the saved text and source evidence and approves. Confirm human language review or source verification where prompted. Publication affects only the authenticated local edition. Choose an audience there to check notices. UTC dates include both endpoints. A newer draft leaves the previous publication visible. History restores a selected publication as a new draft. Repeat review and approval to republish. Archive withdraws an entry. No physical media deletion is exposed. Sign out and authenticate again if the five-minute write window expires.

## API and data model

POST /api/studio uses same-origin application/json and a Firebase bearer ID token. No cookies or cross-origin requests. All calls require a verified account with an explicit role. Use action=session for uid, role and allowed kinds. For action=read send kind from the session. Editable kinds return records and published arrays. Translation reads include original strings. Report, audit and edition are read-only. For account use action=lookup with id. For history include kind and id. For mutations include kind, id, current integer version (zero to create) and one of these actions.

| Action | Extra fields | Result |
| --- | --- | --- |
| save | data with exact schema.js fields as strings | Draft |
| submit | none | Review |
| approve | confirmLanguages=true for translations or confirmSource=true for scholarships | Approved |
| publish | none | Published |
| archive | none | Archived |
| rollback | from, a published version number | Draft |

Mutations return the new version. Errors include 400 schema, 401 identity, 403 policy, 404 missing, 409 state or version conflict, 413 size, 429 throttling. Reload conflicts before editing. No user-supplied code, markup, arbitrary styles or server URL fetches.

SQLite lives beneath STUDIO_HOME/.bursyar-studio/PROJECT outside the application root. Revisions use (kind,id,version), immutable author per submission, actor, UTC timestamp, state and structured JSON. The preceding version is version minus one. Events record time, actor UID, action and resource without request bodies or credentials. Writes and audit inserts share a transaction. Views select latest and last published or withdrawn states. No Firestore or Storage rule changes. Before migration, freeze writes, back up privately, test a restore, replay revisions and events into an isolated versioned schema, compare projections and permissions, then require owner review. Retain the original read-only copy for recovery. Do not migrate student data.

## Security review and open gates

- Token theft and privilege escalation are mitigated by Firebase revocation checks, in-memory browser auth, strict verified email, role checks, recent authentication and TOTP on sensitive actions. Test real revocation, timeout, recovery, logging and phishing-resistant MFA before access. All editors in a role share that resource namespace.
- Exact origin, host and JSON checks, restrictive script policy, text rendering, allowlisted styles and re-encoded PNGs reduce injection risk. Add independent review of native image decoding, isolation and resource budgets. Limits are per process and socket peer. Never trust forwarded headers here. Validate proxy policy separately.
- Publishing uses independent approval and optimistic locking. Manual evidence attestations do not prove a provider is official. No listing changes eligibility or presents a verified award. Freshness and deadlines are rechecked on projection. Add source ownership checks, conflict resolution, monitoring and an independently tested evidence pipeline before integration.
- SQLite is single-instance. Limitations include full media/history reads, browser-side pagination, no distributed quota or immutable external audit sink, and no retention policy. Activity reports cover up to 1,000 daily action groups. No student telemetry is collected.
- The presentation is a local reading view. It does not update the public site, apply SEO or route changes, track cross-page asset use, manage downloadable files, or fully mirror student layouts. Translation coverage is limited to src/i18n.js. Some controls, statuses and confirmations remain English. Human Dari and Pashto review, keyboard and screen-reader testing remain required.
- No role assignment, suspension, deletion, consent access, account totals, student analytics, live AI/OCR controls or outbound messaging. These require separately reviewed privacy, authorization and service integrations. No protected hosting or production readiness is claimed.

## Owner acceptance checklist

- [ ] Approve isolated staging, bootstrap and emergency revocation procedures.
- [ ] Verify real Firebase, MFA, service permissions, audit retention and backup restore.
- [ ] Review English, Dari and Pashto with native reviewers and assistive technology.
- [ ] Validate editorial workflows, media references and scholarship evidence against approved sources.
- [ ] Complete outstanding integrations and obtain independent security and accessibility reviews.
- [ ] Authorize protected preview separately. Keep production on hold.

## Local verification record

Node 24.22.3. Baseline 912 passed, 5 skipped, no failures with umask 022. Default 077 initially masked the intentionally group-readable macOS fixture. The same test suite with Studio passed 916, skipped 5 and failed 0. Research freshness passed on the machine date 2026-12-25. All 60 offline evaluation checks passed. Both Vite builds succeeded. Unauthenticated Studio POST returned 401. API tests cover cross-role access, stale sessions, MFA, origin, invalid fields, approval, conflicts, rollback, image cleaning, embargoes and throttling.

Chromium checked document direction, horizontal overflow and automated axe WCAG A/AA tags on the overview at 1440, 768 and 375 pixels in each locale. No violations were reported on those views. Mobile page creation and submission passed. Screenshots are under [evidence](evidence/). No claim of full WCAG conformance. Live authentication, existing full browser and emulator suites, hosted preview and production checks were not run.
