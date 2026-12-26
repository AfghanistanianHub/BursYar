# Mission 25 Hosted Deployment Handoff

Date: 2026-12-22 (UTC)
For: ChatGPT (which manages the Render review service and hosted authorization configuration)
From: Mission 25 branch work
Baseline: `21f500006bd097d9f5d71526ead1eab3cf32da4c`
Final verified backend SHA: `1936b2137c5d125937fcd362ad24570fbb6879aa`
Branch: `mission24/functional-remediation`
Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/190 (**draft; not merged**)

No secrets are included in this document. Environment values below are names and instructions only; set secret values directly in Render/Supabase dashboards.

## Current blocked state (why the preview API returns 403)

The existing review backend `https://bursyar-release-review.onrender.com` is intentionally still configured for Mission 22:

- Live commit: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (Render deployment `dep-dckq6qe1egvs73aj74cg`).
- `BURSYAR_ORIGIN` allows only `https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app`.
- Mission 24 preview origins therefore receive `403 {"error":"Origin denied"}` on `/api/*` (including `/api/me` capability reads and writes); `/health` still returns `200`.
- Live backend still has the old 12 KB extracted-text / 56 KB document limits and `/tmp` ephemeral SQLite.
- The preview itself is protected by Vercel Authentication (unauthenticated requests get `302` to Vercel SSO); protection must not be weakened and no bypass was generated.

Mission 24/25 code is not deployed to the review service yet. The code/config in this handoff has been verified locally and in CI on commit `1936b2137c5d125937fcd362ad24570fbb6879aa`.

## Deployment target manifest

| Field | Exact value |
| --- | --- |
| Repository | `AfghanistanianHub/BursYar` |
| Branch | `mission24/functional-remediation` |
| Final verified backend SHA | `1936b2137c5d125937fcd362ad24570fbb6879aa` (implementation commit; any later docs-only commit on the branch has an identical backend tree) |
| Render service | `bursyar-release-review` (manually managed; not declared in `render.yaml`) |
| Current review deployment | `dep-dckq6qe1egvs73aj74cg` (commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) |
| Stable preview hostname (exact origin) | `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` |
| Preview deployment (branch deployment alias target) | `https://bursyar-9xwy3sjtq-afghan-hub-s-projects.vercel.app` (deployment ID `dpl_4fnntPsW4pNG4YXgQu5jScniK3bi`; Vercel SSO protected; branch alias serves the newest deployment on this branch) |
| Frontend preview / production split | `vercel.json` rewrites `/api/*` and `/health` to `https://bursyar-release-review.onrender.com` on every non-production host; production `bursyar.vercel.app` remains on `https://bursyar-api.onrender.com` |
| Production backend | `bursyar-api`, untouched; do **not** deploy Mission 25 there and do not merge to `main` |
| Required migration | Isolated review Supabase project + `database/durable-review-documents.sql` (see below) |

## Required Render environment variables (`bursyar-release-review`)

Set/verify these in the Render dashboard (server-only; never commit values or paste them into reports/chat):

| Variable | Required value / action |
| --- | --- |
| `BURSYAR_ORIGIN` | **Set exactly** to `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` (single exact origin, no trailing slash, no wildcard). |
| `BURSYAR_STORAGE_SCOPE` | **Set to `review`.** Without this, a review service configured with Supabase refuses to start (`Review storage must use BURSYAR_STORAGE_SCOPE=review to isolate review data from production`). |
| `BURSYAR_DOCUMENT_SUPABASE_URL` | Isolated **review** Supabase project URL (not the production project). |
| `BURSYAR_DOCUMENT_SUPABASE_KEY` | Isolated **review** Supabase server-only service-role/secret key (not an anon key, not production). |
| `BURSYAR_DOCUMENT_DB` | **Unset/remove while Supabase is configured** (startup refuses conflicting config). Alternative only if review Supabase is not approved: a verified persistent disk path outside `/tmp`, `/var/tmp`, OS temp dir; then `/health` should report `persistence: "sqlite"`. |
| `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE` | **Must be unset.** Never set on the hosted review service; it exists only for local development. |
| `BURSYAR_HOST` | `0.0.0.0` (Render must bind the container address). |
| `FIREBASE_PROJECT_ID` | Existing hosted project ID for Firebase ID-token verification (keep existing value). |
| `FIREBASE_WEB_API_KEY` | Existing hosted web API key used for token verification (server-only; keep existing value). |
| `RENDER_EXTERNAL_URL`, `RENDER_GIT_COMMIT`, `PORT` | Render-injected; no manual change. `RENDER_GIT_COMMIT` supplies `/health` `build.commit`. Do not override `BURSYAR_BUILD_SHA` unless deliberately pinning the reported SHA. |
| AI provider variables (`BURSYAR_PROVIDER_JSON`/`BURSYAR_PROVIDER_CONFIG`, `BEDROCK_API_KEY`, `BURSYAR_POLICY_RECORDS_JSON`, etc.) | Leave unset/disabled for the review service so it remains deterministic-only (`meta.state: "disabled"`, `deterministicOnly: true`). Do not add paid AI infrastructure. |

