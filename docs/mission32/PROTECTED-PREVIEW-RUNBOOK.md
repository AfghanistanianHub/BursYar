# Mission 32 — Protected Preview Runbook

Date: 2026-12-23 (UTC)
Status: **preparation only**. Mission 32 did not apply hosting, access-control, Firebase, Render or Vercel changes, did not bypass Vercel Authentication, and did not run hosted acceptance. Mission 28 performs hosted acceptance separately.

## 1. Candidate and branch preview

| Item | Value |
| --- | --- |
| Repository | `AfghanistanianHub/BursYar` |
| Candidate branch | `work/mission32-final-release-candidate` |
| Integration base | `work/mission31-localization-integration` `9e85380f027d2b862bfc622f6564771c23a45700` |
| Implementation commits | `6148818cc448a50ef5e72517227d6cb0952d57bd` (registry/generator/tests); `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target) |
| Documentation/evidence head | `757c935c09bd469c11840a4ca0e9f1cc6b669a49` plus a docs-only delivery commit (live head on PR #194); application tree equals `d0fcdb6` |
| Vercel project / team | `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`) / `team_Y05xe0lqP2ATXkB4JLUNycKQ` |
| Candidate preview deployment | Branch preview `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`; deployment path `CfUUTgrp8qmYdUH53PndV1bBU9AE` (`dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`); dashboard `https://vercel.com/afghan-hub-s-projects/bursyar/CfUUTgrp8qmYdUH53PndV1bBU9AE`; built from `757c935c09bd469c11840a4ca0e9f1cc6b669a49` (reflected in `RELEASE-CANDIDATE.md` and `evidence/raw/preview-deployment.md`). A docs-only delivery commit rebuilds the same branch alias with unchanged source; match the deploy SHA to the PR head. |
| Candidate preview hostname (exact origin) | `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (use this exact origin without trailing slash for `BURSYAR_ORIGIN` and the authorized-hosts list). Unauthenticated `/` and `/health` returned `302` to Vercel SSO at 05:29Z, confirming protection is active; no bypass used. |
| Protection | Existing Vercel Authentication stays enabled on all deployments. Do not disable, weaken or bypass it; no share/bypass link is created by Mission 32. |
| Production host | `https://bursyar.vercel.app` — out of scope and untouched. |

`vercel.json` is unchanged: only the exact production host name rewrites `/api/*` and `/health` to `https://bursyar-api.onrender.com`; every other host, including the candidate preview and per-deployment URLs, rewrites to the isolated review backend `https://bursyar-release-review.onrender.com`. No production student data is reachable from a preview host.

**Observed on the candidate preview (`757c935`):** Vercel commit status **success** (deployment completed 2026-12-23T05:28:19Z); Vercel Preview Comments check **success** (0 unresolved). Unauthenticated `HEAD /` and `HEAD /health` both returned `HTTP/2 302` with `location: https://vercel.com/sso-api?...`; protection is intact. Behind-SSO behavior (`/health`, review origin, rewrites) was not exercised by Mission 32 (M26-B01).

## 2. Review-only backend configuration (`bursyar-release-review`)

`bursyar-release-review` is a manually managed Render service, not declared in `render.yaml`. Production backend `bursyar-api` must stay untouched.

**Last observed state (Mission 26, 2026-12-22; not re-probed by Mission 32 — confirm live in the Render dashboard):**

- Deployment `dep-dcldfel9fdbs73f0csig`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191 review-pilot isolation).
- Persistent review SQLite at `/var/data/bursyar-review/documents.sqlite` on an isolated review disk; `BURSYAR_STORAGE_SCOPE=review`; Meta disabled; deterministic-only.
- `BURSYAR_ORIGIN` allowed the Mission 24 preview origin `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`.
- The candidate backend tree equals `72d32c6` (`git diff 72d32c6..HEAD -- engine/` is empty), so no backend code redeploy is required for this candidate. The **origin must allow the candidate preview origin** before hosted testing; that is an owner action.

Required review-only settings (set secret values only in dashboards; never in files, chat or commits):

