# Mission 21 — Final Candidate

- **Repository:** `https://github.com/AfghanistanianHub/BursYar`
- **Date:** 2026-12-20 (UTC)
- **Mission 18 baseline (RC branch / draft PR #187 head):** `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Audited Mission 19 commit:** `af4df23f35872c214fad03309ae91b9d1f840821` (tree `c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e`), single commit with parent `fbf4ab6...`
- **Mission 21 code commit:** `6a904551a48835fbf8cfb18405193da17ceebc28` (parent `af4df23...`)
- **Documentation commit:** `64062dff0cd629ec404278d0a9b861313678e3c0` (parent `6a90455...`; CI on this head: all non-Amplify checks success). A docs-only record commit follows it with the CI/PR/preview record; **final branch head at handoff** is that record commit — verify with `git rev-parse origin/work/mission21-final-protected-preview` and draft PR [#188](https://github.com/AfghanistanianHub/BursYar/pull/188) (code tree identical to `6a90455`).
- **Candidate branch:** `work/mission21-final-protected-preview` (isolated; pushed to `origin`)
- **Target for later integration (after owner sign-off):** `work/mission18-release-ready-2026-12-20` (PR #187, still open draft targeting `main`)
- **`main`:** `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` — **unchanged**
- **Status:** verified candidate, **unmerged, not deployed publicly**. Owner acceptance gates remain (see §6). STOP before merging into `main` or publishing publicly.

## 1. Baseline and ancestry checks

| Check | Result |
|---|---|
| Remote branch `work/mission19-final-visual-refinement` | exists at `af4df23f35872c214fad03309ae91b9d1f840821` |
| Mission 19 tree | `c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e` — matches expected |
| Mission 19 ancestry | `fbf4ab6...` is a direct ancestor (parent); `af4df23` is one commit after Mission 18 RC |
| Mission 21 branch lineage | `fbf4ab6` → `af4df23` (Mission 19) → `6a90455` (Mission 21 code) → `64062df` (Mission 21 docs) → docs-only record commit |
| Mission 18 RC live state | `work/mission18-release-ready-2026-12-20` = `fbf4ab6...` (not moved); PR #187 open draft, base `main` `c0b52e9`; Vercel status success; Amplify preview check failed (pre-existing) |
| `main` live state / baseline move | unchanged at `c0b52e9...`; no delta to re-audit |

## 2. Changed files relative to Mission 18 RC (`fbf4ab6..6a90455`)

**Mission 19 commit `af4df23` (12 files, already independently audited by Mission 20):**

- `src/ai-consent.js`, `src/approved-story-copy.js`, `src/documents.js`, `src/home-shell.js`, `src/workspace-refinements.css`
- `tests/mission19-visual.test.js`
- `docs/mission19/{ACCESSIBILITY-REPORT,DESIGN-REFINEMENT,HANDOFF-FREEBUFF,LANGUAGE-REVIEW-PENDING,RESPONSIVE-VERIFICATION,VISUAL-AUDIT}.md`

**Mission 21 code commit `6a90455` (6 files):**

- `src/workspace-refinements.css` — M20-01 desktop-only hero min-height; M20-06 narrow (<=359px) filter padding/chevron fit so "All countries and regions" is readable at 320px.
- `src/ai-consent.js` — M20-02 neutral `neutralTitle` for `checking`/`blocked` only; provider name and full note kept for `signIn`/`available`/`consented`; new FA/PS strings marked pending human review.
- `tests/mission21-closure.test.js` — 4 new unit tests (neutral title copy, checking/blocked compact/no-controls, signIn/available/consented disclosure, CSS scoping).
- `verification/mission21-ai-consent-browser.mjs` — new emulator-backed browser suite for all AI consent states (M20-03).
- `verification/public-route-matrix.mjs` — matrix extended to 9 widths; rendered M20-06 assertions added (single-column filters, readable country labels, RTL URL left alignment, 200% text reflow at 1024/1440, FA/PS heading wrapping, manual-profile click/focus/Back).
- `package.json` — adds the single script `test:ai-consent-browser`.

**Mission 21 documentation commit (this directory):**

- `docs/mission21/{FINAL-CANDIDATE,DEFECT-CLOSURE,VERIFICATION-RESULTS,PROTECTED-PREVIEW,HUMAN-ACCEPTANCE}.md`
- `docs/mission21/evidence/` — screenshots, raw summaries, probe JSON, reused probe script.

**Not changed:** `engine/`, `api/`, `scripts/`, `data/`, `database/`, `public/`, Firebase files (`firebase.json`, `firebase.emulator.json`, `firestore.rules`), `vercel.json`, `render.yaml`, `package-lock.json`, `.github/`, production/hosting settings. `git diff --name-only fbf4ab6..6a90455` = 16 files only (12 + 6 above).

## 3. Closure status — all six Mission 20 findings

| ID | Status | One-line result |
|---|---|---|
| M20-01 Mobile hero spacing | **Closed** | `min-height:500px` scoped to `@media (min-width:901px)`; mobile heights drop 8–47px at 360/390/430px in EN/FA/PS and return to content height; EN 320px was already content-bound (min-height resolves 0); desktop minimum retained. Details and measured table: [DEFECT-CLOSURE.md](DEFECT-CLOSURE.md) § M20-01. |
| M20-02 Optional AI availability | **Closed (code + rendered browser); new FA/PS copy pending human review** | Neutral heading while checking or unavailable; provider name + full disclosure kept for signIn/available/consented; no paid provider enabled. |
| M20-03 Authenticated AI consent verification | **Closed** | New emulator-backed browser suite: checking, blocked, sign-in required, available, consented, withdrawal, backend save/check failures; 48 checks, 11 screenshots, exit 0; synthetic account; mocked provider capabilities; no external AI. |
| M20-04 Verification accuracy | **Closed** | Uses independent Mission 20 evidence for baseline; M21 re-ran reused probe (39 rows) and expanded matrix (114 rows) and states exact coverage; no inaccurate Mission 19 claims repeated. |
| M20-05 Approved visual identity | **Open — owner visual acceptance required** | Mission 19 warm paper card/workbench surfaces, typography and example badge preserved in the preview for comparison; **not** recorded as owner-approved. |
| M20-06 Behavioural regression tests | **Closed** | Rendered assertions added for all six requested behaviours and pass across 9 widths × 3 locales; new 320px country-label truncation found by the assertion and fixed in CSS before closure. |

Full evidence and copy tables: [DEFECT-CLOSURE.md](DEFECT-CLOSURE.md).

## 4. Verification and CI evidence (summary)

All commands exited 0 on code commit `6a90455`; full table in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md):

- `npm test`: **1,195 tests — 1,190 pass, 0 fail, 5 skipped** (same optional-tool skips as baseline: Presidio ×2, Crawl4AI, Docling ×2); research gate 13 rows, 0 overdue on 2026-12-20.
- `npm run build`; `npm run test:evaluation` (60 checks, passed); `npm run test:evaluation:kit` (5/5); `npm run check:research` (13 rows, 0 overdue); `npm run test:emulator` (58 checks); `npm run test:auth-emulator` (40 checks); `npm run test:auth-browser` (102 checks, 39 screenshots, 24 axe scans); `npm run test:ai-consent-browser` (48 checks, 11 screenshots); `npm run test:ocr` (66 PASS, OCR real integration passed); `npm run test:browser` (15 cases, `passed:true`, 243s); `npm run test:workspace` (32 scenes); `verification/signed-out-browser.mjs` (signedOut/notConfigured/offline ×3 locales).
- `verification/public-route-matrix.mjs`: 108 screenshots at 4 routes × 3 locales × 9 widths (320/360/390/430/768/1024/1280/1440/1920), 0 axe violations, all reflow/keyboard/label/heading/manual-profile assertions pass; plus 6 zoom-200 checks (overflow 0).
- `verification/account-dialog-focus.mjs`: passed en/fa/ps × 390/1440.
- Mission 17 regressions: independent 21/21, final 7/7; `auth-probe.mjs` and `pr184-probes.mjs` outputs byte-identical to the Mission 18 baseline.
- Reused Mission 20 probe on M21 build: 39 rows, zero issues; `layout-sweep.mjs` and `consent-contrast-repro.mjs` results in `evidence/raw/`.
- CI: PR #187 (baseline `fbf4ab6`) checks verified live — verify/browser/emulator/etc. success, pre-existing Amplify preview check failure. Mission 21 branch CI on `64062df` (snapshot 2026-12-20T21:12:47Z): `verify`, `emulator`, `browser`, `macos-helper`, `presidio-integration`, `trafilatura-integration`, `docling-integration` (two runs each) and `Vercel Preview Comments` all **success**; `Amplify Gen 3: bursyar (preview)` still `in_progress` (pre-existing external job that failed on PR #187's baseline head). Record: `evidence/raw/ci-mission21.txt`; a docs-only record commit follows and triggers a fresh run visible on PR #188.
- Not run / not passed (honest): real screen readers, native Dari/Pashto human approval, hosted signed-in preview smoke (Vercel protection; not bypassed). See `VERIFICATION-RESULTS.md` "Not run".

## 5. Protected preview and backend SHAs

- **Direct protected preview URL:** `https://bursyar-git-work-mission21-final-p-696c3f-afghan-hub-s-projects.vercel.app` (owner Vercel sign-in required; protection unchanged).
- **Verified deployment for code commit `6a90455`:** `dpl_91oVJ5XtDveeFwsdS5FXkHuLnzJR` — `READY`, preview target, `gitSource.sha = 6a904551a48835fbf8cfb18405193da17ceebc28`, URL `https://bursyar-omrns5kmx-afghan-hub-s-projects.vercel.app`.
- **Verified deployment for documentation head `64062df`:** `dpl_E97pkKXzMUTpM77zw4ixzzakH12q` — `READY` 20:59:22Z, preview target, `gitSource.sha = 64062dff0cd629ec404278d0a9b861313678e3c0`, `githubPrId: 188`, URL `https://bursyar-9wk43wvup-afghan-hub-s-projects.vercel.app`; same branch alias; unauthenticated `/` returned `302` to Vercel SSO.
- **Backend `bursyar-release-review` `/health`:** `ok: true`, `capabilities.build.commit = fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (Mission 18 RC baseline). Existing review backend reused: no backend file changed since baseline; no Render deploy or credential needed. Production `bursyar-api` observed at `c0b52e9` and untouched.
- **Capabilities:** `localAssessment`, `sourceRetrieval`, `documentStorage`, `planStorage` available; `meta` disabled (`provider_config_missing`); `groqConsent.offered: false` (no paid provider enabled).
- Details, protection probe (302 to Vercel SSO) and owner verification steps: [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md).

## 6. Remaining human acceptance requirements

1. **Owner visual acceptance (M20-05 and M20-01):** accept or reject Mission 19 warm paper card/workbench surfaces, typography and example badge, and the mobile hero spacing at 320/360/390/430px in EN/FA/PS. Not recorded as approved.
2. **Native Afghan Dari and Pashto review:** new `neutralTitle` strings `خوانش اختیاری با هوش مصنوعی` (FA) and `مصنوعي ځیرکتیا اختیاري لوستنه` (PS), plus carried items: FA/PS two-line headings, pill labels «ادامه به پروفایل» / «پروفایل ته دوام ورکړئ», and `docs/mission19/LANGUAGE-REVIEW-PENDING.md`. All FA/PS new copy is `PENDING_NATIVE_REVIEW`.
3. **Real screen-reader smoke test:** VoiceOver and NVDA procedures in [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) §3. Automated axe is not a screen-reader test.
4. **Signed-in pilot smoke on the protected preview** with synthetic/approved pilot identities: [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) §4 (frontend build SHA, preview `/health` SHA and capabilities, sign-in gates, profile/document persistence and isolation, saved scholarship/plan tasks, EN/FA/PS).
5. **AI consent hosted check:** confirm the protected preview does not misrepresent AI availability (expected hidden with `groqConsent.offered: false`); emulator evidence for all states is in `evidence/screenshots/ai-consent/`.
6. **Mission 18 carried gates:** owner decisions in `docs/mission18/OWNER-APPROVALS.md`; research rows inside review windows (next due 2026-12-25 and 2026-12-28); final CI on the exact integrated head; explicit separate owner approval for the production release runbook.

## 7. Exact safe RC integration after owner approval

Do **not** merge into `main` or deploy publicly in Mission 21. The candidate is a linear descendant of the Mission 18 RC, so integration is a fast-forward (no merge commit) once the owner signs off on §6 and the final branch head CI is green:

```bash
git fetch origin
git checkout work/mission18-release-ready-2026-12-20
test "$(git rev-parse HEAD)" = fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d   # if it moved, re-audit the delta and stop
test "$(git rev-parse origin/work/mission21-final-protected-preview)" = <approved-final-SHA>   # record the approved head SHA
git merge --ff-only origin/work/mission21-final-protected-preview
git merge-base --is-ancestor af4df23f35872c214fad03309ae91b9d1f840821 HEAD   # Mission 19 present
# Post-integration verification on the integrated head:
npm ci
npm test                                   # expect 1,190 pass, 0 fail, 5 skipped
npm run build
npm run test:evaluation && npm run test:evaluation:kit && npm run check:research
node verification/public-route-matrix.mjs
node verification/account-dialog-focus.mjs
npm run test:auth-browser                  # under firebase emulators:exec
# Only after those pass on the exact integrated head:
git push origin work/mission18-release-ready-2026-12-20
```

- Pushing the RC branch updates **PR #187** (still draft, base `main`). Do not mark ready or merge until the owner approval is recorded and CI is green on that exact head.
- Merging PR #187 to `main` auto-deploys Vercel production. Follow `docs/mission18/FINAL-RELEASE-RUNBOOK.md` backend-first (explicit Render `bursyar-api` deploy of the released SHA, `/health` SHA, capabilities, hosted security smoke with synthetic identities) only after explicit separate owner approval. **Never roll back to `07a3c59`** (it removed email verification); the safe rollback anchor is `c0b52e9`.
- After integration, keep `bursyar-release-review` compatible (same tree; no backend change required for this candidate) and do not weaken deployment protection, Firebase providers, email verification, pilot authorization or Phase C/V4 gates.

## 8. PR / access record

- Branch `work/mission21-final-protected-preview` pushed to `origin` at code commit `6a90455...`, documentation commit `64062df...`, and this docs-only record commit.
- **Draft PR [#188](https://github.com/AfghanistanianHub/BursYar/pull/188)** created successfully against `work/mission18-release-ready-2026-12-20` (not `main`), open and `draft: true`, `merged: false`. Fallback compare URL: `https://github.com/AfghanistanianHub/BursYar/compare/work/mission18-release-ready-2026-12-20...work/mission21-final-protected-preview?expand=1`. PR #187 is untouched.

## 9. Evidence index

- [DEFECT-CLOSURE.md](DEFECT-CLOSURE.md) — M20-01..M20-06 closure details, copy table, state matrix
- [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md) — commands, exit codes, skips, CI, responsive coverage, unavailable checks
- [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) — preview URL, deployment/frontend SHA, review backend health SHA/capabilities, protection
- [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) — owner checklist, exact FA/PS strings, VoiceOver/NVDA procedure, signed-in pilot smoke, AI consent evidence
- `evidence/screenshots/` — 67 PNGs: home matrix (9 widths × 3 locales), filters, check, prepare, zoom200, AI consent states, Mission 18/19 before-after
- `evidence/raw/` — probe JSON, matrix report, raw summaries, M17 regression outputs, command exit codes
- `evidence/scripts/mission20-probe-reused.mjs` — verbatim copy of the reused Mission 20 independent probe
