# Permissions matrix

This is the Mission 02 + Mission 03 model. Enforcement is server-side in `admin/http.js`, `admin/store.js`, `admin/research-access.js`, `admin/research.js` and `admin/accounts.js`. The UI only hides or shows controls to match the server policy; the Mission 03 session adds `researchCapabilities` for presentation only.

## Roles and workspaces

| Firebase `studioRole` | Research role (`session.research`) | Admin Studio kinds | Global session rules |
| --- | --- | --- | --- |
| `super` | `owner` | `edition`, `services`, `page`, `notice`, `theme`, `image`, `translation`, `account`, `report`, `audit` (10; no `scholarship`) | Verified email, MFA (`firebase.sign_in_second_factor`) required globally, recent auth for writes |
| `lead` | `lead` | none (`[]`) | Verified email, MFA required globally, recent auth for writes |
| `researcher` | `researcher` | none (`[]`) | Verified email, recent auth for writes; no Admin Studio access |
| `reviewer` (or any unknown role) | none | none | Rejected with 403. A read-only reviewer role is **not implemented**; default deny |
| `student` / no claim | none | none | Rejected with 403 for Research Studio; existing non-research behaviours unchanged |
| `content`, `translator`, `support`, `analyst`, `auditor` | none | their existing Admin Studio kinds only | 403 for every `kind: 'research'` and `kind: 'scholarship'` request |
| Unverified, stale (>30 min), expired, revoked, blocked | none | none | Rejected by the HTTP identity gate (401/403) before dispatch |

`super` and `lead` must carry a second factor on every session request. Tokens without it (for example fixture `weak`, `leadweak`) get 403 at the session gate.

## Legacy scholarship closure

The unstructured legacy `kind: 'scholarship'` Admin Studio kind is **closed for every role, including owner**. It is not in `groups`, is removed from the owner session kinds, and is denied in both `admin/http.js` (HTTP 403) and `admin/store.js` `change()` (defense in depth, 403). The legacy scholarship search route is removed. Scholarship records can be created or changed only through the structured Research Studio workflow with exact-version owner approval and publication.

Researchers never receive any Admin Studio kind: `groups.researcher = []`. Requests with `kind` values such as `page`, `notice`, `theme`, `image`, `translation`, `account`, `report`, `audit`, `edition`, `services` or `scholarship` from a researcher token return 403 before store access.

## Research action matrix

Legend: yes = allowed; own = only resources owned by or visible to that identity; no = rejected with 403 (or 404 for invisible resources). "Supervisor" means `super` or `lead`.

