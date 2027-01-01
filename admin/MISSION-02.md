# Mission 02 • integration and release review

**No-go for hosting or production.** This branch is for isolated development. Keep PR #199 in draft. The first implementation was dbf9466 on the owner-selected main baseline. The remote head matched at discovery. Reviewed adjacent PRs #200 and #198 (scan/OCR), #197 (proxy), #195 (beta), #194 (release), #193 (translation) and the earlier V4 work. No public entry, inference engine, document pipeline, authorization rules, V4 fixtures or deployment configuration changed. Reconcile translations, catalog allowlists and dependency pins before integration.

## Capability matrix

Complete means an isolated engineering requirement was implemented and exercised. Local means the behavior depends on a disposable environment. Partial means listed limitations remain. Blocked items require access or authorization. Missing features have no implementation.

| Area | Prior milestone | Current evidence and limits |
| --- | --- | --- |
| Isolation and builds | Local | Complete locally. Separate entry points, runtime project checks and pinned direct canvas, Playwright and esbuild packages. |
| Firebase authentication | Injected identities | Local. Browser SDK sign-in and sign-out, token verification, verified mail, unauthorized roles, emergency block and revocation with Auth emulator. Live TOTP and identity provisioning blocked. |
| Least privilege | Partial | Local. All API actions check bearer identity and role. Session age, fresh writes, second factor, independent reviewers and audit events tested. Hosted abuse controls missing. |
| Design | Simplified preview | Local. Colors, surface, type, weights, language families, buttons, cards, columns, spacing, header and footer styles affect the real test shell. Contrast checks cover defined token pairs. Responsive type scales headings. Full component/theme conformance remains partial. |
| Media | Local PNG | Partial. Re-encoding, crop, alt text, bounded subprocess, per-slot reference checks and atomic replacement. Previous use archived. One active PNG per slot. General references, physical purge, private object storage, arbitrary downloads and social crawler validation missing. |
| Languages | Single table | Partial. 483 approved source strings from six tables, missing-language markers, placeholder checks, RTL and human review. Arrays, inline copy, some status/technical labels, native review and exhaustive linguistic validation remain open. |
| Public pages | Disconnected | Local. Test-only Vite entry runs the public app with reviewed translations, hero, lead, first navigation label, footer, title, notices, illustrations and informational blocks. Rich menus, section-specific page routing, student targeting, complete SEO, cross-resource release bundles and production delivery missing. |
| Research and scholarships | Local drafts | Partial. Exact shipped URL/provider pair, source duplication checks, manual evidence, conflict status, deadlines, existing provenance freshness, SQL search and page controls. No independent network validation, automatic contradiction detection, new source onboarding or eligibility ingestion. |
| User support | Lookup only | Local. Emulator HTTP workflow for test identities, page-scoped UID filtering, created/verified/disabled status, optional test consent boolean, suspension, restore, non-super role changes and deletion with two operators. No live directory, document access, impersonation or legal erasure workflow. |
| Analytics | Studio events | Partial. Aggregate demo registration days, verified and 30-day sign-in counts, test visits by locale, search changes, source clicks, file selections, preparation clicks, errors and successful edition loads. Report date filtering and JSON export. No real users, billing, geography, SLA or eligibility analytics. |
| AI and OCR | Missing | Partial. Versioned policy gates local catalog construction, OCR manifest verification and PDF worker presence checks. Failed checks block approval and publication. No provider calls, model changes, runtime suspension, cost feed or document processing. |
| Versioning | Local | Complete for individual resources. Draft, validate, review, approve, publish, history and restore-to-draft with stale-write protection. |
| Persistence | Single process | Local. Exclusive backup, restore and integrity tests. Distributed storage, independent immutable audit archive and production migration blocked. |
| Accessibility | Nine overview views | Partial. Eleven module entry views, three languages, six widths, keyboard focus and axe checks. Native human review, screen readers and all deep editing states remain open. |
| Deployment | Disabled | Blocked. No staging project, privileged account, live service, protected external preview or production release authorized. |

## Architecture and safety boundaries

Use the existing checkout with Node 24.12 through 24.x, npm 11, Java 21 for Firestore, and Chromium. Run from the repository root. Keep both servers on loopback, with a shared private STUDIO_HOME outside the checkout. Never run the tests against a staging database. The commands below use a dedicated disposable profile.

```sh
npm ci --no-audit --no-fund --cache /workspace/.npm
npm run prepare:ocr
npm run studio:build
export STUDIO_HOME=/workspace/.studio-tools
export FIREBASE_PROJECT_ID=demo-bursyar
export CHROMIUM=/usr/bin/chromium
npm run studio:edition
```

