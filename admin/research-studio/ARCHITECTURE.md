# Architecture and integration

## Design principle

Research Studio is a second workspace inside the existing Admin Studio. It does not duplicate authentication, database files, audit logging or publication. It adds a separate `research` request kind and its own tables in the same SQLite database. Every write re-validates the role, session freshness and MFA on the server.

## Components

| File | Responsibility |
| --- | --- |
| `admin/research-policy.js` | Framework-free rules: field constants, strict `parseDraftData`, `evaluateDraft` verification/publication gate, `toScholarshipRecord`, duplicate/conflict warnings, URL security validator (`officialSourceUrl`) |
| `admin/research-guidelines.js` | Nine trilingual guideline topics and six onboarding checklist items |
| `admin/research.js` | `createResearch(...)`: composition root and dispatcher: resource visibility helpers, source/link/comment/task/onboarding/catalog handlers, publish/archive callbacks, read-model wiring. Delegates draft actions to `research-drafts.js`, gates to `research-validation.js`, read models to `research-read.js`, authorization to `research-access.js`, workflow predicates to `research-workflow.js`, SQL to `research-repository.js`, audit writes to `research-audit.js` and schema/triggers to `research-schema.js` |
| `admin/research-drafts.js` | Draft lifecycle handlers (create, save, checks, verify, submit, request changes, approve, publish, archive, reverify, notes) using workflow predicates, validation gates and repository operations |
| `admin/research-validation.js` | Verification/publication gate: converts draft data to a scholarship record, runs `evaluateDraft`, duplicate/source conflict checks and the shared `validateScholarship` callback |
| `admin/research-read.js` | Read models and reports: dashboard metrics, reviewer queue, sources, messages, guidelines, assistant status and report building |
| `admin/research-repository.js` | Named SQLite operations for research sources, drafts, versions, notes, messages, tasks, links, members and activity metrics; transaction wrapper; initializes `research-schema.js` |
| `admin/research-access.js` | Framework-free central capability policy: token-role mapping, capability grants, 29-action `ACTION_POLICY`, MFA-required capabilities, task-transition capabilities and server enforcement (`authorizeAction`, `requireCapability`, `requireTaskTransition`) |
| `admin/research-workflow.js` | Pure draft/task state-transition predicates (no I/O); unknown states and transitions deny |
| `admin/research-audit.js` | Single research audit writer (`research_events` + central `events` audit table) used by the handler |
| `admin/research-schema.js` | Research DDL plus append-only SQLite triggers on `research_events` and `research_draft_events` |
| `admin/staging.js`, `admin/staging.approval.json` | Fail-closed staging manifest validation, token/email/CSP helpers; checked-in proposal with `approved: false` |
| `admin/staging-check.mjs`, `admin/staging-seed.mjs` | Executable preflight (exits 1 until approved) and guarded synthetic draft seed |
| `admin/schema.js` | Role-to-Admin-Studio kind table: `researcher` and `lead` have no Admin Studio kinds; legacy `scholarship` kind is removed from every role |
| `admin/store.js` | `openStudio(path, options)` creates the research handler; denies legacy `scholarship` and non-allowed kinds in `change()`; `validate()` accepts an optional approved-source list; `projected()` keeps approved and retired custom sources; publish/archive callbacks write the existing `revisions`/`live` tables |
| `admin/http.js` | Session adds `research: 'owner' \| 'lead' \| 'researcher' \| null`; global MFA check for `super`/`lead`; dispatches `kind: 'research'` for roles `super`, `lead` and `researcher` only; denies legacy `scholarship` at HTTP and removes its search route; calls `store.research(ctx, body)` |
| `admin/accounts.js` | Emulator-only dual-control account lifecycle (suspend, restore, role, delete) with refresh-token revocation; returns 503 outside `demo-bursyar` Auth emulator |
| `admin/fixture.js` | Disposable test fixture; maps synthetic `researcher`, `researcher2`, `researcher3` to researcher, `lead`/`leadweak` to lead, `super`/`weak` to owner |
| `admin/ops.mjs` | Backup integrity checks include the research tables |
| `admin/web/research-copy.js` | EN/FA/PS copy, check-code messages and notification texts |
| `admin/web/research-ui.js` | Research workspace SPA shell and navigation; builds the view context from server-issued capabilities (no client fallback; missing list grants no controls), never decides access |
| `admin/web/research-presentation.js` | UI presentation helpers: localized copy lookup, labels, DOM helpers and alert reuse |
| `admin/web/research-views-*.js` | Split view modules: drafts/editor, queue/workbench/discovery, tasks/messages/guidelines/reports, dashboard/main views. The view context is assembled in dependency order in `research-ui.js` |
| `admin/web/ui.js` | Mounts the research workspace after sign-in, adds header workspace switch for the owner, keeps admin modules unchanged for other roles, propagates HTTP status on API errors |
| `admin/web/index.html`, `admin/web/style.css` | Workspace name/switch in the header and research CSS using the brand palette |
| `admin/research.test.js` | Server/API tests (authorization, lead matrix, legacy/Admin denials, workflow, backup, integrity) |
| `admin/emulator.mjs` | Auth emulator lifecycle test (role-claim gate, phone second-factor MFA, roles, suspension, revocation, dual control, lead review) |
| `admin/firestore-emulator.mjs` | Firestore rules emulator test (publication read rule, deny private/writes) |
| `admin/storage-emulator.mjs` | Storage rules emulator test (deny-all media/student docs) |
| `admin/runtime.js` | Fail-closed runtime gate; reads `staging.approval.json`; `stagingProject` is non-null only after an approved manifest, otherwise staging throws. Local demo behavior is unchanged |
| `admin/research-browser.mjs` | Playwright + axe browser verification and screenshots (researcher, lead, expiry/logout, owner flow) |
| `admin/research-architecture.test.js` | Regression tests for the capability/action matrix, MFA/stale/deny enforcement, workflow transitions and append-only audit triggers |
| `admin/staging.test.js` | Regression tests for fail-closed staging manifest/check/seed/ops, approved configuration, rejection matrix, token gate, strict CSP and staging HTTP gate |

