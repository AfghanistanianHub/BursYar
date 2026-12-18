# BursYar RC Integration Reconciliation — 2026-12-17

## Scope and constraints

- Repository: `AfghanistanianHub/BursYar`
- Integration branch: `work/rc-integration-2026-12-16`
- Live `origin/main` verified with `git fetch origin main`: `a99791f46b9f3e6116840011bb717bac781f5d9f`
- Production was not modified, deployed, or merged into.
- No paid inference or paid resources were used.
- Tests use synthetic profiles and fixtures only.
- The approved document-first homepage Hero, visual identity, English/Dari/Pashto copy, RTL parity, evidence provenance, consent, data isolation, and `met`/`not_met`/`unknown` semantics were preserved.

## Verified refs

| Ref | Commit | Ancestor of `origin/main` | Ancestor of integration HEAD |
| --- | --- | --- | --- |
| `origin/main` | `a99791f46b9f3e6116840011bb717bac781f5d9f` | — | yes (merged at `2729f2e`) |
| PR #166 | `d911d52104fe2c998c906c2e32bebe5b9b10c544` | no | no (ported manually) |
| PR #168 | `6040f40487e76fcc88885f59df50bf9eb9171b64` | no | no (equivalent commits ported) |
| PR #155 | `7a3bb72990303dfd271dc5d516967f79196f1d76` | no | yes (integration branch ancestry) |
| PR #158 | `af686b3a9a0cf3e0ceff12ee563c9976f8fddb0c` | no | yes (integration branch ancestry) |
| PR #159 | `2cc1f21a0b3d7546a4a7830da2b5202059bbdb9d` | no | yes (integration branch ancestry) |
| PR #160 | `710e021ca88b1ba0021478fd2d52e34c79d814c6` | no | yes (integration branch base) |
| PR #129 | `1294218159e0202b9cd9f90a33b033dd362fb417` | no | no (selected changes ported) |
| PR #130 | `32137c4a2869aba2c9e4b9b3092149156f3ff1ed` | no | no (selected changes ported) |
| PR #131 | `5abba5c1e0966151b59882a5cfe02d4d983d6ab9` | no | no (superseded by #130/#133) |
| PR #133 | `825ae279191758d3165ba8582e1b11e30a5bf91a` | no | no (selected changes ported) |
| PR #134 | `0d0872ae3c8ced5e85ddc1e70ff559f40cb78ffe` | no | no (selected changes ported) |

PR #155, #158, #159, and #160 are in the integration branch ancestry because the branch was cut from PR #160. Their content was reconciled against current main; older copy and homepage changes were not allowed to overwrite newer main work.

## Ancestry and semantic-diff matrix