Use the same exports in a second shell. Run the checks before starting the persistent Studio.

```sh
node admin/edition-check.mjs
npm run studio:browser
npm run studio:auth
node --test admin/studio.test.js
npm run studio:start
```

The normal Studio on 4190 starts locked. Its API never accepts emulator tokens. The edition on 4191 serves only test-public content to local visitors. The browser runner uses 4192 and a synthetic authorization fixture. The Auth suite uses a separate in-memory HTTP server on 4198 and demo Auth on 9099. It creates and tears down disposable identities. The browser SDK test bundles the emulator connection in memory. The API test uses the emulator's simulated phone challenge, with no outbound messages. Browser TOTP enrollment and recovery are separate unverified gates.

The regular public build never imports the test entry. The test Vite plugin substitutes its own entry before bundling, with public environment bindings disabled. GET /edition.json reads one SQLite snapshot, revalidates each live revision, drops internal policies, student notices and private scholarship notes, and returns resource versions. Responses use no-store. A reload requests current content. A timeout or unavailable store keeps public defaults. Archive or rollback applies on reload. The preview does not authorize any student access.

The test-only event endpoint accepts a fixed vocabulary from its own origin, counts events per UTC day and never stores file names, search terms, IP addresses or account IDs. Event totals are diagnostic, susceptible to replay, and do not measure unique visitors. Authenticated account counts are emulator-only, bounded to 1,000 synthetic users, and unavailable outside the harness.

## Administrator guide and additional API actions

Follow the [editorial workflow](README.md) for drafts, review and rollback. Change language before opening a draft. Unsaved edits are lost on navigation or sign-out. The reauthentication button clears the session for a fresh login. An idle screen is cleared at the 30-minute absolute session limit. The server checks recent authentication within five minutes for changes, directory access and lookup. A second factor is required for account operations, approvals, publishing and archive.

- **Design** uses the fixed brand key. Choose approved tokens, review text contrast and save. After independent approval and publication open Local edition, choose the audience for the summary and use the width buttons for the real test site. The embedded site displays the visitor projection.
- **Media** accepts PNGs up to 500,000 bytes and 2048 pixels per side. Assign one slot, review cropping and all alternatives. Publish a replacement before withdrawing a referenced image. Replacement archives the previous active record atomically unless that record has pending edits. History remains private. Restore the previous publication to a draft and resubmit to reverse a replacement.
- **Translation** shows missing locales and completion counts. Match original variables exactly and confirm independent human review. Import at most 25 new records per JSON file. Import stops on error and preserves successful drafts. Export is bounded by the 500-entry read limit.
- **Scholarships** require exact provider and canonical URL from src/research-data.js. Use a human check date, evidence excerpt of at least 20 characters, current deadline, decision and restrictions. Resolve conflicts before submission. Unknown evidence remains unknown. Search accepts kind scholarship, action search, query, state, sort (id, state or deadline) and zero-based page. Each result has up to 12 records and more. Listings link to sources without asserting applicant eligibility.
- **Accounts** in the emulator use action directory with query and cursor. The next cursor advances 20 accounts. Operation request takes target id, operation suspend, restore, delete or role, and assignment (empty except for role). Execute takes the request id. Another super administrator must approve within 15 minutes. Both actors and the unchanged target are rechecked. Never retry a running or failed request blindly. Compare the audit trail and emulator state first. The normal executable does not install this mutation adapter.
- **Service policy** uses the fixed policy key. Select disabled or an approved local dependency probe. Check the published probe result. Do not infer provider availability or OCR accuracy from asset checks.

## Security review and recovery

An independent agent reviewed the original and revised controls. Its recommendation was no-go. The follow-up identified actor revalidation, MFA transport testing, failed-operation reconciliation and replacement quotas. Subsequent changes recheck both operators, require one pending request per target, block retries of failed operations, exercise the actual HTTP boundary with emulator MFA, and include replacement history in quota checks. This is not human signoff. A crash between Firebase and SQLite operations still requires reconciliation.

The role matrix in README applies with these additions. Only super can read or edit service policy. Support may request non-role actions on synthetic students. Super may request role changes but cannot grant super. Neither may target themselves or super administrators. Super approval must be independent. Emergency denial is an offline operator action. Use the same isolated STUDIO_HOME and run `node admin/ops.mjs deny UID`. Confirm HTTP 401 and revoke the identity provider sessions through the approved owner channel. No automatic unblock path exists.

SQLite is appropriate for a single isolated review instance with private filesystem permissions. Query history is limited to 20 revisions, audit to 100 events and daily report groups to 1,000 per source. PNG revisions share a 32 MB logical quota. The decoder receives bytes on stdin, no inherited credentials, a five-second timeout, two concurrent process slots and a bounded output. A JavaScript heap bound does not limit native allocations. OS sandboxing and native memory quotas remain required. Audit and non-image growth are not fully bounded.

