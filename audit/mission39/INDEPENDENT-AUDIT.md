# Mission 39: independent security, OCR accuracy and integration audit

Audit date: 25 December 2026. Product code was not changed. All documents used are made up.

## Decision for protected staging integration

| Candidate | Decision |
| --- | --- |
| **PR #197 + PR #198 combined** (`4bfdd76` + `ae8b848` + `e8376a0`) | **NO-GO** as it stands |
| PR #198 alone (Mission 38, `e8376a0`) | **NO-GO** until D-01 to D-04 are fixed and its CI is green |
| PR #197 alone (Mission 37, `ae8b848`) | **CONDITIONAL GO** (conditions in `STAGING-INTEGRATION-HANDOFF.md`) |

There is no P0 finding. No false eligibility result was produced without a student's explicit acceptance, and no document bytes left the browser. PR #198 is blocked by four reproducible P1 defects:

1. **D-01** Its own CI is red. Unreadable scans now yield noise characters, so the student is no longer offered manual typing, and what they type is recorded as read from the document.
2. **D-02** Reprocessing a photo adds a second copy of the text. In the test this made the document conflict with itself, and every claim was withheld.
3. **D-03** Long scans regress. A 50-page scan on a slow device lost everything after five minutes, where the current version finished in under two. A 19-page scan crashed the tab at a memory limit the current version survives.
4. **D-04** The new language models make the English download 3.7 times larger with no accuracy gain in the isolated comparison. Photo reading fails on 1 and 1.5 Mbit/s links where the current version works.

## Scope and state

| Item | Value (read from GitHub at the start and again before writing) |
| --- | --- |
| PR #197 | open draft, `ae8b848137dc3f437a53a722167bbd171b4e9adf`; all 7 GitHub Actions jobs green on both runs |
| PR #198 | open draft, `e8376a0255131302498feb315bc6dc51ffeae74f`; **`browser` job failed on both runs** (51676631983, 51676638083), 6 other jobs green |
| Target | `work/mission34-public-beta-readiness` at `4bfdd761c0202d7e303b0feface4032357cce73b` |
| Other checks | Vercel preview green; the Amplify preview check was still in progress on both |
| Combined candidate | local merge only, never pushed; tree `6b2094bb391feedeff280149af1ba5a691ef3c90` |

"Baseline" means the integration target. Severity: **P0** stop everything; **P1** fix before integration; **P2** fix before beta students use it; **P3** improvement or documented limit.

## Answers to the ten questions

| # | Asked | Result |
| --- | --- | --- |
| 1 | Trusted proxy, limits, origin isolation, spoofing | Spoofing resistance holds: 20,000 forged prefixes changed nothing. Per-address limiting is off by default, and the application does not enforce origin isolation (D-13, D-14). |
| 2 | OCR benchmarks | Direction reproduced, no relaxed scoring found. The headline is inflated by one built fixture. On 24 unseen pages the character error rate went from 6.0% to 5.8%, and fields read correctly from 140 to 151 of 174. |
| 3 | Wrong numbers and eligibility | No result changes before explicit acceptance. High mode read GPA 3.93 as 3.83 on a legible page and marked the page "ok" (D-06). |
| 4 | Parser | Fabricated nothing. It ignores qualifiers such as "minimum required" and next-line negation (D-05). |
| 5 | Memory, speed, slow networks, 19/50 pages | About three times slower with 40 to 60% more peak memory on 19 and 50 pages; D-03 and D-04. |
| 6 | Cancel, release, recovery, partial results | Cancel and release work. A timeout or crash loses all finished pages. Reprocessing cannot be cancelled (D-09). |
| 7 | File security, dependencies, CSP, external providers | Pass, with one image memory issue that predates the PR (D-16). No off-origin request in any run. |
| 8 | EN/FA/PS, RTL, previews, edits, confidence, reprocess | Layout, direction and previews pass at 1280, 360 and 320 px. Focus loss, accessible names and reprocess defects are D-02, D-08, D-10 and D-15. |
| 9 | Compatibility | Both merge orders are clean and give the same tree. `package.json` changes only add scripts; the lock file is unchanged. |
| 10 | Full regression | Unit suite: 1,363 tests, 1,358 passed, 0 failed, 5 skipped. Of 42 further runs, 41 passed (one of them on a second run, alone); Mission 25 PDF fails. |

## Regression on the combined candidate

`npm test` includes the research freshness check. Every script step of the `verify`, `emulator` and `browser` CI jobs was then run, including the eleven steps CI never reached for PR #198 because it stopped at Mission 25. The Mission 37 (21/21) and Mission 38 (18/18) suites and the Mission 38 browser test were added.

- **Fails:** `test:mission25-pdf`, 5 checks here and 6 on GitHub. The baseline passes the same suite here, so the PR causes it.
- **Failed once, not counted as a defect:** `test:mission24-browser` timed out waiting for a progress message while other suites were running. The baseline failed the same way under load. The combined candidate passed when run alone, and CI is green on that step.
- **Not run here:** the macOS helper, Presidio, Docling and Trafilatura jobs. Their GitHub results are green on each PR separately, not on the combined tree.

Evidence: `evidence/regression/`.

## What this audit does not show

- **The owner's original 19-page PDF was not available and was not reprocessed.** The 19-page results use made-up scans.
- No real phone, iPhone or Safari was used. Slow devices were simulated by limiting Chromium's processor and memory.
- The local browser was Chromium build 1243; GitHub uses 1255. Exact OCR characters differ slightly, which is why Mission 25 fails 5 checks here and 6 there.
- Hosted services were not probed, so the real proxy chain remains unmeasured.
- Dari and Pashto wording was checked for layout and presence, not by a fluent reviewer.

## Changes made

None to product code, GitHub settings, production, `main`, Firebase or hosting. These reports, the evidence and the audit scripts are the only additions.
