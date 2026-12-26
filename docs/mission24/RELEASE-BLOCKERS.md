# Mission 24 Release Blockers and Owner Decisions

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)
Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/190 (draft; **not merged**)
Preview: https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app (implementation deployment `dpl_4fnntPsW4pNG4YXgQu5jScniK3bi`, protected by Vercel SSO)
Review backend: deployment `dep-dckq6qe1egvs73aj74cg`, commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`

## Verdict

**Mission 24 is not release-ready and the hosted student success criterion is not yet demonstrated.** All technically actionable work that can be done in the authorized local/branch scope is implemented and verified locally, but the real protected-preview journey cannot run until the external, authorization, infrastructure and human-review blockers below are closed. CI or local tests alone are not treated as proof of a hosted student journey.

What is ready on the branch:

- PDF pipeline lifted to 50 pages / 20 MiB / 48 KB extracted text (TXT 12 KB) with 4-page batches, page selection, real progress, cancellation, explicit partial extraction, page-level provenance and no truncation.
- Backend validation, 160 KiB document body cap, provenance normalization and `sourcePage` storage/restoration.
- Review-scoped persistent storage code + additive isolated migration SQL, unit-tested, with ephemeral review SQLite refusal.
- EN/FA/PS UI parity for new copy/controls, responsive matrix 27/27 widths/languages, axe 0 violations.
- Regression tests and browser journeys: 1216 unit/integration tests pass (0 fail, 5 existing skips), 15/15 existing browser cases, 6/6 Mission 24 PDF UI cases, 27/27 widths, 21-check local student journey with backend restart, OCR integration and production-gate CSP runs passed.
- Draft PR and protected preview created; production untouched; no auth/pilot weakening.

What is not ready:

- Hosted preview UI/auth/student journey has not been executed on the real protected preview.
- Review backend is still old (`fbf4ab6`) and pinned to the Mission 22 origin; it cannot save >12 KB extracted text and rejects requests from the Mission 24 origins (including `/api/me` reads and writes).
- Live review storage is still ephemeral `/tmp`; the persistent migration is prepared but not applied.
- Dari/Pashto translations need fluent human review; manual screen-reader testing is outstanding.
- No production release is authorized.

## Blockers (with owner actions and exit criteria)

| # | Blocker | Owner / decision required | Exit criteria |
| --- | --- | --- | --- |
| 1 | **Hosted preview blocked by Vercel SSO** (M24-U01). The preview returns `302` to Vercel SSO; no bypass may be generated or protection weakened. | Authorized owner/reviewer Vercel session, or owner-run verification with captured evidence. | Authorized browser session opens the protected preview; results/screenshots recorded. |
| 2 | **No authorized hosted synthetic accounts or pilot claims** (M24-U02). Hosted email verification, Google OAuth, reset, session persistence and the full hosted student journey cannot be exercised without them. Prior Mission 22 hosted evidence does not cover Mission 24 document features. | Explicit owner authorization for owner-controlled synthetic hosted accounts and pilot enrollment claims (never disposable public mailboxes or real students; do not weaken verification/enrollment). | Hosted registration/verification/sign-in/reset/linking/session checks with recorded evidence; synthetic account enrolled explicitly by owner; unverified/unenrolled accounts still refused. |
| 3 | **Review backend not redeployed; origin mismatch** (M24-U03, M24-U05). Live commit `fbf4ab6` has 12 KB/56 KB limits and `BURSYAR_ORIGIN` pinned to Mission 22 origin; Mission 24 preview origins get `403 Origin denied` on all API requests including `/api/me`. | Owner updates `BURSYAR_ORIGIN` to the Mission 24 preview origin (or approved origin configuration) and deploys the Mission 24 backend commit to `bursyar-release-review`. | `/health` shows Mission 24 commit and capabilities; `/api/me`/`/api/profile` without token return `401`; unauthorized origin `403`; Mission 24 origin state-changing requests succeed with a verified synthetic token; 48 KB extracted text saved; 50-page hosted journey passes. |
| 4 | **Review storage is ephemeral `/tmp`; migration not applied** (M24-U04, M24-U10). Code refuses ephemeral review SQLite once deployed, and review/production RPC scopes are separated, but live review service has neither the new backend nor persistent storage. | Owner approves applying `database/durable-review-documents.sql` to an **isolated review Supabase project/schema** (never production/student data), sets server-only `BURSYAR_STORAGE_SCOPE=review` + review `BURSYAR_DOCUMENT_SUPABASE_URL`/`BURSYAR_DOCUMENT_SUPABASE_KEY` (or a verified persistent `BURSYAR_DOCUMENT_DB` outside `/tmp`), and deploys the backend. | `/health` reports `persistence: "supabase_review"` and `scope: "review"` (or `sqlite` persistent); synthetic write survives a review-service restart/redeploy; migration/rollback recorded; production DB untouched. |
| 5 | **Dari/Pashto human translation review outstanding** (M24-U07). 286 `pendingStrings` rows remain `PENDING`, including new Mission 24 PDF controls and messages. No native-speaker approval exists. | Fluent Dari and Pashto reviewers review all UI/error/progress strings, including RTL mixed-direction content. | Reviewer identities, timestamps and approved output digest recorded per `docs/TRANSLATION-REVIEW.json` approval rule; no AI-only approval. |
| 6 | **Manual screen-reader testing outstanding** (M24-U08). Automated axe scans pass; screen-reader experience of page selection, live progress, cancellation, partial notice and provenance is untested. | Owner/reviewer manual test on supported screen readers/browsers, EN/FA/PS. | Recorded screen-reader test results for new document controls and RTL content; issues fixed or logged. |
| 7 | **Google OAuth on preview host requires configuration** (M24-U09). Google is gated inline on hosts not listed in `VITE_AUTH_AUTHORIZED_HOSTS`; Firebase action links require authorized domain for same-origin return. | Owner decision whether Google sign-in is required for the preview; if yes, add exact hostname to Firebase Authentication Authorized domains and Preview `VITE_AUTH_AUTHORIZED_HOSTS` for this branch. | Google popup, credential, linking and action-link return verified on the protected preview; inline gating preserved otherwise. |
| 8 | **Production not released / unchanged** (M24-U06). Production `bursyar-api` remains `c0b52e9` with legacy 12 KB cap; merging to `main` and public deployment are prohibited. | Separate explicit production release decision after preview blockers close; plan production backend deployment and rollback. | Approved production release checklist completed with production deploy ID, checks and rollback evidence. **No public release authorized now.** |
| 9 | **Documented test limitations** (M24-U11/U12). Poor-quality/noisy scan quality not benchmarked separately; encrypted/password-protected PDF covered by synthetic encrypted header + PDF.js `PasswordException` numeric-code mapping rather than a real user-password fixture; mixed scanned/selectable PDF is verified with real PDF.js extraction plus a stubbed OCR/canvas unit test (real OCR covers pure scanned/text PDFs); browser-process reopen persistence is not separately automated locally (reload/remount and fresh-context sign-in are). | Accept documented limitation or add optional calibration/fixture coverage before release. | Decision recorded; optional fixtures/benchmarks added if required. |

## Remaining owner decisions checklist

- [ ] Authorize owner-controlled synthetic hosted accounts + explicit pilot claims for preview verification (or run verification yourself).
- [ ] Provide authorized access to the protected preview without bypassing/weakening SSO.
- [ ] Authorize updating `BURSYAR_ORIGIN` and deploying the Mission 24 backend commit to `bursyar-release-review`.
- [ ] Approve isolated review Supabase project/schema and apply `database/durable-review-documents.sql`; provide server-only environment values through the Render dashboard (never in files/chat/commits).
- [ ] Decide whether Google OAuth must work on the preview host; configure Firebase authorized domain and branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS` if yes.
- [ ] Commission fluent Dari/Pashto human review and record approval digests.
- [ ] Commission manual screen-reader testing.
- [ ] Decide on production release separately; do not merge this draft PR until preview verification passes and owner approves.