Run `node admin/ops.mjs backup /private/new-copy.sqlite` with a new private destination. Run `node admin/ops.mjs restore /private/new-copy.sqlite` to create a separate editorial.sqlite.restored sibling. Integrity and table checks run before acceptance. Verify revision counts, published records, blocked identities, pending actions and audit trail on the restored copy. Reconcile denials newer than the backup before any cutover. No automatic database replacement or migration occurs.

For production propose managed transactional PostgreSQL, encrypted private object storage, server-only access, immutable revision IDs, unique active-slot constraints, a transactional outbox and idempotent account worker. Stream audit events to separately administered append-only storage. Proposed retention is 90 days searchable with restricted archive up to one year subject to privacy approval and legal holds. Redact identity data and audit access to the log. Freeze writes, back up, replay into an empty target, reconcile projections and access control, rehearse rollback, and obtain owner signoff before switching. Retain the prior store read-only during recovery.

## Staging approval checklist

1. Obtain explicit owner authorization for a dedicated non-production Firebase project, protected domain, hosting budget and named test operators. Keep stagingProject null until reviewed. Do not reuse the production project.
2. Review a pinned staging project ID and exact HTTPS origin. Configure a dedicated identity service account with minimum permissions, application-default credentials outside the web root, TOTP enrollment, domain restrictions, a private ingress allowlist and a shared rate limiter. The browser needs only VITE_FIREBASE_PROJECT_ID and the corresponding public VITE_FIREBASE_API_KEY. The API needs FIREBASE_PROJECT_ID, STUDIO_MODE=staging and a private STUDIO_HOME. Configuration alone does not unlock hosting.
3. Follow the owner-controlled bootstrap procedure in README. Never seed an existing user, copy production records or expose an emulator. Keep direct client database access denied. Review session expiry, role removal, MFA recovery, storage rules and audit export independently.
4. Validate a restore and rollback, obtain native language and accessibility review, complete remaining modules and secure human signoff before requesting any release decision.

## Verification record

| Check | Observed outcome |
| --- | --- |
| Original head dbf9466 | 916 Node passes, five skips, offline evaluation and both builds passed. Nine initial browser combinations passed. |
| Updated Node suite under umask 022 | 927 discovered, 922 passed, five skipped, zero failures. Includes ten dedicated Studio tests. The permission-sensitive macOS fixture requires the documented test umask. |
| Research and evaluation | All shipped sources inside their freshness windows at the test clock. Sixty offline evaluation checks passed. No live model assertion. |
| Builds | Normal BursYar, isolated test edition and Studio built. Existing bundler warnings persisted. Unauthenticated Studio API returned 401. |
| Firebase Auth | Browser SDK login and logout, unverified/unknown/student denial, simulated phone MFA over HTTP, single-factor denial, independent user approvals, role management, suspension/restore, deletion, aggregate counts, emergency denial and revoked tokens passed. |
| Firestore rules | Blocked before tests. Network policy denied storage.googleapis.com for cloud-firestore-emulator-v1.22.0.jar with HTTP 403. No rules changes. |
| Integrated edition | Default fallback, draft isolation, publication, approved theme color, revised text, restore and republish, Pashto, archive and unavailable configuration passed in Chromium. |
| Public regression | Existing test:browser passed 15 cases using system Chromium. The Playwright CDN returned HTTP 403. A workspace-only executable link selected the installed browser. The suite uses mocked APIs and auth. |
| Studio browser | 198 screenshots across 11 modules, EN/FA/PS and 320, 375, 390, 768, 1024, 1440 pixels. Direction, main focus, Tab movement and outer horizontal overflow checked. Axe A/AA tags ran at 375 and 1440 in each module and language. Mobile draft and submission passed. |
| Recovery | Two SQLite connections competing for the same version, exclusive backup, integrity check and restore to an unused path passed. Audit, revisions, aggregate data and emergency denial survived. |

[Module screenshots](evidence/mission-02/) use synthetic administrative identities and the local test edition. A blocked embedded frame in the first capture was corrected and recaptured. The runner now asserts the actual embedded headline and document language. These checks cover entry views, not every control or modal. The fixed-width preview intentionally scrolls within a keyboard-focusable region on smaller screens. No human screen-reader or native translation approval is implied.

A final independent agent read-through confirmed the revised HTTP MFA coverage, requester and reviewer checks, conflicting request guard, failure recording and archived predecessor quota accounting. The recommendation remains isolated development only.
