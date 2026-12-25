# Onboarding and administration guide

This guide is for the isolated local Studio. No real accounts are created and no production or hosting settings are changed. The **Verification Lead** onboarding package is separate: [ONBOARDING-LEAD-EN.md](ONBOARDING-LEAD-EN.md) (English) and [ONBOARDING-LEAD-FA.md](ONBOARDING-LEAD-FA.md) (Dari, native review required). The legacy Admin Studio `scholarship` module and legacy scholarship search route are closed for all roles; scholarship publication uses only the Research Studio workflow.

## Researcher onboarding

1. Sign in with a verified account that has the `researcher` role. The session opens directly in Research Studio (Dashboard).
2. Open **Research Guidelines** and read all nine topics. Tick the six onboarding checklist items as you go; the Dashboard shows `done / total`. The final item is a supervised practice source check with the owner.
3. Confirm your interface language in the header: English, دری (Dari) or پښتو (Pashto). Layout follows RTL for Dari and Pashto.
4. Check **My Tasks** for assigned work. Select **Start** when you begin and **Submit** when done. Add a linked draft ID if the task produced a draft.
5. Go to **Discover Scholarships**:
   - Filter the approved catalog by search text, destination country, academic level, funding and deadline.
   - Select **Start research record** on a catalog row to prefill source, URL, provider, country, levels and a stated deadline when the catalog row has one.
   - Or submit a new official source under **Add an official source manually**. Use the official https page only. The source stays pending until the Project Owner or Verification Lead approves it, and it needs a human source check before it can support a verification or publication.
   - Save useful official pages under **Saved research links** (private to you).
6. In **Scholarship Database**, open your draft. For every requirement:
   - Choose **Stated on source** and write the requirement value, select the linked source and paste the exact evidence excerpt (at least 8 characters).
   - If the official page does not state it, choose **Unknown**. Value, source and evidence stay empty. Write why in research notes if useful.
   - Fill all three language names; summaries are optional. Add all fields you can verify, the official page evidence (at least 20 characters), Afghan applicant eligibility (leave unreviewed unless the page states it; a claim needs evidence) and the date you read the official page.
   - Select **Save draft**. The checks panel shows errors (blocking) and warnings (not blocking, reviewer visible). If the save conflicts, reload and reapply your edits.
7. Select **Verification workbench**. Review the checks. When blocking errors are zero, select **Send to verification**, then **Submit for review**. The owner receives a notification.
8. Watch **Messages and Feedback** and the Dashboard unread count. If the owner requests changes, you receive a correction message. Acknowledge feedback, edit the draft, save (the draft returns to Draft), verify again and resubmit.
9. After publication, the owner may request reverification. Update the record, save and resubmit, or leave it for the owner to archive. Published records stay visible on the local test edition until archived.
10. Use **Reports** to view your own weekly, monthly and custom-range activity, evidence coverage and outstanding tasks. Use **AI Research Assistant** only to see the availability notice: assistance is unavailable in this isolated Studio and no data can be submitted.

### Rules that are enforced

- Only your own drafts are visible and editable.
- Unknown stays unknown; never invent requirements, deadlines or eligibility.
- Never paste student data, secrets or tokens anywhere in the Studio.
- AI suggestions, if a provider is approved in the future, are never evidence.
- Human Dari and Pashto review is required before approval; the interface marks this warning.

## Owner / administrator guide

### Workspace switch

Sign in as `super` with MFA. Admin Studio opens first with 10 modules (`edition`, `services`, `page`, `notice`, `theme`, `image`, `translation`, `account`, `report`, `audit`; legacy `scholarship` is removed). A header button **Open Research Studio** switches to the research workspace; **Back to Admin Studio** returns. The session, store and audit trail are shared, but researcher navigation and data remain separate. The Verification Lead (`studioRole: 'lead'`) opens Research Studio directly with supervisor review scope and no Admin Studio modules; the Lead cannot approve, publish, archive, reverify or author drafts. Read-only reviewer is not implemented (unknown `reviewer` role 403).

### Daily review

