# Mission 32 → Mission 28 Handoff (Google Antigravity Hosted Acceptance)

Date: 2026-12-23 (UTC)
From: Mission 32 final release-candidate integration
To: Mission 28 hosted acceptance (Google Antigravity)

## 1. Candidate identity

| Item | Value |
| --- | --- |
| Repository | `AfghanistanianHub/BursYar` |
| Candidate branch | `work/mission32-final-release-candidate` |
| Integration base | `work/mission31-localization-integration` at `9e85380f027d2b862bfc622f6564771c23a45700` |
| Implementation commits | `6148818cc448a50ef5e72517227d6cb0952d57bd` (registry, generator, tests); `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target, 2 lines in `src/student-dashboard.js`) |
| Documentation/evidence commits | `32ac1b78cdc545c935fb5762cce6a082dd94629a`, `757c935c09bd469c11840a4ca0e9f1cc6b669a49`, plus a docs-only delivery commit (see PR #194 for exact head); application source is identical to `d0fcdb6` |
| Consolidated draft PR | **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194 (open draft; target `mission24/functional-remediation`; unmerged) |
| Candidate preview (built from `757c935`) | `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`; Vercel deployment path `CfUUTgrp8qmYdUH53PndV1bBU9AE` (`dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`); Vercel status success; unauthenticated `/` and `/health` → `302` to Vercel SSO |
| Release scope | Candidate for protected testing only. **No public release, merge to `main`, production deploy or production setting change is authorized.** |

## 2. Protected preview and review backend

The Vercel build for `757c935` completed successfully: branch preview `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (dashboard deployment `CfUUTgrp8qmYdUH53PndV1bBU9AE` / `dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`; deployment SHA `757c935c09bd469c11840a4ca0e9f1cc6b669a49`, application tree `d0fcdb6`). Details are in `PROTECTED-PREVIEW-RUNBOOK.md`, `RELEASE-CANDIDATE.md` and `evidence/raw/preview-deployment.md`. Unauthenticated requests to `/` and `/health` returned `302` to Vercel SSO; no bypass was used. A docs-only delivery commit follows and rebuilds the same branch alias with unchanged source; match the deployment SHA to the PR head before hosted testing. The project keeps Vercel Authentication enabled on all deployments; do not bypass, disable or share protection credentials.

- Vercel project `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`), team `team_Y05xe0lqP2ATXkB4JLUNycKQ`.
- `vercel.json` routes every non-production host's `/api/*` and `/health` to the isolated review backend `https://bursyar-release-review.onrender.com`; production `bursyar.vercel.app` keeps `https://bursyar-api.onrender.com` and is out of scope.
- Last recorded review state (Mission 26, 2026-12-22): deployment `dep-dcldfel9fdbs73f0csig`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, persistent review SQLite `/var/data/bursyar-review/documents.sqlite`, scope `review`. Mission 32 did not re-probe or change it. The candidate backend tree equals `72d32c6` (`git diff 72d32c6..HEAD -- engine/` is empty), so no backend code change is required for the candidate.
- **Owner prerequisite before hosted testing:** confirm the live review service's exact `BURSYAR_ORIGIN` allows the candidate preview origin (not only the Mission 24 origin), `BURSYAR_STORAGE_SCOPE=review`, persistent review storage remains configured, and the candidate preview hostname is authorized if Google sign-in/linking is in scope (Firebase Authentication → Authorized domains plus branch-scoped Vercel Preview `VITE_AUTH_AUTHORIZED_HOSTS`). Exact values and health expectations are in `PROTECTED-PREVIEW-RUNBOOK.md`.
- **Authorization prerequisite:** only owner-authorized synthetic hosted accounts and pilot enrollment claims may be used. Never use real student data or disposable public mailboxes. Do not grant new pilot permissions or reactivate temporary accounts without explicit owner instruction.

## 3. What Mission 32 verified, and what it did not

**Verified locally on this candidate (synthetic fixtures, local emulators/engine):** `npm test` (1,266 tests: 1,261 passed, 0 failed, 5 optional-tool skips), `npm run build`, evaluation (60 checks), evaluation kit (5), research freshness (13 rows, 0 overdue as of 2026-12-23), production dependency audit (0 vulnerabilities), all emulator/auth/workspace suites, and the browser/PDF/OCR/width/accessibility matrix. Exact commands, totals, exit codes and evidence are in `VERIFICATION-RESULTS.md` and `docs/mission32/evidence/`.

