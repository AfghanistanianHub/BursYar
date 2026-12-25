# Architecture and integration

## Design principle

Research Studio is a second workspace inside the existing Admin Studio. It does not duplicate authentication, database files, audit logging or publication. It adds a separate `research` request kind and its own tables in the same SQLite database. Every write re-validates the role, session freshness and MFA on the server.

## Components

| File | Responsibility |
| --- | --- |
| `admin/research-policy.js` | Framework-free rules: field constants, strict `parseDraftData`, `evaluateDraft` verification/publication gate, `toScholarshipRecord`, duplicate/conflict warnings, URL security validator (`officialSourceUrl`) |
| `admin/research-guidelines.js` | Nine trilingual guideline topics and six onboarding checklist items |
| `admin/research.js` | `createResearch(...)`: SQLite tables, reads, actions, gates, notifications, reports, audit events, publish/archive callbacks |
| `admin/store.js` | `openStudio(path, options)` creates the research handler; `validate()` accepts an optional approved-source list; `projected()` keeps approved and retired custom sources; publish/archive callbacks write the existing `revisions`/`live` tables |
| `admin/http.js` | Session adds `research: 'owner' \| 'researcher' \| null`; dispatches `kind: 'research'` for roles `super` and `researcher` only, then calls `store.research(ctx, body)` |
| `admin/fixture.js` | Disposable test fixture; maps synthetic `researcher`, `researcher2`, `researcher3` identities to the researcher role, `super` to owner |
| `admin/ops.mjs` | Backup integrity checks include the research tables |
| `admin/web/research-copy.js` | EN/FA/PS copy, check-code messages and notification texts |
| `admin/web/research-ui.js` | Research workspace SPA: navigation and all 10 views, editor, workbench, messages, reports, guidelines |
| `admin/web/ui.js` | Mounts the research workspace after sign-in, adds header workspace switch for the owner, keeps admin modules unchanged for other roles, propagates HTTP status on API errors |
| `admin/web/index.html`, `admin/web/style.css` | Workspace name/switch in the header and research CSS using the brand palette |
| `admin/research.test.js` | 12 server/API tests |
| `admin/research-browser.mjs` | Playwright + axe browser verification and screenshots |

## Storage model

All tables are created in the existing Studio SQLite file by `createResearch()`:

- `research_sources`: custom official sources (`pending`, `approved`, `retired`), unique URL, owner, approval/retirement actors.
- `research_source_checks`: human freshness checks per source and UTC day.
- `research_links`: private saved research links per user.
- `research_drafts`: owner, state, current/submitted/approved/published versions, approval hash, timestamps.
- `research_draft_versions`: immutable version data, SHA-256 hash, author, time, source (`human`).
- `research_draft_events`: per-draft state transition and note history.
- `research_notes`: owner-only manual verification notes.
- `research_tasks`: assignment, type, priority, due date, state, version, feedback.
- `research_messages`: draft and task threads; notifications store `notify:<code>` and render localized text.
- `research_reads`: per-user, per-thread unread cursors.
- `research_events`: research activity used for reports and owner dashboard.
- `research_members`: observed research roles.
- `research_progress`: onboarding checklist state per user.

The existing `events` audit table receives every research action through `log(uid, 'research:<action>', '<resource>/<id>/<owner>')`; HTTP 401/403 denials are already logged by `http.js`.

## API

All calls are `POST /api/studio` with same-origin JSON, a verified Firebase bearer token, strict exact-key validation and no server-side URL fetching. The session response includes `research` (`owner` for `super`, `researcher` for `researcher`, otherwise null). Roles other than `super` and `researcher` receive 403 for any `kind: 'research'` call.

