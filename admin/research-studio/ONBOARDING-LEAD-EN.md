# Research and Scholarship Verification Lead — Onboarding Package (English)

**Status:** Draft for owner approval and native-language review.
**Applies to:** Research Studio on branch `work/bursyar-research-studio` (Mission 02 readiness).
**Role claim:** `studioRole: "lead"` in Firebase Auth custom claims.

> **Translation notice:** This English document is the source text. The Dari version ([ONBOARDING-LEAD-FA.md](ONBOARDING-LEAD-FA.md)) is a working translation and **requires review by a native Dari reviewer** before it is issued to volunteers. Terms such as "owner", "verification lead", "evidence excerpt" and "reverification" must be checked against BursYar's approved glossary.

## 1. About this role

The Research and Scholarship Verification Lead is a trusted volunteer supervisor in the Research Studio. The Lead helps researchers do accurate, source-based scholarship work. The Lead checks official sources, reviews submitted drafts, requests corrections, assigns tasks and reports quality and progress to the Project Owner.

The Lead does **not** make final publication decisions. Only the Project Owner (role `super`, with a second factor) can approve and publish an exact submitted record or archive, reverify or unpublish a published record.

Research Studio is an isolated, restricted workspace. It is **not** connected to student records, student documents, production credentials, public hosting or a live AI service.

## 2. Permitted actions

These actions are enforced by the server for `studioRole: "lead"` (with MFA and recent sign-in):

- Open the Research Studio workspace and read all research views: dashboard, tasks, discover, database, verification queue, sources, assistant status, messages, reports and guidelines.
- Inspect any research draft's checks, version history, replies and review history.
- Submit new official source candidates for verification (`source_submit`).
- Approve or retire custom official sources after checking them against the official page (`source_approve`, `source_retire`).
- Record a human source freshness check with a note (`source_check`).
- Request changes on a submitted or approved research draft, with a written reason (`request_changes`).
- Add internal review notes to a draft version (`note_add`).
- Create tasks and assign them to researchers (`task_create`).
- Approve, return or complete submitted research tasks (`task_transition` for approve, request_changes, complete).
- Comment in draft and task threads and mark threads as read.
- Use the trilingual interface (English, Dari, Pashto) and view team reports.

## 3. Prohibited actions

The server blocks these for the Lead role. Do not try to work around them:

- Approve, publish, revert, archive or reverify an official scholarship record. These are owner-only decisions.
- Create, edit, verify or submit a researcher's draft. The Lead reviews; researchers author.
- Use any Admin Studio endpoint, content kind, legacy scholarship API, account lookup, account management or audit endpoint.
- Grant roles, suspend or delete accounts, or change Firebase claims. Account lifecycle belongs to the Owner through dual control.
- Read student records, student documents, profiles or private assessments. Research Studio has no such data.
- Access production credentials, infrastructure secrets, database backups, server files or hosting settings.
- Change eligibility rules, assessment logic, deterministic checks or AI/service configuration.
- Start or submit tasks that are assigned to a researcher, or act as another user.
- Share passwords, sign-in codes, tokens, screenshots of other accounts or private draft contents.

## 4. Scholarship research methodology

1. **Start from the official page.** Use the BursYar approved catalog first. For a new source, start at the official university, ministry, government or recognised provider website. Treat news posts, agencies and social media as leads only.
2. **Link the exact official page.** Use a public `https://` page with no login, no IP address, no local host, no custom port and no fragment. Do not submit URL shorteners or tracking redirects.
3. **Read the current cycle.** Check dates, cycle year, study level, funding, nationality and residency rules, language test rules, age limits, required documents and the application method on the same official page.
4. **Quote short evidence.** Copy the smallest exact sentence from the official page that supports each requirement. Do not paraphrase a requirement that is not written there. Do not invent a deadline, amount or eligibility conclusion.
5. **Keep unknown as unknown.** If the official page does not state a requirement, mark it `Unknown`. Do not fill gaps with assumptions or old cycle data.
6. **Record verification date.** Enter the UTC date on which you read the official page. Verification expires after 30 days. Sources go stale on the same window and need a new check.
7. **Explain Afghan applicant status.** Use `unreviewed` unless the official source and evidence support `applicant_eligible` or `applicant_restricted`. Add a short evidence note from the source.
8. **Check duplicates and conflicts.** Search existing drafts and published records before starting. Do not create a second draft for the same source URL.
9. **Preserve history.** Never edit around the workflow. Changes create a new version; approval is bound to the exact version hash.

