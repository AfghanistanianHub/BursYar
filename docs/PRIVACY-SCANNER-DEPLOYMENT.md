# Privacy scanner: installation, readiness and deployment

The local privacy scanner is the gate between a student's pasted source text and
every external model provider. Installation, runtime readiness and deployment are
three separate steps. Conflating them is how a deployment reports healthy while
excluding all AI analysis, or, before 2026-12-17, reports a detection that was
never made.

Status: **prepared on `work/rc-integration-2026-12-16`; not provisioned on any
live deployment.** No production environment or configuration was changed.

## 1. Why it is mandatory

`engine/http.js` refuses any request to a third-party provider (Meta, Groq,
Amazon Bedrock, Gemini, Experiential) unless the scanner returns an explicit
boolean answer. The single exception is `self_hosted`, which calls a loopback
model that is not a third party.

| Scanner outcome | HTTP | Logged reason | Meaning |
| --- | --- | --- | --- |
| `false` | proceeds | — | Screened, nothing detected |
| `true` | `422` | `personal_details_found` | Screened, selected contact/identity data detected |
| anything else — absent, non-callable, thrown, timed out, non-boolean | `503` | `privacy_guard_unavailable` or `privacy_guard_inconclusive` | **Not screened.** No model request and no quota reserved |

A screening failure is never reported as a detection.

## 2. Installation (a build step)

`engine/requirements-presidio.txt` pins `presidio-analyzer==2.2.360`. Presidio
2.2.360 supports Python `>=3.9,<3.14`; **do not use Render's current default
Python 3.14**. Pin Python `3.12.16` for the review build.

The checked-in installer creates an isolated, cleared virtual environment,
installs binary wheels only, checks the installed analyzer version, and runs two
fixed synthetic scanner decisions. It never includes a real document or profile.

```sh
# Local or CI checkout; VENV may be absolute or relative to the checkout.
BURSYAR_PRESIDIO_VENV="$PWD/.bursyar-presidio" \
  node scripts/install-presidio.mjs
```

The installer:

1. creates the venv with `python3 -m venv --clear`;
2. rejects Python outside `>=3.9,<3.14`;
3. runs `pip install --no-cache-dir --only-binary=:all: -r engine/requirements-presidio.txt`;
4. requires the installed `presidio-analyzer` version to be exactly `2.2.360`;
5. requires one fixed synthetic address to return `blocked` and one fixed clean
   sentence to return `clear`;
6. prints the absolute runtime executable path for the service setting.

`.bursyar-presidio/` is ignored by Git. The gateway executes the worker with
`-I -B`, so host site-packages cannot leak in and no bytecode is written beside
the runtime.

The CI job `presidio-integration` in `.github/workflows/web-checks.yml` runs
that same installer with setup-python 3.12 and then:

```sh
node --test engine/tests/presidio.test.js engine/provider-gateway.test.js
```

### What it detects — and what passes

The pattern set is deliberately labelled and limited. It now covers:

- email addresses;
- international and labelled telephone numbers;
- labelled passport/travel-document numbers;
- labelled dates of birth;
- labelled home/postal/mailing addresses;
- labelled full/application names;
- labelled Afghan Tazkira/national-ID numbers.

Labels are accepted in English, Dari/Persian and Pashto. The scanner reads at
most 48 KiB of UTF-8, normalises with NFKC, and prints exactly `blocked` or
`clear`; it never returns the matching text.

**Limits, not a comprehensive detector:** unlabelled names, unlabelled addresses,
unlabelled dates of birth, unlabelled Tazkira numbers, most national-ID formats
outside the reviewed labels, and free-text identity details can pass. Institution
or scholarship-office addresses and names may be flagged when they use a reviewed
label. The pattern set needs human review before any broad privacy claim is made
to applicants.

## 3. Runtime readiness (a separate, authenticated check)

`GET /api/privacy/scanner` is an authenticated, same-origin capability probe.
It accepts no body, calls no model, reserves no quota and uses only two fixed
synthetic strings: `Synthetic contact: synthetic.readiness@example.test` and
`Applicants must provide an academic transcript.`

It returns only fixed, non-sensitive fields:

```json
{"state":"ready","configured":true,"reason":"synthetic_self_test_passed"}
```

Other reasons are `not_configured`, `configuration_invalid`, `scanner_unavailable`
and `self_test_failed`. No executable path, environment value, source text,
account identifier or match is returned or logged.

This proves that the configured executable resolves to a Python runtime that
imports Presidio and answers both synthetic probes. It is not a live student-text
screening result and does not replace an authenticated `/api/analyze` check.
`GET /health` still does **not** report scanner readiness.

## 4. Deployment (a separate, owner-approved step)

The review backend is the separate manual Render service
`https://bursyar-release-review.onrender.com`, not in `render.yaml`. Repository
configuration alone does not change that service: installing the scanner there
requires an owner to set its build command and environment.

On the **review service only**, set:

| Setting | Value |
| --- | --- |
| `PYTHON_VERSION` | `3.12.16` |
| Build command | `npm ci --no-audit --no-fund && node scripts/install-presidio.mjs` |
| Start command | unchanged: `npm run start:engine` |
| `BURSYAR_PRESIDIO_PYTHON` | `/opt/render/project/src/.bursyar-presidio/bin/python` |

The last path is the default Render checkout location. If this service has a
different repository root, use that actual absolute path — the installer prints
the required path at the end of its build log. Keep the path inside the running
container and inside the service checkout. Do not set it in `render.yaml` or on
the production service without separate approval.

After saving the review configuration, Render rebuilds and deploys the review
service. Then, using an approved review account and the review hostname:

```sh
curl -H "Authorization: Bearer <review-account-id-token>" \
  https://bursyar-release-review.onrender.com/api/privacy/scanner
```

Expect `state: ready`. If it is not ready, keep third-party inference disabled;
`GET /health` is not a substitute. Then run one authenticated synthetic
`/api/analyze` request expected to be refused at `422`; it must make no provider
request and reserve no quota. Both checks must be on the same commit and
container.

Production rollout is a separate owner decision. Production has no external
provider enabled today, so the gate is fail-closed but not exercised. Do not
change production configuration until approved.

## 5. Current blockers and human decisions

1. The live review and production services are not yet provisioned with the
   pinned venv. The repository installation is prepared; applying the Render
   build/start configuration remains an owner action.
2. `BURSYAR_PRESIDIO_PYTHON` must name the installed runtime inside the running
   container; set it with the review build and confirm the readiness probe. A
   path from a developer machine or a build stage that is not copied into the
   runtime produces `privacy_guard_unavailable` on every request.
3. The pattern set is not a comprehensive personal-data detector; review the
   added labels and false-positive limits before making claims to applicants.
4. Dari and Pashto human review remains outstanding for the 422 message and all
   fa/ps product copy.
5. `GET /health` remains provider-configuration telemetry only; use the
   authenticated scanner readiness route and synthetic analysis checks.