Warnings:

- Do not reuse production `BURSYAR_DOCUMENT_SUPABASE_URL`/`BURSYAR_DOCUMENT_SUPABASE_KEY` on the review service; those names must point at the isolated review project.
- Do not set `BURSYAR_STORAGE_SCOPE=production` on the review service; review data must use the review RPC namespace (`bursyar_review_document_read`/`bursyar_review_document_compare`).
- Do not change Vercel protection settings or generate a protection bypass. Hosted browser verification still requires an authorized owner/reviewer session and owner-authorized synthetic hosted accounts/pilot claims.

## Safe persistent storage migration instructions

The review service must not keep student state in `/tmp`. Preferred persistent path: isolated review Supabase schema.

1. Owner/ChatGPT approves and creates an **isolated review Supabase project** (never the production student database).
2. Apply `database/durable-review-documents.sql` in that review project (single transaction; additive only). It creates schema `bursyar_review_documents`, table `owner_state` with RLS and 1 MiB/10-doc/20-history checks, and `public.bursyar_review_document_read(text)` / `public.bursyar_review_document_compare(text,bigint,jsonb)` (security invoker, empty `search_path`, service-role-only execute). It does not touch production `bursyar_documents` or its RPCs.
3. Verify in the isolated review project:
   - `bursyar_review_documents.owner_state` exists and has RLS enabled.
   - `PUBLIC`, `anon`, `authenticated` have no schema/table/function access; `service_role` has only the granted usage/select/insert/update and execute privileges.
   - Production `bursyar_documents` objects are unchanged.
4. Set Render review env: `BURSYAR_ORIGIN` (exact preview origin), `BURSYAR_STORAGE_SCOPE=review`, isolated review `BURSYAR_DOCUMENT_SUPABASE_URL`, isolated review `BURSYAR_DOCUMENT_SUPABASE_KEY`; remove `BURSYAR_DOCUMENT_DB`; confirm `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE` is absent.
5. Deploy commit `1936b2137c5d125937fcd362ad24570fbb6879aa` (or the current branch head with identical backend tree) to `bursyar-release-review`; wait for the Render health check `/health` to pass.
6. Verify `/health` (expected shape below) reports `documentStorage.persistence: "supabase_review"` and `scope: "review"`. Run a synthetic authenticated write → restart/redeploy the review service → read-back; verify export/erase and isolation between two synthetic accounts.
7. Only then have an authorized owner/reviewer open the protected preview with an authorized synthetic hosted account and run the hosted journey.

### Expected `/health` response

`GET https://bursyar-release-review.onrender.com/health` → HTTP `200`, JSON with this shape (the exact `meta.actionable` text is shown in prior recon; `actionable` text may differ only if the provider config state differs, which it should not for deterministic-only):