| Action / view | researcher | lead | owner (`super`) | Additional server checks |
| --- | --- | --- | --- | --- |
| Read dashboard, discover, database, queue, sources, messages, guidelines, assistant | yes (own scope) | yes (all scope) | yes (all scope) | Draft lists, threads, tasks, links and non-owner reports are filtered by identity; lead sees all drafts/team report/dashboard; lead's own links/onboarding remain scoped |
| Catalog search | yes | yes | yes | Approved shipped catalog rows only |
| Submit custom source (`source_submit`) | yes | yes | yes | Official https URL validator; unique URL; pending status; recent auth |
| Approve / retire source (`source_approve`, `source_retire`) | no | yes | yes | Supervisor + MFA at session + recent auth + `confirm: true`; pending → approved; approved → retired; history retained |
| Log source check (`source_check`) | own/visible approved source | all approved sources | all approved sources | Approved source only; records human checker UID and UTC date; recent auth |
| Save / add links (`link_save`, `link_delete`) | own | no | no | Researcher only; owner-scoped per UID; recent auth |
| Create / discover / save / verify / submit draft | own | no | no | Researcher only; recent auth; owner and lead see drafts read-only |
| Request changes (`request_changes`) | no | yes | yes | Supervisor + recent auth; note ≥ 5 characters; only `submitted`/`approved` |
| Approve exact version (`approve`) | no | no | yes | Owner + MFA + recent auth; `confirmSource=true` and `confirmLanguages=true`; version equals submitted version; publishing gate zero errors |
| Publish (`publish`) | no | no | yes | Owner + MFA + recent auth; state approved; version equals approved version; hash matches stored approval hash; publish gate passes |
| Reverify (`reverify`) | no | no | yes | Owner + MFA + recent auth; state published; optional note ≥ 5 characters |
| Archive (`archive`) | no | no | yes | Owner + MFA + recent auth; state published or reverification; live scholarship record withdrawn |
| Add verification note (`note_add`) | no | yes | yes | Supervisor + recent auth; version must equal current version |
| Comment in draft thread | own draft | any draft | any draft | Thread visibility checked; recent auth |
| Comment in task thread | assigned task | any task | any task | Thread visibility checked; recent auth |
| Acknowledge feedback/correction | yes | no | no | Researcher only; only messages authored by another user; only once; recent auth |
| Mark thread read | visible threads | visible threads | visible threads | Thread visibility checked; recent auth; writes audit/research event |
| Create task (`task_create`) | no | yes | yes | Supervisor + recent auth; assignee pattern; draft visibility; URL validation |
| Task `start` / `submit` | assigned task | no | no | Researcher only; assignee; recent auth; optimistic version |
| Task `approve` / `request_changes` / `complete` | no | yes | yes | Supervisor + recent auth; `request_changes` note ≥ 5 characters |
| Reports | own metrics only; requesting another researcher is 403 | all researchers, optional filter | all researchers, optional filter | Date range ≤ 366 days, valid ISO dates |
| AI suggestion | unavailable | unavailable | unavailable | No provider; nothing accepted as evidence |
| Onboarding checklist | own progress | no | no | Researcher only; allowlisted item IDs |
| Admin Studio kinds (`page`, `notice`, `theme`, `image`, `translation`, `account`, `report`, `audit`, `edition`, `services`) | no | no | allowed by kind | Owner kinds only; account create/update/execute are additionally MFA + recent auth + emulator-only guard |
| Legacy `scholarship` kind or route | no | no | no | Closed for all roles (403 at HTTP and store) |
| Account suspension, restore, role change, delete | no | no | dual-control only | Requires two distinct active owners; requester ≠ approver; recent auth; emulator harness only (`demo-bursyar`); revokes refresh tokens |

## Resource visibility rules

- Researcher sees and edits only drafts where `owner = uid`.
- Lead sees all drafts, versions, notes, events, tasks, threads, sources and reports (team scope), but has no draft authoring actions.
- Owner sees all drafts, versions, notes, events, tasks, threads and sources.
- Draft threads are visible to the draft owner and supervisors. Task threads are visible to the assignee and supervisors.
- Custom sources are visible to their submitter, supervisors, and to all research roles once approved or retired (so published records remain explainable).
- Saved links are private to the creating user; only researchers create links.
- Reports compute `owner` scope from the authenticated UID for researchers; a researcher cannot pass another researcher's UID. Supervisors may filter by researcher.
- Onboarding progress is per researcher UID; supervisors view team progress through reports/members, not by editing another user's checklist.

## Session, MFA and recent-auth rules

- All requests need a verified Firebase identity with an allowed role and a non-blocked UID.
- Session maximum is 30 minutes of token age, enforced by the HTTP layer.
- Privileged roles (`super`, `lead`) must present MFA (`firebase.sign_in_second_factor`) on every request. This is enforced globally at the HTTP gate, not only on selected actions.
- All research writes require recent authentication (≤ 300 seconds since `auth_time`), including comments, acknowledgements, onboarding, links, source checks, read markers, notes and task transitions. `mark_read` also writes an audit/research event.
- Owner-only trust and publication actions (`approve`, `publish`, `archive`, `reverify`), supervisor source approval/retirement, task creation and supervisor task decisions require MFA (globally enforced for `super`/`lead`) and recent auth.
- Legacy Admin Studio publish/approve/archive and account mutations require MFA + recent auth.
- HTTP 401/403 responses are logged as `denied` events in the audit trail.

