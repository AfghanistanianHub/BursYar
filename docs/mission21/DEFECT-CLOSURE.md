# Mission 21 — Defect Closure (Mission 20 findings M20-01 to M20-06)

- **Baseline:** Mission 18 release candidate `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (PR #187 head)
- **Audited Mission 19 commit:** `af4df23f35872c214fad03309ae91b9d1f840821` (tree `c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e`), parent `fbf4ab6...`
- **Mission 21 code commit:** `6a904551a48835fbf8cfb18405193da17ceebc28`
- **Branch:** `work/mission21-final-protected-preview` (isolated, not merged)
- **Scope:** frontend CSS/JS, tests, verification scripts and Mission 21 documentation only. No change to `engine/`, `api/`, auth, Firebase/hosting config, eligibility semantics, unknown handling, the server evaluation clock, email verification, pilot authorization, storage or Phase C/V4 policy.

| ID | Severity | Status | Summary |
|---|---|---|---|
| M20-01 | P3 | **Closed** | The unconditional `min-height:500px` on `.v0-story-visual` is now scoped to `@media (min-width:901px)`. The existing `<=760px` `min-height:0` and `<=900px` 360px rules apply again. Measured with the reused Mission 20 probe at 320/360/390/430px in EN/FA/PS. |
| M20-02 | P3 | **Closed in code and rendered browser**; new FA/PS strings **PENDING_NATIVE_REVIEW** | A neutral heading (`neutralTitle`) is used while availability is `checking` or `blocked`. The provider name and complete privacy disclosure remain in `signIn`, `available` and `consented`. No paid provider was enabled. |
| M20-03 | P3 (evidence gap) | **Closed** | New emulator-backed browser suite `verification/mission21-ai-consent-browser.mjs` (`npm run test:ai-consent-browser`) renders checking, blocked, sign-in required, available, consented, consent withdrawal and two backend request failures. 48 checks, 11 screenshots, exit 0. |
| M20-04 | P3 (report accuracy) | **Closed** | This report and `VERIFICATION-RESULTS.md` use the independent Mission 20 evidence for baseline claims and state exact Mission 21 coverage. No Mission 19 coverage claim is repeated. |
| M20-05 | P3 (identity) | **Open — owner visual acceptance required** | Mission 19 warm paper card surfaces, paper workbench surfaces, typography and example badge are preserved in the candidate. They are **not** recorded as owner-approved. |
| M20-06 | P3 (tests) | **Closed** | Rendered assertions added to `verification/public-route-matrix.mjs` for the six requested behaviours. One new 320px truncation of the default country label was found by the new assertion and fixed in CSS before closure. |

---

## M20-01 — Mobile hero spacing

**Change (`src/workspace-refinements.css`, VIS-02 section):** removed `min-height: 500px` from the base `.site .v0-story-visual` rule and added:

```css
@media (min-width: 901px) {
 .site .v0-story-visual { min-height: 500px; }
}
```

The earlier `@media (max-width:900px)` rule (360px minimum) and `@media (max-width:760px)` rule (`min-height:0`) apply again. The improved 12–12.5px labels, `#334155` ink, the "Example analysis" pill and the `@media (max-width:760px)` card padding remain unchanged.

**Measured `.site .v0-story-visual` height in px** (same offline harness as Mission 20; baseline and M19 columns are the independent Mission 20 probe JSON; M21 column is the M21 probe JSON in `evidence/raw/m21-probe.json`):

| Locale | 320 | 360 | 390 | 430 | 768 | 1024 | 1280 | 1440 | 1920 |
|---|---|---|---|---|---|---|---|---|---|
| EN M18 `fbf4ab6` | 469 | 431 | 431 | 431 | 454 | 474 | 474 | 474 | 474 |
| EN M19 `af4df23` | 542 | 500 | 500 | 500 | 500 | 500 | 500 | 500 | 500 |
| **EN M21 `6a90455`** | **542** | **473** | **453** | **453** | **473** | **500** | **500** | **500** | **500** |
| FA M18 | 467 | 467 | 467 | 467 | 490 | 474 | 474 | 474 | 474 |
| FA M19 | 500 | 500 | 500 | 500 | 512 | 512 | 512 | 512 | 512 |
| **FA M21** | **492** | **492** | **492** | **492** | **512** | **512** | **512** | **512** | **512** |
| PS M18 | 469 | 469 | 469 | 469 | 492 | 474 | 474 | 474 | 474 |
| PS M19 | 500 | 500 | 500 | 500 | 510 | 510 | 510 | 510 | 510 |
| **PS M21** | **490** | **490** | **490** | **490** | **510** | **510** | **510** | **510** | **510** |

