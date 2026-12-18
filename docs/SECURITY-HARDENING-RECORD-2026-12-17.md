# Security hardening reconciliation — 2026-12-17

Scope: completing the security hardening on the reconciled integration branch
`work/rc-integration-2026-12-16` (PR #160), as asked. Integration-only: no
merge into `main`, no production change, no billing change, no deployment of the
production backend.

## 1. Verified refs

| Ref | Commit | Note |
| --- | --- | --- |
| `origin/main` at audit | `36c853c` | fetched before starting |
| Integration branch before this work | `11790e1` | verified state; 13 checks passed, 4 failed |
| This work | `b1a3c52` | privacy gate fix + tests + docs |
| This work, final | `ed9c5d3` | corrected two of my own assertions |
| PR #160 merge ref (branch + `main`) | `b11b006` | what the `pull_request` checks ran on |
| PR #155 | `7a3bb729` | **already merged into the integration ancestry** |
| PR #166 | `d911d521` | ported to the integration branch at `ac5b2b0` |

## 2. What the audit found

The request was to audit "the missing safety changes from PR #155 and the
approved transport work from PR #166 before modifying" the files. The audit
result, checked against the real diffs rather than the PR descriptions:

**PR #155 was not missing.** `git diff origin/main..origin/work/rc-integration-2026-12-16`
shows the branch already carries all four #155 changes, semantically identical:

| #155 control | On the integration branch already |
| --- | --- |
| Bounded route concurrency, `2..64`, invalid falls back to 4 | `engine/http.js` `configuredRouteLimit`/`routeLimit` |
| Missing scanner stops third-party analysis | `engine/http.js` `typeof privacyGuard!=='function'` → 503 |
| SSRF redirect/DNS/pinning/compression parity + shared `retrievePublicPage` | `engine/source-fetch.js` `retrievePublicPage`, `retrievePublicPage` used by `createSourceFetcher` |
| Soft-404 rejection retained | `engine/source-fetch.js` `softNotFound` |

So #155 needed no re-implementation. Re-implementing it would have been a
duplicate change.

**PR #166 was already ported** (`ac5b2b0`): the guarded manual research
monitor, bounded preview retry, soft-404 rejection, and the maintenance workflow.

### The one real defect that was left

`engine/http.js` treated **any scanner answer other than `false`** as a detection:

```js
if(blocked!==false)return refuse(422,{...},'privacy','personal_details_found',...)
```

`presidio_scan.py` prints only `clear` or `blocked`, and `presidio.js` resolves
only on those two. A missing executable, a timed-out worker, a killed child, an
invalid configuration or an unexpected value rejects. The `catch` branch already
answered `503`. So a 422 was correct there — but an **undefined/null/non-boolean
resolution** fell through to `422 personal_details_found`.

The effect: a student was told their text contained contact or identity details
when the scanner had never read it. A screening outage and a real finding were
indistinguishable to the student and in the logs. This is an
"unknown must not become a verdict" defect in the same family the task names.

Fix (`engine/http.js`):

- `blocked === true` → `422 personal_details_found` (the one finding).
- anything else that is not `false` → `503`, reason `privacy_guard_inconclusive`.
- still before prompt construction, quota reservation and transport, so **zero
  external model requests** for every blocked case.

## 3. Changed files

| File | Change |
| --- | --- |
| `engine/http.js` | Only an explicit `true` is a finding; every other non-`false` outcome is a `503` with no model request or quota reservation |
| `engine/provider-gateway.test.js` | 8 new assertions: the fail-closed outcomes, the zero-request/zero-quota block invariants, the single self-hosted exemption, no dispatch to a blocked adapter, containment of every private store field, and log hygiene |
| `engine/tests/source-fetch.test.js` | Receipt binding to user, source and digest as three independent controls |
| `tests/gateway-resilience.test.js` | Route-concurrency bypass: `NaN`, `999999999`, `-1`, `65`, `0`, `2.5`, `''`; that a valid in-range value is honoured (not defaulted) |
| `tests/research-page.test.js` | Malformed, credential-bearing, port, trailing-dot, percent-escape, oversized and non-HTTPS addresses refused before any DNS lookup or connection; mid-chain redirect target invalidated |
| `docs/PRIVACY-SCANNER-DEPLOYMENT.md` | New: installation and deployment requirements recorded separately |
| `docs/SECURITY-PRIVACY-REVIEW.md` | Privacy screening gate added; SSRF boundary and containment recorded; scanner deployment status marked UNVERIFIED |
| `engine/README.md`, `.env.example` | Scanner described as mandatory and fail-closed, not "optional" |

No change to `engine/source-fetch.js`, `engine/presidio.js`, `engine/provider-policy.js`
or `engine/providers.js` — audited and correct as they stand.

## 4. Test commands and results

Verified on **`ed9c5d3`** (my final commit), GitHub Actions. The `pull_request`
checks ran on the PR #160 merge ref `b11b006` (branch merged with `main`
`36c853c`) — the merge was clean and every result below held there too.

