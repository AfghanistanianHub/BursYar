# Mission 03 — privacy scanner readiness report

Date: 2026-12-18. Scope: repository implementation and verification on
`work/rc-integration-2026-12-16` (PR #160). No merge into `main`, no production
environment change, no deployment of production, and no provider/billing change.

## 1. Refs

| Ref | SHA | Note |
| --- | --- | --- |
| Integration audit checkpoint from the brief | `9e256046e7d450f39e059406eae2474d943c22e8` | Start-of-mission audit reference |
| Main audit checkpoint | `36c853ccfaddbe82cef1a54d1feb913aaac6e9c1` | Unchanged |
| Actual integration head fetched before edits | `fe286d229d10c2b99e7c6e1a0ef224d31f9287a3` | Baseline for this work |
| Concurrent remote commits preserved | `82c5e72681696883f46e4630d00349708e3be70d`, `2b06c3ff7d2c64f14f86d5e737a6a18eee8fcc0c` | Merged without dropping auth/UI work |
| Mission implementation commit | `852c888e68d297178b70a9f5d61854b60693f98e` | Scanner patterns, readiness, installer, tests, docs |
| Date-digit fix | `190768e82ec3e6e954230d4bf6e5ec03f13ce68d` | Persian/Pashto digits retained as Unicode `\d` |
| Runtime verification CI | `a92cc034f7ec6aa10a57f46f1297ff38352fe354` | Final scanner code/CI evidence |
| Live review backend read | `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760` | Deployed `GET /health`, 2026-12-18 |
| Live production backend read | `a99791f46b9f3e6116840011bb717bac781f5d9f` | Deployed `GET /health`, 2026-12-18 |

## 2. Implemented

- Added labelled date-of-birth, address, full-name and Afghan
  Tazkira/national-ID recognizers in English, Dari and Pashto, alongside the
  existing email, telephone and passport recognizers.
- Added authenticated same-origin `GET /api/privacy/scanner`: fixed synthetic
  probes only, no body, no model call, no quota reservation, fixed response
  fields and no executable path.
- Added `scripts/install-presidio.mjs`: Python `>=3.9,<3.14` guard, binary-only
  install from `engine/requirements-presidio.txt`, exact
  `presidio-analyzer==2.2.360` check, synthetic blocked/clear self-test and
  runtime-path output.
- Wired CI to the installer and set both `BURSYAR_PRESIDIO_PYTHON` and the test
  alias to the installed runtime.
- Added tests for 503/422 outcomes, zero quota/provider calls, deterministic
  availability during scanner outage, clean mocked-provider flow, log hygiene and
  outbound containment.
- Updated scanner deployment, security review and engine README docs.

## 3. CI evidence on the scanner code

- `node scripts/install-presidio.mjs` in `presidio-integration`: success.
  Installed `Presidio analyzer 2.2.360` with Python `3.12.16`.
- `node --test engine/tests/presidio.test.js engine/provider-gateway.test.js`:
  **16 tests, 16 pass, 0 fail, 0 skipped** on both CI runs of `a92cc03`.
- `npm test` in `verify`: **1089 pass, 0 fail, 5 skipped**; research freshness
  13 rows, 0 overdue.
- `npm run test:evaluation`: **60/60 pass**.
- `npm run release:check`: **6/6 steps pass**, four rehearsal scenarios.
- Emulator, docling, trafilatura and macOS-helper jobs passed. The two browser
  jobs also passed on `a92cc03`.

## 4. Live read-only deployment evidence

On 2026-12-18, after the final scanner code was pushed:

| Endpoint | Result |
| --- | --- |
| `GET https://bursyar-release-review.onrender.com/health` | `200` after cold start; build `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760`; Meta disabled, deterministic only |
| `GET https://bursyar-release-review.onrender.com/api/privacy/scanner` | `404 {"error":"Not found"}` — the running review backend predates the new route |
| `GET https://bursyar-api.onrender.com/health` | `200` after cold start; build `a99791f46b9f3e6116840011bb717bac781f5d9f`; Meta disabled, deterministic only |
| `GET https://bursyar-api.onrender.com/api/privacy/scanner` | `404 {"error":"Not found"}` — production also predates the new route |

The review backend is not present in the Render workspace available to this
session, so the review service settings below were not applied here. No
credentials were exposed and production was not changed.

## 5. Exact rollout configuration

On the **isolated review Render service only**:

| Setting | Value |
| --- | --- |
| `PYTHON_VERSION` | `3.12.16` |
| Build command | `npm ci --no-audit --no-fund && node scripts/install-presidio.mjs` |
| Start command | unchanged `npm run start:engine` |
| `BURSYAR_PRESIDIO_PYTHON` | `/opt/render/project/src/.bursyar-presidio/bin/python` |

Use the absolute path printed by the installer if the review service has a
different repository root. Keep the path inside the running container and the
service checkout. Do not put it in `render.yaml` or on production without
separate approval.

After saving and rebuilding the review service:

1. Call authenticated `GET /api/privacy/scanner` on the review host and require
   `state: ready`.
2. Run one authenticated synthetic `/api/analyze` request expected to return
   `422`; it must make no provider call and reserve no quota.
3. Keep `GET /health` as process/provider telemetry, not scanner proof.

## 6. Remaining limits

- Live review and production deployments still run older backend builds; the
  readiness route and scanner provisioning are not live.
- The scanner is not comprehensive PII detection. Unlabelled names, addresses,
  DOB and Tazkira numbers can pass; institution addresses/names may be flagged.
- Dari and Pashto human review for the 422 message and other copy remains
  outstanding.
- Production rollout and provider enablement remain separate owner decisions.
