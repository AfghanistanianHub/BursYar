# Staging decision

> **Replaced on 2026-12-26** by [STAGING-CLEARANCE.md](STAGING-CLEARANCE.md): NO-GO for the consolidated candidate `3b34a6a`.

> **Update:** the fixes in [FIXES.md](FIXES.md) change the tree. A staging commit that includes them will not match the tree in condition 1 and needs its own CI run and review.

## CONDITIONAL GO for protected staging integration

The combined code passed locally, but nobody can integrate it yet: it is not on GitHub and has no CI run. This decision becomes a GO only when every condition below is met.

| # | Condition | Who | State |
| --- | --- | --- | --- |
| 1 | Create one commit from `ae8b848` and `cfc9098`. Its tree must be `807e05f6c3431ea3516f94ab81283e17ad847d48`; any extra files must be reviewed | Developer, with owner approval | Open |
| 2 | Every GitHub Actions job is green on **that exact commit** | Developer | Open |
| 3 | Staging uses its own Firebase project and review storage, not production | Operator | Open |
| 4 | Enrollment stays closed and the client-address mode stays off | Operator | Default in code; hosted settings not checked |
| 5 | Invented documents only. Real ones need M42-01 and M42-04 fixed, and the legal gates closed | Owner | Open |
| 6 | The owner approves the deployment in writing | Owner | Open |

Fix **M42-02 before phone testing**. Otherwise some phone photos may be refused and the test will not show how well reading works.

If fixes are added, the tree changes. Rerun CI and the affected probes on the new commit.

**About the prepared phone staging (`aca014f`):** it has green CI but lacks #197. Either rebuild it on the combined commit, or decide in writing to test without #197.

## NO-GO for public release

This is the blocker register `docs/mission34/PUBLIC-BETA-RELEASE-BLOCKERS.md`, compared with the code. No gate was marked complete.

| ID | Checked | State |
| --- | --- | --- |
| M30-PUB-02 legal text | `engine/legal-status.js`: `approved: false` | **Open** |
| B34-01 backup | A manual backup script exists (`scripts/storage-backup.mjs`); no evidence of a hosted backup | **Open** |
| B34-02 sleeping server | `render.yaml`: `plan: free` | **Open** |
| B34-03 alerts and a named person | No evidence | **Open** |
| B34-04 client address source | Mode off, no hosted measurement | **Open** |
| B34-05 hosted load test | Only a local capacity test | **Open** |
| B34-06 scholarship upkeep | No person named | **Open** |
| M26-B01 preview checked by a person | No evidence | **Open** |
| M26-B02 real Google sign-in | Simulated only | **Open** |
| M28-D01 real emails | Emulator only | **Open** |
| M26-B03 translation review | 80 newer rows still pending; Mission 38 to 40 added more text | **Open** |
| M26-B04 screen reader | Automated checks only | **Open** |
| Mission 28 cleanup | Hosted settings not visible here | **Open** |
| Independent verification and launch approval | This audit does not approve a launch | **Open** |

"Closed in code" entries: M30-PUB-01 (verified accounts, closed by default) and the limits in M30-PUB-04 and SEC-01 hold up in tests. M30-PUB-03 passes the freshness check today. M30-OBS-02 was not retested.

**The register is out of date.** Add:

- M42-01 to M42-07, and D-13 to D-20
- A long scan on a real older Android phone and on a real iPhone
- The owner's 19-page PDF
- Fluent review of the Mission 38 to 40 messages
- No branch protection on `main`
