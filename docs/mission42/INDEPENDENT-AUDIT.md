# Mission 42: independent audit of the integrated release candidate

Date: 2026-12-26. Scope: the student app only. Admin Studio and Research Studio were not audited.
Audited commit: `4e03bf39876e2b00b8dbac585ce033dedb3f953a` (draft PR #203, branch `work/mission41-final-closure`).
No product code, hosted setting, DNS record or account was changed.

## Decisions

| Question | Decision | Why |
| --- | --- | --- |
| Technical integration | **CONDITIONAL GO** | No P0 or P1 defect. Every local suite and both CI runs pass. The condition: moving the code into PR #203's base branch republishes `staging.borsiyeh.com` by itself (M42-05), so it must wait for the Mission 43 approval. |
| Protected staging | **CONDITIONAL GO** | Safe for synthetic data under the conditions in [STAGING-CLEARANCE.md](STAGING-CLEARANCE.md). Main catch: staging sign-in uses the production Firebase project (M42-04). |
| Public beta | **NO-GO** | Owner, infrastructure and human checks are open, plus one usability defect for Dari and Pashto users (M42-01). See [PUBLIC-RELEASE-BLOCKERS.md](PUBLIC-RELEASE-BLOCKERS.md). |

A GO here is advice. It does not authorize a merge, a deployment or a release.

## What was verified

- **Commit and history.** The branch head equals the expected SHA. `4bfdd76` (PR #195), `ae8b848` (PR #197) and `cfc9098` (PR #198 with Mission 40) are ancestors. 17 commits and 115 files differ from the base. No Admin or Research Studio file is in the difference.
- **PR.** Open, draft, not merged, base `work/mission34-public-beta-readiness`. Its description is out of date: it names `d1591a8` and 1,404 tests. The candidate has 1,405.
- **CI.** Push run [51874088059](https://github.com/AfghanistanianHub/BursYar/actions/runs/51874088059) and PR run [51874092747](https://github.com/AfghanistanianHub/BursYar/actions/runs/51874092747) both succeeded on this exact SHA, 8 jobs each. The only unfinished check is the outside Amplify preview, so GitHub reports the PR as "unstable".
- **Mission 39 fixes.** D-14, D-17, D-18, D-19, D-20 and D-21 hold under new attacks. D-15 and D-16 are only partly fixed. D-13 is a decision to stay off, not a fix. Details: [DEFECT-REGISTER.md](DEFECT-REGISTER.md).
- **Test quality.** 14 deliberate breakages were made in a scratch copy. The unit tests caught 12 (M42-11).

## The findings that matter most

1. **M42-01 (P2).** With the Dari or Pashto interface, the reader defaults to that language. An English certificate then gives no text, or gibberish from a photo, and the message never says to change the reading language. This is the most likely document for these students.
2. **M42-02 (P2, not reachable today).** Once a student accepts an uncertain reading, the scholarship result says "met" or "not met" with no warning. No rule in the three scholarships open today uses these values. Fix it before a GPA, degree or language rule goes live.
3. **M42-04 and M42-05 (P2, operations).** Staging shares production sign-in, and its web page is published by a branch push.

## Shortest safe path

1. Owner decides who uses `staging.borsiyeh.com` first: this candidate (Mission 43) or the separate phone-testing design.
2. Owner approves Mission 43 and confirms the four settings in [MISSION43-HANDOFF.md](MISSION43-HANDOFF.md).
3. Run Mission 43 with synthetic accounts and synthetic documents.
4. Freebuff fixes M42-01, M42-02 and the small items in one follow-up change. It needs a fresh check of the changed parts, not a new full audit.
5. In parallel: legal text, paid plans and backups, fluent Dari and Pashto review, real phones and a screen reader.

## Deliverables

[Defects](DEFECT-REGISTER.md), [security](SECURITY-AND-DATA-INTEGRITY.md), [scanning accuracy](OCR-AND-ACADEMIC-ACCURACY.md), [test results](VERIFICATION-RESULTS.md), [staging clearance](STAGING-CLEARANCE.md), [Mission 43 handoff](MISSION43-HANDOFF.md), [public release blockers](PUBLIC-RELEASE-BLOCKERS.md), `scripts/` and `evidence/`.

## Limits of this audit

Everything ran in one Linux container with Chromium 159 and invented documents. WebKit ran only in CI, on desktop Linux. No real phone, no real screen reader, no fluent Dari or Pashto reader, no live Google sign-in, no live email and no owner document was used. Hosted pages were not opened. Hosting facts come from read-only Vercel and Render lookups on 2026-12-26. PR #204, which adds the two studios on top of this commit, is not covered.
