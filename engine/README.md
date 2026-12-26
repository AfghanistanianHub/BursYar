# BursYar server-side inference

The active implementation is `server.js` → `http.js` with `auth.js`, `quota.js`, `meta.js` and `evidence.js`. Requires Node >=24.12 and root `npm ci`. Start from repository root, not this subdirectory.

Use [INFERENCE-RUNBOOK.md](../docs/INFERENCE-RUNBOOK.md) for exact setup and release gates. The active route is `POST /api/analyze` with a Firebase user ID token; shared internal tokens are no longer accepted. Approved demo custom claim is required. Durable SQLite reservations replace the earlier process counter.

The executable binds only 127.0.0.1 and fails startup if configuration is missing. No publicly deployed API. Missing credentials never produce fake analyses.

`engine.js` and `engine.test.js` retain the original PR #2 baseline and are not used by the active HTTP inference path. The current runbook is [INFERENCE-RUNBOOK.md](../docs/INFERENCE-RUNBOOK.md); the historical regression handoff is archived in [checkpoint 04](../docs/archive/checkpoints/04-regression-and-resume.md).

### Optional Trafilatura source extraction

Install `engine/requirements-trafilatura.txt` into a Python virtual environment
and set `BURSYAR_TRAFILATURA_PYTHON` to its absolute Python executable path.
Trafilatura (Apache-2.0) receives bounded, already downloaded HTML over stdin.
It can preserve article formatting on pages without semantic landmarks when its
visible text agrees with the built-in extractor. The built-in extractor remains
available if the worker fails, times out, or returns different text.

With the virtual environment configured, run
`node verification/trafilatura-source-integration.mjs` from the repository root.
This check also runs in GitHub Actions: it uses the actual Python worker with
synthetic English, Dari, and Pashto HTML, checks that deadlines and negative
conditions stay intact, and checks that the built-in parser takes over on
disagreement or worker failure. It does not enable Trafilatura on a deployment.

### Mandatory Presidio privacy gate

Install `engine/requirements-presidio.txt` in a Python virtual environment and
set `BURSYAR_PRESIDIO_PYTHON` to that environment's absolute Python executable.
Use Python `>=3.9,<3.14`; the review build pins 3.12.16 and can install with
`node scripts/install-presidio.mjs`. This is **required for any external
provider** (Meta, Groq, Bedrock, Gemini, Experiential); only the self-hosted
loopback model runs without it. Without it, every external analysis request is
refused at 503 before quota or transport. Deterministic assessment, documents,
plans and source retrieval stay available.

The worker returns a decision without returning matching text. Three outcomes
are distinct: `false` proceeds, `true` is a 422 finding, and an absent, failing,
timed-out or non-boolean answer is a 503 — never reported to the student as a
detection. Installation, readiness and deployment are separate steps; see
[docs/PRIVACY-SCANNER-DEPLOYMENT.md](../docs/PRIVACY-SCANNER-DEPLOYMENT.md).

The authenticated `GET /api/privacy/scanner` self-test uses only two fixed
synthetic strings and returns fixed readiness fields. It accepts no source text
and never calls a provider or reserves quota; it is not a claim about a student
document.

The Presidio recognizers cover selected labelled email addresses, telephone
numbers, passport numbers, dates of birth, addresses, full names and Afghan
Tazkira/national-ID numbers in English, Dari and Pashto. This pattern-based
check does not detect every kind of personal information and does not change
original evidence.

CI exercises the actual MIT-licensed [Presidio](https://mcr.microsoft.com/en-us/product/presidio-analyzer/about)
worker and the real analysis route with synthetic English, Dari, and Pashto text.
Recognized patterns must stop the request before quota or provider invocation;
clean examples must reach only a fake provider in the test. The CI job installs
no language model and does not enable the scanner on a deployment. To run the
same checks locally:

```sh
BURSYAR_PRESIDIO_VENV="$PWD/.bursyar-presidio" node scripts/install-presidio.mjs
BURSYAR_TEST_PRESIDIO_PYTHON="$PWD/.bursyar-presidio/bin/python" \
  node --test engine/tests/presidio.test.js engine/provider-gateway.test.js
```
