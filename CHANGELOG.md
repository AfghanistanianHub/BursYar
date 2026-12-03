# Changelog

All notable changes to BursYar are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Application plan: one reviewed assessment becomes a durable, per-account record on the student dashboard. Each requirement keeps its `met` / `not_met` / `unknown` status, the quoted source line, the action it needs and the evidence that would resolve it, plus a preparation-step note the student records themselves. Rechecking re-evaluates every saved plan against the current reviewed catalog and the current private profile and reports what changed.
- `src/assessment-plan.js` (pure plan and reassessment model), `src/plan-store.js` (device-scoped, per-account storage) and `src/account-scope.js` (one memoized identity built on `onAuthChange`).
- **Account-synchronised application records.** Each plan is stored in the account's private owner snapshot beside the documents, with one versioned row per plan: compare-and-swap on write, request-id idempotency, tombstones for deletion, and an outbox that keeps unsent work on the device. A v1 device plan is converted once and uploaded; the old bytes are never modified. Contract and limits in `docs/APPLICATION-PLANS.md`.
- **Application management.** A record now carries a student-set status (`preparing`, `submitted by you`, `admission confirmed by you`), a deadline copied from the reviewed source or typed by the student (never estimated), notes, an append-only history and the previous-evaluation delta. Deadlines order the application list; passed and soon dates are flagged without claiming an opportunity closed.
- Plans are included in `GET /api/export` and removed by `DELETE /api/erase`; `/api/me` reports `capabilities.plans`, `/health` reports `planStorage`.
- `tests/plan-record.test.js`, `tests/plan-sync.test.js`, `tests/plans-api.test.js`; the browser journey now runs a second browser context against the same account and checks deadline, status, notes, step merge and deletion propagation.
- **Academic record workspace.** The student workspace now renders the server's Qualification V2 interpretation: classification (general, vocational, Class 14, university, medical, veterinary), institution and programme, attendance in its original calendar, completion, transcript and graduation-certificate availability, the mark on its own scale, conflicting fields, per-field evidence with origin and review status, and the guidance codes the record produces. A declaration editor records the qualification with consent; nothing is converted and `equivalency` is always shown as not established (`src/academic-profile.js`, `engine/http.js` `GET /api/qualification`).
- `tests/academic-profile.test.js`, `tests/qualification-api.test.js`; the dashboard browser journey renders the record in English, corrects the certificate availability through the editor with consent, scans it with axe, and re-renders it in Dari at 390px with RTL and no overflow.
- **Durable deletion across pruning and erasure.** Per-owner watermarks in `plan_meta` survive tombstone pruning: a create older than `prunedThrough` is refused as `stale`, a tombstoned id is refused unless the client explicitly confirms a new plan, and the client never recreates a deleted plan on its own. History is capped at 64 KiB and the outbox at 256 KiB. `tests/plan-deletion-durability.test.js` (10 tests).
- **Guidance as durable plan steps.** Qualification codes and the language barrier become stable `qualification:<code>` / `language:<barrier>` steps with the evidence they need and the condition that closes them; reassessment reopens changed steps and drops vanished ones. `tests/plan-guidance.test.js` (7 tests).
- **Language record.** `GET /api/language` assembles the accepted test, scale, overall and section scores, sitting date and cycle, certificate review status, waiver and conditional-offer evidence, conflicts, policy and localized guidance. The dashboard panel renders it and never converts a score; the server decides the verdict. `engine/language-profile.js`, `src/language-profile.js`, `tests/language-profile.test.js` (9 tests).
- **Document reader review history.** The reader keeps each field's decision and previous fact, lists missing fields and uncertainty, and triggers the saved-plan recheck after a correction. `tests/document-reader-history.test.js` (2 tests).
- **Seven persona journeys.** `verification/persona-journeys.mjs` runs all seven personas through upload → extraction → review → qualification → language → assessment → plan → two devices → reassessment → deletion; `verification/persona-browser.mjs` renders them, scans axe, and produces 27 screenshots including a 3-language × 6-width matrix and the saved-plan card. New scripts `test:personas` and `test:personas:browser`; docs in `docs/PERSONA-JOURNEYS.md`.
- **Integrated intelligence V2/V3.** The Oxford, ETH and UBC language policies, the Afghan qualification V3 vocabulary, reviewed scholarship additions and evidence-grounded PathFinder actions from PR #131 are merged into the student workspace without rewriting them. `docs/RELEASE-READINESS.md` records the sequence, contracts and remaining blockers.
- **Reviewed policy selection.** `GET /api/language?policy=` selects UBC, Oxford or ETH by an allowlisted id; the panel offers the reviewed policies and shows the source before a result is recorded. No cycle or review date is invented for the non-UBC policies.
- **Qualification V3 in the record.** `bachelor_incomplete`, `foundation`, `bridging` and `transfer_credit` are selectable; the new classifications, evidence fields and guidance codes have English, Dari and Pashto labels.
- **Acceptance command.** `npm run test:acceptance` runs the merged contract, plan-durability, language, request-security and seven-persona API checks in one command.
- **Fail-closed push safety.** `scripts/dev/push-guard.mjs`, a tracked `.githooks/pre-push`, nine regression tests and `docs/BRANCH-PROTECTION.md` make an explicit authorized branch mandatory and reject `main`, deletions, force flags and non-fast-forwards.
- **RTL hero regression.** `tests/hero-geometry.test.js` now asserts the fixed 152 px transcript facsimile, non-shrinking copy column and direction-aware metadata that the Farsi/Pashto fix depends on.