## 5. Official-source verification checklist

Before approving a custom source or logging a freshness check, confirm:

- [ ] The page is the official scholarship page of the provider named in the record.
- [ ] The URL is public `https://`, not a login page, redirect, shortened link, IP address or private host.
- [ ] The provider name and page title match the official site.
- [ ] The page is for the current application cycle or clearly describes the next cycle.
- [ ] The page states requirements, funding and application method, or the gaps are recorded as `Unknown`.
- [ ] The page is reachable at the time of the check.
- [ ] The note records what you checked and the date.
- [ ] For source retirement, a newer official page replaces it or the page is withdrawn.

## 6. Translation and evidence standards

- Every record needs English, Dari and Pashto names. Summaries are optional but must not add claims.
- Match the official meaning. Do not translate a restriction into a more generous rule or a stronger guarantee.
- Keep numbers, dates, currency, test scores and proper names exact.
- Links and evidence excerpts stay in the source language; the surrounding interface can be translated.
- Use plain text only. Markup, scripts and bidirectional control characters are rejected.
- Dari and Pashto are separate languages. Do not copy one into the other.
- A human language review is required before the Owner approves publication. The interface warning `human_language_review_required` is a reminder, not proof of review.
- AI features are not connected. The research assistant returns `provider_not_configured`; do not paste private data into external tools or treat any AI output as evidence.

## 7. Daily workflow

1. Sign in with your own lead account and complete the second-factor prompt. Never share your account or code.
2. Open **Dashboard** and **My Tasks**. Check awaiting review, returned drafts and sources that need reverification.
3. Open **Verification Queue**. Review submitted drafts first, then stale sources and pending custom sources.
4. For each pending source, open the official page, check the source checklist and either approve with confirmation or leave it pending with a reason in a comment/task.
5. For each submitted draft, open the Verification Workbench. Read the checks, evidence excerpts, source freshness, version history and messages.
6. Choose one:
   - **Request changes** with a clear, specific reason if evidence, translation or source data is missing or wrong.
   - **Add a note** if you only need an internal record and the draft can continue to the Owner.
   - Do not approve or publish. The Owner makes the final decision.
7. Reply to researcher questions in the draft or task thread. Keep messages factual and respectful.
8. Stop at the end of your session. Sign out on shared devices.

## 8. Weekly workflow

1. Open **Reports** and review the weekly range for the research team: drafts created, submissions reviewed, approved, returned, sources verified and published records.
2. Review **Research Sources** for sources that expire in the next 7 days. Assign recheck tasks before they go stale.
3. Review open tasks and overdue deadlines. Complete or return submitted tasks with feedback.
4. Check evidence coverage, unknown requirement counts and expired opportunities.
5. Send the Owner a short weekly summary: work completed, blocked items, source risks, incident reports (if any) and next week's priorities. Do not include student data or secrets.

## 9. Submission and owner-approval procedure

1. The researcher saves a draft, runs verification and submits the exact version.
2. The Lead reviews the submitted version. Request changes if needed; the researcher revises and resubmits a new version.
3. When the Lead is satisfied, the draft stays in `Submitted` status for the Owner. The Lead may add a note or comment for the Owner.
4. The Owner checks the official source and human language review, confirms both, and approves the exact submitted version. Approval is tied to the version hash.
5. Any material change after approval invalidates the approval. The Owner must request changes or the published draft goes to `Reverification`; verification, submission, new approval and a new publication decision are required.
6. The Owner publishes the approved version. Publication is the only step that changes the public edition.
7. Reverification and archive are Owner-only. The Lead may review and report but cannot withdraw or republish a record.

## 10. Security and confidentiality

- Use only your own account. Enable the second factor on a privileged account; requests without it are denied. In protected staging, every role (including researchers) must use an invited verified account with MFA.
- Sessions expire after 30 minutes and writes need sign-in within the last 5 minutes. Sign in again if a write is rejected.
- Treat draft contents, review comments, source notes and reports as confidential BursYar work.
- Do not copy Research Studio data into personal drives, public chats or external AI tools.
- Do not open links from untrusted messages. Use the official source link shown in the record.
- Report lost devices, suspected account misuse or accidental data exposure immediately.
- Never ask a researcher for their password or sign-in code. Account recovery goes through the Owner.
- Do not use browser developer tools to bypass interface limits; server checks are the control.
- **Least privilege:** you do not need and must not request GitHub, Firebase Console, Render, Vercel, Cloudflare, infrastructure credentials or student information. If a task appears to need them, stop and ask the Owner. Owner-only operations (exact-version approval, publication, archive, reverification, account administration) stay with the Owner in the server-enforced capability policy.