## Rollback procedure

No production database, production backend or `main` branch was changed, so rollback affects only the isolated Mission 24 branch/preview and any future review-backend deploy.

1. **Frontend/preview:** keep the draft PR unmerged; promote/roll back via Vercel to the previous preview deployment (`dpl_7AwjPKRW9LoWpYsQcgkYpaiWbN6D` / code `cba6f2a3f444b56cf54dbaa990ad607da8f7a325` for Mission 22) or revert both Mission 24 implementation commits (`63e9addd039366ae9a53d259fa089b97cdeb9bde` and `f53b23d60b69d6215dc8711e5ad566ab39bea01e`) on the branch. Protection remains enabled; do not expose the preview publicly.
2. **Review backend:** if a Mission 24 backend was deployed, roll back Render `bursyar-release-review` to deployment `dep-dckq6qe1egvs73aj74cg` (commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) or redeploy the previous commit. Restore the previous `BURSYAR_ORIGIN` (Mission 22 origin). Note: the old backend returns to `/tmp` ephemeral storage and its 12 KB text limit; export/remove synthetic review records created with >12 KB text first if they must be retained.
3. **Review storage schema (only if migration was applied to an isolated review Supabase project):** back up synthetic rows if needed, then run on that review project only:
   ```sql
   BEGIN;
   DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
   DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
   DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
   COMMIT;
   ```
   Remove review Supabase environment values or replace with verified persistent SQLite outside `/tmp`; redeploy backend. This does not touch production `bursyar_documents` or its RPCs.
4. **Feature/data rollback:** client PDF extraction/progress/page-selection changes require no data migration; documents without `pageProvenance` remain readable. New documents with `>12 KB` text require the Mission 24 backend (keep backend deployed, or export/delete those synthetic records before reverting backend).
5. **Emergency stop:** disable/delete the draft preview deployment or branch via Vercel; do not merge; do not change production DNS or `main`.

## Final gate

Do not describe Mission 24 as complete on the basis of local tests or green CI. The success criterion remains: a real student can register, sign in, upload a multi-page document, review information, evaluate scholarship eligibility, save work and return later without losing data in the protected pilot. Closing blockers 1–4 is required before that criterion can be tested; 5–8 are required before release decisions. No public release is authorized.
