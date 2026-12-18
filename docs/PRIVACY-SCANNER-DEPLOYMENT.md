# Privacy scanner: installation and deployment requirements

The local privacy scanner is the gate that stands between a student's pasted
source text and every external model provider. This document records the two
separate steps an operator has to perform, because conflating them is how a
deployment ends up reporting healthy while silently refusing all AI analysis —
or, before the fix recorded below, reporting a personal-data finding that was
never made.

Status: **code complete on the integration branch. Not provisioned on any
deployment.** No production configuration was changed.

## 1. Why it is mandatory

`engine/http.js` refuses any request to a third-party provider (Meta, Groq,
Amazon Bedrock, Gemini, Experiential) unless the scanner returns an explicit
booleans answer. The single exception is the `self_hosted` provider, which calls
a loopback model that is not a third party.

The gateway distinguishes three outcomes, and only one of them is a finding:

| Scanner outcome | HTTP | Logged reason | Meaning |
| --- | --- | --- | --- |
| `false` | proceeds | — | Screened, nothing detected |
| `true` | `422` | `personal_details_found` | Screened, contact/identity data detected |
| anything else — absent, non-callable, thrown, timed out, non-boolean | `503` | `privacy_guard_unavailable` or `privacy_guard_inconclusive` | **Not screened.** No model request, no quota reserved |

Before this change the third row was collapsed into the second: a scanner that
timed out, was missing, or returned an unexpected value produced the same `422`
"Remove personal contact or identity details" message as a real detection. That
told the student their text contained personal data the system had never looked
for, and it made a screening outage indistinguishable from a finding in the
logs. Both are now separate.

## 2. Installation (a build step)

Install the pinned scanner into an isolated virtual environment. The gateway
executes it with `-I -B`, so no site-packages or bytecode from the host leaks in
and nothing is written beside the venv.

```sh
python -m venv /absolute/private/bursyar-presidio
/absolute/private/bursyar-presidio/bin/python -m pip install --only-binary=:all: \
  -r engine/requirements-presidio.txt
```

`engine/requirements-presidio.txt` pins `presidio-analyzer==2.2.360`. The
`--only-binary=:all:` flag makes a missing wheel fail loudly instead of
compiling an unpinned transitive dependency.

The scanner itself is `engine/presidio_scan.py`. It reads at most 48 KiB of
UTF-8 from stdin, normalises with NFKC, and prints exactly `blocked` or `clear`.
It returns a decision, never the matching text.

### What it detects

Selected contact and identity patterns only: email addresses, international and
labelled telephone numbers, and labelled passport numbers, in English, Dari and
Pashto. It is **not** a general personal-data detector. A name, an address, a
date of birth or a national ID number in another format will pass. This is a
documented limit, not a claim of comprehensive screening.

### CI coverage

`.github/workflows/web-checks.yml` (`presidio-integration`) creates that venv,
installs the pinned wheel, and runs the real scanner against the real analysis
route with synthetic English, Dari and Pashto text:

```sh
node --test engine/tests/presidio.test.js engine/provider-gateway.test.js
```

The recognised patterns must stop the request before any quota or provider call;
the clean examples reach only a fake provider. No language model is installed and
no deployment is enabled by that job.

## 3. Deployment (a separate, deliberate step)

Installation does nothing on its own. The gateway reads the path from the
environment on every start:

| Variable | Required | Value |
| --- | --- | --- |
| `BURSYAR_PRESIDIO_PYTHON` | For any external provider | Absolute path to the venv's `python` inside the deployed container |

Notes that have caught previous rollouts:

- The path must be **absolute** and must exist *inside the running container*.
  A path from a developer machine, or from a build stage that is not copied into
  the runtime image, produces `privacy_guard_unavailable` on every request.
- A relative path is rejected at startup: `createPresidioGuard` throws, the
  server logs `Privacy scanner configuration invalid; third-party inference
  remains blocked.`, and it keeps running in a fail-closed state. Deterministic
  assessment, documents, plans and source retrieval stay available.
- The Render blueprint (`render.yaml`) does not set it and should not: a path is
  environment-specific. Set it in the host's environment settings.
- `GET /health` is **not** proof that the scanner works. It reports provider
  configuration, not scanner readiness. The only honest check is an
  authenticated synthetic request that is expected to be refused at 422.

### Verifying a deployment

1. Send an authenticated `/api/analyze` request whose text contains a synthetic
   email address. Expect `422` with `code: personal_details_found` in the log.
2. Send one with clean scholarship text. Expect `200`.
3. Both steps must be on the same commit and the same container.

Step 1 returning `503` means the scanner is not deployed even though the
provider is configured. Step 2 returning `503` means the scanner is present but
failing on clean input. Neither is a pass.

## 4. Current blockers and human decisions

1. **No deployment has the scanner provisioned.** Every external AI reading is
   therefore fail-closed in production. This is the intended secure default, not
   a defect, but it means the AI reading feature is unavailable until an owner
   provisions the venv and sets the path.
2. **Provisioning is an owner decision** and a change to production
   configuration. It was deliberately not performed here.
3. **The pattern set needs review** before any claim of privacy protection is
   made to applicants. It detects three categories, not personal data generally.
4. **Dari and Pashto review is outstanding** for the 422 message shown to
   students (`src/analyzer.js`), as for all fa/ps copy.