### Changed

- Integration merge: PR #131 (`5abba5c`) merged into the PR #130 branch at `cf60eba`; shared merge base `1294218`. No duplicate PR.
- Copilot specialist corrections (`abcc861`, PR #132) merged into the candidate at `6d575fe`; their policy modules were not rewritten and durable `language:*` / `qualification:*` step ids are unchanged.
- First account and academic-profile requests now use the shared 60 s `FIRST_REQUEST_TIMEOUT_MS`; a live cold `/health` probe took 26.2 s.
- PathFinder's `recordStepId` is now `language:<barrier>`, matching the durable plan step; the previous policy-qualified id could never reconcile with a saved plan.
- Plan limits: 200 KiB for all live plans together, tombstones kept 30 days (40 maximum). Contract updated in `docs/APPLICATION-PLANS.md`.

### Fixed

- **RTL hero transcript clipped.** A longer RTL button label flex-shrank the transcript facsimile to a sliver and cut off `Degree awarded: Bachelor of Science`; the transcript is now fixed at 152 px, the copy column wraps, and the metadata follows the reading direction.
- **RTL progress fraction reversed.** The plan progress fraction now renders inside `<bdi dir="ltr">`, so Dari and Pashto show `۳ / ۴` rather than a reversed sequence.
- **Raw scholarship id in the selector.** The academic-record scholarship selector now prints the reviewed title (or the id only when no title exists) instead of `p.id`.
- **Native file picker inside the editorial card.** The document upload control now styles `::file-selector-button` so the browser default no longer breaks the card's typography.
- **Unstructured Account privacy card.** The privacy and export controls now share a grouped `.privacy-card` layout with consistent spacing instead of loose inline text.
- **Plan idempotency replay.** A reused request id could return a different put payload as if it had been saved, or report a live plan as deleted. A put replay now requires the same expected version and record; a delete replay requires a completed delete. `tests/plan-deletion-durability.test.js` covers both.
- **Policy query rejected client-side.** The request validator refused every path containing a query, so the language policy selector could not reach the server. A bounded same-origin `key=value` query is allowed; URLs, fragments, encoded paths and extra separators are still refused.
- **New intelligence vocabulary leaked English.** New credential types, classifications, evidence fields, qualification actions and Oxford/ETH barriers now render localized copy in Dari and Pashto instead of raw codes or English sentences.
- **Plan storage shared with documents.** A plan write is now refused with `limit` before it can push the owner snapshot past its 1 MiB ceiling (200 KiB for all live plans together), and the client settles that one operation instead of blocking the outbox behind it. Tombstones are retained by age (30 days, 40 maximum) rather than pruned by count on every new plan, so a long-offline device cannot silently resurrect a deletion. Regression tests in `tests/plan-storage-limits.test.js` also interleave a document upload with a plan write on one snapshot and prove a refused write does not burn a revision.
- A doctorate profile no longer loses every research lead to the catalog's `phd` spelling: leads now compare canonical degree levels.
- The plan validator rejected preparation step ids containing the `requirement:action` separator; the browser journey caught it and the grammar is now shared end to end.
- Pulling a deletion tombstone changed the local plans but did not count as a change, leaving a removed plan visible until reload.
- Removing the last plan left no visible sync control to push the deletion; the tombstone is now sent immediately.
- The language panel's section score fields were created as `<select>` elements and then assigned `type = 'number'`; the browser throws on that assignment, so the whole panel fell back to its error state. They are number fields now, found by the first rendered persona pass.
- Long reviewed identifiers and document field names widened the page at 320px in English; the reviewed panels now wrap them instead of expanding the layout.
- The language guidance sentence and alternative-route tokens were English and machine-formatted inside the Dari and Pashto panels; known barriers and routes now render from localized copy. The saved-plan card does the same for the language step's evidence and reassessment text, and the academic record localizes the server's classification code instead of printing it raw.
- The dashboard browser assertion for the localized classification became ambiguous once credential options carried parenthetical labels; it is scoped to the fact value.

## [1.0.0] - 2026-11-21

Release closure was verified on 2026-11-18; this entry also records the repository and documentation baseline of 2026-11-21.

### Added

- Trilingual (English, Dari/Persian, Pashto) reader with RTL layout, persisted language choice and a skip link.
- Evidence-first analysis pipeline: source excerpt, per-criterion provenance, signed source receipts and three-valued verdicts (`met` / `not_met` / `unknown`).
- Deterministic reviewed-scholarship assessment that runs without any model provider.
- Private document and profile workflow with review history, staged claims, export and erase.
- Credential-verification requests for 14 issuers, with status tracking and withdrawal; no issuer auto-verification exists.
- Durable quota and document storage adapters for SQLite and Supabase.
- Self-hosted PDF.js worker and on-device OCR pipeline behind an explicit runtime gate.
- Runtime capability reporting that never claims verified inference (`inferenceVerified: false` at startup).
- Student dashboard, research explorer with checked program facts, and a guided journey navigation.

### Changed

- Repository documentation reorganised: mission, checkpoint, hackathon and release records moved to `docs/archive/` behind a single index; `README.md` rewritten to describe the current release, architecture, deployment and limits.
- Package metadata completed and the version set to `1.0.0`.
- Deployment configuration documented as one topology: Vercel static frontend plus the Render `bursyar-api` gateway; `render.yaml` now describes the backend service instead of an unused static preview.
- Source code comments no longer point at archived records for the translation-review rule.

### Security

- Firebase ID-token verification requires audience, issuer, non-anonymous provider and the approved demo claim; optional account-status checks reject disabled or revoked callers.
- Source retrieval is SSRF-guarded: HTTPS only, no credentials or explicit ports, DNS and post-connect address checks, redirect limits.
- Private storage uses owner-only directories, `O_NOFOLLOW`, `0600` files and `secure_delete`; quota reservations are transactional and durable.
- API responses are `no-store`, origin-checked, body-limited and never include secrets or user text in diagnostics.

### Known limitations

- Scholarship listings are sample data; no reviewed production catalog ships.
- Production document intake is TXT only; PDF and image extraction are local-demo capabilities.
- Dari/Persian and Pashto copy has not had fluent human review.
- Credential verification is request-only; no issuer connection is authorised.
- No production claim of live model inference beyond the single owner-approved request recorded in `docs/HOSTED-META.md`.