| PR | Semantic diff vs current main | Decision | Reason |
| --- | --- | --- | --- |
| #166 | Guarded manual research monitor, bounded preview retry, soft-404 rejection, research maintenance workflow changes | **Accepted selected changes** (`ac5b2b0`) | Missing from main; compatible with current research freshness gate. Kept current main soft-404 and source mismatch behavior. |
| #168 | Five visual/task commits: public task layout, consent controls independent of analyzer submit, homepage chapter rhythm, sticky chapter anchors, dashboard layout/localized states | **Accepted selected changes** (`94e3ce1`, `48b5a70`, `10ec976`, `3cd1de2`, `b7e77e2`) | Missing visual and accessibility fixes; did not merge the branch wholesale or replace the approved homepage. |
| #155 | Bounded compressed research responses and hardened research retrieval/privacy gates | **Already present in integration ancestry; reconciled with main** | Main already has newer research transport/soft-404 work. No wholesale merge; current main behavior retained. |
| #158 | Account dialog focus, auth header preservation, multilingual copy/WCAG changes, verification records | **Partially retained; copy changes rejected** | Focus/accessibility fixes already reconciled through main/PR #160 ancestry. Copy commits `dce53c2` and `3e5b7d1` were rejected because main #165 retains newer approved translations. |
| #159 | Research monitor state persistence, weekly freshness workflow, multi-page deadline/source failure hardening | **Already present in integration ancestry; reconciled with main** | Main has newer research freshness and soft-404 gates. No duplicate monitor workflow added. |
| #160 | Release-candidate branch isolation, local privacy scanner wiring, integrated release-candidate drafts | **Integration branch base** | Used as the authorized branch base; production alias isolation preserved. |
| #129 | Institution-specific language policy evidence and academic pathways | **Superseded by #130/#133; selected engine/UI concepts ported** | Older branch is far behind main. Ported compatible language policy engine and UI through the reviewed #130/#133 implementation. |
| #130 | Language policy intelligence, RTL presentation, cold-start budgets, scoped policy fixes | **Accepted selected changes** (`4a60fb5`) | Missing compatible language intelligence and UI. Did not copy stale catalogue entries or old review dates. |
| #131 | Language/qualification/scholarship guidance V2/V3 | **Superseded by #130/#133** | Its compatible guidance and qualification pieces are included through the #130/#133 port. |
| #133 | Afghan qualification V3/ASTRA, incomplete-credential degree guard, language guidance, localized plan steps | **Accepted selected changes** (`4a60fb5`, `daba604`) | Missing qualification engine, ASTRA `minimum_degree` guard, language integration, guidance steps, and dashboard/document UI wiring. |
| #134 | Durable plan deletion/tombstones/watermarks, outbox/history byte budgets, plan guidance, review history, old homepage rebuild, served-build gate | **Accepted selected changes; rejected stale homepage and old served-build gate** | Ported durable deletion, watermarks, byte budgets, guidance integrity, review history (`2ad23c1`), and compatible client/UI wiring (`daba604`). Rejected `a88cdf5` homepage rebuild, `0d0872a` old homepage DOM served-build gate, and old plan/task code that would delete newer main features. |

## Accepted commits on `work/rc-integration-2026-12-16`

| Commit | Summary |
| --- | --- |
| `2729f2e0e5bd6e81c3ab2ba53030d6ec323f17ef` | Merge current main into integration branch; resolve conflicts without rolling back main. |
| `ac5b2b07b803e84f63ecaf51bb0abf6bc84914a5` | Port guarded manual research monitor from PR #166. |
| `94e3ce141e74c6b41915def6c3d9e477c2c3a428` | PR #168: unify public task layouts and prioritize source review before optional AI. |
| `48b5a70fd39fc91010ca1575e257616e1394f61e` | PR #168: keep AI consent controls independent of analyzer form submission. |
| `10ec976b355c2b9aafc65278a6e65ffb31ee5c57` | PR #168: refine homepage chapter rhythm and localized illustration readability. |
| `3cd1de2e7d43280b0e4a29ea405b312d04429723` | PR #168: align chapter anchors below sticky story navigation. |
| `b7e77e29394921208f7764fdd9231c0a42f19e79` | PR #168: unify student dashboard layout, controls, and localized visual states. |
| `2f9730d7a70639e51f8c2f6811ed84e642c11a31` | Remove review-only visual workflow duplication; add public route matrix to hosted `web-checks.yml`. |
| `4a60fb517d4d08126280be18c031e4316fa452a4` | Port reviewed academic and language intelligence from PRs #129–#133. |
| `2ad23c12e31314412033f3551d6bda3fbf17b8f9` | Port durable plan deletion, watermarks, and history budgets from PR #134. |
| `daba6043c67b960938dbbcc824718a79c445e58b` | Complete compatible PR #133/#134 client and UI wiring: bounded language-policy query paths, document review history and explicit reassessment, saved guidance steps in plans, guidance through recheck/local assessment, remote plan watermark forwarding, cold-start request budget. |
| `49a47a3b37aa55714cfb025802f4aaaa3bc164ac` | Merge the remote security-hardening workstream on `work/rc-integration-2026-12-16` (preview routing, fail-closed privacy scanner, release topology/security records) without dropping this reconciliation. |

The reconciliation report itself is committed separately as a docs-only commit after `49a47a3`.

## Rejected or deliberately not copied

