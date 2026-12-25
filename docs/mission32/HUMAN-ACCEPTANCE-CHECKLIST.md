# Mission 32 — Human Acceptance Checklist

Date: 2026-12-23 (UTC)
Candidate: `work/mission32-final-release-candidate` (implementation commits `6148818cc448a50ef5e72517227d6cb0952d57bd` and `d0fcdb631be8dd233d48211b73e617a9e8aadb73`, based on `9e85380f027d2b862bfc622f6564771c23a45700`)
Consolidated draft PR: **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194. Candidate protected preview built from `757c935`: `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (Vercel SSO required; a docs-only delivery commit rebuilds the same branch alias with unchanged source).
Status: **not yet approved**. Every box below is open. No reviewer identity, timestamp, digest or approval is invented in this mission.

## 1. Fluent Dari and Pashto translation review (M26-B03)

- [ ] Commission a qualified Dari reviewer and a qualified Pashto reviewer (separate people or documented competence; never an AI pass).
- [ ] Review all **317** pending rows in `docs/TRANSLATION-REVIEW.json` using the regenerated worksheets:
  - Dari: [docs/mission31/DARI-HUMAN-REVIEW.tsv](../mission31/DARI-HUMAN-REVIEW.tsv)
  - Pashto: [docs/mission31/PASHTO-HUMAN-REVIEW.tsv](../mission31/PASHTO-HUMAN-REVIEW.tsv)
  - Machine-readable manifest: [docs/mission31/TRANSLATION-RECONCILIATION.json](../mission31/TRANSLATION-RECONCILIATION.json)
- [ ] Check the newly registered row `src/home-copy.js::instrument.paperAria` (accessible name of the hero sample-transcript image):
  - Registry row status: `PENDING` (worksheet decision `PENDING_HUMAN_REVIEW`; no reviewer recorded)
  - EN: `Sample academic transcript from Kabul University`
  - FA: `نمونهٔ ترانسکریپت تحصیلی از دانشگاه کابل`
  - PS: `د کابل پوهنتون د تحصیلي کارنامې بېلګه`
- [ ] Confirm the owner terminology rule in every row: Persian/Dari uses **دانشگاه**; Pashto uses **پوهنتون**; Kabul University is دانشگاه کابل / کابل پوهنتون. Do not substitute terminology speculatively; record any preferred change as a reviewer decision.
- [ ] Preserve placeholders (`{date}`, `{page}`, `{total}`, `{email}`, etc.), markup and accessibility labels; check mixed-direction text and RTL/LTR boundaries, especially `UBC Vantage One` inside RTL sentences and the Pashto erasure-confirmation date and numerals.
- [ ] Confirm Pashto numeral shaping and Pashto date month names in the erasure confirmation and document progress/count surfaces.
- [ ] For each row, record in the worksheet: reviewer decision (approve / replace with specific text), reviewer identity, reviewer timestamp, and the approved output digest required by the `approvalRule` in `docs/TRANSLATION-REVIEW.json`. Update `docs/TRANSLATION-REVIEW.json` only from those recorded human decisions. Until then the registry stays `status: PENDING_HUMAN_REVIEW` at file level with all 317 rows still at registry `status: PENDING` (worksheets show `PENDING_HUMAN_REVIEW`; 0 approved).
- [ ] Re-run `npm run localization:audit` after any approved copy change and commit the regenerated artifacts.
- [ ] Do not claim native-speaker review for any AI-assisted row, including the 30 rows added or revised in Mission 31/32.

## 2. Manual screen-reader testing (M26-B04)

Automated axe scans are evidence, not a screen-reader test. No VoiceOver, NVDA or TalkBack session was performed by Mission 32.

- [ ] Erasure confirmation (keep/discard) at 320 px and 1440 px in English, Persian and Pashto: announce heading, body with localized server erasure date, keep and discard choices in order; confirm the date is in the page language/digits and the two choices are distinct.
- [ ] Account dialog: initial focus lands inside the account controls, Escape closes and restores focus, password show/hide label (`پټنوم وښایئ` in Pashto) is announced and updates with `aria-pressed`.
- [ ] Document upload/review, PDF reader and provenance: focus order, form labels, live progress announcements, cancellation, partial-extraction notice, password-protected PDF message, and page provenance are understandable aloud.
- [ ] Hero sample-transcript image: the `aria-label` is announced in the page language (دانشگاه کابل in Dari; کابل پوهنتون in Pashto), not English; confirm `UBC Vantage One` pronunciation decision.
- [ ] Homepage/navigation, research filters and scholarship cards, dashboard restricted notices (unverified / not-enrolled / checking / unavailable), saved scholarships, application plan, and AI consent states.
- [ ] Confirm keyboard-only navigation, visible focus, zoom/reflow and reduced-motion behavior at 320–1920 px in EN/FA/PS (automated coverage: widths matrix, public-route matrix, `account-dialog-focus.mjs`, `animation-accessibility.mjs`).
- [ ] Record device, browser/AT versions, tester identity, date and findings; file defects and re-test after fixes.

## 3. Protected-preview and hosted acceptance (M26-B01, M26-B02; Mission 28)

Hosted acceptance is performed separately by Mission 28 (Google Antigravity). Mission 32 did not bypass Vercel Authentication and did not run interactive hosted auth.

- [ ] Owner provides an authorized Vercel SSO session / reviewer access to the protected candidate preview (see `PROTECTED-PREVIEW-RUNBOOK.md`). Do not generate or share a protection-bypass link.
- [ ] Owner explicitly authorizes owner-controlled synthetic hosted accounts and pilot enrollment claims; never use real students or disposable public mailboxes.
- [ ] Owner confirms the review backend for the candidate: exact `BURSYAR_ORIGIN`, `BURSYAR_STORAGE_SCOPE=review`, persistent review storage, `/health` expectations and boundary probes. Do not point the review service at production storage.
- [ ] If Google sign-in or Google account linking is required on the candidate preview: add the exact candidate hostname to Firebase Authentication → Authorized domains and to the branch-scoped Vercel Preview `VITE_AUTH_AUTHORIZED_HOSTS`, then verify the popup and action-link return. If not configured, confirm the inline gating note remains honest and email sign-in still works.
- [ ] Verify on the protected preview with authorized synthetic identities: registration, mandatory email verification, verification resend, password reset, wrong credentials, network failure, visible outcome messages, Google auth/linking if authorized, session persistence, sign-out, server-authoritative pilot enrollment, unverified refusal, unenrolled refusal, cross-account isolation and late profile-refresh race prevention.
- [ ] Verify on the protected preview: 1/5/6/10/25/50-page PDFs, over-limit refusal, mixed scanned/selectable, password-protected, corrupt/unsupported, low-quality scan, Dari/Pashto/English OCR, manual transcription, sparse page selection, page provenance, preview/editing, save/retrieve/reload/reopen, browser-process and API restart persistence, storage limits, deletion and cross-account isolation.
- [ ] Verify saved-scholarship sync, cross-device sync, account switching, server erasure watermark, explicit keep/discard confirmation, new saves during reconciliation, new erasures during pending confirmation, failed writes/retries, no resurrection and no silent loss.
- [ ] Verify eligibility behavior and student-owned task preservation on the hosted candidate; all unapproved Phase C transitions stay disabled.
- [ ] Record hosted evidence (deployment IDs, backend commit/health, screenshots, raw results, console/network logs) under `docs/` and update `docs/mission26` / Mission 28 records. Do not claim hosted verification from local or CI results.

## 4. Owner visual acceptance

- [ ] Confirm the approved Mission 16 composition, Mission 19 refinements and Mission 21 closure are preserved (they are ancestors; no redesign in Mission 32). Check homepage/navigation, auth dialogs, dashboard, research filters, document upload/review, PDF reader, scholarship cards, application plan, erasure confirmation and AI consent in EN/FA/PS at 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px.
- [ ] Confirm no text clipping or horizontal overflow, readable typography/heading breaks, adequate contrast, touch targets, keyboard navigation/focus and correct RTL/LTR layout in the candidate preview.
- [ ] Record any visual acceptance or rejection in `docs/mission21/HUMAN-ACCEPTANCE.md` or the owner's acceptance log.

## 5. Research freshness before release

- [ ] Re-run `npm run check:research` on the release day. At Mission 32 time (2026-12-23) it reports 13 rows, 0 overdue. Rows checked 2026-12-16 fall due 2026-12-30; rows checked 2026-12-20 fall due 2027-01-03. Do not merely change timestamps; re-read official sources and update evidence if anything is due.

## 6. Release decision (not authorized in Mission 32)

- [ ] Mission 30 independent audit completed and findings resolved or accepted by the owner.
- [ ] Mission 28 hosted acceptance completed and recorded.
- [ ] All blockers in `RELEASE-BLOCKERS.md` closed or explicitly accepted by the owner.
- [ ] Separate explicit owner approval for any merge to `main` and production deployment. **Mission 32 grants no production/public release approval.** Do not deploy `bursyar-api`, change production Firebase settings, or publish the public site under this mission.
- [ ] If production release is later approved, follow the backend-first release sequence and rollback anchors (safe anchor `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`; never roll back to `07a3c59`).
