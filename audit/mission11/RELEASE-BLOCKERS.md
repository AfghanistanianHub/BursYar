# Release Blockers — status 2026-12-19

Each gate is marked with the kind of evidence behind it: **CI** = GitHub check-runs; **Local** = re-run by this audit; **Hosted** = read from the live platform; **Human** = a named person's review.

## Gates

| # | Gate | CI | Local | Hosted | Human | Status |
|---|---|---|---|---|---|---|
| 1 | Hosted authentication and account persistence | emulator job green on RC/#178/#181 | auth and persistence unit tests pass on #181 | **Not exercised.** Live backend is `07a3c59`. No sign-in or persistence test against production. | none | ⛔ blocker |
| 2 | Mandatory email verification | RC/#178/#181 green; **main red** | RC gate present (`email_not_verified`) | **Missing in production** (Render and Vercel both on `07a3c59`) | — | ⛔ **P0** |
| 3 | Hosted backend commit parity | — | `release-check` passes with `backend:null` | Backend = frontend = `07a3c59` (in parity with each other, but neither is the RC) | — | ⛔ blocker for publishing the RC |
| 4 | Scanner and provider readiness | presidio/docling/trafilatura integration jobs green | 5 optional integrations skipped locally | Not verified. `/api/privacy/scanner` is an authenticated self-test; it was not called. Live env vars not inspected (secret-bearing). | — | ⛔ unverified |
| 5 | Mission 08 UI integration | browser job green (layout, RTL, keyboard) | — | — | — | ⚠ No current Mission 08 delivery branch exists. The only artefact is `docs/archive/MISSION-08-VISUAL-AUDIT.md` (2026-11-02, P1 dispositions). Each disposition is unconfirmed in the RC; needs a visual re-check. |
| 6 | Native-speaker review of Dari and Pashto | key-parity checks green | — | — | **none**: `TRANSLATION-REVIEW.json` is `PENDING_HUMAN_REVIEW`, `reviewers: []`, 254 strings (RC/#181), 261 (#178); file deleted on `main`. The fa/ps "met" status still says "*sample* conditions are met" (`src/eligibility-demo.js`). | ⛔ blocker |
| 7 | Real screen-reader accessibility | automated axe/Playwright in browser job | — | — | **none**: no NVDA/JAWS/VoiceOver/TalkBack session recorded in any doc | ⛔ blocker |
| 8 | Research freshness | — | `check-research` passes on #181 as of 2026-12-19 | — | provenance windows are automated only | ✅ for now (re-run on release day) |

## Findings by priority

### P0
- **P0-1 Production runs without email verification** (Render `bursyar-api` and Vercel production both on `07a3c59`; `main` unprotected; `main` CI red). Remediation: `FINAL-INDEPENDENT-AUDIT.md` §3.4 — redeploy `89c9748`, verify, repair `main` by PR, protect `main`, audit claim holders. **Owner authorization required; nothing was changed.**

### P1 (block publishing; do not block integrating #178/#181 into the RC)
- **P1-1** IND-01/02/03: degree accepted without a credential cross-check → false met, reachable through "My eligibility". Open on every branch.
- **P1-2** IND-04: the stored `testExpiry` is ignored → false met, reachable. Open on every branch.
- **P1-3** No native-speaker Dari/Pashto review; "sample conditions" mistranslation live.
- **P1-4** No real screen-reader test.
- **P1-5** No hosted smoke, parity or persistence evidence for the RC deployment.
- **P1-6** Owner decisions on RULE-02..13 missing (`OWNER-POLICY-APPROVAL.md`).

### P2
- **P2-1** FIN-01: no-timezone validity boundary decided by UTC (INT-09-TZ residual; RULE-05 default not followed). Latent.
- **P2-2** FIN-02..05: work_experience calendar, double-count, self-declared not_met, month-floor defects. Latent. RULE-09 unapproved.
- **P2-3** A-1: `Math.max` threshold combination introduced inside a merge commit; needs acknowledgement.
- **P2-4** V4 reference evaluator (test-only): IND-10..20 and the RULE-10 flag default `true`. It must not be ported as is.
- **P2-5** Auth provider deny-list → allowlist; require `email_verified` for every email-bearing provider.
- **P2-6** IND-08 stricter unselected line; IND-09 unbound receipts (fail closed).

### P3
- **P3-1** Unsalted upload fingerprint in sessionStorage (#178).
- **P3-2** Local toolchain is Node 22; CI and `engines` use Node 24.

## Conditions attached to the decisions

**A. #181 → RC: CONDITIONAL GO** once all of the following hold:
1. Keep `work_experience` and `validityWindow` unreachable from any compiler grammar, catalog entry or profile write path until RULE-05/RULE-09 are decided **and** FIN-01..05 pass. Add a test asserting that no catalog or compiler rule emits either.
2. Acknowledge A-1 in the PR (or move the `Math.max` change into its own reviewed commit).
3. State in the PR that `tests/helpers/v4-reference-evaluator.js` is non-authoritative (POLICY-GUARD and IND-10..20 fail) and set the RULE-10 flag default to `false`, or record the owner's approval.
4. Wait for the Amplify check on `4eaa277` to finish.

**B. #178 → RC: GO.** P2-5 and P3-1 are follow-ups. Merge order with #181: either order works (no overlapping files except `docs/TRANSLATION-REVIEW.json`). Re-run CI on the combined RC.

**C. RC → production: NO-GO** until P0-1 and P1-1..P1-6 are closed. CONDITIONAL GO becomes possible when:
- P0-1 is closed;
- P1-1 and P1-2 are fixed (IND-01..04 pass);
- named fa and ps reviewers have signed at least the eligibility, auth, documents and saved-scholarship strings;
- one recorded screen-reader pass (NVDA + Firefox on Windows, TalkBack on Android) covers sign-in → document → eligibility in fa and ps;
- the live smoke shows the frontend and backend SHAs equal to the RC.
