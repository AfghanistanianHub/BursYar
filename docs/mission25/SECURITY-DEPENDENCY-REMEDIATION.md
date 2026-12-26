# Mission 25 Security Dependency Remediation

Date: 2026-12-22 (UTC)
Baseline: `21f500006bd097d9f5d71526ead1eab3cf32da4c`
Final implementation commit: `1936b2137c5d125937fcd362ad24570fbb6879aa`
Branch: `mission24/functional-remediation`

## Advisory and affected dependency

GitHub Actions `verify` job `157228091097` in run `50932434585` failed at `npm audit --omit=dev` because `parse5@8.0.1` is affected by:

- **GHSA-wp8c-jm64-5g84**, severity **HIGH**, vulnerable range `parse5 7.0.0–8.1.0`.

`parse5` was a direct exact dependency of this project:

```json
"parse5": "8.0.1"
```

It is used by the server-side public source retrieval path only:

- `engine/source-fetch.js`: `import {parse} from 'parse5'`; `parse5` parses fetched public HTML into a bounded document tree so visible text and evidence excerpts can be extracted. No browser bundle imports `parse5`.
- No code uses removed or changed `parse5` APIs between `8.0.1` and `8.1.1`; the upgrade is a patch release.

## Remediation

- Updated the exact direct dependency in `package.json`: `"parse5": "8.1.1"`.
- Regenerated only the affected lockfile entries in `package-lock.json` with npm resolution; no `npm audit fix --force` and no unrelated upgrades.
  - `node_modules/parse5`: `8.0.1 → 8.1.1`
  - transitive `node_modules/entities`: `8.1.0 → 9.0.0` (required by `parse5@8.1.1`: `entities: ^9.0.0`)
- Compatibility check:
  - `parse5@8.1.1` and `entities@9.0.0` require Node `>=20.19.0`; this repository requires Node `>=24.12 <25` (`engines.node`), so runtime compatibility is satisfied.
  - `npm ls parse5 entities` shows the direct tree `parse5@8.1.1 → entities@9.0.0`; older `parse5` copies remain only inside dev tooling (`firebase-tools` via `cli-highlight`/`parse5-htmlparser2-tree-adapter`), not in the production dependency path.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| `npm audit --omit=dev` | **0 vulnerabilities**, exit 0 | [evidence/raw/logs/npm-audit-prod.log](evidence/raw/logs/npm-audit-prod.log) |
| `npm ls parse5 entities` | `parse5@8.1.1` with `entities@9.0.0` under the project | run recorded in session log |
| `npm test` | 1231 tests: **1226 pass, 0 fail, 5 skipped**; includes source-fetch/HTML parsing, document pipeline, evidence/provenance and storage tests | [evidence/raw/logs/npm-test.log](evidence/raw/logs/npm-test.log) |
| `npm run test:evaluation` | 60 checks, `passed: true` (offline extracted-source/evidence fixtures in EN/FA/PS) | [evidence/raw/reports/evaluation-report.json](evidence/raw/reports/evaluation-report.json) |
| `npm run test:journey` | 40 passed, 0 failed, 4 observations; real local API source/evidence flow; 0 console errors | [evidence/raw/logs/journey-audit.log](evidence/raw/logs/journey-audit.log) |
| `node verification/research-browser.mjs` | EN/FA/PS search, save, reload, export, clear, strict filters, mobile layout, axe passed; zero POST requests | [evidence/raw/logs/suite-summary.log](evidence/raw/logs/suite-summary.log) |
| `node verification/document-review-browser.mjs` | EN/FA/PS document review, provenance, reload, deletion, duplicate guard, errors, axe passed | [evidence/raw/logs/suite-summary.log](evidence/raw/logs/suite-summary.log) |
| `node verification/document-ocr-integration.mjs` | `OCR REAL-INTEGRATION PASSED` (scanned/text PDFs, image OCR, corrupt/encrypted/oversize/51-page rejection, no third-party requests) | [evidence/raw/logs/suite-summary.log](evidence/raw/logs/suite-summary.log) |
| `npm run build` | Passed | [evidence/raw/logs/build.log](evidence/raw/logs/build.log) |

The browser job will re-run the source retrieval/evidence and PDF/doc review suites on CI; see [FINAL-VERIFICATION.md](FINAL-VERIFICATION.md).

## Residual audit notes (not production gate)

- `npm audit --omit=dev` is the production dependency gate required by Mission 25 and by `.github/workflows/web-checks.yml`. It is clean.
- Running `npm audit` **without** `--omit=dev` still reports pre-existing advisories in dev tooling (for example `cross-spawn`, `tar`, `ws` under `firebase-tools`/Playwright-related dev dependencies). They are not in the production dependency tree, were present before Mission 25, and were deliberately not bulk-upgraded with `npm audit fix --force`, which could break the pinned toolchain. A separate owner-approved dev-tooling upgrade can address them if desired.
- No credentials, tokens or secrets were added. No new dependency or service was introduced for this fix.

## Rollback

If the patch upgrade must be reverted: set `parse5` back to `8.0.1` in `package.json` and restore the previous `package-lock.json` entries (`parse5@8.0.1`, `entities@8.1.0`), then run `npm ci`. Note that reverting reintroduces GHSA-wp8c-jm64-5g84 and will fail the production audit gate.
