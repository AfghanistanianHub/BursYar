# Permissions matrix

## Roles

| Role | `session.research` | Research Studio access |
| --- | --- | --- |
| `super` | `owner` | Full owner workspace plus existing Admin Studio modules; publishes, approves, archives, manages sources and tasks |
| `researcher` | `researcher` | Research workspace only; works on own drafts, sources, links, reports and onboarding |
| `student`, `content`, `translator`, `support`, `analyst`, `auditor` | `null` | 403 for every `kind: 'research'` request; existing Admin Studio permissions unchanged |
| unverified, stale, expired, revoked, unknown | none | Rejected by existing HTTP identity gate before any research dispatch |

Enforcement is server-side in `admin/http.js` and `admin/research.js`. The UI only hides or shows controls to match the server policy.

Legacy note: the `researcher` role still has the legacy `kind: 'scholarship'` Admin Studio kind from PR #199 (covered by existing `studio.test.js` tests). The researcher workspace does not show that UI, and legacy drafts still need independent owner approval and publication under Admin Studio gates. Re-scoping that legacy path should be done together with PR #199 role changes; see SECURITY-REVIEW.md and LIMITATIONS-AND-COST.md.

## Action matrix

Legend: yes = allowed; own = only resources owned by or visible to that researcher; no = rejected with 403 (or 404 for invisible resources).

| Action / view | researcher | owner (`super`) | Additional server checks |
| --- | --- | --- | --- |
| Read dashboard, discover, database, queue, sources, messages, guidelines, assistant | yes (own scope) | yes (all scope) | Researcher draft lists, threads, tasks, links and reports are filtered to own UID |
| Catalog search | yes | yes | Approved shipped catalog rows only |
| Submit custom source | yes | yes | Official https URL validator; unique URL; pending status |
| Approve / retire source | no | yes | MFA + recent auth + confirm flag; approve pending → approved; retire approved → retired; history retained |
| Log source check | yes | yes | Approved source only; records human checker UID and UTC date |
| Save / add links | own | own | Owner-scoped per UID |
| Create / discover / save / verify / submit draft | own | no | Recent auth; owner sees drafts read-only; owner approval requires a different UID than draft owner; unknown requirements must have empty value, source and evidence |
| Request changes | no | yes | MFA + recent auth; note ≥ 5 characters; only `submitted`/`approved` |
| Approve exact version | no | yes | MFA + recent auth; `confirmSource=true` and `confirmLanguages=true`; version must equal submitted version |
| Publish | no | yes | MFA + recent auth; state approved; version equals approved version; hash matches stored approval hash; publish gate passes |
| Reverify | no | yes | MFA + recent auth; state published; optional note ≥ 5 characters |
| Archive | no | yes | MFA + recent auth; state published or reverification; live scholarship record withdrawn |
| Add verification note | no | yes | MFA + recent auth; version must equal current version |
| Comment in draft thread | own draft | any draft | Thread visibility checked; recent auth |
| Comment in task thread | assigned task | any task | Thread visibility checked; recent auth |
| Acknowledge feedback/correction | yes | no | Only researcher, only messages authored by another user, only once |
| Mark thread read | visible threads | visible threads | Thread visibility checked; recent auth; writes audit/research event |
| Create task | no | yes | MFA + recent auth; assignee pattern; draft visibility; URL validation |
| Task `start` / `submit` | assigned task | no | Recent auth; optimistic version |
| Task `approve` / `request_changes` / `complete` | no | yes | MFA + recent auth; `request_changes` note ≥ 5 chars |
| Reports | own metrics only; requesting another researcher is 403 | all researchers, optional filter | Date range ≤ 366 days, valid ISO dates |
| AI suggestion | unavailable | unavailable | No provider; nothing accepted as evidence |
| Onboarding checklist | own progress | no | Researcher only; allowlisted item IDs |

## Resource visibility rules

- Researcher sees and edits only drafts where `owner = uid`.
- Owner sees all drafts, versions, notes, events, tasks and threads.
- Draft threads are visible to the draft owner and the owner. Task threads are visible to the assignee and the owner.
- Custom sources are visible to their submitter, the owner, and to all research roles once approved or retired (so published records remain explainable).
- Saved links are private to the creating user.
- Reports compute `owner` scope from the authenticated UID for researchers; a researcher cannot pass another researcher's UID.

## Session and MFA rules

- All requests need a verified Firebase identity with an allowed role and a non-blocked UID.
- Session maximum is 30 minutes of token age, enforced by the existing HTTP layer.
- All research writes require recent authentication (≤ 300 seconds since `auth_time`), including comments, acknowledgements, onboarding, links, source checks and read markers. `mark_read` also writes an audit/research event.
- Owner actions that change trust or publication (`approve`, `publish`, `archive`, `reverify`, `request_changes`, `source_approve`, `source_retire`, `note_add`, `task_create`, and owner task transitions) require MFA (`firebase.sign_in_second_factor`).
- HTTP 401/403 responses are logged as `denied` events in the existing audit trail.

## Revocation and history

Removing or changing the Firebase role (or blocking the UID through `admin/ops.mjs deny`) ends researcher access on the next request. Owned drafts, versions, source checks, published revisions and audit events remain stored. A revoked researcher's published records stay on the test edition until the owner archives or replaces them. The existing role-revocation tests in `admin/studio.test.js` still pass. A dedicated research test verifies that revoked/researcher access fails while approved history remains visible to the owner.
