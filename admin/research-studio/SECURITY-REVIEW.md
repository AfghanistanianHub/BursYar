# Security review

Scope: the Research Studio changes on `work/bursyar-research-studio` against the Admin Studio baseline (`work/bursyar-admin-studio`, PR #199). This is a design and implementation review with automated tests. It is not a human penetration test or a certification. An independent agent audit was run on this branch before finalising; its result is recorded at the end of this document.

## Controls

### Authentication, authorization and least privilege

- Every research request passes the existing Studio HTTP gate: same-origin POST, JSON object body, verified Firebase bearer token, verified email, explicit role, non-blocked UID, session age under 30 minutes.
- Only `super` (owner) and `researcher` receive a `research` scope. Every other role and unknown role gets 403 before the research handler runs. Researchers never receive Admin Studio content kinds.
- Authorization is enforced per action in `admin/research.js`: researcher-only actions check `role === 'researcher'`; owner actions check `role === 'super'`; researcher actions on drafts additionally check `draft.owner === uid`; owner approval/archive checks that the owner is not the draft owner; thread access checks draft visibility or task assignment; reports override researcher scope from the authenticated UID.
- All research writes require recent authentication (≤ 300 seconds). Owner trust/publication actions also require a second factor (`firebase.sign_in_second_factor`).
- Visibility filtering happens on the server: researchers only receive their own drafts, tasks, links, reports and threads; owner sees all.
- Revoking a role or blocking a UID takes effect on the next request. Stored history is retained for audit.

### Publication integrity

- Approval is bound to one exact version: `submitted_version`, `approved_version` and a SHA-256 `approved_hash` are stored. Any save creates a new immutable version and clears submission/approval fields, so an approval cannot be reused for changed data.
- `approve` requires owner MFA, recent auth, two explicit confirmations (`confirmSource`, `confirmLanguages`) and a publish-mode gate with zero errors.
- `publish` re-checks state, version, hash and the publish gate inside the write transaction, then writes the existing `scholarship` revision/live tables through the Admin Studio store callback. Publication is atomic with the research state update.
- `archive` withdraws the live record through the existing archive path and keeps revisions and research history.
- Public projection (`admin/projection.js`) only receives public localized fields; evidence, notes, internal state and research versions never enter the public edition.
- Saving an edited published draft creates a new version in `reverification` without changing the live record.

### Evidence and source integrity

- Every stated requirement needs a linked source and an evidence excerpt (≥ 8 characters). Unknown requirements must have empty value/source/evidence, so unknown cannot be silently converted into a claim.
- Source evidence is mandatory (≥ 20 characters). Afghan eligibility claims need evidence; unreviewed is allowed only as a warning.
- Verification checks block duplicates against live or existing non-archived records; publish requires a stated future closing date, fresh approved source and verification date within 30 days.
- Custom sources are `pending` until the owner approves with MFA, and an approved custom source has unknown freshness until a human logs a `source_check`.
- No automatic URL fetching, scraping, OCR or AI extraction occurs. Nothing from an external page is ingested automatically.

### Input and browser safety

- Every action uses exact-key validation with type and length limits; unexpected extra keys return 400. Unknown fields and oversized values are rejected.
- Official source URLs use `officialSourceUrl`: https only, no credentials, hashes, non-default/localhost/private hosts, IP literals, single-label hosts, reserved characters, or length over 2000.
- All dynamic UI content is rendered with `textContent`; no `innerHTML`, no user HTML and no user-supplied styles. External links are `https` only with `rel="noopener noreferrer"`, `target="_blank"` and `dir="ltr"`.
- SQL uses parameterized prepared statements. No raw string interpolation of user input.
- The existing 750 KB request body limit, same-origin/content-type checks and body validation apply before dispatch. Existing authentication middleware already logs 401/403 denials.
- The UI catches API errors and shows localized generic messages without exposing internals. Error status codes (400/403/409) are attached in the browser API helper for localized messages.
- The AI assistant has no provider. Calls return `available: false` with `provider_not_configured`, accept no user content, and write no suggestion. No draft, source, student or secret data leaves the Studio.

### Audit

- Every research action writes an `events` row through the existing `log(uid, 'research:<action>', '<resource>/<id>/<owner>')` path and a structured `research_events` row used by reports. No request bodies or credentials are stored.
- Draft versions, draft events, notes, source checks, messages, acknowledgements and task transitions retain actor and UTC time.

## Threat notes and test coverage

| Threat | Mitigation | Evidence |
| --- | --- | --- |
| Researcher tries owner actions (approve, publish, archive, source approval, task decisions, notes) | Role + MFA checks; 403 | `admin/research.test.js` authorization test |
| Researcher reads or edits another researcher's draft/thread/report | Server-side scoping; 404/403 | isolation and report tests |
| Wrong role (student/content/translator/support/analyst/auditor) calls research API | HTTP dispatch returns 403 | authorization boundary test |
| Approval reused after draft changes | New version clears approval; hash + version checks | workflow test |
| Unreviewed/fabricated requirements published | Verify/publish gates; unknown-empty rule; evidence length checks | validation/unknown/conflicts test |
| Duplicate or conflicting record published | Duplicate blocking against live/existing; warnings for drafts/catalog | workflow/validation tests |
| Malicious source URL (http, credentials, IP, localhost, private host, port, hash, chars) | `officialSourceUrl` validator | URL security test |
| Stale source or old verification published | Freshness + human check + 30-day verification window; injected clock test | freshness/gate test |
| XSS through draft names, comments, task titles or source labels | `textContent` rendering, URL validator, external link attributes | Browser verification, code review |
| Stale write / race overwrites newer version | Optimistic version checks and immediate transactions | Workflow and store tests |
| Revoked researcher keeps access | Existing token/role checks; scope ends next request | Revocation test |
| AI data leak or suggestion accepted as evidence | Provider absent; no content accepted; suggestion actions rejected | AI test |

## Open risks and limits

- Real Firebase sign-in, TOTP enrolment, revocation against live Identity Toolkit and hosted deployment were not exercised. Only the isolated HTTP fixture with synthetic identities passed. `studio:auth` needs the Firebase Auth emulator and Java, which were not available in this environment.
- Source officialness and evidence accuracy depend on human reading. There is no automatic verification of page content, ownership or domain reputation beyond the URL validator and owner source approval.
- A single owner both approves sources and publishes records; there is no two-person rule for source approval.
- SQLite is single-instance; there is no distributed lock, rate limiter, immutable external audit sink or retention policy. The existing Studio threat notes on hosting still apply.
- No native speaker has reviewed Dari/Pashto copy. The UI sets `lang`/`dir` and supports RTL, and the pipeline carries a human-language-review warning, but translation quality and full WCAG conformance are not certified.
- Browser checks cover rendered views at widths 320–1440 and axe A/AA tags at 375/1440, plus one full UI workflow. Every deep editing state, modal confirmation and assistive-technology session is not exhaustively tested.
- The public/student site is not connected to Research Studio beyond the existing local test-edition projection. No production data or real accounts were created or changed.

## Independent audit

Pending: the `freebuff-auditor` findings are added below after the audit run.