## Mission 03 central capability policy

`admin/research-access.js` is the single server-enforced action policy. `ACTION_POLICY` lists all 29 allowed research actions; an action not in the table is rejected as unknown, and a role not holding the required capability is denied with 403. Unknown token roles and unknown capabilities deny by default. The UI derives `isOwner`/`isSupervisor`/`isResearcher` from the server-issued session capability list; it does not grant access.

| Capability | Token roles allowed | Used by |
| --- | --- | --- |
| `research.access` | `super`, `lead`, `researcher` | Entry gate, task transitions |
| `research.read` | `super`, `lead`, `researcher` | `read`, `catalog`, `checks`, `report` |
| `research.supervise` | `super`, `lead` | Supervisor scope/visibility |
| `research.own` | `researcher` | Own-draft/own-task scope |
| `draft.create` | `researcher` | `create`, `discover` |
| `draft.edit` | `researcher` | `save` |
| `draft.verify` | `researcher` | `verify` |
| `draft.submit` | `researcher` | `submit` |
| `draft.review` | `super`, `lead` | `request_changes` |
| `draft.note` | `super`, `lead` | `note_add` |
| `draft.approve` | `super` only | `approve` |
| `draft.publish` | `super` only | `publish` |
| `draft.archive` | `super` only | `archive` |
| `draft.reverify` | `super` only | `reverify` |
| `source.submit` | `super`, `lead`, `researcher` | `source_submit` |
| `source.approve` / `source.retire` | `super`, `lead` | `source_approve`, `source_retire` |
| `source.check` | `super`, `lead`, `researcher` | `source_check` |
| `link.manage` | `researcher` | `link_save`, `link_delete` |
| `thread.comment`, `thread.read`, `thread.mark_read` | `super`, `lead`, `researcher` | `comment`, `thread`, `mark_read` |
| `feedback.acknowledge` | `researcher` | `acknowledge` |
| `task.create` | `super`, `lead` | `task_create` |
| `task.work` | `researcher` | Task transitions `start`, `submit` (own assigned task) |
| `task.decide` | `super`, `lead` | Task transitions `approve`, `request_changes`, `complete` |
| `onboarding.manage` | `researcher` | `onboarding` |
| `assistant.use` | `super`, `lead`, `researcher` | `assistant` (no provider configured) |

MFA is additionally required by policy for `draft.review`, `draft.note`, `draft.approve`, `draft.publish`, `draft.archive`, `draft.reverify`, `source.approve`, `source.retire`, `task.create` and `task.decide`; the HTTP gate also requires it globally for `super`/`lead`. Every listed write action has `recent: true` (300-second window). Task transition capability depends on the transition, not only on the role.

Staging is stricter than local: every staging session (owner, lead **and** researcher) must be an invited verified email, carry MFA and have a research role. Other Admin Studio roles are denied in staging. Account administration stays dual-control and emulator-only; the single-owner alternative is design-only in [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md).

## Revocation and history

Removing or changing the Firebase role (or blocking the UID through `admin/ops.mjs deny` or emergency account denial) ends access on the next request. Owned drafts, versions, source checks, published revisions and audit events remain stored. Account suspension and role changes revoke refresh tokens; existing sessions are invalidated by the server checks and blocked flag, and a fresh sign-in receives only the new permissions (verified in the Auth emulator test).

## Verification references

- API/unit: `admin/research.test.js`, `admin/studio.test.js` (legacy denial, lead matrix, forged fields, escalation, approval invalidation, dual control).
- Auth emulator lifecycle: `admin/emulator.mjs` (`npm run studio:auth`).
- Firestore rules: `admin/firestore-emulator.mjs` (`npm run studio:firestore`), static checks in `tests/firebase-rules.test.js`.
- Storage rules: `storage.rules`, `admin/storage-emulator.mjs` (`npm run studio:storage`).
- Browser: `admin/research-browser.mjs`, `admin/browser.mjs`.
