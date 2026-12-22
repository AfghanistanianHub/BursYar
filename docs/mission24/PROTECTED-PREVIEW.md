# Mission 24 Protected Preview

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)
Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/190 (base `security/mission22-hosted-auth-remediation`, draft; **not merged**)
Vercel project `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`), team `team_Y05xe0lqP2ATXkB4JLUNycKQ`

## Preview deployment and protection

| Item | Value |
| --- | --- |
| Deployment ID | `dpl_4fnntPsW4pNG4YXgQu5jScniK3bi` |
| Deployment URL | https://bursyar-9xwy3sjtq-afghan-hub-s-projects.vercel.app |
| Stable branch alias | https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app |
| Protection probe | Both URLs returned `302` to `https://vercel.com/sso-api` on `/` and `/health` at 2026-12-22T00:09:19Z (Vercel Authentication; no bypass used) |
| Draft PR state | Open, draft (PR #190); post-audit implementation commit pushed; final documentation commit added after verification |
| Production deploy / merge to `main` | **Not performed** (prohibited) |

Deployment details from Vercel: state `READY`, target `null` (Preview), created 2026-12-22T00:07:38.450Z, ready 2026-12-22T00:08:17.637Z, build time 38.0s, branch deployment for implementation commit `63e9addd039366ae9a53d259fa089b97cdeb9bde`, Node 24.x / Vite; inspector `https://vercel.com/afghan-hub-s-projects/bursyar/4fnntPsW4pNG4YXgQu5jScniK3bi`. Raw probe: [evidence/raw/preview-probe.json](evidence/raw/preview-probe.json).

Protection was preserved. Unauthenticated requests to both the deployment URL and the branch alias return `302` to `https://vercel.com/sso-api` (Vercel Authentication) on `/` and `/health`; no protection bypass was generated, used or committed, and Vercel protection settings were not changed. The preview is isolated from production; `main` was not modified, merged or publicly deployed. A documentation-only commit on this branch creates a newer Preview deployment with the same application tree; the branch alias serves the newest deployment and the implementation commit above is the verified code SHA. The earlier pre-audit deployment was `dpl_puHc7aeZnAVZ8ssug7hsi847zRPu` (`f53b23d60b69d6215dc8711e5ad566ab39bea01e`).

The production host rewrites `/api/*` and `/health` to `https://bursyar-api.onrender.com`; all **preview** hosts rewrite them to the isolated review backend `https://bursyar-release-review.onrender.com` (`vercel.json`). No backend service, environment variable or deployment was changed in Mission 24.

## Isolated review backend

| Item | Value |
| --- | --- |
| Service | `bursyar-release-review` (Render, not in `render.yaml`) |
| Live deployment | `dep-dckq6qe1egvs73aj74cg` |
| Backend commit | `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` |
| Health probe (2026-12-21T23:13:08Z) | `200`, `ok: true`, `documentStorage.available: true`, `planStorage.available: true`, `localAssessment.available: true`, Meta disabled (`provider_config_missing`), `deterministicOnly: true` |
| Approved `BURSYAR_ORIGIN` | `https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app` |
| No token, approved origin | `GET /api/me` → `401`; `PUT /api/profile` → `401` |
| Unauthorized origin (`https://evil.example`) | `GET /api/me` → `403 {"error":"Origin denied"}` |
| Mission 24 preview origins (deployment + branch alias) | `GET /api/me` → `403 Origin denied`; `PUT /api/profile` → `403 Origin denied`; `GET /health` → `200` |
| Production backend `bursyar-api` | Untouched, `200`, commit `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` |

Raw recon: [evidence/raw/live-recon.json](evidence/raw/live-recon.json); Mission 24 origin probe: [evidence/raw/origin-probe.json](evidence/raw/origin-probe.json).

**Backend limitations that block hosted Mission 24 verification:**

1. The live backend still runs commit `fbf4ab6` with the old 12 KB/56 KB limits and `/tmp` SQLite. Mission 24's 48 KB extracted-text support, 160 KiB document body cap, review-scope storage guard and provenance changes are only on this branch; they are not deployed.
2. `BURSYAR_ORIGIN` accepts a single origin pinned to the Mission 22 preview host. Requests from the Mission 24 preview origins — including `GET /api/me` capability reads and state-changing calls such as `PUT /api/profile` — receive `403 Origin denied` until the owner updates the origin and redeploys `bursyar-release-review`.
3. No Render API credentials/connector are available in this task and backend production changes were out of scope; no Render deployment was attempted.
4. Persistent review storage requires owner approval to apply `database/durable-review-documents.sql` to an isolated review Supabase project/schema and configure `BURSYAR_STORAGE_SCOPE=review` plus server-only credentials. Do **not** apply it to production or connect review to live student records. See [PERSISTENT-STORAGE.md](PERSISTENT-STORAGE.md).

## Hosted verification status

The protected preview could not be exercised in a browser in Mission 24: both the Mission 22 alias and the Mission 24 preview return `302` to Vercel SSO without an authorized session, and no Mission 24-authorized hosted synthetic account with pilot enrollment exists. No protection bypass was used. Therefore this document does **not** claim hosted browser, hosted auth or hosted student-journey verification. Local/emulator evidence is in [END-TO-END-RESULTS.md](END-TO-END-RESULTS.md) and [AUTHENTICATION-VERIFICATION.md](AUTHENTICATION-VERIFICATION.md); prior Mission 22 hosted evidence is in `docs/mission22/PROTECTED-PREVIEW.md` and did not cover Mission 24 changes.

Build environment confirmed in the Mission 24 deployment metadata: only `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_AUTH_DOMAIN` are present (no `VITE_AUTH_AUTHORIZED_HOSTS`). This matches Mission 22: Preview `VITE_AUTH_AUTHORIZED_HOSTS` remains scoped to branch `work/restore-approved-ai-studio-hero`, so Google sign-in on this preview host shows the inline gating note and does not overwrite email action status. Google sign-in requires owner configuration (Firebase authorized domain + branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS`). Emails on an unauthorized preview host use Firebase's default action handler.

## Owner smoke checklist after blockers are cleared

1. Authorize an owner-controlled synthetic hosted account and pilot claim (explicit owner authorization; no disposable public mailboxes, no real student data), and provide an authorized Vercel SSO session or run these checks with recorded evidence.
2. Update `BURSYAR_ORIGIN` on `bursyar-release-review` to the Mission 24 preview origin and deploy the Mission 24 backend commit; verify `/health` shows the new commit and `documentStorage.persistence`/`scope`; verify no-token 401 and evil-origin 403.
3. Apply the review storage migration to an isolated review Supabase project/schema (owner approval), set `BURSYAR_STORAGE_SCOPE=review` + server-only review Supabase URL/key, redeploy, and verify a synthetic write survives a review-service restart/redeploy.
4. Open the protected preview with an authorized session. If Google OAuth is required on this host, authorize the exact hostname in Firebase Authentication and Preview `VITE_AUTH_AUTHORIZED_HOSTS` first.
5. Register/sign in with the authorized synthetic account, verify email, confirm the server-confirmed enrolled state, and exercise resend, wrong credentials, password reset, sign-out and session persistence after refresh/reopen. Google popup/linking if authorized.
6. Upload a 6-page and a 50-page synthetic PDF; verify local extraction preview, page selection (for example `2-4, 8` and Persian digits), real progress, cancellation with no write, explicit partial notice, page provenance in reader/history, and saving more than 12 KB of reviewed text.
7. Save profile, evaluate eligibility, inspect official source links/evidence, save a scholarship, generate a plan, add/complete a task, reload, sign out and sign in again, and confirm all data is preserved.
8. Delete the synthetic document (second confirmation), confirm derived facts are removed and user-owned facts remain, and verify a second synthetic account cannot see the first account's data.
9. Confirm no console/page errors and record screenshots, deployment ID/URL, backend commit/deployment ID, and raw results under `docs/mission24/` before any release decision.

## Scope safeguards

- Draft PR only; no merge to `main`, no public production deployment.
- No `bursyar-api` change or production DB change.
- No paid infrastructure, no unapproved external AI provider, no live student records.
- Synthetic data only; public protection intact; no unapproved pilot access claims.