1. Open Research Dashboard: cards show awaiting review, ready to publish, open tasks, pending sources, stale sources needing a fresh check, published records, active drafts and unread feedback/messages. Recent activity lists the last research events.
2. Go to **Verification Queue**:
   - `Verification`, `Submitted for review`, `Approved`, `Changes requested` and `Reverification` lists show relevant drafts.
   - Pending custom sources can be approved by the owner or Verification Lead (MFA/session rules required) or left for discussion.
   - Approved sources with stale or unknown freshness are listed; select **Log human source check** after reading the official page.
3. Open **Verification workbench** for a submitted draft. Review the draft title, provider, closing date, source freshness, verification checks, publication checks, version history, review history and messages.
4. Decide:
   - **Request changes** with a note (at least 5 characters). The owner or Verification Lead can do this; the note is sent as a correction message and the draft moves to Changes requested.
   - **Approve exact version** (owner only): tick both confirmations (you checked the official source/languages; a human reviewed Dari and Pashto) and select Approve. Approval is bound to the current version and hash. Any material change invalidates a previous approval and needs a new owner decision.
5. For an approved draft: tick the publish confirmation and select **Publish to test edition**. The record is written through the existing scholarship revision/live pipeline and appears in the local test edition on reload. The researcher is notified.
6. For a published draft: select **Request reverification** with an optional note, or **Archive record** (confirm dialog). Archive withdraws the local live record and keeps all history, versions and audit events.
7. Add manual verification notes with **Add verification note** when you need to record reviewer reasoning. Notes are version-checked and available to the owner and Verification Lead.
8. Use the workbench **Messages** section to post comments. Reply to researcher questions in the thread.

### Tasks and sources

- **My Tasks** as owner or Verification Lead shows all tasks and a **New task** form: title, description, type (`scholarship_research`, `source_recheck`, `general`), assignee UID, priority, due date, optional draft ID and optional official source URL. Create sends a notification to the assignee.
- Supervisor task actions (owner or lead): Approve, Return for changes (note required), Complete. Only the assigned researcher can start or submit a task.
- **Research Sources** lists custom sources first, then catalog sources, with status, freshness and last check date. Owner or Verification Lead can approve pending custom sources and retire approved custom sources (retired sources stay visible for existing published records). Researchers can submit sources and log checks on visible approved sources.
- **Account management:** the dual-control account operations in this local Studio are available only against the disposable Auth emulator project `demo-bursyar`. Real staging/production account operations are disabled by code and require an owner-approved runbook (see STAGING.md). The Mission 03 single-owner design is evaluation only; dual control is preserved until independent review and explicit owner approval (see SINGLE-OWNER-ADMIN.md).

### Mission 03 staging and permission notes

- Permissions are enforced by the centralized server capability policy (`admin/research-access.js`); the UI only reflects the capabilities returned in the session. If a control is hidden or an action is denied, do not try to bypass it; ask the Owner.
- `admin/staging.approval.json` is checked in as `approved: false`. `npm run studio:staging:check` fails until the Owner approves the exact project, HTTPS origin, invited test identities and budget in a reviewed commit. Do not edit the manifest locally to bypass this gate.
- After approval, `node admin/staging-seed.mjs --researcher-uid <test-uid>` creates one synthetic draft (`staging-synthetic-001`) only in the separate staging database. Never import production data or create real collaborator accounts.
- Staging requires invited verified email plus MFA for every role, exact Host/Origin and strict CSP. See STAGING.md for the owner approval checklist and hosting options.

### Reports

Open **Reports** as owner to see all researchers or filter by one researcher UID and a date range (maximum 366 days). Reports show this week, this month, the custom range, evidence-quality coverage, outstanding/overdue tasks, expired deadlines for active drafts and daily activity. **Export report JSON** downloads the current report. Invalid or over-long ranges show a localized error.

### Workspace notes

- The header language selector re-renders the current view; the choice is not persisted across reloads.
- Sign out clears the session; the 30-minute absolute session limit clears the screen automatically.
- A write attempted after the five-minute freshness window fails with a permission error; sign in again.
- The public/student site is not modified by publishing in the isolated Studio beyond the existing local test-edition projection.
