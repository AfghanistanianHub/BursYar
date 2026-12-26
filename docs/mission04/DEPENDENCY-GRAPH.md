# Mission 04 — Integration dependency graph

Verified from the GitHub API and fetched refs on 2026-12-26. `refs/m04/*` local refs preserve the audited heads. PR #203 advanced from `d1591a8` to `4e03bf3` while the independent audit ran; the newer head was fetched and merged separately (`fcf456a`). Any further upstream motion requires re-audit.

## Graph

```
main c0b52e9 (remote main, untouched)
├── work/mission32-final-release-candidate 2155bf5 (PR #194 draft, older stack)
│   └── work/mission34-public-beta-readiness 4bfdd76 (PR #195 draft; verified Mission 34 baseline)
│       ├── PR #197  ae8b848  Mission 37 trusted proxy hardening
│       ├── PR #198  cfc9098  Mission 38–40 OCR/document intelligence
│       │   ├── PR #200 dd23f99 → merge a3b2179 (merged into #198)
│       │   └── PR #202 3288653 → merge cfc9098 (merged into #198)
│       └── PR #203  4e03bf3  Mission 41 D-13..D-21 closure (head advanced during audit)
│           ├── merge 3cb22dd of PR #197
│           ├── merge f3a81e0 of PR #198
│           ├── implementation 3a4966d + docs d1591a8
│           └── fix c93ebee (single-photo original-page access) + docs 4e03bf3
└── PR #199  1e91743  Admin Studio (base main)
    └── PR #201  e619041  Research Studio (base #199; includes Mission 03)

Mission 04 candidate work/mission04-integration-candidate (base main c0b52e9):
  main c0b52e9
  └─ 524347c merge mission34 4bfdd76
      ├─ ffcc261 merge #197 ae8b848
      ├─ f1d3b3b merge #198 cfc9098
      ├─ 3c9455a merge #199 1e91743
      ├─ 3f1ddba merge #201 e619041
      ├─ 1718879 scoped dependency overrides
      ├─ f96a70b architecture + session policy + owner-domain staging gate
      ├─ f127963 browser/startup test stabilization
      ├─ e346971 merge #203 d1591a8  (clean; adds 3a4966d + d1591a8)
      ├─ 6c5c133 cooldown timer test stabilization
      ├─ dea33d9 Mission 04 deliverables docs/mission04 (release:check pass)
      ├─ fcf456a merge #203 4e03bf3 (clean; adds c93ebee single-photo fix + 4e03bf3 docs)
      └─ audit remediation (session/staging dedup, tests, independent audit docs; see PR #204 head)
```

## Overlap matrix (files changed in each PR against its own base)

| Area | #197 | #198 (+#200/#202) | #199 | #201 | #203 | Integration handling |
| --- | --- | --- | --- | --- | --- | --- |
| `package.json` / lockfile | scripts + `proxy:measure` | OCR/benchmark scripts/assets | Studio scripts | Studio/R&D scripts, parse5 8.1.1, entities 9.0.0 | adds `test:mission41-browser`/proxy script on #197/#198 line | Union resolved twice (#199, #201); lockfile regenerated; scoped overrides added; #203 auto-merged |
| Firebase auth/authorization | proxy trust/limits only | none in auth | Studio gate/role/MFA/accounts | research capability policy | none in Admin/Research | Mission 34 `engine/auth.js` preserved; Studio session centralised in `admin/session-policy.js`; research policy preserved |
| API routes/middleware | `engine/http.js`, request limits, diagnostic | docs/OCR server changes | admin HTTP local-only | research API inside Studio server | ingress/auth checks + limits in `engine/http.js`/limits | Both sides preserved; #203 security changes integrated after tests |
| Scholarship catalogue/publication | none | document extraction | Admin Studio store/legacy closure | Research publication pipeline and catalog contract | parser uncertainty only | Research publication contracts preserved; legacy `scholarship` kind remains closed; Mission 34 catalog helpers retained |
| OCR/document processing | none | Mission 38–40 extraction, OCR, scan recovery | none | none | D-15/D-16/D-21 image/parser/UI fixes | #203 applied on top of #198; all Mission 38–41 suites rerun |
| Admin/Research UI/styles | none | public `src/style.css`, documents UI | admin web UI | research UI split + views | review tabs/dialog CSS | Research UI split preserved; public CSS merged cleanly; Admin/Research diff unchanged after #203 merge |
| Security/deploy config | proxy env/docs | WebKit CI job | none | storage deny-all rules, staging manifest check | CSP `vercel.json`, release-check | Vercel CSP now same-origin + Firebase token hosts; staging manifest origin moved to owner domain |
| Docs/evidence | mission37 docs | mission38–40 docs/benchmark | Studio docs | mission03 docs/staging docs | mission41 docs/benchmark/localization | All retained; Mission 04 docs added |

## Integration base and ordering rationale

1. `4bfdd76` is the verified common base of #197, #198 and #203 and is 175 commits ahead of `main` `c0b52e9` in the Mission 34 readiness line. Using it as the first merge preserves `main` ancestry without promoting `main`.
2. #199 is based on `main`; #201 is stacked on #199. Both were merged after the Mission 34 line so the audit-fixed `parse5` dependency and Mission 34 tests are present. The historical #199 CI `verify` failure was the `npm audit --omit=dev` parse5 advisory; the resolved candidate has `parse5 8.1.1` and audit 0.
3. #203's own branch already merges #197/#198. Because this candidate merged those same commits independently, the merge base with #203 is `cfc9098`; merging #203 added only its implementation/docs commits, not a duplicate copy of #197/#198.
4. Original PRs remain open drafts. No branch was pushed to except the new integration branch.

## Exact remote reference table

| Ref | Full commit |
| --- | --- |
| remote `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` |
| Mission 34 baseline (`refs/m04/mission34`, #195 head) | `4bfdd761c0202d7e303b0feface4032357cce73b` |
| PR #197 | `ae8b848137dc3f437a53a722167bbd171b4e9adf` |
| PR #198 | `cfc90982e7e46ff92872bc9a3eab9c52853b9591` |
| PR #199 | `1e917436cedb3a2074a605f1a630eda640e90e1c` |
| PR #201 | `e619041178316c10a5cfbfd48def7fae164cb98c` |
| PR #203 (initial audit snapshot) | `d1591a8742eacc6431ff86d61bf35f6caa21ac86` |
| PR #203 (current head, independently re-verified and integrated) | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` |
| Candidate verification head before docs | `6c5c1335c207e7729732d5c45c55631d105ba695` |
| Candidate docs commit (`release:check` pass) | `dea33d919dfe7cdcf97da9d6121a2d27be491401` |
| PR #203 current-head merge | merge commit `fcf456a` (see PR #204 head) |
| Candidate final head | PR #204 head after audit-remediation commit (recorded in final hand-off) |

## Expected diff shape of the new draft PR (against `main`)

The draft integration PR carries the Mission 34 readiness line, #197, #198, #203, #199 and #201 plus Mission 04 changes. It is intentionally a single integrated review candidate, not a merge authorization. Original stacked PRs remain available for separate owner decisions.