- PR #158 copy commits `dce53c2` and `3e5b7d1`: main #165 retains newer approved English/Dari/Pashto copy.
- PR #134 homepage rebuild `a88cdf5`: would replace the approved document-first homepage Hero and visual identity.
- PR #134 served-build gate `0d0872a`: checks old homepage DOM selectors (`.hero-evidence-flow`, `.by-sheet`, etc.) and would fail the approved homepage; main already has the Vite build stamp and stale-build handling.
- Old PR #134 plan/task code that removes newer main features.
- Old catalogue entries `ubc-vantage-one-2027` and `uopeople-afghan-women-fund` without current source freshness review. `languagePolicyId` was added only to existing reviewed entries: Oxford Clarendon, ETH ESOP, UBC, and Oxford Afghan women.
- No policy dates were changed to fabricate freshness. The UBC language policy review window ends 2026-12-13; as of 2026-12-17 the route correctly fails closed with `language_policy_review_required`. Verdict tests use `asOf: '2026-12-01'`; route tests assert the fail-closed behavior.

## Verification on tested code commit `daba6043c67b960938dbbcc824718a79c445e58b`

| Command | Result |
| --- | --- |
| `node --test tests/plan-storage-limits.test.js tests/integration-contracts.test.js tests/document-reader-history.test.js tests/language-profile.test.js tests/journey-real-paths.test.js` | 28 tests, 28 pass, 0 fail |
| `node --test tests/plan-deletion-durability.test.js tests/plan-guidance.test.js tests/document-reader-history.test.js tests/plan-store.test.js tests/plan-sync.test.js tests/plan-record.test.js tests/plans-api.test.js` | 88 tests, 88 pass, 0 fail (earlier tested commit; re-run below covers the same files) |
| `npm test` | 1079 tests, 1074 pass, 0 fail, 5 skipped after merging the remote security-hardening workstream; research freshness gate 13 rows, 0 overdue as of 2026-12-18 |
| `npm run test:evaluation` | 60/60 pass |
| `npm run build` | Passed; Vite production build completed |
| `node verification/public-route-matrix.mjs` | **Passed** on final HEAD after installing Playwright Chromium and staging the missing system libraries and font configuration locally (no root). 4 routes × 3 locales × 6 widths; 72 route screenshots plus 12 homepage chapter screenshots written to `verification/artifacts/public-route-matrix/` (gitignored); 0 axe violations, 0 page errors; keyboard, labels, targets, reflow, reduced motion, and dialog focus assertions passed. |
| `npm run release:check` | Passed on the final merged HEAD after rebuild; see the final chat report for the pushed commit. |

## Preview and deployment status

- A local preview of the built SPA was started on port 3001 and shown at `https://pv-8ac71a8b6c14-agent37-cd270c08-4967-4203-a304-2b93d092f504.freebuff.site/` (the preview host requires owner sign-in; it answers 200 when requested locally with that Host header and shows the BursYar title and build stamp).
- No hosted branch preview URL from Vercel or another host was generated in this workspace.
- No production deployment was triggered.
- No merge into `main` was performed.
- Hosted CI was not run from this workspace; workflow changes are committed for hosted execution.
- The public-route browser matrix ran locally against the built SPA and passed (see Verification). The screenshots and report are under `verification/artifacts/public-route-matrix/` and are gitignored. Hosted CI should still run the same matrix on the pushed commit before promotion.

## Remaining blockers and human decisions

1. **Production promotion** requires explicit owner authorization. This branch is integration-only.
2. **Hosted third-party AI** remains fail-closed until `BURSYAR_PRESIDIO_PYTHON` points to an installed Presidio runtime. This is a security gate and was not bypassed.
3. **UBC language policy freshness** requires a human source review and updated reviewed policy date before the route can return a verdict again.
4. **Stale catalogue candidates** (`ubc-vantage-one-2027`, `uopeople-afghan-women-fund`) require current source verification before inclusion.
5. **Hosted CI and hosted preview deployment** were not run here. The local browser matrix and the local preview passed; the owner should confirm the same checks in hosted CI and a hosted preview environment before promotion.
