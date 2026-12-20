# Mission 17 — Final Independent Release Audit

- **Date:** 2026-12-20
- **Repository:** `AfghanistanianHub/BursYar`
- **Reviewer:** Claude (independent; AI-assisted). This is not a GitHub approval, and it does not stand in for any owner decision.
- **Combined candidate:** `fc9d8cd` on `claude/project-thread-w6hn2g` = RC `60dfb04` (PR #182) + PR #184 `355a803` + PR #186 `69a2bac` (which contains PR #185 `63508fc`).
- **Other documents:** `VERIFICATION-RESULTS.md` (exit codes), `RELEASE-BLOCKERS.md`, `OWNER-DECISIONS.md`, `PR-INTEGRATION-ORDER.md`, and `evidence/` (raw output, scripts, screenshots).

## 1. Decisions

| Item | Decision | Why |
|---|---|---|
| PR #183 email-verification hotfix (merged to `main` as `c0b52e9`) | **GO, retained** | The gate is intact on `main` and in the candidate. An unverified password session gets `403 email_not_verified`; anonymous and phone get 401. Residual N-1 (denylist) is a follow-up. |
| PR #182 RC integration (`60dfb04`) | **CONDITIONAL GO as the integration base; NO-GO to release on its own** | CI is green. On its own it still carries IND-01..04, IND-08/09 and FIN-01..05 (only 6/21 IND and 2/7 FIN pass at `60dfb04`). It must ship with #184. |
| PR #184 Mission 15 audit fixes (`355a803`) | **CONDITIONAL GO** | 21/21 IND and 7/7 FIN pass, no assertion is weakened, the reference evaluator is marked non-authoritative, Phase C stays disabled, and CI is green. Condition: B-1 (clock regression on `/api/evaluate`) must be fixed in the RC before production. |
| PR #185 Mission 08B (`63508fc`) | **NO-GO standalone; superseded** | The CI browser job fails (color contrast). Mission 17 reproduced it deterministically. Do not merge separately; it ships only inside #186. |
| PR #186 Mission 16 (`69a2bac`) | **CONDITIONAL GO** | The contrast fix is verified (0/6 reproduction cases, CI browser green), and every browser, route and accessibility suite passes. Conditions: owner visual acceptance (B-2) and the two copy fixes (B-3). |
| **Combined release candidate** (`fc9d8cd`) | **CONDITIONAL GO — not releasable until B-1, B-2 and B-3 close** | All suites pass, and all prior audit findings are fixed or are latent owner-policy items. One production-reachable fail-closed regression remains (B-1), along with two owner gates. |

## 2. GitHub state reviewed

- **Heads:**
  - #182 `60dfb04` → `work/rc-integration-2026-12-16`;
  - #184 `355a803` → `work/rc-final-2026-12-19`;
  - #185 `63508fc` → `work/rc-final-2026-12-19`;
  - #186 `69a2bac` → `work/visual-ux-remediation-2026-12-20`. This matches the expected head `69a2bac4a90d1b98b72ff401080be7ac291b3a9a`.
- **#183:** merged into `main` at 2026-12-20 03:14 UTC (`c0b52e9`).
- **Stacking:** #184 and #186 both branch from `60dfb04` and touch disjoint files. #186 = #185's single commit + `21b0f31` + `69a2bac`.
- **`main` vs the RC:** `main` is not an ancestor of the RC. The RC contains `07a3c59` (which removed the email check on `main`) but carries its own equivalent gate. Merging `main` into the candidate produces two textual conflicts. The candidate side resolves both and the tree is unchanged (`4b8a60a`, VERIFICATION-RESULTS).
- **CI:** green on #182, #183, #184 and #186. #185's browser job failed in run 50584557612. Amplify preview checks hang on every head and are ignored.
- **Documents read:** Mission 07 handoff, policy and verification; Mission 09 intake and defect map; Mission 10 notes; Mission 13 RC; Mission 15 remediation; Mission 16 UX, RTL, accessibility and verification. Also the Mission 11 audit branch (`claude/jolly-bohr-84w0q8` @ `141ebd5`), including the PR #183 and PR #184 reviews. Audits that were complete were not repeated; their scripts were rerun on the candidate.

## 3. Outstanding audit findings, reproduced on the candidate

Status key: **Fixed** (test passes on the candidate); **Control** (it always passed); **Ref** (non-authoritative V4 reference evaluator, not a production path); **Latent** (in the production engine but unreachable today); **Open**.

| Finding | Layer | 60dfb04 | Candidate | Classification |
|---|---|---|---|---|
| IND-01 MD/DVM entered as doctorate | prod | fail | pass | Fixed |
| IND-02 Class 14 entered as bachelor | prod | fail | pass | Fixed |
| IND-03 Grade 12 vs declared bachelor | prod | fail | pass | Fixed |
| IND-04 past `testExpiry` | prod | fail | pass | Fixed, **but see B-1**: without a clock, a *future* expiry now gives `unknown` |
| IND-05, 06, 07, 14, 19 | prod | pass | pass | Control |
| IND-08 stricter unselected line | prod | fail | pass | Fixed (`engine/compiler.js` scan → `requires_review`) |
| IND-09 unbound deadline accepts any receipt | prod | fail | pass | Fixed; both catalog deadlines carry `submissionProgrammeId` |
| IND-10, 11, 12, 16, 17, 18 | ref | fail | pass | Fixed in the reference; production types disabled |
| IND-13 Solar Hijri as Gregorian; IND-20 unknown anchor kind | ref | fail | pass | Fixed |
| IND-15 | ref | pass | pass | Control |
| POLICY-GUARD (RULE-10 default off) | ref | fail | pass | Fixed |
| FIN-01 no-timezone boundary decided by UTC | prod | fail | pass | Fixed (UTC−12..+14 scan) |
| FIN-02 calendar identity; FIN-03 cross-calendar duplicates | prod (latent) | fail | pass | Fixed; `work_experience` unreachable |
| FIN-04 self-declared completeness | prod (latent) | fail | pass | Fixed |
| FIN-05 month arithmetic | prod (latent) | fail | pass | Fixed; day aggregation needs a RULE-09 decision (N-2) |
| INT-09-TZ | prod | partial | pass (FIN-01, FIN-06) | Fixed |
| INT-09-CLOCK | prod | pass | pass (FIN-07) | Fixed. Its strictness creates B-1, because `/api/evaluate` has no clock. |
| PR #184 review 4.1 (clockless future expiry) | prod | n/a | **reproduced** | **Open → B-1** |
| PR #184 review 4.2 (day aggregation) | prod (latent) | n/a | reproduced | Latent; owner decision D-09 |

Specific checks:

- **Immutable unknown:** every new production branch returns `unknown` on missing, ambiguous, unverified, clockless or timezone-unresolved input. RULE-01 behaviour holds (`IND-05`, evaluation kit).
- **Evidence provenance:**
  - an unverified expiry never rejects;
  - completeness flags count only on document- or issuer-verified histories;
  - `user_declared` + `verified` is treated as impossible (IND-17);
  - a self-declared exemption never satisfies `documented_exemption` (IND-06).
- **Degree and test expiry:** IND-01..03 fail closed with `conflicting_or_ambiguous`. A verified past expiry with a clock gives `not_met/test_score_expired`; an unverified one gives `unknown`.
- **Programme-bound receipts:** `engine/deterministic.js:55-56` requires `submissionProgrammeId` and an exactly matching `programmeId`.
- **Explicit clocks and timezones:** `engine/eligibility.js:79` accepts only an explicit `evaluationNow`/`now`. Validity boundaries without a reviewed zone scan every real offset.
- **Employment and calendars:** periods are normalised (Solar Hijri → Gregorian, pre-1900 rejected) before interval merging. The rule is unreachable in production (guard test passes).
- **Student-owned tasks:** preserved across reassessment (`tests/evaluation-kit.test.js`, 5/5).
- **Phase C:** all eight types return `unknown` in production. No production module imports `tests/helpers/v4-reference-evaluator.js`, which exports `V4_REFERENCE_AUTHORITY='non-authoritative'`.
- **Not silently approved:** RULE-02..13 remain unresolved. See OWNER-DECISIONS.

## 4. Authentication and privacy

| Control | Evidence | Result |
|---|---|---|
| Mandatory email verification | `engine/auth.js:50-58` on the candidate; `auth-probe.txt`; auth-emulator 40/40 | Preserved. Password + unverified → `403 email_not_verified`, even with the pilot claim. |
| Google and Email/Password sign-in | auth-browser 102 checks (emulator); linking `merged_by_firebase` | Preserved (emulator only; live OAuth not exercised) |
| Pilot authorisation | Verified without the claim → `403 account_not_enrolled` | Preserved |
| Provider restriction | anonymous/phone → 401. **google.com unverified, github.com, custom + claim → allowed** | Residual N-1 (denylist). Recommendation D-16: allowlist `google.com` and `password`; owner confirms console providers. **No production setting was changed.** |
| Private document and account isolation | `firestore.rules` denies all client access to private collections; `document-owner-isolation`, `document-request-security`, emulator 58/58 | Preserved |
| Saved scholarship sync | `saved-sync`, `saved-sync-races`, `saved-storage` tests; research-browser (zero POSTs signed out) | Preserved |
| Account deletion and document recovery | emulator and auth-emulator restore/recover checks; `document-restore-atomicity`; `plan-deletion-durability` | Preserved |
| Evidence privacy | document-library `LIB-PRIVACY-NO-EXFIL`; preview consent gate; OCR "no CDN"; Presidio CI job green | Preserved |
| Backend authorisation | Every private route goes through `authenticate()`; `/api/me` uses `identify()` and reports capabilities only | Preserved |

## 5. Mission 16 visual implementation (compared with the actual #186 diff)

- **Homepage length:** 40–43 % shorter at 390 and 1440 px in all three locales (VERIFICATION-RESULTS). The numbered opportunity index was removed, and directional icons carry `bx-dir-icon` so they mirror in RTL.
- **Mobile discovery:** the search bar is first, followed by the result count. The filters are in a `<details>` drawer: collapsed below 768 px, open at 768 px and above, and auto-opened when a filter is active, with a count badge and "Reset filters". The export and clear actions moved to a footer bar.
- **First card:** at 320 and 390 px the first scholarship card and its title are in the first 844 px viewport in en, fa and ps (top 503–563 px). On the RC it was below the fold (1198–1313 px).
- **Document-first workflow:** `#documents-mount` comes first in the workbench, with a "No document ready yet? Continue to profile" skip link to `#profile-mount`.
- **Account dialog:** a labelled close button (`بستن` / `تړل` / Close) is added. Initial focus goes to the primary auth control, not the close button, and survives a rerender. Focus is trapped, and Escape restores it to the summary. `account-dialog-focus.mjs` passed 6/6 three times; it failed once under load (N-4, a test-timing flake).
- **Keyboard and reflow:** the route matrix (6 widths × 3 locales) checks keyboard, labels, target size, reflow and reduced motion; it passed. The 1920 px sweep found no overflow.
- **Mixed direction:**
  - date, URL and counter elements get `dir="ltr"`; search and free text get `dir="auto"`; counts are wrapped in `<bdi>`; footer spans get `dir="auto"`.
  - English titles inside Dari cards render correctly (`evidence/screenshots/candidate-find-fa-390.png`).
  - Remaining polish: mixed digit systems (N-6).
- **Design-system consistency:** the button hierarchy (primary, secondary, danger, disabled) is consolidated in `workspace-refinements.css` §8. The disabled state is `#545d6b` on `--paper-2`.
- **Color contrast:** axe WCAG 2.2 AA found 0 violations on 4 routes × 3 locales × 6 widths (including 1920). Arabic-script text sometimes yields `incomplete` instead of a decision (N-5).
- **Governance:** this is a composition change from the approved design `b051a8f`. The owner must accept it (B-2).

### PR #185 contrast failure: reproduction and fix

- **CI evidence (run 50584557612, browser job):** `#analysis-consent > .primary-link[type="submit"]` ("Prepare analysis"), foreground `#c8cbcf` on background `#596068`, 3.91:1 against the required 4.5:1, in EN and FA.
- **Root cause:** `src/design-system.css:135` gives every `.site :is(button,.primary-link,.button)` a 0.22 s transition on `background` and `color`. The consent CTA switches between disabled (`#545d6b` on `#f5f2ec`) and enabled (white on navy `#1E3A5F`). Axe ran mid-transition. The CI foreground is exactly 32 % of the way along the white ↔ `#545d6b` path. Both steady states pass.
- **Deterministic reproduction** (`evidence/scripts/consent-contrast-repro.mjs`): it re-enables the CTA, freezes its CSS transitions at 10/32/50/75 % with the Web Animations API, and runs the suite's exact axe tags.
  - PR #185 build: violations at 1.92:1 and 3.17:1 in en and fa at 390 and 1440 (4/6 cases). In ps, axe returned `incomplete` for the same colours.
  - PR #186 build: `transition-property: none`, no running animation, 0/6 violations.
- **Does #186's targeted fix resolve it? Yes.** Its selector (specificity 1,2,0, loaded last) overrides the shared transition, so the colours change atomically. CI browser jobs on `69a2bac` pass (runs 50594323232 and 50594320394).
- **No axe assertion was weakened.** #186 adds an assertion (`transitionProperty === 'none'`) and keeps `importedAxe.violations === []`.
- The same transient can hit other buttons in future tests (N-3). This is optional hardening, not a blocker.

## 6. Integrated verification

Every requested suite ran on the candidate and exited 0, except the first `account-dialog-focus` run, which was flaky. Exit codes, counts and raw logs are in VERIFICATION-RESULTS. Not run: hosted previews, live services and real screen readers.

## 7. Dari, Pashto and accessibility review

**AI-assisted linguistic review only. This is not native-speaker approval.** It covers the strings Mission 16 and 08B introduced or changed.

| Key | Locale | Text | Finding |
|---|---|---|---|
| `workbench.noDocsNote` | fa | …شواهد موجودنبوده صادقانه نامشخص می‌مانند | **Error:** «موجودنبوده» is not a word. Fix in B-3. |
| `workbench.noDocsNote` | ps | …نشت شواهد به په رښتیني ډول نامعلوم پاتې شي | **Error:** «نشت شواهد» is non-standard. Fix in B-3. |
| `workbench.noDocsAction` | fa / ps | ادامه به پروفایل / پروفایل ته دوام ورکړئ | OK |
| `credentialTypes` | fa | تخنیکی و مسلکی، ماستری، داکتری طب، داکتری وترنری، انتقال کریدت | Good. This moves from Iranian terms (فنی و حرفه‌ای، فوق لیسانس، دکتری پزشکی) to Afghan usage. |
| `dashboard` | fa | پیشخوان | Iranian-Persian term, used consistently with `dashboard-copy.js` (N-7, D-15) |
| `navLabel` | fa | ناوبری پیشخوان | Iranian term; Afghan «رهنمایی» is more common (N-7) |
| `filtersToggle` / `filtersActive` / `resetFilters` | fa | فیلترها / فیلترها ({n}) / پاک کردن فیلترها | OK |
| same | ps | چاڼونه / چاڼونه ({n}) / چاڼونه پاک کړئ | OK |
| dialog close | fa / ps | بستن / تړل | OK |
| counters | fa / ps | "1 / 4", "1/6" (Latin) next to "۳", "۱۳" (Eastern Arabic) | Inconsistent digits (N-6) |

### Screen reader: outstanding, not performed

No assistive technology is available in this environment. Exact manual steps for a tester:

1. **NVDA 2024+ with Firefox or Chrome on Windows.**
   - Open the release preview, set the language to دری, then repeat in پښتو and English.
   - Press H to move through headings: there must be exactly one h1 per route (home, `#/find`, `#/check`, `#/prepare`), read in the right language.
   - On `#/find`, Tab to the search field: the label must be announced. Type a query: the result count, a `role=status` region, must be announced.
   - Open "Filters" or «فیلترها»: the expanded/collapsed state must be announced.
   - Toggle "Confirmed no IELTS": the count must update, and "Reset filters" must appear and be announced.
2. **Account dialog.**
   - Activate "Account" or «حساب»: the dialog's title must be announced, and focus must land on the primary sign-in control, not "Close".
   - Tab 6 times: focus must stay inside the dialog.
   - Escape: focus must return to "Account", and the close button must announce «بستن» or «تړل».
3. **Workbench (`#/prepare`).**
   - The document upload must come first.
   - The skip link "Continue to profile" must move focus to the profile form.
   - Upload errors must be announced without moving focus away.
4. **Analysis consent.** In "Check a scholarship", paste text, tick the consent box, and confirm "Prepare analysis" is announced as enabled only after consent. The eligibility result must be announced politely, through `aria-live`.
5. **Mixed direction.** In دری, have the tester confirm that English scholarship titles, dates and "UTC" are read in the correct order and do not reverse.
6. **Repeat with VoiceOver on iOS Safari (390 px) and TalkBack on Android Chrome.**
   - Rotor or heading navigation, the filter drawer, and the dialog close and Escape equivalent (two-finger scrub on iOS, back gesture on Android).
7. **Manual contrast check in ps** (N-5): check the disabled consent button, the filter badge and the status chips with a colour picker against 4.5:1.
8. Record pass or fail per step, per locale, with the device and screen-reader versions, in `docs/mission17/SCREEN-READER-RESULTS.md`.

## 8. What Mission 17 did not do

Mission 17 did not merge, deploy, change any production or Firebase setting, publish V4, approve any policy, enable any Phase C transition, revoke any account or add any paid service. The candidate branch exists only so this audit could be reproduced.
