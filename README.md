# BursYar

Scholarship clarity for Afghan applicants, in **English, Dari/Persian and Pashto**.

BursYar reads a scholarship's published requirements, shows what each rule actually asks for, and compares it with the applicant's own declared evidence. When a requirement cannot be decided from the available text, it says *unknown* instead of guessing. Every result is labelled for human review.

- Frontend: framework-free JavaScript SPA built with Vite (`src/`).
- Backend: Node ≥24.12 HTTP gateway (`engine/`) for authenticated analysis, quotas, source retrieval and private document/profile storage.
- Model providers are optional. Without one, the deterministic assessment path still works.

**Version:** 1.0.0 · **Licence:** MIT · **Node:** ≥24.12 · **Package manager:** npm 11.9

---

## Current state (verified 2026-11-21 01:55 UTC)

| Surface | Status |
| --- | --- |
| Frontend `https://bursyar.vercel.app` | `200`; deployment `dpl_tPWATMGR1HdpMaWqGYnjaBGinwAa` at commit `e7e35b7` (`main`), READY/PROMOTED with the alias assigned; serves `index-DBXbGdmG.js` (263 KB) and `index-B_4771W4.css`, CSP and `nosniff` present |
| Deployed bundle contents | journey fixes present: in-panel sign-in action, deep-link/hash-target handling (`Sign in to continue`, `Opening sign-in`, `bursyar:identity`) |
| Backend `https://bursyar-api.onrender.com/health` | `200`, build `7dbd75f`, deterministic assessment and document storage available, Meta configured and gated per request, `inferenceVerified: false` |
| Proxy `https://bursyar.vercel.app/health` | `200`, same build `7dbd75f` |
| Protected routes | `/api/verifications`, `/api/verifications/providers`, `/api/export` → `401 Sign in with an approved account`; foreign `Origin` → `403 Origin denied` |
| Release check | `npm run verify:live-verification` → 5 passed, 0 failed, 1 skipped (authenticated leg not exercised) |
| Repository `main` | `e7e35b7` (post-`release/v1.0-closure` merge #122) — deployed |
| Test suite | 419 tests pass locally (`npm test`) |
| Production build | passes (`npm run build`) |

The Vercel project had been paused (`503 DEPLOYMENT_PAUSED`). The pause was cleared, a paused-time build of `e7e35b7` that Vercel had skipped was replaced by a fresh production deployment of `main`, and that deployment is now promoted: the journey fixes from `e7e35b7` are live. Deployment history, dates and the resume/redeploy procedure are in [docs/HOSTED-BACKEND.md](docs/HOSTED-BACKEND.md).

## Scope of the 1.0 release

Shipped and verified:

- Trilingual reader with RTL layout, language persistence and a skip link.
- Evidence-first analysis: source excerpt → criterion → three-valued verdict (`met` / `not_met` / `unknown`), with signed source receipts and per-criterion provenance.
- Deterministic reviewed-scholarship assessment that needs no model provider.
- Private document and profile workflow with local browser PDF/image extraction in the review deployment (TXT and reviewed extracted text; page-level provenance, progress and cancellation), review history, export and erase.
- Credential-verification **requests** for 14 issuers, status tracking and withdrawal. No issuer connection exists; nothing is auto-verified.
- Durable quotas and private storage through SQLite (local) or Supabase (hosted). The live review backend still stores its SQLite file under ephemeral `/tmp`; Mission 24 prepares the isolated review-scoped migration in `docs/mission24/PERSISTENT-STORAGE.md` for owner-approved application.

Deliberately not claimed:

- No reviewed production scholarship catalog — listings are sample data and labelled as such.
- No server-side production PDF/image OCR and no binary upload to the backend; document originals stay in the browser and only reviewed extracted text is uploaded. The live production backend still enforces the pre-Mission-24 12 KB text cap.
- No issuer-authenticated credential verification.
- Dari/Persian and Pashto strings have **not** had fluent human review.
- No general claim of successful live model inference. One owner-approved Meta request is recorded; startup reports `inferenceVerified: false` by design.
- No offline mode and no server-side rendering.

## Architecture

```
Browser (Vite SPA, src/)
  │  same-origin /api/*, Bearer Firebase ID token
  ▼
Vercel static hosting + rewrite (vercel.json)
  │
  ▼
Render Node gateway (engine/, bursyar-api.onrender.com)
  ├── Firebase ID-token verification (aud, iss, demo claim, account status)
  ├── provider policy + spending/unit quotas (SQLite or Supabase)
  ├── source retrieval (SSRF-guarded, signed receipts)
  ├── evidence validation and three-valued evaluation
  └── private documents / profiles / verification requests
        │
        └── optional model provider (Meta Muse / Gemini / self-hosted)
```

## Repository map

| Path | Contents |
| --- | --- |
| `src/` | Frontend modules, copy tables (`i18n`, journey, dashboard, research) and styles |
| `engine/` | HTTP gateway, auth, quota, documents, verification, provider adapters |
| `tests/` | Node test suite (`node --test`), unit and integration |
| `verification/` | Browser, emulator, typography, PDF/OCR and live-API evidence scripts |
| `database/` | SQL schemas for the durable SQLite/Supabase adapters |
| `data/` | Checked scholarship source facts |
| `public/` | Editorial images, PDF.js licence |
| `docs/` | Current reference docs; `docs/archive/` holds the historical mission trail |
| `firestore.rules` | Read-only public catalog rules (not deployed) |

## Local development

Requires Node ≥24.12 and npm 11.9.

```bash
npm ci
npm run dev            # Vite on :5173, proxies /api to 127.0.0.1:8080
npm run start:engine   # gateway on :8080 in a second terminal (optional)
```

The engine starts in deterministic-only mode when no provider configuration exists. It refuses to start with incomplete configuration rather than serving fake analyses. Copy `.env.example` to `.env` for the frontend's public `VITE_FIREBASE_*` values; server variables belong in the process environment, never in `VITE_*`.

Without a backend, the deterministic pages still render; analysis and document routes report that the service is unavailable.

## Tests and checks

| Command | What it covers | Needs |
| --- | --- | --- |
| `npm test` | 419 unit/integration tests across `tests/` and `engine/` | Node only |
| `npm run test:evaluation` | 60 deterministic evaluation fixtures, explicitly not live inference | Node only |
| `npm run build` | Production bundle | Node only |
| `npm run test:emulator` | Firestore rules + auth emulator | Java 21 |
| `npm run test:auth-emulator` | Email/password, verification, reset, linking, session expiry, account switching against the Auth emulator | Java 21 |
| `npm run test:auth-browser` | Real sign-in dialog in EN/Dari/Pashto at phone and desktop widths, axe, reload and account switching | Java 21 + Chromium |
| `npm run test:browser` | Playwright UI, RTL, axe accessibility | Chromium |
| `npm run verify:live-verification` | Read-only production route/origin/commit check | Network |
| `npm run test:mac` / `check:mac` | macOS Keychain helper | macOS |

CI runs the verify/build job, the emulator job, the Playwright job and the macOS helper job (`.github/workflows/web-checks.yml`).

## Deployment

The topology has one production frontend hostname, one production backend and one isolated review backend. `docs/HOSTED-BACKEND.md` is the reference; `vercel.json` and `render.yaml` are the configuration.

- **Frontend — Vercel.** Static build of `dist/`. `vercel.json` rewrites `/api/:path*` and `/health` from `https://bursyar.vercel.app` to the production backend, and from every other hostname — every preview branch and per-deployment URL — to the isolated review backend, so a preview cannot write to production student data. It also sets the CSP and security headers. The production API hostname appears in that file and nowhere else in configuration.
- **Backend — Render.** Node service `bursyar-api`, built from this repository with `npm ci` and started with `npm run start:engine`. `render.yaml` documents the service (build/start commands, health check, environment variable names); it is not connected as a blueprint, and automatic deploys are disabled so a tested `main` commit is deployed deliberately.
- **Secrets** live in each host's environment settings. `.env.example` lists every variable name; no key, token or credential belongs in the repository, in `VITE_*` variables, or in a chat message.

To deploy: merge to `main`, confirm CI is green, deploy the intended backend commit from Render, then check `https://bursyar.vercel.app/health` → `capabilities.build.commit` matches it.

## Documentation

Start with the repository map above, then:

| Document | Purpose |
| --- | --- |
| [docs/HOSTED-BACKEND.md](docs/HOSTED-BACKEND.md) | Hosts, proxies, environment and live verification records |
| [docs/INFERENCE-RUNBOOK.md](docs/INFERENCE-RUNBOOK.md) | Provider configuration, spending gates, local inference |
| [docs/PRODUCT-REQUIREMENTS.md](docs/PRODUCT-REQUIREMENTS.md) | Product scope and requirements |
| [docs/SECURITY-PRIVACY-REVIEW.md](docs/SECURITY-PRIVACY-REVIEW.md) | Data handling, auth and privacy posture |
| [docs/DURABLE-DOCUMENTS.md](docs/DURABLE-DOCUMENTS.md) | Document storage adapters and limits |
| [docs/CREDENTIAL-VERIFICATION.md](docs/CREDENTIAL-VERIFICATION.md) | The request-only verification workflow |
| [docs/OCR-PIPELINE.md](docs/OCR-PIPELINE.md) | Local PDF/OCR pipeline and its release gates |
| [docs/TRANSLATION-REVIEW-WORKSHEET.md](docs/TRANSLATION-REVIEW-WORKSHEET.md) | Outstanding Dari/Pashto review |
| [docs/archive/](docs/archive/README.md) | Historical mission, checkpoint and release records (not current state) |

## Contributing and security

There is no contribution guide yet; keep changes small, keep `npm test` green, and do not weaken the authentication, origin, provider-policy, spending or evidence checks. Report security issues privately to the maintainers rather than in a public issue.

## Licence

MIT — see [LICENSE](LICENSE).

### Optional on-device scholarship search

Run `node scripts/prepare-semantic-assets.mjs`, then build with
`VITE_BURSYAR_SEMANTIC_SEARCH=1 npm run build`. The script requires curl and
checks each model file against its pinned SHA-256 digest. Build with the flag
unset to keep the control hidden. Run
`node verification/semantic-search-browser.mjs` against the enabled build.

Transformers.js (Apache-2.0) runs the ONNX conversion of the MIT-licensed
[intfloat multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small)
in a same-origin Web Worker. The optional download is roughly 143 MiB. Queries
stay in the browser. The worker is stopped after the request and exact keyword
results and catalog filters remain available throughout.

### OPUS-MT translation qualification check

Run `node scripts/prepare-semantic-assets.mjs --opus`, then
`node verification/opus-translation.mjs`. The pinned Helsinki-NLP OPUS-MT
candidate (Apache-2.0) runs on CPU against synthetic Persian and Pashto
scholarship cases. The script exits unsuccessfully when any automatic gate
fails. Passing these small checks would still require fluent review before
using translations in the applicant workflow. The model is not wired into
source previews or eligibility decisions.

The pinned candidate failed all four automatic checks on the initial run:
Persian and Pashto deadline and fee examples. The Pashto deadline dropped the
day of the month. Keep the original source as evidence and do not enable this
model for applicants. The experiment downloads model files under the ignored
`artifacts/opus-models/` directory, outside Vite’s public assets. If an older
checkout staged the model under `public/models/Xenova/opus-mt-en-mul`, move
that directory outside `public/` before building; the build rejects it.

### Research review from a PDF snapshot

Install `scripts/requirements-docling.txt` into a Python virtual environment and
set `BURSYAR_DOCLING_PYTHON` to its absolute Python executable path. Run
`npm run research:recheck -- --only=gates-cambridge-2027 --pdf=/path/to/snapshot.pdf --dry-run`
to compare one catalog deadline with embedded text from a local PDF using the
Docling PDF backend. The output identifies a supplied snapshot and its SHA-256.
It does not fetch a URL or update the catalog. Limits are 5 MiB and five pages.
Scanned PDFs require separate OCR or human review.

The Docling CI check uses synthetic text-layer PDFs and verifies that the
dry-run reports an exact printed date and preserves a nearby negative
condition. A missing date or a scan without embedded text requires review.
This check does not approve a deadline, certify a source, or enable OCR.

### Research review from an HTML snapshot

Install `scripts/requirements-crawl4ai.txt` into a Python virtual environment and
set `BURSYAR_CRAWL4AI_PYTHON` to its absolute Python executable path. Use
`npm run research:recheck -- --only=gates-cambridge-2027 --html=/path/to/snapshot.html --dry-run`
to check a saved UTF-8 page of up to 512 KiB. Crawl4AI's HTML parser processes
the file without launching a browser. The result is usable only when its text
agrees with BursYar's source extractor. The output identifies the supplied file
by SHA-256 and does not change catalog review dates.

### PaddleOCR candidate qualification

Install `scripts/requirements-paddleocr.txt` in a separate Python environment.
Use the PaddlePaddle `arabic_PP-OCRv5_mobile_rec` model files
(`inference.json`, `inference.pdiparams`, `inference.yml`) from
[revision 33d9163](https://huggingface.co/PaddlePaddle/arabic_PP-OCRv5_mobile_rec/tree/33d91636a65dca87f5562cc48860332ae367ee1b).
The reader checks their SHA-256 digests before inference. Run
`python verification/paddle-ocr-quality.py /path/to/model /path/to/NotoSans-Regular.ttf /path/to/NotoSansArabic-Regular.ttf`
with fonts and a Pillow build that supports bidirectional text. The benchmark
runs on CPU against synthetic English, Persian and Pashto date images. Exit code
1 indicates at least one incorrect date. The candidate is not used by the
application's OCR workflow.