- At 360/390/430px the min-height contribution is removed: EN 500 → 473/453/453 (−27/−47/−47px), FA 500 → 492 (−8px), PS 500 → 490 (−10px). Desktop (>=901px) keeps the intended 500px minimum.
- **EN 320px remains 542px.** The new `min-height` resolves to `0px` there (measured `min-height:0px`, `height:541.922px`), and the earlier rule was not binding because content height is 542px (> 500px). The remaining +73px against M18 at 320px is content, not empty min-height space: the card is 280px wide, `.v0-card-top` wraps (92px versus 63px at 360px) and the card body wraps to 371px (versus 330px at 360px). This is the retained 12–12.5px typography, pill and clearance. There is no added empty gap above the card (card top is 4px below the visual top, which is the `padding-block-start:4px`).
- A full 360px vs 320px local layout inspection was run in the same build; output is summarised here, and the nine-width evidence screenshots are in `evidence/screenshots/home/` and `evidence/screenshots/before-after/` (`m18-*`, `m19-*` from the Mission 20 audit evidence).

**Verification:** M21 probe at 320/360/390/430px across EN/FA/PS shows zero horizontal overflow, zero page errors and zero axe violations; the public route matrix passed at all nine widths.

---

## M20-02 — Optional AI availability messaging

**Change (`src/ai-consent.js`):**

- Added `neutralTitle` to `aiConsentCopy` for EN, FA and PS. It is used as the `<h3>` text **only** in `checking` and `blocked` states, where the server has not confirmed an offer for the signed-in account.
- `signIn`, `available` and `consented` keep the provider-specific title, the full privacy note (`note.hidden = false`) and the provider-specific agreement/sign-in/withdrawal copy. `available` and `consented` keep the note visible before and after consent; no consent can be recorded while the note is hidden.
- Request paths, token handling, region check, consent PUT/DELETE and the server availability contract are unchanged.
- No Amazon Bedrock, Groq or other paid provider was enabled. Browser checks mock the provider capability payload only.

**Draft copy (new strings are unreviewed; FA/PS are `PENDING_NATIVE_REVIEW`):**

| Key | EN | Afghan Dari (FA) | Pashto (PS) | Review status |
|---|---|---|---|---|
| `neutralTitle` | Optional AI reading | خوانش اختیاری با هوش مصنوعی | مصنوعي ځیرکتیا اختیاري لوستنه | EN source; **FA/PS pending fluent human review** |
| `checking` (existing) | Checking AI reading for this account… | در حال بررسی خوانش هوش مصنوعی برای این حساب… | د دې حساب لپاره د مصنوعي ځیرکتیا لوستنه کتل کېږي… | Existing; pending human review |
| `loadError` (existing) | Could not check AI reading for this account. Reload the page to try again. | بررسی خوانش هوش مصنوعی برای این حساب ممکن نشد. برای تلاش دوباره صفحه را تازه کنید. | د دې حساب لپاره د مصنوعي ځیرکتیا لوستنه ونه کتل شوه. د بیا هڅې لپاره پاڼه بیا پرانیزئ. | Existing; pending human review |
| `notEnrolled` (existing) | Your account is not approved for the BursYar pilot yet, so AI reading is not available. Ask the BursYar team to approve it. | حساب شما هنوز برای آزمایش بورس‌یار تأیید نشده است، پس خوانش هوش مصنوعی در دسترس نیست. از تیم بورس‌یار بخواهید آن را تأیید کند. | ستاسو حساب لا د بورس‌یار د ازمایښتي پړاو لپاره نه دی تایید شوی، نو د مصنوعي ځیرکتیا لوستنه نشته. له بورس‌یار ټیم وغواړئ چې تایید یې کړي. | Existing; pending human review |

**Verification:** unit tests in `tests/mission21-closure.test.js` (neutral title in all locales; checking/blocked hide note and expose no controls; signIn/available/consented keep provider title, full note and agreement) and rendered browser checks in `verification/mission21-ai-consent-browser.mjs` (checking rendered in EN, FA and PS).

---

## M20-03 — Authenticated AI consent verification

