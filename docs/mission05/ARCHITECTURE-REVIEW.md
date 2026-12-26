# Mission 05 — Research Studio architecture and maintainability review

## 1. Baseline and reviewed structure

Mission 04 split the Research Studio from a 1,908-line controller/1,701-line UI into server layers and view modules. Mission 05 reviewed the remaining structure, tests and docs against the residual audit items.

| Module | Lines | Role |
| --- | ---: | --- |
| `admin/research.js` | 934 | Composition root/dispatcher + source/link/comment/task/onboarding/catalog handlers |
| `admin/research-repository.js` | 594 | Named SQLite operations, transactions, schema init |
| `admin/research-read.js` | 476 | Read models, dashboard, queue, reports |
| `admin/research-drafts.js` | 410 | Draft lifecycle handlers |
| `admin/research-validation.js` | 115 | Verify/publish gates, duplicate/conflict checks |
| `admin/research-workflow.js` | 76 | Pure transition predicates |
| `admin/research-access.js` | 185 | Central capability policy (28 capabilities, 29 actions) |
| `admin/research-audit.js` | 56 | Single audit writer (append-only tables) |
| `admin/research-schema.js` | 93 | DDL + append-only triggers |
| `admin/web/research-ui.js` | 173 | UI shell/navigation/capability context |
| `admin/web/research-views-*.js` | 288–483 each | Split views |
| `admin/web/research-presentation.js` | 98 | Presentation helpers |

## 2. Findings and actions

### Resolved

1. **Persistence-boundary test was shallow (medium).** The previous source regex matched only a few literal SQL spellings in four files. `admin/research-architecture.test.js` now:
   - matches broad SQL statement shapes (`SELECT`, `INSERT INTO`, `UPDATE … SET`, `DELETE FROM`, DDL, `PRAGMA`, `BEGIN IMMEDIATE`) case-insensitively;
   - checks `research.js`, `research-drafts.js`, `research-validation.js`, `research-read.js`, `research-workflow.js`, `research-policy.js`, `research-access.js`, `research-constants.js`, `research-guidelines.js` for SQL and direct `db.exec`/`db.prepare` use;
   - asserts repository owns data SQL/schema init but contains no DDL; schema module owns DDL/triggers and contains no DML; audit writer SQL is confined to append-only `INSERT INTO research_events`/`research_draft_events` and rejects UPDATE/DELETE/DDL.
   - Passes in targeted run (51 tests) and full suite (1,455 tests).
2. **Architecture documentation drifted from the split modules.** `admin/research-studio/ARCHITECTURE.md` now lists `research-drafts.js`, `research-validation.js`, `research-read.js`, `research-repository.js` and the view modules with current responsibilities; persistence row attributes SQL to repository + audit+schema rather than `research.js`.
3. **Staging doc stale domain and duplicated policy wording.** `admin/research-studio/STAGING.md` now says `borsiyeh.com` DNS (not `bursyar.app`) and states the HTTP session/MFA/invitation rules are centralized in `admin/session-policy.js` with `staging.js` owning only the invitation allowlist match.
4. **Stale localization worksheet claim.** `docs/TRANSLATION-REVIEW-WORKSHEET.md` no longer says Pashto OCR returned no characters with `best_int`; it records the current probabilistic behavior and the observed synthetic misread.
5. **Unused view-context binding.** Removed `sourceItem` from the destructured context of `admin/web/research-views-drafts.js` (it was shadowed locally and depended on build order).

### Reviewed — no material correctness/security defect found

- Authorization remains deny-by-default through `research-access.js`; owner-only exact-version approval/publish/archive/reverify, lead read-only review, researcher scoping and legacy `scholarship` closure are covered by `admin/research.test.js` and `admin/research-architecture.test.js`.
- Draft transitions use optimistic version checks inside transactions where multiple rows change; save/publish/archive/approve handle exact versions and hashes; audit tables reject UPDATE/DELETE (trigger tests).
- Read models scope drafts/tasks/messages/sources by server-side UID; staging/session rules are single-source in `admin/session-policy.js` and asserted by architecture tests.
- No additional material defect was identified that justified a risky extraction/refactor in Mission 05.

### Residual maintainability debt (accepted/documented, not blocking local candidate)

- `admin/research.js` remains 934 lines; it mixes several resource handlers above the already-extracted draft/read/validation/repository layers. Further extraction (e.g. sources vs collaboration) would reduce size but carries regression risk for limited benefit; the Mission 04 audit recommended no cosmetic churn without owner value.
- View modules share a mutable context assembled in dependency order in `research-ui.js` (now without the dead binding). Generation guards prevent stale async renders; a fully immutable/dependency-injected view API is future work.
- One exact HTTPS origin per Studio process remains the enforced design; multi-host Studio deployment needs separate approved instances or a future multi-origin design.
- No external immutable audit export, independent audit review or single-owner administration implementation exists; see [SINGLE-OWNER-ADMIN-REVIEW.md](SINGLE-OWNER-ADMIN-REVIEW.md).

## 3. Verification

- `node --test admin/research-architecture.test.js admin/research.test.js tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js tests/mission05-localization-workflow.test.js` → 51/51 pass, including architecture boundary test.
- `npm run studio:research-browser` → 30 view/width checks, 61 axe runs, lead/owner/researcher flows, `RESEARCH_BROWSER_OK`, exit 0.
- `npm run studio:build` → exit 0.
- Full `npm test` → 1,455 tests, 1,450 pass, 5 pre-existing skips, 0 fail.

## 4. Verdict

**Architecture/maintainability review: acceptable for local/emulator candidate scope.** The material test/doc/binding issues found were resolved; residual items are bounded and documented rather than hidden.
