# Mission 13 — Final release-candidate integration (2026-12-19)

Branch: `work/rc-final-2026-12-19` (isolated from `work/rc-integration-2026-12-16` at `c60dee3`).
Draft only. Nothing merged into `main`; nothing deployed to production.

## 1. Preflight and integration history

- Remote state fetched. `origin/main` is `07a3c59` ("remove email verification check and associated copies").
  The live production API is reported to run that commit, so the server email-verification gate is missing in production.
- Mission 11 findings and an owner-approved policy register were not found in the repository, any remote branch, or the open/closed PR and issue metadata.
  No approvals were inferred or invented.
- Existing Mission 08 approved UI components are already in the RC (`src/workspace-theme.css`, `src/v0-integration.css`, `tests/mission-08-visual.test.js`).
  No new Mission 08 artifacts were provided, so no new UI was imported.
- Integration commits, in order:
  1. `c60dee3` — RC base (`work/rc-integration-2026-12-16`).
  2. `7da0b72` — merge PR #181 (`4eaa277`). #181 already contains #177 (`de9e10e`), #179 (`d0172b4`) and the #180 change (same content as `68b5c89`, re-applied as `4eaa277`). #177, #179 and #180 were not merged separately.
  3. `b210c77` — merge PR #178 (`9b81c94`). It shares no changed files with #181.
  4. Report commit — this file.

## 2. What the integration preserves

- Mandatory server-enforced email verification and Firebase authorization (`engine/auth.js`, `engine/http.js`; `tests/auth-email-verification.test.js` passes).
- Phone and anonymous providers rejected; closed-pilot `bursyarDemo` claim still required.
- Existing SQLite/Supabase document storage architecture; no new schema or infrastructure.
- Saved scholarships sync, erasure-generation checks and document upload recovery from #178.
- Eligibility V4 provenance, fail-closed unknown semantics, explicit evaluation clock and timezone handling from #181.
- Student-owned preparation tasks and saved plan records.
- Approved visual design and existing EN/FA/PS localization; new #178 translations remain marked PENDING in `docs/TRANSLATION-REVIEW.json`.

## 3. Mission 08 and Phase C status

### Mission 08

The approved Mission 08 components already present in the RC remain unchanged and their 7 regression checks pass (15/15 with Mission 07 checks).
No unsupported eligibility decision is rendered as working production functionality: the engine adds `conditionality`, `followUpConditions` and `conflicts` metadata, and `src/` does not render them as production decisions.

### Phase C

The owner-approved Mission 11 policy register was not available. All unresolved transitions stay disabled and fail closed.
`validRequirement()` in `engine/eligibility.js` continues to accept only `minimum_degree`, `ielts_academic`, `boolean_exclusion`, `minimum_gpa`, `toefl_ibt`, and the already-integrated `work_experience` gate.

| Domain | Rule | Status |
| --- | --- | --- |
| Academic field matching | RULE-07 | Disabled (`unknown`) |
| GRE and track-specific requirements | RULE-08 | Disabled (`unknown`) |
| Nationality routing | RULE-09 | Disabled (`unknown`) |
| Employment evidence | RULE-09 | Integrated in #181/#180 (`work_experience`); needs explicit clock, rejects unreviewed/future evidence |
| Fee-waiver benefits | RULE-09 | Disabled; no `derivedBenefits` production output |
| Expired and unsubmitted applications | RULE-10/RULE-11 | Disabled (`unknown`); no implicit `Date.now()` |
| Application-round selection | RULE-11 | Disabled (`unknown`) |
| Document authentication | RULE-06 | Disabled; never recommends excluded substitutes |
| Conditional admission | RULE-12 | Disabled; metadata only for existing `documented_exemption` (Mission 10) |
| Conflict resolution | RULE-02/RULE-03 | Conflicting facts/sources stay `unknown`; safe excerpts kept, no precedence resolution enabled |
| Preparatory pathways | RULE-13 | Disabled (`unknown`) |

No expected test fixture result was changed to get green CI.

## 4. Security remediation

- Confirmed: `origin/main` (`07a3c59`) removed the server `email_verified` check that commit `89c9748` added.
- Isolated minimal fix prepared on `security/email-verification-gate-2026-12-19`, commit `12cb3a1` (based on `07a3c59`):
  - `engine/auth.js`: restore `emailUnverified` and `403 email_not_verified`; reject `phone` with `anonymous`; keep `bursyarDemo` requirement.
  - `engine/http.js`: `/api/me` reports `enrollment: 'email_unverified'` without granting capabilities.
  - Focused test `tests/auth-email-verification.test.js`: 4/4 pass on the fix.
- This branch needs separate release authorization before merge or production deployment. It is not part of this consolidated RC PR.

## 5. Verification results (this branch, 2026-12-19)

Environment: Node v24.22.1, npm 11.19.1. Emulator checks used Temurin JDK 21.0.5. Browser checks used Playwright chromium-headless-shell with local system libraries and fontconfig supplied outside the repository (no repository change).