**Verified in GitHub CI on `757c935`:** push run `51256413131` and pull_request run `51256460838` both completed **success** with all seven jobs green (`verify`, `emulator`, `browser`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`); Mission 31 audit run `51256413153` success (`reconcile`, no bot commit); Vercel commit status success. Job IDs: `VERIFICATION-RESULTS.md` section 7 and `evidence/raw/ci-results.md`. The docs-only delivery commit triggers its own runs; read the exact head's checks on PR #194 before starting hosted testing.

**Not verified by Mission 32 (do not claim as passed):**

- Protected preview hosted browser/auth/student journey; interactive Google OAuth popup and account linking.
- Live Vercel SSO session / candidate preview protection probe (no bypass was used).
- Human Dari/Pashto translation approval: the registry remains pending (`status: PENDING_HUMAN_REVIEW`; all **317** rows keep registry status `PENDING` and worksheet decision `PENDING_HUMAN_REVIEW`), 0 approved; worksheets updated for 317 rows including `homeCopy.instrument.paperAria`.
- Manual screen-reader pass (M26-B04).
- Hosted review-backend state under the candidate origin (owner must confirm; last observed state is from Mission 26).
- Public/low-quality OCR benchmark beyond the synthetic degraded/illegible fixtures; production release.

## 4. Hosted acceptance plan to execute

Use the protected candidate preview with authorized synthetic identities and record raw evidence (deployment URL/SHA, backend commit/health, screenshots, network/console logs). Cover at least:

### A. Authentication and security

Email/password registration; mandatory email verification; verification resend (including cooldown copy); password reset; incorrect credentials and network failures; visible outcome messages in EN/FA/PS; Google sign-in and account linking if authorized; session persistence and sign-out; server-authoritative pilot enrollment; unverified and unenrolled refusal; cross-account isolation; late profile-refresh race prevention. Confirm unverified and unenrolled accounts keep private tools closed. Do not reactivate temporary synthetic accounts or grant new pilot permissions.

### B. Documents, PDF and OCR

Use synthetic PDFs: 1, 5, 6, 10, 25 and 50 pages (approved limits: 50 pages, 20 MiB, 48 KB extracted text, TXT 12 KB); over-limit refusal (51 pages); mixed scanned/selectable; password-protected; corrupt/unsupported; low-quality scan; Dari, Pashto and English OCR; manual transcription; sparse page selection (e.g. `2-4, 8`); page provenance; preview and editing; save, retrieve, reload, reopen; browser-process restart persistence; API restart persistence; storage limit handling; document deletion; cross-account document isolation. Confirm no silent truncation, no weakened limits, and OCR output is presented as unverified evidence, never verified fact.

### C. User data integrity

Saved scholarship synchronization; cross-device sync; account switching; server erasure watermark handling; explicit keep/discard confirmation in EN/FA/PS; a new save during a pending prompt; a new erasure during pending confirmation; failed writes and retries; no resurrection of erased records; no silent loss of student data; no reliance on device wall-clock time. Verify profile and application-plan persistence and student-owned tasks across reassessment.

### D. Eligibility intelligence

Confirm server-authoritative evaluation clock; IELTS/TOEFL validity; degree evidence; programme-bound submission deadlines; contradictory source requirements; verified evidence provenance; work-experience safety; unknown semantics; student-owned task preservation. Confirm all unapproved Phase C transitions remain disabled and no new rule types or policy changes were introduced.

### E. Visual and accessibility regression

EN LTR; FA and PS RTL; at 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px check homepage/navigation, auth dialogs, dashboard, research filters, document upload/review, PDF reader, scholarship cards, application plan, erasure confirmation and AI consent. Check typography/heading breaks, clipping/overflow, contrast, touch targets, keyboard navigation, focus management, zoom, reduced motion, accessible names and RTL/LTR boundaries. Preserve the approved Mission 16/19/21 design; do not redesign. Automated local evidence is in `VERIFICATION-RESULTS.md`; manual screen-reader testing remains a human gate.

### F. Evidence and stop conditions

- Record: candidate branch/head SHA, Vercel deployment ID/URL/SHA, review backend deployment ID/commit/health, authorized test identity type (synthetic only), each check result, screenshots, console/network logs, and any defect with reproduction steps.
- Stop and report immediately on: production data access, auth/pilot token leakage, cross-account data exposure, Vercel protection bypass need, review backend pointed at production storage, erased data resurrection, silent document truncation, or any prohibited production change.
- Do not fix application code as part of hosted acceptance without a separate authorized change; report defects with severity and evidence.
- Update the hosted acceptance record and `docs/mission26` results; keep translations `PENDING_HUMAN_REVIEW` until a qualified human signs the worksheets.

## 5. Known infrastructure notes

- **Amplify Gen 3 preview:** the repository's Amplify preview check fails or is skipped with `BRANCH_LIMIT_EXCEEDED` (AWS account preview-branch limit). This is infrastructure state, not an application test failure; do not treat it as a product regression.
- **Render free plan cold starts:** the first request after idle can return a `503 Application loading` interstitial; retry after warm-up before judging `/health` or `/api/*`.
- **Vercel preview protection:** unauthenticated requests to preview URLs redirect to Vercel login/SSO. Use an authorized session only.
- **AI providers:** review service is expected to stay deterministic-only with Meta disabled (`provider_config_missing`); do not enable paid services or new AI providers.
- **CI:** read the pushed head's exact GitHub Actions results; Mission 31 browser/emulator runs were cancelled when documentation commits were pushed during running checks. Mission 32 waits for its runs to finish before any further push.

## 6. Exit criteria for Mission 28

1. Hosted acceptance completed on the exact candidate preview SHA with raw evidence.
2. Review-backend health, origin, storage isolation and boundary checks recorded for the candidate origin.
3. Authentication/document/user-data/eligibility evidence recorded for authorized synthetic accounts only.
4. Human translation review and manual screen-reader results recorded separately (or explicitly remain open blockers).
5. Defects triaged: fixed by a separate authorized change or recorded as release blockers. Mission 32 does not authorize fixes, merges or production changes from this handoff.