## Storage model

All tables are created in the existing Studio SQLite file by `createResearch()`:

- `research_sources`: custom official sources (`pending`, `approved`, `retired`), unique URL, owner, approval/retirement actors.
- `research_source_checks`: human freshness checks per source and UTC day.
- `research_links`: private saved research links per user.
- `research_drafts`: owner, state, current/submitted/approved/published versions, approval hash, timestamps.
- `research_draft_versions`: immutable version data, SHA-256 hash, author, time, source (`human`).
- `research_draft_events`: per-draft state transition and note history.
- `research_notes`: supervisor (owner/Verification Lead) manual verification notes.
- `research_tasks`: assignment, type, priority, due date, state, version, feedback.
- `research_messages`: draft and task threads; notifications store `notify:<code>` and render localized text.
- `research_reads`: per-user, per-thread unread cursors.
- `research_events`: research activity used for reports and owner dashboard.
- `research_members`: observed research roles.
- `research_progress`: onboarding checklist state per user.

The central `events` audit table receives every research action through `createResearchAudit().event(...)` (`log(uid, 'research:<action>', '<resource>/<id>/<owner>')`), which also appends to `research_events`; draft transitions additionally append `research_draft_events`. Onboarding and assistant actions use the same writer. HTTP 401/403 denials are logged by `http.js`.

## API

All calls are `POST /api/studio` with same-origin JSON, a verified Firebase bearer token, strict exact-key validation and no server-side URL fetching. The session response includes `research` (`owner` for `super`, `lead` for `lead`, `researcher` for `researcher`, otherwise null) and the additive `researchCapabilities` list for UI presentation only. Roles other than `super`, `lead` and `researcher` receive 403 for any `kind: 'research'` call. `super` and `lead` tokens must carry `firebase.sign_in_second_factor` on every request. Legacy `kind: 'scholarship'` is closed for all roles at HTTP and in `store.change()`.