| Setting | Where | Required value / action |
| --- | --- | --- |
| `BURSYAR_ORIGIN` | Render `bursyar-release-review` | Exact candidate preview origin (single origin, no wildcard, no trailing slash). Owner updates from the Mission 24 origin to the candidate origin before Mission 28. |
| `BURSYAR_STORAGE_SCOPE` | Render review | `review` — mandatory to isolate review data from production. Never `production` on this service. |
| `BURSYAR_DOCUMENT_DB` | Render review | Persistent review disk path outside `/tmp` (last known `/var/data/bursyar-review/documents.sqlite`) **or** unset when isolated review Supabase is configured. Never a temporary path. |
| `BURSYAR_DOCUMENT_SUPABASE_URL` / `BURSYAR_DOCUMENT_SUPABASE_KEY` | Render review | Only if the owner uses an isolated **review** Supabase project with `database/durable-review-documents.sql` applied; never production Supabase credentials. Mutually exclusive with `BURSYAR_DOCUMENT_DB` (startup refuses conflicting config). |
| `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE` | Render review | **Must be unset** on the hosted review service; it exists only for local development. |
| `BURSYAR_HOST` | Render review | `0.0.0.0`. |
| `FIREBASE_PROJECT_ID` | Render review | `afghanistanian-scholarships` (keep existing). |
| `FIREBASE_WEB_API_KEY` | Render review | Existing server-only web API key (keep existing; never commit). |
| AI provider variables (`BURSYAR_PROVIDER_JSON`/`BURSYAR_PROVIDER_CONFIG`, `BEDROCK_API_KEY`, etc.) | Render review | Leave unset/disabled; review must stay deterministic-only (`meta.state: "disabled"`). No paid service or new AI provider. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN` | Vercel project env | Existing project values; do not change production values. |
| `VITE_AUTH_AUTHORIZED_HOSTS` | Vercel **Preview** env, branch-scoped to `work/mission32-final-release-candidate` | Exact candidate preview hostname(s) if Google sign-in or action-link return is required for the candidate. Scope only to this branch; do not change other branches or production. Without it, Google sign-in is gated inline and email sign-in stays available. |
| Firebase Authentication → Authorized domains | Firebase project `afghanistanian-scholarships` | Owner adds the exact candidate preview hostname if Google sign-in / hosted action-link return is required. Do not change production domains, providers or verification settings. |

Persistent storage requirements (unchanged from Mission 24/25/26): review data must survive a review-service restart/redeploy; per-owner state is limited to 10 documents, 20 history entries and 1 MiB state; write-ceiling and 413/429 handling are enforced; storage must be isolated from production (`BURSYAR_STORAGE_SCOPE=review` and review-scoped RPC/database). No storage migration was applied by Mission 32.

Firebase authorized hostname: record the exact candidate preview hostname from the Vercel deployment in `RELEASE-CANDIDATE.md` and the preview evidence note. It is **not yet confirmed** in Firebase or Vercel preview env.

## 3. Expected `/health` and boundary checks

After the owner confirms/provisions the review service and the candidate origin, read-only checks should report:

- `GET https://bursyar-release-review.onrender.com/health` → HTTP `200` (allow for a Render free-plan cold start; retry after warm-up) with this shape:

```json
{
  "ok": true,
  "capabilities": {
    "build": {"commit": "72d32c62caaceaf8d2a4ab7d202a22bf1d349f42"},
    "localAssessment": {"available": true, "externalInference": false},
    "sourceRetrieval": {"available": true, "trust": "public_web_unverified"},
    "documentStorage": {"available": true, "persistence": "sqlite", "scope": "review"},
    "planStorage": {"available": true},
    "meta": {"state": "disabled", "reason": "provider_config_missing", "inferenceVerified": false},
    "deterministicOnly": true,
    "inferenceVerified": false,
    "groqConsent": {"offered": false, "reason": "provider_not_enabled"}
  }
}
```

Acceptable variants: `build.commit` reports the deployed commit with the identical engine tree; `documentStorage.persistence` is `"supabase_review"` if the isolated review Supabase scope was approved and applied, or `"sqlite"` with a persistent disk. `"sqlite_ephemeral"` and `scope: "production"` are failures for review. Re-verify the exact fields in the dashboard rather than assuming this expected shape.

- `GET /api/me` with no bearer token → `401`.
- `PUT /api/profile` with no bearer token → `401`.
- Request with `Origin: https://evil.example` → `403 {"error":"Origin denied"}`.
- Requests from the exact candidate preview origin (forwarded through the preview rewrite) are accepted; `/health` remains `200`.
- Production `https://bursyar-api.onrender.com/health` and production data remain untouched and out of scope.

## 4. Open the candidate preview and hand off to Mission 28

1. Owner confirms or updates the review-only settings above and verifies `/health` plus the 401/403 boundary checks.
2. Owner authorizes an owner-controlled synthetic hosted account and pilot enrollment claims; no real student data, no disposable public mailboxes, no weakening of verification/enrollment.
3. With an authorized Vercel SSO session, open the exact candidate preview URL. Confirm the deployment SHA matches the candidate, the page loads without protection bypass and `/health` reports the review backend.
4. Run the Mission 28 hosted acceptance plan (`MISSION28-ANTIGRAVITY-HANDOFF.md`) and record raw evidence (deployment IDs, header/health responses, screenshots, console/network logs, synthetic identity type).
5. Stop and report on any security, isolation, data-loss, truncation or protection-bypass issue.

## 5. Do not

- Do not apply any of these settings as part of Mission 32; they are owner/hosted-acceptance actions.
- Do not modify `bursyar-api`, production Firebase settings, production databases, DNS, `main`, or deployment protection.
- Do not generate/use a Vercel protection bypass, share SSO credentials, or disable protection to make a test pass.
- Do not enable paid services, new AI providers, temporary pilot permissions or unapproved Phase C rules.

## 6. Rollback pointer

See `ROLLBACK-RUNBOOK.md`. Candidate preview rollback is removing/rolling back the preview deployment; review-backend rollback restores the previous deployment/origin (`dep-dcldfel9fdbs73f0csig` / `72d32c6`) and keeps isolated review storage. No production rollback is implied.
