# Mission 21 — Protected Preview

- **Date verified:** 2026-12-20 (UTC)
- **Repository:** `AfghanistanianHub/BursYar`
- **Candidate branch:** `work/mission21-final-protected-preview` (isolated, pushed to `origin`)
- **Code commit deployed for preview:** `6a904551a48835fbf8cfb18405193da17ceebc28`
- **Baseline / Mission 18 RC:** `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Audited Mission 19 commit:** `af4df23f35872c214fad03309ae91b9d1f840821`
- **Documentation commit:** follows on the same branch; it changes `docs/mission21/` only and does not change the frontend build inputs.

## 1. Direct protected preview URL

**Open with an authorized Vercel account (existing deployment protection is unchanged):**

- **Branch preview alias (always serves the newest preview of this branch):**
  `https://bursyar-git-work-mission21-final-p-696c3f-afghan-hub-s-projects.vercel.app`
- **Deployment URL for code commit `6a90455` (verified READY):**
  `https://bursyar-omrns5kmx-afghan-hub-s-projects.vercel.app`

The alias and deployment hostnames are **protected**. Unauthenticated checks on 2026-12-20 returned `302` redirects to `https://vercel.com/sso-api?...` for `/` and `/health` on both hostnames. This is the existing Vercel deployment protection; Mission 21 did **not** change it, disable it or bypass it with a token.

## 2. Frontend preview verification (Vercel)

Read through the connected Vercel integration for project `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`, team `team_Y05xe0lqP2ATXkB4JLUNycKQ` / `afghan-hub-s-projects`, GitHub repo id `1433939769`):