```json
{
  "ok": true,
  "capabilities": {
    "build": {"commit": "1936b2137c5d125937fcd362ad24570fbb6879aa"},
    "localAssessment": {"available": true, "externalInference": false},
    "sourceRetrieval": {"available": true, "trust": "public_web_unverified"},
    "documentStorage": {
      "available": true,
      "persistence": "supabase_review",
      "scope": "review"
    },
    "planStorage": {"available": true},
    "meta": {
      "state": "disabled",
      "reason": "provider_config_missing",
      "actionable": "Provision an owner-only provider config file and set BURSYAR_PROVIDER_CONFIG. Deterministic features remain available.",
      "inferenceVerified": false
    },
    "deterministicOnly": true,
    "inferenceVerified": false,
    "groqConsent": {"offered": false, "reason": "provider_not_enabled"}
  }
}
```

If `build.commit` reports the final branch head instead of `1936b21…`, that is acceptable only when the deployed head's backend tree is identical (docs-only follow-up); confirm with the Render deployment's commit SHA. If persistent-disk fallback is used instead of Supabase, `documentStorage.persistence` is `"sqlite"` and `scope` is `"review"`; `persistence: "sqlite_ephemeral"` is a failure for the review service.

Additional boundary checks after deploy:

- `GET /api/me` without a bearer token → `401`.
- `PUT /api/profile` without a token → `401`.
- Request with `Origin: https://evil.example` → `403 {"error":"Origin denied"}`.
- Requests from the exact Mission 24 preview origin are no longer rejected as origin-denied; with a verified synthetic token and enrolled claim, `/api/me` reports authenticated/enrolled state and `GET /health` stays `200`.
- `GET /health` / `/api/*` from production `https://bursyar-api.onrender.com` remain untouched.

## Deployment sequence

1. Confirm PR #190 is still the draft branch head; do not merge to `main`.
2. Apply the isolated review Supabase migration (above) and set review Render env vars together with `BURSYAR_ORIGIN`.
3. Deploy `1936b2137c5d125937fcd362ad24570fbb6879aa` (or documented final head) on `bursyar-release-review`; wait for `/health`.
4. Verify `/health` fields and the 401/403 boundary probes; record deployment ID, commit and raw health response.
5. With an authorized Vercel SSO session and owner-authorized synthetic hosted account/pilot claim, open the stable preview `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` and run the hosted smoke/journey checklist (Mission 24 `PROTECTED-PREVIEW.md` owner checklist; Mission 25 PDF/50-page/persistence flows).
6. Record hosted evidence under `docs/` before any release decision. No public deployment or production release is authorized.

## Rollback sequence

1. **Render review service:** roll back to previous deployment `dep-dckq6qe1egvs73aj74cg` (commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) and restore the previous `BURSYAR_ORIGIN` (`https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app`). Note: the old backend returns to `/tmp` ephemeral SQLite and the old 12 KB/56 KB limits; export/delete any synthetic review records first if they must be retained.
2. **Review Supabase schema (only in the isolated review project; back up review rows first if needed):**
   ```sql
   BEGIN;
   DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
   DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
   DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
   COMMIT;
   ```
   Remove/replace review Supabase env values; never leave the review service pointing at the production RPC scope. Production `bursyar_documents` and its RPCs are untouched.
3. **Preview frontend:** the draft branch preview is protected by Vercel Authentication; to roll back frontend behavior, promote/revert only preview deployments as needed (previous Mission 24 implementation `63e9addd039366ae9a53d259fa089b97cdeb9bde` / Mission 22 preview deployment `dpl_7AwjPKRW9LoWpYsQcgkYpaiWbN6D`). Do not weaken SSO or make the preview public; do not merge to `main` or deploy production.
4. **Emergency stop:** disable/delete the draft preview deployment or review service; production DNS/main untouched.

## Remaining blockers before hosted verification can be claimed

- Authorized Vercel SSO session for the reviewer (no bypass; protection preserved).
- Owner-authorized synthetic hosted account(s) and explicit pilot enrollment claim(s); never disposable public mailboxes or real student data.
- Render origin update + backend deployment of the verified SHA (ChatGPT action).
- Isolated review Supabase migration applied and review env configured (owner/ChatGPT action).
- Hosted Google sign-in requires separate owner configuration (Firebase authorized domain + branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS`) if required for the pilot.
- Dari/Pashto human translation review (287 pending strings) and manual screen-reader testing remain outstanding.
- No production deployment or merge is authorized.