| Action | Extra keys | Who | Notes |
| --- | --- | --- | --- |
| `read` | `view` | owner, lead, researcher | Views: `dashboard`, `tasks`, `discover`, `database`, `queue`, `sources`, `messages`, `guidelines`, `assistant`; researcher scoped to own data, lead/owner see team scope |
| `catalog` | `q`, `country`, `level`, `funding`, `deadline` | owner, lead, researcher | Filters approved catalog rows only |
| `checks` | `id`, `version` | owner, lead, researcher | Draft bundle: current data, verify/publish findings, notes, events, versions (max 50); visibility scoped |
| `thread` | `threadType`, `threadId` | owner, lead, researcher | Draft/thread visibility checked; lead/owner see all, researcher own/assigned |
| `report` | `from`, `to`, `researcher` | owner, lead, researcher | Researcher is forced to own scope; lead/owner may filter by researcher |
| `assistant` | `task` | owner, lead, researcher | Fixed task allowlist; logs the request and returns `available: false`, `reason: 'provider_not_configured'`; no provider call and no suggestion is stored |
| `create`, `discover` | `id`, `data` | researcher | New draft from scratch or from catalog/source |
| `save` | `id`, `version`, `data` | researcher (own draft) | Creates a new immutable version; saving a published draft moves it to `reverification` without touching live data |
| `verify` | `id`, `version` | researcher (own draft) | Moves `draft`/`reverification` to `verification` if verify gate has zero errors |
| `submit` | `id`, `version` | researcher (own draft) | `verification` → `submitted`, rechecks the verify gate, notifies owner |
| `request_changes` | `id`, `version`, `note` | owner, lead | `submitted`/`approved` → `changes_requested`, note becomes correction message |
| `approve` | `id`, `version`, `confirmSource`, `confirmLanguages` | owner only | Exact submitted version; publish-mode gate must have zero errors |
| `publish` | `id`, `version` | owner only | Exact approved version and hash; writes live scholarship revision |
| `archive` | `id`, `version` | owner only | From `published`/`reverification`; withdraws live record, keeps history |
| `reverify` | `id`, `version`, `note` | owner only | `published` → `reverification`; optional note becomes feedback |
| `source_submit` | `url`, `provider`, `title`, `sourceType`, `notes` | owner, lead, researcher | Custom source becomes `pending`; URL must pass official-source validator |
| `source_approve`, `source_retire` | `id`, `confirm: true` | owner, lead | Pending → approved; approved → retired; history retained |
| `source_check` | `id`, `note` | owner, lead, researcher | Records a human freshness check for an approved source visible to the caller |
| `link_save`, `link_delete` | `id`, `url`, `label`, `note` / `id` | researcher only | User-scoped private links |
| `comment` | `threadType`, `threadId`, `body` | owner, lead, researcher | Access checked through thread visibility |
| `acknowledge` | `id` | researcher only | Only on feedback/correction authored by someone else; records acknowledger and time |
| `mark_read` | `threadType`, `threadId` | owner, lead, researcher | Recent auth and thread visibility required; updates unread cursor and writes an audit/research event |
| `note_add` | `id`, `version`, `note` | owner, lead | Version-checked manual verification note (min 5 characters) |
| `task_create` | `id`, `title`, `description`, `type`, `assignee`, `priority`, `due`, `draftId`, `sourceUrl` | owner, lead | Validates assignee pattern, draft visibility, source URL |
| `task_transition` | `id`, `version`, `transition`, `note`, `draftId` | researcher: `start`/`submit`; owner/lead: `approve`/`request_changes`/`complete` | Optimistic version check; `request_changes` note becomes correction message |
| `onboarding` | `item`, `done` | researcher | Checklist item from allowlist |

Common errors: 400 schema/validation/gate, 401 identity, 403 role/MFA/recent-auth/scope, 404 missing or not visible, 409 stale version or state conflict, 413 size, 429 throttling. All research writes require recent authentication (within 300 seconds). `super` and `lead` sessions require a second factor globally (`firebase.sign_in_second_factor`). Owner approval, publishing, archive and reverification are enforced by `draft.approve`, `draft.publish`, `draft.archive` and `draft.reverify`; only `super` holds those capabilities. Legacy `kind: 'scholarship'` returns 403 for all roles at HTTP and in `store.change()`.

