# Mission 32 — PR Reconciliation

Date: 2026-12-23 (UTC)
Repository: `AfghanistanianHub/BursYar`
Candidate branch: `work/mission32-final-release-candidate`
Integration base: `work/mission31-localization-integration` at `9e85380f027d2b862bfc622f6564771c23a45700`
Implementation commits: `6148818cc448a50ef5e72517227d6cb0952d57bd` (localization closure, generator, tests), `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target)
Consolidated draft PR: **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194 (open, draft, base `mission24/functional-remediation`, created 2026-12-23; head at creation `757c935c09bd469c11840a4ca0e9f1cc6b669a49`; docs-only delivery commit follows, application tree stays `d0fcdb6`)

All references below were fetched from GitHub and resolved in Git on 2026-12-23 before any change. No SHA was taken from the mission brief without checking it.

## 1. Baselines verified directly from GitHub

| PR / ref | Branch | Verified head SHA | Base | State | Relation to candidate |
| --- | --- | --- | --- | --- | --- |
| #190 | `mission24/functional-remediation` | `691bc002e412ad19a5eba8ce337f627cccdd4911` | `security/mission22-hosted-auth-remediation` (`c4eced64252a003a3484b71758d015b28d2d4562`) | Open, draft, unmerged | Ancestor of the candidate (the release-candidate branch itself; carries Mission 24 and Mission 25). |
| #191 | `security/mission26-review-pilot-isolation` | `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` | `mission24/functional-remediation` (`691bc002…`) | Open, draft, unmerged | One commit; already an ancestor of #192, #193 and the candidate. **Included; superseded by the consolidated draft.** |
| #192 | `work/mission27-hosted-functional-fixes` | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` | `mission24/functional-remediation` (`691bc002…`) | Open, draft, unmerged | Seven commits (including `72d32c6`); already an ancestor of #193 and the candidate. **Included; superseded by the consolidated draft.** |
| #193 | `work/mission31-localization-integration` | `9e85380f027d2b862bfc622f6564771c23a45700` | `work/mission27-hosted-functional-fixes` (`29aa3d2…`) | Open, draft, unmerged | Twenty-four commits on top of Mission 27; it is the direct integration base of the candidate. **Included; superseded by the consolidated draft.** |
| — | `audit/mission26-hosted-acceptance` | `9e831f03c937c578bb612c9c826aa3dd368a393d` | `mission24/functional-remediation` (`691bc002…`) | Audit branch, not a PR | **Not merged.** Read-only acceptance evidence (`docs/mission26/`). Its nine defects were remediated in Mission 27/Mission 31. |
| — | Mission 25 commit | `691bc002e412ad19a5eba8ce337f627cccdd4911` (same as #190 head) | — | — | Included through #190; the brief's Mission 25 commit matches the PR #190 head exactly. |
| — | Mission 27 commit | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` (same as #192 head) | — | — | Included through #192. |
| — | Mission 31 reported HEAD | `9e85380f027d2b862bfc622f6564771c23a45700` (same as #193 head) | — | — | Included; the brief's verified source commit `5d66ec6` is an ancestor of `9e85380` and is part of the same branch history. |

GitHub check on 2026-12-23 confirmed PRs #190, #191, #192 and #193 are all open drafts and unmerged. No baseline SHA had moved from the mission brief.

## 2. Ancestry checks

Commands run on the fetched remote-tracking refs:

```text
git merge-base --is-ancestor origin/security/mission26-review-pilot-isolation origin/work/mission27-hosted-functional-fixes   -> YES
git merge-base --is-ancestor origin/work/mission27-hosted-functional-fixes origin/work/mission31-localization-integration  -> YES
git merge-base --is-ancestor origin/mission24/functional-remediation origin/work/mission27-hosted-functional-fixes          -> YES
git merge-base --is-ancestor origin/mission24/functional-remediation origin/work/mission31-localization-integration         -> YES
git merge-base --is-ancestor origin/work/mission21-final-protected-preview origin/mission24/functional-remediation          -> YES
git merge-base --is-ancestor origin/work/mission18-release-ready-2026-12-20 origin/mission24/functional-remediation         -> YES
git merge-base --is-ancestor origin/audit/mission26-hosted-acceptance origin/mission24/functional-remediation                -> NO
git merge-base --is-ancestor 69a2bac4a90d1b98b72ff401080be7ac291b3a9a HEAD   (Mission 16)                                -> YES
git merge-base --is-ancestor af4df23f35872c214fad03309ae91b9d1f840821 HEAD   (Mission 19)                                -> YES
git merge-base --is-ancestor 3ab48cf1f4e1f3b47d33d4775d9a5fb2cc8fa8ea HEAD   (Mission 21)                                -> YES
git merge-base --is-ancestor fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d HEAD   (Mission 18 RC)                             -> YES
git merge-base --is-ancestor c4eced64252a003a3484b71758d015b28d2d4562 HEAD   (Mission 22 security base)                  -> YES
```

The Mission 26 audit branch shares `691bc002…` as its merge-base with the candidate but is not an ancestor. It contains acceptance reports and evidence only; nothing from it was merged. Mission 16, Mission 19, Mission 21, Mission 18 RC and the Mission 22 security base are all linear ancestors of the candidate, so the approved visual baseline and the authentication security protections are preserved without re-applying or rewriting them.

Additional tree checks:

- `git diff 72d32c6..HEAD -- engine/` is empty: the candidate backend/engine tree equals the review-pilot isolation commit deployed as the review backend in Mission 26.
- `git diff 691bc002..HEAD -- engine/` contains only the PR #191 files (`engine/auth.js`, `engine/http.js`, `engine/pilot-enrollment.js`, `engine/server.js`); Mission 27/31/32 did not change `engine/`.
- `git diff 29aa3d2..9e85380 -- src/` touches 17 client-side files only (Mission 31 copy, numerals, date and hero aria-label); no server, schema, rule, hosting or configuration file changed.
- Mission 32 (`9e85380..d0fcdb6`) changes the translation registry (`docs/TRANSLATION-REVIEW.json`), `docs/mission31/` generated review artifacts, `scripts/mission31-localization-audit.mjs`, the new `tests/mission32-release-candidate.test.js`, and two lines in `src/student-dashboard.js` (`heading.tabIndex = -1` plus a comment on the erasure confirmation heading). No other application source, engine, schema, rule or configuration changed.

## 3. Integration history

The candidate branch was cut directly from `9e85380` with no rebase, squash or cherry-pick. The full linear history from the Mission 24/25 branch is:

| Range | Commits | Content |
| --- | ---: | --- |
| `c4eced64..691bc002` | 8 | Mission 24/25 integration branch (`mission24/functional-remediation`, PR #190) |
| `691bc002..72d32c6` | 1 | PR #191 review-only pilot isolation |
| `72d32c6..29aa3d2` | 6 | Mission 27 remediation, hardening, erasure confirmation and docs (PR #192) |
| `29aa3d2..9e85380` | 24 | Mission 31 localization, numerals, RTL and accessibility integration (PR #193) |
| `9e85380..6148818` | 1 | Mission 32 localization closure (register `homeCopy.instrument.paperAria`; 317 pending rows) |
| `6148818..d0fcdb6` | 1 | Mission 32 focus fix: erasure confirmation heading becomes programmatically focusable (`tabIndex = -1`), fixing the failing `test:mission31-browser` focus-order check in EN/FA/PS |
| `d0fcdb6..32ac1b7` | 1 | Mission 32 handoff documents and evidence under `docs/mission32/` (ten deliverables, raw logs, reports, 16 screenshots) |
| `32ac1b7..757c935` | 1 | Mission 32 accuracy pass: dashboard-visual re-run, evidence index, corrected counts and pending-state wording |
| after `757c935` | docs | Mission 32 delivery docs update: PR #194, CI run/job IDs (push `51256413131`, pull_request `51256460838`, reconcile `51256413153`), preview URL/deployment SHA; application source still `d0fcdb6` |

No historical commit was duplicated. No older or superseded pull request was merged.

## 4. Pull-request handling

| PR | Handling in Mission 32 |
| --- | --- |
| #190 | Base branch of the consolidated draft PR; its commits are preserved. Not merged again. Its open draft remains as historical review record; the owner may close it when the consolidated PR replaces its review surface. |
| #191 | Its single commit is already in the candidate. Superseded by the consolidated draft PR; do not merge separately. |
| #192 | All seven commits are already in the candidate. Superseded by the consolidated draft PR; do not merge separately. |
| #193 | All twenty-four commits are already in the candidate. Superseded by the consolidated draft PR; do not merge separately. |
| **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194 | Open **draft**, created 2026-12-23 against `mission24/functional-remediation` (the release-candidate branch named in the Mission 27 handoff). Head at creation `757c935c09bd469c11840a4ca0e9f1cc6b669a49`; a docs-only delivery commit updates these docs/evidence afterwards. It contains #190's branch plus #191, #192, #193 and the Mission 32 closure; keep draft, do not merge to `main`, do not publish. |

The consolidated draft PR is #194 at https://github.com/AfghanistanianHub/BursYar/pull/194; its live head SHA and final docs-only CI run IDs are reported on the PR page and in the final handoff message. No existing PR (#190, #191, #192, #193) was closed, edited, merged or force-pushed by Mission 32.

## 5. Mission 26 / 29 reconciliation references

- Mission 26 six reports read from `origin/audit/mission26-hosted-acceptance` at `9e831f03…`: `DEFECT-REGISTER.md`, `HOSTED-ACCEPTANCE.md`, `PDF-VERIFICATION.md`, `AUTHENTICATION-RESULTS.md`, `PERSISTENCE-PROOF.md`, `STUDENT-JOURNEY.md`. Defect mapping and closure status are in `docs/mission27/DEFECT-CLOSURE.md` and `docs/mission27/DATA-INTEGRITY-REPORT.md`.
- Mission 29 audit was supplied as an attachment to Mission 31; its accepted patches and reconstruction are recorded in `docs/mission29/MISSION29-PATCH-MANIFEST.json` and `docs/mission31/MISSION29-RECONCILIATION.md`. Mission 32 did not repeat or alter that reconciliation; it preserves the accepted fixes and the owner's Persian/Pashto terminology rule.
- Mission 31 generated deliverables were regenerated in Mission 32 only to add the 317th registry row; the generator still verifies 12/12 recorded patches and 30 newly registered rows verbatim against source.