**New suite:** `verification/mission21-ai-consent-browser.mjs`; npm script `test:ai-consent-browser` runs it under `firebase emulators:exec --config firebase.emulator.json --project demo-bursyar --only auth`.

**Design:**

- Real `src/ai-consent.js` and the real Firebase Auth SDK run in a Vite dev build. A synthetic Google-emulator account `ai.consent.m21@example.test` is created with the `bursyarDemo` claim and signs in through `verification/support/emulator-session.js` (the same bridge as `workspace-visual`). No `src/` module is mocked.
- `/api/ai-consent` is answered by Playwright routes that mock the documented server capability contract. Other `/api/**` requests return 503. `/api/analyze` is explicitly refused (403). Every request to an origin other than the local Vite server and the local Auth emulator is aborted and asserted empty. No external AI provider receives data; Bedrock and Groq stay unenabled.
- Tests use only the synthetic account and a fixed mock consent record (`country: AF`, `givenAt: 2026-12-20T12:00:00.000Z`).

| State / case | Mocked `/api/ai-consent` behaviour | Key rendered assertions | Screenshot(s) |
|---|---|---|---|
| Checking (EN, FA, PS) | Signed-in GET held pending | `data-state="checking"`, visible; `<h3>` = localized `neutralTitle` (no provider name); privacy note hidden; body = checking copy; 0 input/select/button controls; height < 180px compact bar; GET only (no write) | `checking-en.png`, `checking-fa.png`, `checking-ps.png` |
| Blocked (not enrolled) | Signed-in GET `403 {code:"account_not_enrolled"}` | `data-state="blocked"`, visible; neutral title; note hidden; body = `notEnrolled`; no provider name or "available now" wording; 0 controls; height < 200px | `blocked-not-enrolled.png` |
| Sign-in required | Signed-out GET with no Authorization header → `200 {available:true, provider:"bedrock", signedIn:false}` | Request carries no token; `data-state="signIn"`; title names Amazon Bedrock; full privacy note visible with Amazon Bedrock, Amazon Web Services (AWS), retention statement, "Do not paste personal details", "withdraw at any time"; body = sign-in copy; 0 controls; no consent checkbox | `sign-in-required.png` |
| Available | Signed-in GET → `{available:true, provider:"bedrock", version:1, regions:["AF","CA"], consent:null}` | `data-state="available"`; provider title; full note visible; disclosure precedes the agree checkbox in DOM and is visible; adult checkbox, country select, agree checkbox (label = full agreement text), one Give consent button; Give without boxes → `required` copy and **0 PUT requests**; disclosure still visible when boxes ticked before recording | `available.png` |
| Consented (after giving consent) | PUT returns stored consent | PUT body is exactly `{provider:"bedrock", version:1, adult:true, consent:true, country:"AF"}`; one PUT; `data-state="consented"`; status = saved copy; note stays visible with full disclosure; body shows recorded date and Afghanistan; one Withdraw consent button | `consented.png` |
| Consented on load + withdrawal | GET returns stored consent; DELETE returns `consent:null` | Initial `data-state="consented"` with provider title and visible full note; click Withdraw → exactly one DELETE; `data-state="available"`; status = withdrawn copy ("…Nothing more will be sent to Amazon Bedrock."); note still visible; consent controls and Give button return | `consented-on-load.png`, `withdrawn.png` |
| Backend request failure (save) | GET available; PUT → `503 {code:"unavailable"}` | Status = error copy ("Could not save your choice. Nothing was changed."); state remains `available`; exactly one PUT (no retry); consent is not recorded; disclosure and controls stay visible | `backend-save-failure.png` |
| Backend request failure (check) | Signed-in GET → `404 {error:"Not found"}` (non-transient) | `data-state="blocked"`, compact; neutral title; note hidden; body = `loadError`; no provider name; 0 controls; GET asked once | `backend-check-failure.png` |

**Result:** exit 0, 48 checks, 11 screenshots (copied to `evidence/screenshots/ai-consent/`), zero page errors, zero external requests, zero `/api/analyze` calls. This closes the M20-03 evidence gap; the Mission 20 owner check on the hosted preview remains in `HUMAN-ACCEPTANCE.md`.

---

## M20-04 — Verification accuracy