| Action | Extra keys | Who | Notes |
| --- | --- | --- | --- |
| `read` | `view` | owner, researcher | Views: `dashboard`, `tasks`, `discover`, `database`, `queue`, `sources`, `messages`, `guidelines`, `assistant` |
| `catalog` | `q`, `country`, `level`, `funding`, `deadline` | owner, researcher | Filters approved catalog rows only |
| `checks` | `id`, `version` | owner, researcher | Draft bundle: current data, verify/publish findings, notes, events, versions (max 50) |
| `thread` | `threadType`, `threadId` | owner, researcher | Draft thread needs visibility; task thread needs ownership or owner role |
| `report` | `from`, `to`, `researcher` | owner, researcher | Researcher is forced to own scope; owner may filter by researcher |
| `assistant` | `task` | owner, researcher | Fixed task allowlist; logs the request and returns `available: false`, `reason: 'provider_not_configured'`; no provider call and no suggestion is stored |
| `create`, `discover` | `id`, `data` | researcher | New draft from scratch or from catalog/source |
| `save` | `id`, `version`, `data` | researcher (own draft) | Creates a new immutable version; saving a published draft moves it to `reverification` without touching live data |
| `verify` | `id`, `version` | researcher (own draft) | Moves `draft`/`reverification` to `verification` if verify gate has zero errors |
| `submit` | `id`, `version` | researcher (own draft) | `verification` → `submitted`, rechecks the verify gate, notifies owner |
| `request_changes` | `id`, `version`, `note` | owner + MFA | `submitted`/`approved` → `changes_requested`, note becomes correction message |
| `approve` | `id`, `version`, `confirmSource`, `confirmLanguages` | owner + MFA | Exact submitted version; publish-mode gate must have zero errors |
| `publish` | `id`, `version` | owner + MFA | Exact approved version and hash; writes live scholarship revision |
| `archive` | `id`, `version` | owner + MFA | From `published`/`reverification`; withdraws live record, keeps history |
| `reverify` | `id`, `version`, `note` | owner + MFA | `published` → `reverification`; optional note becomes feedback |
| `source_submit` | `url`, `provider`, `title`, `sourceType`, `notes` | owner, researcher | Custom source becomes `pending`; URL must pass official-source validator |
| `source_approve`, `source_retire` | `id`, `confirm: true` | owner + MFA | Pending → approved; approved → retired; history retained |
| `source_check` | `id`, `note` | owner, researcher | Records a human freshness check for an approved source |
| `link_save`, `link_delete` | `id`, `url`, `label`, `note` / `id` | owner, researcher | User-scoped private links |
| `comment` | `threadType`, `threadId`, `body` | owner, researcher | Access checked through thread visibility |
| `acknowledge` | `id` | researcher | Only on feedback/correction authored by someone else; records acknowledger and time |
| `mark_read` | `threadType`, `threadId` | owner, researcher | Recent auth and thread visibility required; updates unread cursor and writes an audit/research event |
| `note_add` | `id`, `version`, `note` | owner + MFA | Version-checked manual verification note (min 5 characters) |
| `task_create` | `id`, `title`, `description`, `type`, `assignee`, `priority`, `due`, `draftId`, `sourceUrl` | owner + MFA | Validates assignee pattern, draft visibility, source URL |
| `task_transition` | `id`, `version`, `transition`, `note`, `draftId` | researcher: `start`/`submit`; owner + MFA: `approve`/`request_changes`/`complete` | Optimistic version check; `request_changes` note becomes correction message |
| `onboarding` | `item`, `done` | researcher | Checklist item from allowlist |

Common errors: 400 schema/validation/gate, 401 identity, 403 role/MFA/recent-auth/scope, 404 missing or not visible, 409 stale version or state conflict, 413 size, 429 throttling. All research writes require recent authentication (within 300 seconds). Owner approval, publishing, archive, reverification, source approval/retirement, notes and task owner transitions also require a second factor (`firebase.sign_in_second_factor`).

## Publication integration

`publish` and `archive` call `publishScholarship` / `archiveScholarship` from `store.js` inside the same SQLite transaction as the research state change. `publishScholarship` validates the converted record through the existing `validate('scholarship', ...)` (with approved research sources supplied), appends a `scholarship` revision, updates `live`, and the existing public edition projection serves it on reload. `archiveScholarship` withdraws the live record through the existing archive path. Evidence, research notes, versions and internal state stay in the research tables and never enter the public projection.

`validate()` still accepts the shipped catalog URL/provider pair. It additionally accepts a custom source that is present in the approved/retired source list with matching URL and provider. `projected()` passes approved and retired custom sources so retiring a source does not hide already published records.

## UI integration

`ui.js` replaces the old inline title with a workspace label (`Admin Studio` or `Research Studio`) and a header button visible only to `super` that switches between workspaces. Researchers see and use only the research navigation (`data-research` buttons); the legacy `scholarship` kind stays on the researcher session for PR #199 compatibility but the researcher UI does not expose it. Switching workspaces or signing out cancels an in-flight research render. The existing admin navigation (`data-kind`) and its 11 modules are unchanged for all other roles, so existing browser tests keep passing. Language changes re-render the current view in EN, FA or PS; `html[dir]` is `ltr` for English and `rtl` for Dari/Pashto. All content is rendered with `textContent`; links are external `https` links with `rel="noopener noreferrer"`.

## AI boundary

No AI provider is configured. The assistant view states that assistance is unavailable, lists the planned capabilities, and shows `provider_not_configured`. The `assistant` action accepts a fixed task name for future use but never calls a network service and never returns a suggestion that can become evidence. Deterministic rule-based findings are labelled as verification checks, not AI.

## Gate consistency with publication

The publish-mode gate (`draftGate(..., 'publish')`) converts the draft with `toScholarshipRecord` and calls the `validateScholarship` callback supplied by `store.js`. That callback runs the same `validate('scholarship', ...)` function used by `publishScholarship`. If the converted record would fail publication validation (for example the composed `eligibility` text exceeds 2,000 characters), the gate adds a blocking `record_invalid` finding. Approval and publication therefore use the same acceptance rule.
