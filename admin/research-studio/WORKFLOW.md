# Workflow

## Draft states

```
Discovered ──save──▶ Draft ──verify──▶ Verification ──submit──▶ Submitted for review
   │                    │                   ▲                         │
   └──────save──────────┴──verify───────────┘                         ├─ request_changes ─▶ Changes requested ─save─▶ Draft
                                                                      └─ approve ─▶ Approved ─publish─▶ Published
                                                                                                          │  ▲
                                                                                            owner reverify│  │researcher save
                                                                                                          ▼  │ (new version, live untouched)
                                                                                                   Reverification
                                                                                                          │
                                                                                       owner archive ─────┴──▶ Archived
```

| From | Action | Actor | To | Conditions |
| --- | --- | --- | --- | --- |
| — | `discover` / `create` | researcher | `discovered` / `draft` | Version 1 stored; discovered drafts may be incomplete |
| discovered, draft, verification, changes_requested, reverification | `save` | researcher owner | `draft` | Full structured validation of data; creates new version; clears submission/approval; `changes_requested` save is recorded as `revise` |
| published | `save` | researcher owner | `reverification` | Creates a new version; live published record is not changed |
| draft, verification, reverification | `verify` | researcher owner | `verification` | Verify gate must have 0 errors (warnings allowed) |
| verification | `submit` | researcher owner | `submitted` | Rechecks verify gate; records `submitted_version`; notifies owner |
| submitted, approved | `request_changes` | owner or lead (supervisor) | `changes_requested` | Note required (≥ 5 chars); stored as correction message; clears approval |
| submitted | `approve` | owner only | `approved` | Version equals `submitted_version`; both confirmations true; publish-mode gate has 0 errors; stores `approved_version` and SHA-256 `approved_hash` |
| approved | `publish` | owner (MFA) | `published` | Version equals `approved_version`; current version hash equals `approved_hash`; publish gate passes; writes live `scholarship` revision |
| published | `reverify` | owner (MFA) | `reverification` | Optional note (≥ 5 chars) is sent as feedback, otherwise a notification |
| published, reverification | `archive` | owner (MFA) | `archived` | Withdraws the live scholarship revision; history remains |

All transitions are optimistic: the request must carry the current version. State is re-read inside a SQLite `BEGIN IMMEDIATE` transaction before committing. Stale or concurrent requests receive HTTP 409.

## Gates

### Verify gate (used by `verify`, `submit` and direct checks)

Blocking errors include:

- Names required in English, Dari and Pashto.
- A selected official source that is approved; the `officialUrl` and `provider` must match the source record.
- Each stated requirement needs a linked source and an evidence excerpt of at least 8 characters.
- Each unknown requirement must have an empty value, source and evidence ("unknown stays unknown").
- `sourceEvidence` must be at least 20 characters and state that evidence comes from human reading of the official source.
- `applicationCloses` / `applicationOpens`: stated dates must be valid ISO dates (opening date not after closing date); unknown is allowed with a warning.
- Afghan applicant eligibility: `unreviewed` is a warning; a claimed eligibility status needs evidence of at least 10 characters.
- Approved source with unknown freshness needs a recorded human source check.
- Duplicate blocking: URL/source already in live publications or non-archived reviews blocks verification/publish; overlap with drafts or the shipped catalog is a warning before publish.

Warnings do not block verification, but remain visible in the checks list for reviewer judgement: unknown fields, unreviewed Afghan eligibility, human-language review required for Dari/Pashto, conflicts between requirements and dates, duplicate risks.

### Publish gate (used by `approve`, `publish` and workbench preview)

Everything above plus:

- Closing date must be stated and in the future (an unknown deadline cannot be published).
- Source must be fresh (catalog shipped freshness or human source check; custom sources require a check).
- `lastVerificationDate` is required and within 30 days of the current UTC date.
- The converted legacy scholarship record (`toScholarshipRecord`) must pass the existing Admin Studio `validate('scholarship', ...)` check. If it does not (for example `applicantRestrictions` is so long that the composed `eligibility` text exceeds 2,000 characters), the gate adds a blocking `record_invalid` error with a localized message asking to shorten requirement text. Approval and publication use the same validator, so an approvable draft is publishable.
- Conflicts, duplicates against live/review records, and language/evidence warnings are shown to the owner in the workbench before approval.

## Exact-version approval and publication

Approval is bound to one immutable version (number + hash). Any later save creates a new version and clears submission/approval fields, so a previous approval cannot publish unreviewed changes. Publication re-checks the hash and gate, then calls the Admin Studio store callback to write the existing `scholarship` revision and update `live`. The record is converted with `toScholarshipRecord`; only public fields (localized title, summary, provider, deadline, source) reach the projection. The local test edition shows the record after reload, and the public projection strips evidence and internal fields.

Reverification is owner-initiated (for example a stale source, a changed deadline or an annual cycle). A researcher edit of a published record also moves it to `reverification` without changing the live record. The owner can archive the record or request review again after the researcher updates, verifies and resubmits.

## Sources and freshness

- Shipped catalog sources are approved and their freshness comes from the existing catalog check metadata.
- A researcher, lead or owner can submit a custom official source (https only, no credentials, hashes, ports, IP literals, localhost/private hosts, single-label hosts or reserved characters; max 2000 characters; unique URL). It stays `pending` until an owner or Verification Lead approves it with confirmation and MFA.
- A newly approved custom source has unknown freshness until a human logs `source_check` (owner, lead or researcher with visibility). Checks record checker UID, UTC date and optional note.
- Retiring a source keeps it visible for existing published records; it no longer appears as an approved option for new work.
- Saved research links are private bookmarks and do not count as sources.

## Tasks

States: `assigned` → `in_progress` (researcher `start`) → `submitted` (researcher `submit`, optional linked draft) → `approved` or `changes_requested` (owner or Verification Lead supervisor decision; note required for changes) → `completed` (owner or Verification Lead). From `changes_requested` the researcher can `start` again. The Verification Lead and owner can create tasks and transition submitted tasks; only the assigned researcher can `start`/`submit` a task. Each task has a conversation thread; task notifications are localized in the UI.

## Messages, feedback and unread

- Draft threads carry comments, correction messages (request changes / reverify notes) and notifications (`draft_submitted`, `draft_approved`, `draft_published`, `draft_archived`, `reverify_requested`).
- Task threads carry comments, correction messages and notifications (`task_assigned`, `task_submitted`, `task_approved`, `task_completed`).
- Notifications are stored as codes and rendered in the current interface language.
- Unread counts use per-user read cursors. Opening a thread does not mark it read; the reader uses "Mark as read". Marking read requires recent authentication and writes an audit/research event.
- Researchers see feedback/corrections from the owner in Dashboard "Unread feedback and messages" and must acknowledge them; acknowledgement stores the researcher UID and timestamp, and is only possible once.

## Reports

Reports are computed from recorded events, drafts, tasks and source checks — never fabricated. Three blocks are returned: this week (Monday → today, UTC), this month (first day → today, UTC) and a custom range (defaults to last 30 days; maximum 366 days). Metrics: opportunities researched, drafts created, submissions reviewed, approved research, returned submissions, sources verified, published records contributed; plus evidence-quality coverage, unknown requirement count, expired deadlines for active drafts, outstanding/overdue tasks and daily activity. Owners and Verification Leads can filter by researcher; researchers only see their own data. "No recorded activity in this range" is shown when everything is zero. JSON export downloads the current report.