- Baseline claims in this Mission use the independent Mission 20 audit (`FINAL-ACCEPTANCE-AUDIT.md`, `probe-fbf4ab6.json`, `probe-af4df23.json`, `VERIFICATION-RESULTS.md` on `claude/project-thread-92noj3`).
- Mission 21 re-ran the reused Mission 20 probe on its own build: 39 rows (9 widths × 3 locales for home/find/check/prepare = 27 rows, plus 6 rows for 200% zoom at 1024/1440px and 6 rows for mobile navigation at 320/390px). Every row has zero overflow and zero page errors; axe is 0 on find/check/prepare.
- `verification/public-route-matrix.mjs` was extended from 6 to 9 widths and now records 114 report rows: 108 matrix screenshots (4 routes × 3 locales × 9 widths) plus 6 zoom-200 checks. Report: `evidence/raw/public-route-matrix-report.json`. Screenshots: `evidence/screenshots/`.
- No width, locale or zoom result is claimed without a matching run or referenced independent audit evidence. Not run: real screen readers, native-language approval, hosted signed-in smoke (blocked by Vercel protection from the sandbox); these are stated as outstanding, not passed.

---

## M20-05 — Approved visual identity

**Preserved in the candidate (not changed by M21):** warm paper scholarship card surfaces (`--surface`), paper "How can I trust these results?" panel, aside and fieldset surfaces, improved typography, hero label contrast and the "Example analysis" pill from Mission 19.

**Status:** **Not approved.** M20-05 remains an owner decision. The proposed preview keeps these changes for side-by-side comparison; `docs/mission18` remains the reference for the Mission 16 look. Comparison screenshots: `evidence/screenshots/before-after/m18-*.png` (Mission 18 `fbf4ab6`) versus `m19-*.png` (Mission 19 `af4df23`); the Mission 20 audit also provides its full `before-after/` folder on `claude/project-thread-92noj3`. No file in Mission 21 records owner approval.

---

## M20-06 — Behavioural regression tests

**Rendered assertions added to `verification/public-route-matrix.mjs`:**

| Requirement | Rendered assertion | Coverage | Result |
|---|---|---|---|
| Single-column filters below 640px | Computed `grid-template-columns` split length = 1 when width < 640; still 3 at >= 1024 | 320/360/390/430px × EN/FA/PS | Pass |
| Fully readable selected country labels | Canvas measure of every select's selected option text <= `clientWidth - paddingLeft - paddingRight` (+0.5px) after fonts load | All 9 widths × EN/FA/PS (27 cases) | Pass after CSS fix below |
| LTR URL field alignment in FA and PS | `#source-url` keeps `dir="ltr"` and computed `text-align` is `left` | All 9 widths × FA/PS | Pass |
| No horizontal overflow at 200% text at 1024px and 1440px | Inject `html{font-size:200% !important}`; `scrollWidth - innerWidth <= 1`; one visible `h1`; no page errors | 1024/1440 × EN/FA/PS (6 cases); probe measured overflow 0 | Pass |
| Natural Dari and Pashto heading wrapping | First rendered line of `#approved-documents-heading` and `#v0-closing-heading` equals «با آنچه دارید» (FA) / «له هغه څه پیل کړئ» (PS); heading occupies >= 2 line heights | All 9 widths × FA/PS (18 cases) | Pass |
| Manual-profile navigation, focus and Back | On `?view=prepare#/prepare`: `.document-quick-alt a` visible; click → hash `#profile-mount`, `#profile-mount` visible and focused, view stays `tools`; Back → hash `#/prepare`, upload form visible, view stays `tools` | All 9 widths × EN/FA/PS (27 cases) | Pass |

**New 320px defect found by the new assertion and fixed:** The independent Mission 20 probe JSON recorded `countryTruncated: true` at EN 320px even though the audit narrative listed the country label as untruncated. The selected default label "All countries and regions" measured 161px in 158px of available space (select 204px minus 12px/34px padding). Added a scoped rule in `src/workspace-refinements.css` for `@media screen and (max-width:359px)` that sets `padding-inline: 11px 28px` and chevron offset `7px` (both LTR and RTL). Available space is now 165px; the M21 probe reports `countryTruncated: false` and `selectsTruncated: ""` at all 27 rows, and the matrix assertion passes.

**Existing tests preserved:** `tests/mission19-visual.test.js`, `tests/ai-consent-copy.test.js` and all other existing tests were not edited or removed. New unit coverage lives in `tests/mission21-closure.test.js` (4 tests). `npm test` = 1,195 tests: 1,190 pass, 0 fail, 5 skipped (same optional-tool skips as baseline).