| Command | Exit | Result |
| --- | --- | --- |
| `npm test` | 0 | `node --test`: 1141 pass, 0 fail, 5 skipped; then research gate: 13 rows, 0 overdue |
| `npm run test:evaluation:kit` | 0 | 5 pass, 0 fail |
| `npm run test:evaluation` | 0 | 60 offline checks passed (`passed: true`, no live Meta) |
| `npm run check:research` | 0 | 13 rows, 0 overdue |
| `npm run build` | 0 | built in 5.29s |
| `node --test tests/evaluation-v4-package.test.js tests/evaluation-v4-adversarial.test.js tests/mission10-v4-safety.test.js tests/auth-email-verification.test.js tests/saved-sync.test.js tests/saved-sync-races.test.js tests/document-recovery.test.js` | 0 | 53 pass, 0 fail |
| `node --test tests/mission-08-visual.test.js tests/mission-07-visual.test.js` | 0 | 15 pass, 0 fail |
| `npm run test:emulator` | 0 | 58 checks passed, Firestore rules + Auth emulator |
| `npm run test:auth-emulator` | 0 | 40 checks passed |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans, en/fa/ps phone + desktop |
| `npm run test:browser` | 0 | 15 cases, 0 failures, wall 257s, en/fa/ps × widths, axe |
| `npm run test:ocr` | 0 | real OCR integration passed (PDF/image/manual recovery/privacy/no CDN) |
| `node verification/public-route-matrix.mjs` | 0 | 4 routes × 3 locales × 6 widths, 72 screenshots, axe + keyboard/reflow/reduced motion |
| `node verification/dashboard-browser.mjs` | 0 | dashboard browser checks passed (two contexts, save/sync/delete) |
| `node verification/plan-tasks-browser.mjs` | 0 | 6 cases passed (en/fa/ps desktop + mobile) |
| `node verification/empty-plan-browser.mjs` | 0 | 9 layouts + typing-during-sync passed |
| `node verification/document-review-browser.mjs` | 0 | en/fa/ps review, provenance, duplicate, delete, axe passed |
| `node verification/signed-out-browser.mjs` | 0 | signed-out / not-configured / offline, en/fa/ps passed |
| `node --test verification/independent-evidence.test.mjs` | 0 | 41 pass, 0 fail |
| `node --test verification/document-request-security.test.js` | 0 | 10 pass, 0 fail |

Not run: hosted Vercel/Render preview sign-in, hosted email delivery, live Google OAuth, real screen-reader testing, and production deployment. Those require owner access and approval.

## 6. PR housekeeping

| PR | Head | Ancestry / parity | Recommendation |
| --- | --- | --- | --- |
| #155 | `7a3bb72` | Ancestor of RC and this branch | Superseded — safe to close |
| #158 | `af686b3` | Ancestor of RC and this branch | Superseded — safe to close |
| #159 | `2cc1f21` | Ancestor of RC and this branch | Superseded — safe to close |
| #166 | `d911d52` | Not an ancestor. Its #155/#159 work is already integrated; research monitor/recheck scripts and manual-maintenance doc are identical to this branch, and `scripts/research-page.mjs` plus tests on this branch are newer (include `softNotFound`). Its only workflow file is absent, while the RC has `research-freshness.yml` and `web-checks.yml`. | Superseded by the integrated RC — recommend closing after owner confirmation, do not merge |

None of these branches was merged or closed by this work.

## 7. Remaining owner decisions and hosted preview requirements

Owner decisions:

1. Supply the owner-approved Mission 11 policy register before enabling any remaining Phase C transition.
2. Supply the actual Mission 08 artifact package before importing new UI components.
3. Authorize the isolated email-verification security fix (`security/email-verification-gate-2026-12-19`, `12cb3a1`) for a separate release.
4. Approve merge of this draft PR into the RC branch, then `main`; authorize any production deployment.
5. Review the PENDING Dari/Pashto strings added by #178 and complete a real screen-reader pass.
6. Confirm closing superseded PRs #155, #158, #159 and #166.

Hosted preview requirements:

- Point the preview `/api` rewrite at a backend built from this branch's engine (not the older `ba8cd17` service).
- Configure that preview backend with the RC origin in `BURSYAR_ORIGIN` and CORS.
- Provide hosted test accounts with the pilot claim and verify email/password verification, Google sign-in, private refresh, saved scholarship sync and document recovery.
- Keep Firestore rules deny-by-default; existing SQLite/Supabase storage only; no new paid model or infrastructure.

## 8. Rollback plan

- Frontend: promote the previous verified Vercel deployment (currently `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8` in `RELEASE.md`; confirm current live deployment before release). No database migration is introduced by this integration.
- Backend: redeploy the previously verified backend SHA from Render (`autoDeploy: false`); confirm `/health` commit and run `scripts/release-smoke.mjs`.
- Do not roll back the security fix to `07a3c59` without an explicit risk decision; that would remove the server email-verification gate again.
- Saved scholarship and document recovery writes are rejectable client-side/feature-flagged through the existing API contract; roll back both components together to preserve frontend/backend parity.

## 9. Production release checklist

- [ ] Owner approves the RC commit and the separate security fix.
- [ ] Owner supplies Mission 11 approved policy register (or confirms all remaining Phase C transitions stay disabled).
- [ ] Owner supplies Mission 08 artifacts or confirms existing components are final.
- [ ] Merge security fix with separate release authorization; redeploy backend and verify unverified password sessions get `403 email_not_verified`.
- [ ] Run `npm test`, evaluation, research, build, emulator, auth browser and OCR on the exact release commit.
- [ ] Complete native-speaker review of PENDING EN/FA/PS strings and real screen-reader pass.
- [ ] Configure preview backend/origin and verify hosted sign-in, verification, saved sync and document recovery.
- [ ] Update `RELEASE.md` with the exact promoted frontend and backend SHAs after deployment.
- [ ] Run `node scripts/release-smoke.mjs https://bursyar.vercel.app` and require `passed:true`, `unmeasurable:[]`.
- [ ] Record rollback targets and smoke output before announcing release.