| Command | Result | Run / job |
| --- | --- | --- |
| `npm test` (`verify`) | **pass** — 1055 tests, 1050 pass, 0 fail, 5 skipped; research freshness 13 shipped, 0 overdue | 50194284735 / 154799198800 and 154799175312 |
| `npm run test:evaluation` | **pass** — 60/60 | same run |
| `node --test engine/tests/presidio.test.js engine/provider-gateway.test.js` (`presidio-integration`, real synthetic Presidio venv) | **pass** | 154799198756 and 154799175068 |
| `trafilatura-integration` | pass | 154799199049, 154799175383 |
| `docling-integration` | pass | 154799198878, 154799175306 |
| `macos-helper` | pass | 154799198766, 154799175311 |
| `npm audit --omit=dev` | 0 reported vulnerabilities (in `verify`) | same run |
| `npm run release:check` | **pass** — 6/6 steps, rehearsal four scenarios | same run |
| `npm run build` | pass, stamped with HEAD | same run |

Assertions added that exist to fail if a bypass returns:

- **Zero outbound model requests** for every blocked privacy case — both the
  harness `infer` counter and the *dispatched adapter* counter, plus the
  self-hosted adapter being the one that is called.
- The five third-party providers are asserted to be policy-cleared *and* refused
  without a scanner, so the gate cannot be quietly moved to the policy layer.
- Containment: the user message is asserted to be exactly one key
  (`untrustedSource`) so nothing else can ride along, and every private value
  (document text, given name, family name, nationality, residence country) is
  asserted absent from the wire request, including the system messages.
- Log hygiene: only allowlisted keys, and no text, email, uid, credential or
  scanner path in the refusal record.
- Bypass: a non-numeric or out-of-range `BURSyar_ROUTE_CONCURRENCY` must not
  admit unbounded work, and a valid value must still be honoured.

Two assertions in my own first commit (`b1a3c52`) were themselves wrong and
shared a failing run with the pre-existing ones; both are corrected in `ed9c5d3`:

1. The self-hosted dispatch check counted the harness `infer`, but the gateway
   dispatches to `providers[context.provider]`, so the loopback case could never
   see a call. The counter now lives on the adapter that would be called.
2. `https://ex%41mple.edu/` is a *valid* escape that normalises to
   `example.edu`, so it is not a bypass and should not be refused. It is replaced
   with genuinely invalid escapes, and the normalising case is asserted separately
   as an ordinary reachable address.

## 5. Preview

- Vercel deployments completed for both commits (no production alias changed).
- Amplify preview, branch head: https://pr-160-wnvk--bursyar-yl72nb.amplify.app
- No manual browser walkthrough was performed in this workspace; the
  `browser` job runs it.

## 6. Remaining failures and blockers

### Failures that predate this work (identical on `11790e1`)

| Job | Cause | Domain |
| --- | --- | --- |
| `browser` | `verification/workspace-visual.mjs`: axe or a numeric gate in the dashboard walk | Visual/accessibility |
| `emulator` | Same script: `horizontal overflow at 02b-documents-390-en: 392 > 390` | Visual layout |

`392 > 390` is a genuine 2px overflow of the documents view at 390px width. It
is a layout defect, not a security one, and the overflow is inside the
`02b-documents-390-en` scene. It was **not** fixed here because it belongs to
the visual-coherence work on PR #168 and fixing it would touch the approved
homepage and dashboard CSS, which this task says not to redesign. Suggested
follow-up: find the `#student-dashboard` descendant whose `rect.right` exceeds
390px while inside a closed `<details>` (the `overflowing` list is empty, so the
offender is not a painted direct child).

### Blockers and human decisions still open

1. **The privacy scanner is not provisioned on any deployment, including
   production.** Every external AI reading is fail-closed until
   `BURSYAR_PRESIDIO_PYTHON` points at an installed venv in the container.
   This is the intended secure default; provisioning is an owner decision and a
   production configuration change, so it was not done here. Recorded separately
   in `docs/PRIVACY-SCANNER-DEPLOYMENT.md`.
2. **`GET /health` does not report scanner readiness**, so "health OK" is not
   proof that screening works. Adding that would be a capabilities change.
3. **The scanner covers three pattern categories only** (email, phone, labeled
   passport). A claim of comprehensive personal-data screening would be false.
4. **Dari/Pashto copy is unreviewed** for the 422 message and for all other
   fa/ps strings (`docs/TRANSLATION-REVIEW.json`).
5. **UBC language policy is expired** (review window ended 2026-12-13), so that
   route correctly fails closed; needs a human source review.
6. **Production promotion, per-request policy records and spending
   confirmation** remain owner decisions.

## 7. What was not done

- No merge into `main`; no production deployment or configuration change.
- No paid inference, no live provider call, no live credential use.
- No real student documents or personal information in any test: every fixture is
  synthetic (`Degree: bachelor`, `Zarmeena`, `example.edu`).
- No dependency added; the only test inputs are Node builtins, the existing
  `ipaddr.js` / `parse5`, and the already-pinned Presidio wheel.
- No assertion covering a mystery gate was weakened to make a job pass: the four
  pre-existing failures remain visible above.
