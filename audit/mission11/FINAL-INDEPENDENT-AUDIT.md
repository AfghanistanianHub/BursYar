# Mission 11 (final): Independent Audit — #181, #178, #160 and production

Audit date: 2026-12-19. Remote state fetched at the start of the audit.
This is a review package. It changes no application code, merges nothing and deploys nothing. Every test profile is synthetic.
It supersedes the earlier package from 2026-12-18 (`INDEPENDENT-V4-AUDIT.md`, `RELEASE-READINESS.md`) wherever the two disagree.

## Decisions

| | Decision | One-line reason |
|---|---|---|
| **A. Integrate #181 into the RC** | **CONDITIONAL GO** | Ancestry and #180 are intact, CI is green and the full suite passes. Every new production rule (work_experience, validity windows) is unreachable today, but it carries 5 latent defects and implements an unapproved RULE-09 policy. |
| **B. Integrate #178 into the RC** | **GO** | No blocking defect found in authorization, sync, recovery, isolation or erasure. CI is green. Remaining items are P2/P3. |
| **C. Publish the RC to production** | **NO-GO** | Production currently runs **without** mandatory email verification (P0, confirmed on the live backend and frontend). Native-speaker review, screen-reader testing and hosted parity of the RC are all missing, and earlier false-met defects are still open. |

## Commits audited

| Ref | Head | CI (GitHub check-runs, read by this audit) |
|---|---|---|
| #181 `work/mission10-integration-prep` | `4eaa277` | verify, browser, emulator, docling, presidio, trafilatura, macos-helper, Vercel: success. Amplify in progress. |
| #178 `review/firebase-handoff-safe-2026-12-18` | `9b81c94` | same jobs success. Amplify in progress. |
| #160 RC `work/rc-integration-2026-12-16` | `c60dee3` | all jobs success, including Amplify. |
| `main` | `07a3c59` | **verify failed** (the two email-verification tests). |
| Production backend `bursyar-api` (Render) | **`07a3c59`**, live since 2026-12-18 07:59 UTC, manual API deploy, auto-deploy off | — |
| Production frontend (Vercel, production target) | **`07a3c59`**, deployment `dpl_8xmLxsWzJxu98Q3AFprKTRp3E9tM` | — |

The hosted state was read through the Render and Vercel APIs (read-only). This session's network does not allow `bursyar-api.onrender.com` or `bursyar.vercel.app`, so no live HTTP probe was made. The commit identity comes from the platforms' own deploy records.

---

## 1. PR #181: integration audit