| Field | Observed value |
|---|---|
| Deployment ID (code commit) | `dpl_91oVJ5XtDveeFwsdS5FXkHuLnzJR` |
| Deployment URL (code commit) | `bursyar-omrns5kmx-afghan-hub-s-projects.vercel.app` |
| Deployment ID (docs head `64062df`) | `dpl_E97pkKXzMUTpM77zw4ixzzakH12q`, URL `bursyar-9wk43wvup-afghan-hub-s-projects.vercel.app` (preview, `githubPrId: 188`), READY 2026-12-20T20:59:22Z |
| Branch alias | `bursyar-git-work-mission21-final-p-696c3f-afghan-hub-s-projects.vercel.app` |
| `gitSource.ref` | `work/mission21-final-protected-preview` |
| `gitSource.sha` / `meta.githubCommitSha` | code commit deployment: `6a904551a48835fbf8cfb18405193da17ceebc28`; docs commit deployment: `64062dff0cd629ec404278d0a9b861313678e3c0` — **both equal the pushed branch heads** |
| State | `READY` (code commit created 20:56:48 UTC, ready 20:57:19 UTC; docs commit ready 20:59:22 UTC, 2026-12-20) |
| Target / substate | `null` (preview) / `STAGED` — **not production** |
| Project production branch | `main` at `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged) |
| Deployment protection | Project `ssoProtection.deploymentType: "all"` (unchanged; unauth probe returned 302 to Vercel SSO) |

The branch preview built successfully from commit `6a90455` (code) and again from `64062df` (documentation; same code tree), and both deployments reached `READY` as previews. A further docs-only record commit follows on the same branch and updates the branch alias to an identical code tree; confirm the active deployment's Git commit SHA equals the final Mission 21 branch head in Vercel before the owner smoke test. The unauthenticated probe on the `64062df` deployment and the alias also returned `302` (protection unchanged).

**Preview routing (`vercel.json`, unchanged):** only the production host `bursyar.vercel.app` rewrites `/api/*` and `/health` to `https://bursyar-api.onrender.com`. Every other (preview) host rewrites `/api/*` and `/health` to `https://bursyar-release-review.onrender.com`. So the protected preview uses the review backend, never the production backend.

## 3. Backend review service verification (`bursyar-release-review`)

`GET https://bursyar-release-review.onrender.com/health`, read on 2026-12-20 at about 20:00 UTC and again live at 21:03 UTC (one earlier read at 21:03 hit a transient HTTP 503 cold start; the immediate live retry returned the JSON below):

```json
{"ok":true,"capabilities":{"build":{"commit":"fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d"},"localAssessment":{"available":true,"externalInference":false},"sourceRetrieval":{"available":true,"trust":"public_web_unverified"},"documentStorage":{"available":true},"planStorage":{"available":true},"meta":{"state":"disabled","reason":"provider_config_missing","actionable":"Provision an owner-only provider config file and set BURSYAR_PROVIDER_CONFIG. Deterministic features remain available.","inferenceVerified":false},"deterministicOnly":true,"inferenceVerified":false,"groqConsent":{"offered":false,"reason":"provider_not_enabled"}}}
```

| Check | Result |
|---|---|
| Backend service | `bursyar-release-review` (Render review service) |
| Backend health SHA (`capabilities.build.commit`) | `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` = Mission 18 RC, the exact baseline of this candidate |
| Required capabilities | `localAssessment.available: true`, `sourceRetrieval.available: true`, `documentStorage.available: true`, `planStorage.available: true`; `meta.state: disabled`; `groqConsent.offered: false` (no paid provider) |
| Compatibility decision | **Reuse the existing review backend.** `git diff --name-only fbf4ab6..6a90455 -- engine api scripts data database firebase.json firebase.emulator.json firestore.rules render.yaml package-lock.json` is empty; Mission 19 and 21 changed frontend/docs/tests only. The review backend already runs the exact baseline commit, and the candidate needs no new backend capability. |
| Backend deploy needed? | **No.** No Render connector/credentials were needed or used, and no Render service was modified. |
| Production backend `bursyar-api` | Read-only health check observed `ok: true`, `capabilities.build.commit: c0b52e954389ab2ba1b6a1fee7a994497a1d5254`, `groqConsent: {offered: true, provider: "bedrock", regions: ["AF","CA"], version: 1}` (production baseline; one live read at 21:03 hit a transient HTTP 503 cold start and the 21:10 retry succeeded). **Not modified.** |

**Health-through-preview check:** the preview `/health` rewrite points to the review backend (see `vercel.json`). The sandbox could not call the protected preview `/health` without bypassing Vercel Authentication and did not do so. The owner should confirm in the authorized browser session that `https://<preview-alias>/health` returns `capabilities.build.commit = fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` and the capabilities above.

## 4. What the owner should verify on the preview

1. Sign in to Vercel with an authorized owner account and open the branch preview alias. Confirm the Vercel protection prompt appears (it was not disabled).
2. Confirm the Vercel deployment's Git commit SHA equals the final Mission 21 branch head pushed to `origin`.
3. Open `/health` in the same authorized session: `ok: true`, backend SHA `fbf4ab65...`, `documentStorage`/`planStorage`/`localAssessment` available, `groqConsent.offered: false`.
4. Confirm the candidate UI loads in EN/FA/PS at 390px and 1280px, and run the checklist in [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) with synthetic/approved pilot identities only.
5. AI consent expectation on this preview: because the review backend reports `groqConsent.offered: false` and no provider is enabled, the AI consent panel is expected to remain **hidden** (no claim that AI reading is available). The full checking/blocked/sign-in/available/consented/withdrawal/failure evidence is the emulator-backed suite in `evidence/screenshots/ai-consent/`; do not enable a provider to test the preview.

## 5. Permissions and blockers observed

- **Frontend preview:** worked through the Vercel integration metadata and automatic branch deployment. The deployment protection remains enabled and was not bypassed.
- **Backend review service:** no Render connector or credentials were available in the workspace, but no backend deployment is needed because the existing review backend is the exact Mission 18 RC baseline and no backend file changed. This is a reuse, not a claim that a new backend was deployed.
- **Sandbox network:** direct `*.onrender.com` connections timed out from the bash environment; health JSON was read through the web-fetch tool. Vercel hostnames returned `302` to SSO from the sandbox, as expected.
- **Hosted authenticated smoke:** cannot be completed from the sandbox without bypassing Vercel protection. The owner must complete [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) §4.
- **No production change:** `main`, `bursyar-api`, Vercel production, Vercel protection, Firebase providers and all Render/Vercel environment variables are untouched. No paid infrastructure was enabled or purchased.
- **Draft PR created:** [#188](https://github.com/AfghanistanianHub/BursYar/pull/188) — open draft, base `work/mission18-release-ready-2026-12-20`, head `work/mission21-final-protected-preview`; not merged. Fallback compare URL:
  `https://github.com/AfghanistanianHub/BursYar/compare/work/mission18-release-ready-2026-12-20...work/mission21-final-protected-preview?expand=1`