## 11. Incident reporting

1. **Stop.** Do not delete, edit or archive records when something is wrong.
2. **Record** the time, what happened, the record IDs, and what you saw. Do not capture private student data.
3. **Report** to the Owner through the approved private channel within 24 hours. For account compromise, report immediately.
4. **Contain:** the Owner may block the account (emergency denial), revoke refresh tokens, remove the role or suspend the account under dual control.
5. **Do not retry** failed account operations blindly. Check the audit trail and account state first.
6. **Follow up:** confirm the fix and write a short lesson for the team without personal data.

## 12. Account onboarding and offboarding

**Onboarding (Owner with dual control; staging is invitation-only):**

_Current rule: account administration needs two distinct active owners and is available only in the local disposable Auth emulator harness. A design-only single-owner alternative is in [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md); it is not enabled. Protected staging accepts only named test identities with verified email and MFA until real onboarding is separately approved._

1. Record the volunteer's name, verified email, role (`researcher` or `lead`), named owner approval, start date and end date in the private approval record.
2. Create the account outside the Studio with the Auth Admin SDK. Do not use public sign-up.
3. Set only `studioRole` to `researcher` or `lead`. Do not grant `super` without a separate owner decision.
4. Require email verification. For `lead`, enroll a second factor. Revoke old tokens and require a fresh sign-in.
5. Ask the volunteer to complete the Research Guidelines onboarding checklist and sign the confidentiality acknowledgement.

**Offboarding:**

1. The Owner requests suspension or role removal; a second Owner approves and executes it (dual control).
2. The operation revokes refresh tokens and invalidates existing sessions. Confirm the old session fails.
3. Remove the claim or delete the account as approved. Keep the audit history.
4. If the volunteer had a role change, verify a fresh sign-in gets only the new permissions.
5. Record the offboarding date and operator UIDs in the private approval record.

## 13. Research quality and performance reporting

The Reports view uses recorded research events only. It does not guess activity.

- **Opportunities researched:** unique drafts with create, discover, save, verify or submit activity.
- **Drafts created:** create and discover actions.
- **Submissions reviewed:** approve and request_changes actions.
- **Approved research:** owner approvals.
- **Returned submissions:** request_changes actions.
- **Sources verified:** human source_check actions logged by that account (researcher, Verification Lead or owner).
- **Published records contributed:** publication events.
- **Quality panel:** stated vs linked requirements, unknown requirement count, evidence coverage and active drafts.
- **Outstanding tasks:** total, overdue and counts by task state.
- **Expired opportunities:** non-archived drafts with a stated deadline in the past.

Use these numbers for coaching and workload planning. Never use them to rank volunteers publicly. Report data gaps honestly.

## 14. Quick reference

| Need | Do this |
| --- | --- |
| A source is not approved yet | Comment on the draft task; Lead can approve the source after checking it |
| A requirement is missing from the official page | Keep it `Unknown`; do not invent a value |
| A deadline is not stated | Keep it `Unknown` in drafting; it must be stated before publication |
| Source is older than 30 days | Log a fresh human source check after reading the official page |
| Draft needs a correction | Request changes with a specific reason; the researcher revises |
| Draft is ready for publication | Leave it submitted; the Owner approves and publishes |
| Suspected account misuse | Stop, preserve the record, report to the Owner immediately |

## 15. Mission 03 update (server-enforced permissions and staging)

- Permissions are enforced on the server from one capability policy (`admin/research-access.js`); the interface only hides or shows controls. Do not rely on a hidden button as a security boundary.
- The Verification Lead has no GitHub, Firebase Console, Render, Vercel, Cloudflare, infrastructure credential or student-data access. Source approval, review comments, notes and tasks remain supervisor actions; exact-version approval, publication, archive and reverification remain Owner-only.
- Protected staging is fail-closed and requires Owner approval of the project, exact HTTPS origin and budget (planned ceiling USD 10/month). When it starts, only named invited test identities with verified email and MFA are allowed; researchers also need MFA there.
- Account administration remains dual-control and emulator-only. Do not create real collaborator accounts. See [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) and [STAGING.md](STAGING.md).

_This package is a draft. The Owner must approve it and a native Dari reviewer must check the Dari version before use._