### 1.1 Ancestry and #180 preservation (verified with git)
- `de9e10e` (#177) and `d0172b4` (#179) are ancestors of `4eaa277`. ✅
- #180's engine commit `f2e8400` is an ancestor. #180's tip `68b5c89` is **not**: it was replaced by `4eaa277`, whose patch is byte-identical to `68b5c89` apart from index lines. ✅
- Of the 13 files #180 touches, 9 are identical at #181. The other 4 differ only through the documented merge resolution:
  - `engine/eligibility.js`: the merge commit **removes** the guard that rejected a rule setting both a uniform and a per-section band minimum. Mixed shapes now combine with `Math.max` (LIM-V4-01).
  - `tests/mission10-v4-safety.test.js`: the assertion changes from `unknown` to `not_met` to match.
  - The fixtures and the package test change baseline metadata only.
- **Finding A-1 (P2, process).** The `Math.max` change is a production behaviour change made inside a merge commit, not in a reviewed commit. It turns some unknowns into met/not_met. It is defensible: it only applies to reviewed thresholds plus issuer evidence, and no catalog or compiler rule emits per-section maps today. It still needs explicit acknowledgement, because it is not a "genuine production fix" of a defect, it is a new capability.

### 1.2 Baseline fixture changes
V4-REG-023/037/039/055 move `baselineEngineStatus` from met to unknown. That reflects the hardened engine (`missing_test_date` / `unsupported_test_rule`), and their `expected.v4DefaultStatus` was already unknown. **Justified**: these are fail-closed corrections, not a weakening. V4-REG-024 now passes because of A-1 (see above).

### 1.3 Production engine changes (`engine/eligibility.js`, `engine/deterministic.js`, `engine/profile-schema.js`)

| Change | Effect | Reachable by students today? | Verdict |
|---|---|---|---|
| `usableProfileFact` whitelists `verificationStatus` (verified/not_verified), `reviewStatus` and readability | DEF-V4-01 closed. I checked every writer in `engine/` and `src/`: profile facts use only accepted values, so no existing fact is silently dropped. | yes | ✅ safer |
| `documented_exemption` refuses `user_declared`, and requires verified for extracted/issuer facts | DEF-V4-02 closed (my earlier IND-06 now passes) | yes (via `PUT /api/profile`) | ✅ safer |
| `languageTest.testDate` accepted by the profile schema | Students can store a test date | yes | neutral |
| `validityWindow` (expiry against a deadline or evaluation date, optional anchor timezone) | New not_met path `test_score_expired` | **no**: no catalog or compiler rule has a `validityWindow` | latent — see FIN-01 |
| `work_experience` rule plus interval merging | New met/not_met paths | **no**: not compiled, not catalogued, `workExperience` is not a writable profile field | latent — see FIN-02..05 |
| `evaluateReviewedScholarship` attaches `followUpConditions` to a met exemption with a post-exemption obligation | RULE-12 shape, additive only | catalog only | ✅ |

### 1.4 INT-09-TZ and INT-09-CLOCK

- **INT-09-CLOCK: fixed.** Without a valid explicit `evaluationNow`/`now` (ISO-Z string), both work_experience and evaluation-date validity return `unknown/evaluation_clock_unavailable`. Future employment and future test dates → unknown. Probed independently (FIN-07 passes).
- **INT-09-TZ: partially fixed.**
  - With a reviewed `anchorTimezone`, the local calendar date is used correctly (FIN-06 passes). An invalid zone → unknown.
  - **Without one**, the engine silently slices the UTC date. The new test asserts that as intended ("Without a reviewed timezone the UTC calendar date is preserved").
  - The Mission 09 intake required "respect reviewed anchor timezone **or return unknown if the anchor convention is unresolved**". RULE-05's fail-closed default says the same for the boundary day.
  - Result: false not_met possible on a one-day UTC/local disagreement (**FIN-01**). Latent, because no live rule has a validity window.

### 1.5 False-met / false-not-met transitions introduced by #181 (all latent)

| Case | Transition | Root cause |
|---|---|---|
| FIN-01 | false **not_met** on the validity boundary without a reviewed timezone | UTC slicing used as the default convention |
| FIN-02 | false **met**: Solar Hijri dates (1401–1403) counted as employment | no calendar or plausibility check on ISO dates |
| FIN-03 | false **met**: the same post in two calendars counted twice (18 → 36 months) | the merge only sees Gregorian overlap |
| FIN-04 | **not_met** from a self-declared `historyComplete:true` | the completeness flag is trusted whatever the provenance, contrary to unresolved RULE-09 |
| FIN-05 | false **not_met**: 12 monthly contracts with one-day gaps counted as **0 months** | each interval is floored to whole months before summing |

Run `BURSYAR_ROOT=<#181 checkout> node --test audit/mission11/final-regressions.audit.mjs`. On #181: FIN-01..05 fail and the controls FIN-06/07 pass. On the RC and #178: FIN-01..06 pass because the rule types do not exist there.

### 1.6 Missing, unsupported or conflicting evidence
Still unknown on #181: missing facts, unsupported rule types (`validRequirement` allows only six types), conflicting/ambiguous rules, disputed or unreadable facts, inconsistent test totals, malformed windows, invalid zones, missing clock. ✅
Exceptions: FIN-01 and FIN-04 above.

### 1.7 Previously reported defects: status at #181

| ID | Status on #181 |
|---|---|
| IND-01/02/03 degree accepted without a credential cross-check (false met, reachable through "My eligibility") | **open** |
| IND-04 stored `testExpiry` ignored (false met, reachable) | **open** (validity uses the new `testDate`; the `testExpiry` the UI collects is still ignored and never cross-checked) |
| IND-06 / DEF-V4-02 | **fixed** |
| DEF-V4-01 | **fixed** |
| IND-08 stricter unselected line | open |
| IND-09 unbound deadline receipt | open (fails closed in the catalog) |
| V4 reference IND-10..20 and POLICY-GUARD (RULE-10 flag default `true`) | open, test-only; the reference evaluator is not imported by production |

### 1.8 Local verification of #181 (Node 22.23.5, clean `npm ci` on npm 11.9.0)
- `node --test`: 1136 tests, **1131 pass, 0 fail, 5 skipped** (optional Presidio/Crawl4AI/Docling).
- `verification/evaluate.mjs`: 60/60.
- `scripts/check-research.mjs`: pass ("nothing to re-read as of 2026-12-19").
- `scripts/release-check.mjs`: pass, with `backend:null`. It states that parity is only proven by the live smoke, which was not run.

---

## 2. PR #178: independent review

| Area | Finding |
|---|---|
| Authorization | `/api/saved-scholarships` sits after `authenticate()` (pilot claim plus the email-verification gate restored on the RC). It is refused (403) for every family scope. `/api/me` uses `identify()` only and returns no data. ✅ #178 adds `phone` to the provider deny-list. **P2:** move to an allowlist. |
| Data isolation | Storage key is `sha256(uid)`. The Supabase path uses the service role only, with schema/table `REVOKE ... FROM anon, authenticated` and RLS on. The Remote store rejects `family:` uids. Firestore rules deny everything except published scholarships. ✅ |
| Saved-scholarship sync | Server: `BEGIN IMMEDIATE`, optimistic version CAS, requestId replay that returns `replayed` only for an identical payload, 100-id cap, id grammar. Client: per-account sync key, per-account epoch, serialized queue, re-read of local edits after each network response, three-way merge that preserves hidden ids. The signed-out list is never pushed into an account (account-scoped storage). Race tests: `tests/saved-sync-races.test.js`. ✅ |
| Race conditions | Two-device concurrent edits → 409 → one retry with a fresh pull and merge. Sign-out mid-request → `isCurrent`/epoch stop the write-back. ✅ No defect reproduced. |
| Document recovery | Upload retry reuses a requestId held in **sessionStorage**, keyed per account, storing only a hash of the text. The server de-duplicates **per owner** and rejects a reused requestId with different content (409). **P3:** the hash is unsalted, so a short low-entropy document could be guessed from it on a shared device for the life of the tab. |
| Deletion safety | `eraseOwner` now also deletes `saved_scholarships`. The erasure watermark (`erasedAt`) makes a stale device adopt the erased state instead of resurrecting it. `restore()` validates the saved block before mutating anything. ✅ |
| Remote store | Adds `savedScholarships`, `updateSavedScholarships` and `map` to the Supabase-backed store. `map` was missing before, which would have broken guided field mapping on the hosted Supabase backend. ✅ |
| Translation | Adds 7 strings to the pending list (254 → 261). None is reviewed. |

---

## 3. Critical authentication audit

### 3.1 Is the production gate still missing? **Yes. Confirmed.**
- Render `bursyar-api`: live deploy `dep-dcief8mgekts73ep6n3g`, commit `07a3c59` ("refactor(auth): remove email verification check …"). Auto-deploy is **off**, so this was a deliberate manual (API) deploy.
- Vercel production: deployment `dpl_8xmLxsWzJxu98Q3AFprKTRp3E9tM`, commit `07a3c59`.
- In `07a3c59`, `engine/auth.js` has `identify()` return `{uid, enrolled: user.bursyarDemo===true}`. There is no `email_verified` check anywhere.
- `main` is **not protected** (GitHub API: "Branch not protected"). `07a3c59` was pushed directly, and its `verify` job failed.

### 3.2 What still holds in production (`07a3c59`)

| Control | Production `07a3c59` | RC `c60dee3` / #178 / #181 |
|---|---|---|
| Email/password accounts need a verified email (server-side) | ❌ **missing** | ✅ `identify()` marks `emailUnverified`; `authenticate()` throws `403 email_not_verified` |
| Enforcement at the server, not only the UI | ❌ (no check at all) | ✅ |
| Every private route authorizes | ✅ every documents/profile/plans/analysis/source/verification/export/erase route goes through `authenticate()` | ✅ (plus saved-scholarships in #178) |
| Pilot restriction (`bursyarDemo` claim) | ✅ still required | ✅ |
| Anonymous sessions refused | ✅ | ✅ (#178 also refuses `phone`) |
| aud/iss/uid checks | ✅ | ✅ |
| Isolation: Firebase rules, Supabase service role + RLS, SQLite owner hash | ✅ | ✅ |

### 3.3 Exposure (why this is P0 even with the pilot claim)
The pilot claim is granted by an administrator, usually by matching an **email address**. Without verification, a password account proves only that someone typed that address.
- Someone who registers a pilot member's address with a password, before the real member does, can be enrolled by mistake.
- An unverified account that already holds the claim keeps full access to private documents, profile and plans.

The brief and #160's own documentation make this gate a release requirement. → **P0.**

### 3.4 Narrowly scoped remediation plan (needs owner authorization; not performed)
1. **Restore the gate in production without new code.** Redeploy the backend from `89c9748` (#176, the last gated commit; `verify` passed; `browser` was cancelled only because a newer push superseded it). Render: *Manual Deploy → specific commit*. Promote Vercel deployment `dpl_4oqsDgNWzAaKwKVUWY9QccAyyHSb` (`89c9748`) so frontend and backend match. `07a3c59` adds no runtime feature beyond removing the gate and the client account actions (the rest is docs, fixtures, test scripts, a minified `package.json` and the deleted translation review), so rolling back loses nothing a student uses.
2. **Verify:**
   - `GET /api/me` with an unverified password token returns `enrollment:'email_unverified'` and `enrolled:false`.
   - A private route returns `403 email_not_verified`.
   - Run `node scripts/release-smoke.mjs https://bursyar.vercel.app` and record both SHAs.
3. **Repair `main` through a PR** that reverts `07a3c59`'s auth, client and translation-file changes, or fast-forwards `main` to the reviewed RC once decision C becomes GO. Do not force-push.
4. **Protect `main`:** require `verify`, `browser` and `emulator`; no direct pushes; at least one review.
5. **Audit claims:** list users holding `bursyarDemo` whose provider is `password` and whose `emailVerified` is false. Revoke or re-verify them. Check access logs since 2026-12-18 07:59 UTC for such accounts.

---

## 4. What this audit did and did not verify

| Kind | Covered |
|---|---|
| CI (GitHub check-runs) | #181, #178, #160, main, as listed above |
| Local | full suite, evaluation, research check and release check on #181; independent and final regressions on main, RC, #178, #181 |
| Hosted | deploy commit identity only (Render/Vercel APIs). No live HTTP smoke, no sign-in, no account persistence test |
| Human review | none performed or found: no named Dari/Pashto reviewer, no screen-reader session |