## Publication integration

`publish` and `archive` call `publishScholarship` / `archiveScholarship` from `store.js` inside the same SQLite transaction as the research state change. `publishScholarship` validates the converted record through the existing `validate('scholarship', ...)` (with approved research sources supplied), appends a `scholarship` revision, updates `live`, and the existing public edition projection serves it on reload. `archiveScholarship` withdraws the live record through the existing archive path. Evidence, research notes, versions and internal state stay in the research tables and never enter the public projection.

`validate()` still accepts the shipped catalog URL/provider pair. It additionally accepts a custom source that is present in the approved/retired source list with matching URL and provider. `projected()` passes approved and retired custom sources so retiring a source does not hide already published records.

## UI integration

`ui.js` replaces the old inline title with a workspace label (`Admin Studio` or `Research Studio`) and a header button visible only to `super` that switches between workspaces. Researchers and leads see and use only the research navigation (`data-research` buttons) and have no Admin Studio kinds. Research controls are gated only from the server-issued session capability list (no client-side policy fallback; a missing list grants no controls). The owner Admin Studio has 10 modules (`scholarship` removed). The Audit view renders its log inside a focusable, named region (`role="region"`, `aria-label`, `tabIndex=0`) so Tab focus stays in the page. Switching workspaces or signing out cancels an in-flight research render. Language changes re-render the current view in EN, FA or PS; `html[dir]` is `ltr` for English and `rtl` for Dari/Pashto. All content is rendered with `textContent`; links are external `https` links with `rel="noopener noreferrer"`.

## AI boundary

No AI provider is configured. The assistant view states that assistance is unavailable, lists the planned capabilities, and shows `provider_not_configured`. The `assistant` action accepts a fixed task name for future use but never calls a network service and never returns a suggestion that can become evidence. Deterministic rule-based findings are labelled as verification checks, not AI.

## Mission 03 module boundaries

| Responsibility | Owner module | Notes |
| --- | --- | --- |
| Authorization | `admin/research-access.js` (+ HTTP gate in `admin/http.js`) | One capability table and action policy; the handler calls `authorizeAction` before dispatch and `requireTaskTransition` for task work. Unknown action = 400; unknown role/capability = 403. MFA and recent-auth requirements live in the policy, not scattered checks. The session response adds `researchCapabilities` for UI presentation only. |
| Validation | `admin/research-policy.js` + `admin/research-validation.js` + handler input checks in `admin/research.js` | Strict field parsing, official URL validation, verification/publication gates and exact-key request validation remain in one server path; publish approval and gate share `validateScholarship`. |
| Workflow transitions | `admin/research-workflow.js` | Pure predicate functions for draft save/verify/submit/review/approve/publish/archive/reverify and task transitions; `research-drafts.js` handles draft ownership, versions and persistence calls. |
| Persistence | `admin/research-repository.js` + `admin/research-audit.js` + `admin/research-schema.js` | Named repository operations use the Studio SQLite transaction; `research-audit.js` is the only writer for append-only `research_events`/`research_draft_events`; `research-schema.js` creates the same research tables and triggers. `store.js` owns the existing `revisions`/`live` publication tables. |
| Audit logging | `admin/research-audit.js` + `admin/research-schema.js` | One writer records `research_events` and `events`; append-only triggers reject UPDATE/DELETE on `research_events`, `research_draft_events` and Studio `events`. |
| Presentation | `admin/web/research-presentation.js` + `admin/web/research-ui.js` + `admin/web/research-views-*.js` | Localized copy, labels and DOM/alert helpers; the UI shows or hides controls from server-issued capabilities and never enforces authorization. EN/FA/PS behavior is unchanged. |

## Gate consistency with publication

The publish-mode gate (`draftGate(..., 'publish')`) converts the draft with `toScholarshipRecord` and calls the `validateScholarship` callback supplied by `store.js`. That callback runs the same `validate('scholarship', ...)` function used by `publishScholarship`. If the converted record would fail publication validation (for example the composed `eligibility` text exceeds 2,000 characters), the gate adds a blocking `record_invalid` finding. Approval and publication therefore use the same acceptance rule.
