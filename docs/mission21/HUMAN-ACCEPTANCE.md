# Mission 21 — Human Acceptance Checklist

This is the owner-facing acceptance sheet for the Mission 21 candidate. Automated axe checks, Playwright checks and emulator runs are **not** substitute evidence for a real screen-reader session or fluent native-language review. Nothing in this file is recorded as approved until a human signs it.

- **Candidate branch:** `work/mission21-final-protected-preview`
- **Code commit:** `6a904551a48835fbf8cfb18405193da17ceebc28` (documentation commit follows on the same branch)
- **Mission 18 RC baseline / PR #187 head:** `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Audited Mission 19 commit:** `af4df23f35872c214fad03309ae91b9d1f840821`
- **Protected preview URL:** see [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) (owner Vercel sign-in required; deployment protection was not changed)
- **Draft PR:** [#188](https://github.com/AfghanistanianHub/BursYar/pull/188) (open draft against `work/mission18-release-ready-2026-12-20`; fallback compare URL: `https://github.com/AfghanistanianHub/BursYar/compare/work/mission18-release-ready-2026-12-20...work/mission21-final-protected-preview?expand=1`)
- **Reviewer date/sign-off fields:** fill at the bottom of each section.

Use synthetic or approved pilot identities only. Do not upload real student documents. Do not merge to `main` or deploy publicly from this checklist.

---

## 1. Owner visual acceptance (M20-05 and M20-01)

**M20-05 — Mission 19 visual identity (still pending owner approval).** Compare the Mission 18 look with the proposed preview and decide whether to keep each change:

- [ ] Scholarship cards use warm paper instead of white (`--surface`). Evidence: `evidence/screenshots/before-after/m18-home-en-390.png` vs `m19-home-en-390.png`; full Mission 20 `before-after/card-en-390.png`, `card-fa-390.png`, `card-ps-1440.png` on `claude/project-thread-92noj3`.
- [ ] "How can I trust these results?" panel, analysis aside and workbench fieldsets use the paper palette instead of blue tint. Evidence: Mission 20 `before-after/check-fa-390.png`; M21 `evidence/screenshots/check/check-{en,fa,ps}-390.png`.
- [ ] Hero illustration keeps the 12–12.5px labels, darker ink, "Example analysis" pill and card clearance. Evidence: `evidence/screenshots/home/home-{en,fa,ps}-{320,360,390,430}.png` and before/after `m18-home-en-320.png` / `m19-home-en-320.png` / `m21` home shots.
- [ ] Mission 16 composition was not redesigned.

**M20-01 — Mobile hero spacing.** Confirm on the preview at 320, 360, 390 and 430px in EN, FA and PS that the readiness illustration no longer carries the extra min-height white space, and that labels, pill and card clearance remain readable. Measured heights are in [DEFECT-CLOSURE.md](DEFECT-CLOSURE.md) § M20-01 (EN 390px: M18 431px → M19 500px → M21 453px; EN 320px natural content stays 542px because the 280px card wraps its top row and body; `min-height` resolves to 0px).

- [ ] **M20-05 decision:** [ ] Accept Mission 19 surfaces/typography/pill as proposed  [ ] Reject / change (list): ______________________
- [ ] **M20-01 decision:** [ ] Accept mobile hero spacing at 320/360/390/430px in EN/FA/PS  [ ] Needs change (list): ______________________
- Reviewer: ______________________  Date (UTC): ____________

---

## 2. Native Afghan Dari and Pashto review — exact strings

No native-language approval is claimed. The following strings need a fluent human reader. New Mission 21 strings are **PENDING_NATIVE_REVIEW**.

### New in Mission 21 (M20-02 neutral availability heading)

| Locale | Key | Exact string | Status |
|---|---|---|---|
| EN | `aiConsentCopy.en.neutralTitle` | `Optional AI reading` | Source |
| FA | `aiConsentCopy.fa.neutralTitle` | `خوانش اختیاری با هوش مصنوعی` | **PENDING_NATIVE_REVIEW** |
| PS | `aiConsentCopy.ps.neutralTitle` | `مصنوعي ځیرکتیا اختیاري لوستنه` | **PENDING_NATIVE_REVIEW** |

These two new translations are shown only as the heading while AI reading is checking or unavailable. They are drafted from the existing reviewed-pending title strings by removing the provider name.

### Carried from Mission 19 / Mission 20 (still pending)

- FA two-line headings: «با آنچه دارید / شروع کنید.» (`#approved-documents-heading`, `#v0-closing-heading`). Rendered first line verified as «با آنچه دارید» at all 9 widths in Mission 21.
- PS two-line headings: «له هغه څه پیل کړئ / چې لرئ.» (`#approved-documents-heading`, `#v0-closing-heading`). Exact rendered first line verified as «له هغه څه پیل کړئ» at all 9 widths in Mission 21.
- Early manual-profile pill above the sign-in box: FA «ادامه به پروفایل», PS «پروفایل ته دوام ورکړئ». Confirm they read naturally as standalone pill labels.
- The full Mission 19 list in `docs/mission19/LANGUAGE-REVIEW-PENDING.md` (Afghan Dari vocabulary choices, Pashto spelling/orthography, numerals/dates, institutional names in RTL).

- [ ] **FA neutralTitle:** [ ] Natural  [ ] Change to: ______________________
- [ ] **PS neutralTitle:** [ ] Natural  [ ] Change to: ______________________
- [ ] **FA/PS two-line headings, pill label and Mission 19 list:** [ ] Approved  [ ] Changes: ______________________
- Native reviewer (Dari): ______________________  Date: ____________
- Native reviewer (Pashto): ______________________  Date: ____________

---

## 3. Real screen-reader smoke test (VoiceOver and NVDA)

Automated axe scans are **not** screen-reader testing. Run this on the protected preview with a synthetic or authorized pilot session.

### VoiceOver (macOS Safari or iOS Safari)

1. Enable VoiceOver: macOS `Cmd+F5` (or Touch Bar / Accessibility settings); iOS Settings → Accessibility → VoiceOver.
2. Open the protected preview URL. Confirm VoiceOver reads the page language (`English`, `Dari`, `Pashto`) and the document direction is right for FA/PS.
3. On Home, swipe/arrow through the hero readiness illustration: confirm the example badge is announced as an example, the labels are read in order, and no label overlaps.
4. Move to `#approved-documents-heading` and `#v0-closing-heading` in FA and PS. Confirm the two lines are read as one natural sentence without a glued word at the break.
5. Open the main menu on a 390px viewport. Confirm the menu button has an accessible name and the menu links are reachable; Escape closes it.
6. Open `#/find`. Confirm each filter select announces its label and the currently selected country label in full. Confirm the country label is not cut off visually either.
7. Open `#/prepare`. Activate the "Continue to profile" pill: VoiceOver must announce it as a link, the reading position must move to `#profile-mount`, and Back returns to `#/prepare`.
8. Open `#/check`. Confirm the URL field is read as an LTR field in FA/PS. With AI reading unavailable, confirm only the compact neutral bar is heard (no provider privacy text while checking/blocked); when signed out with an offer available, confirm the sign-in line and full Amazon Bedrock disclosure are read before any consent control.
9. Open the account dialog. Confirm focus enters the dialog, the title/first control is announced, Escape closes it and focus returns to the account summary.
10. Repeat the AI consent check on `#/check` signed in (available state): confirm the full disclosure, both checkboxes, country list and Give consent button are announced in order, and the status message ("Tick both boxes…", "Consent saved…") is announced through the status role.

### NVDA (Windows, Chrome or Firefox)

1. Start NVDA, open the protected preview URL in the browser, and confirm page language/orientation are announced.
2. Use `H`/`Shift+H` and arrow keys to read the Home hero, story chapters and closing heading. Check the FA/PS heading break has no glued word.
3. Use `Tab` through the header, menu, Home CTA and skip link; confirm focus rings are visible (200% text too) and the skip link reaches the workbench heading.
4. Open `#/find`: open the country select and confirm the selected label ("All countries and regions" in EN; localized FA/PS) is fully readable and announced.
5. Open `#/prepare`: press Enter on "Continue to profile"; confirm focus lands on the profile section and browser Back returns to the prepare form.
6. Open `#/check`: with AI unavailable confirm the neutral title/reason only; signed out confirm full provider disclosure precedes any consent action. Toggle AI reading availability as described in section 5 if using the preview/mock.
7. Open the account dialog: confirm modal announcement, focus containment and Escape restoration.
8. At 200% browser zoom on a 1024px and 1440px window, confirm no horizontal scrolling and that reading order stays linear.

- [ ] **VoiceOver pass:** [ ] Passed  [ ] Issues: ______________________
- [ ] **NVDA pass:** [ ] Passed  [ ] Issues: ______________________
- Tester/device/browser versions: ______________________________________  Date: ____________

---

## 4. Signed-in pilot smoke-test procedure (protected preview, synthetic identities only)

Do not use real student documents or real student accounts. Do not bypass Vercel deployment protection; sign in to Vercel with an authorized owner account. Do not change Firebase providers or Vercel/Firebase settings to make a check pass.

1. Open the protected preview URL from [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) in an authorized browser session. Confirm the Vercel protection prompt is the existing protection (not changed by Mission 21).
2. Confirm the frontend build SHA. In Vercel, open the preview deployment and check its Git commit SHA equals the final Mission 21 branch head recorded in PROTECTED-PREVIEW.md. In the browser, confirm the page loads the candidate (for example the new neutral AI heading is present in source when available; do not disable protection).
3. Open the preview `/health` endpoint in the same authorized session (rewrites to the review backend). Confirm `ok: true`, `capabilities.build.commit` = `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (review backend = Mission 18 RC), `documentStorage.available: true`, `planStorage.available: true`, `localAssessment.available: true`, and `groqConsent.offered: false` (no paid provider enabled).
4. Sign in with a synthetic or approved pilot Google/password account. Confirm an unverified email is refused (email verification retained) and a verified account without the pilot claim is refused with the closed-pilot message. Do not weaken either gate.
5. Confirm the session survives a reload; open the account dialog and sign out/in. Confirm sign-out removes the signed-in view.
6. Profile: open `#/prepare`, use the "Continue to profile" pill; enter synthetic profile data; reload; confirm persistence for the same account only.
7. Documents: upload a small **synthetic** text file (for example "SYNTHETIC TEST DOCUMENT — not a real student record"). Confirm the consent gate, review reader, claim decisions and deletion work; confirm another synthetic account cannot see the document.
8. Saved scholarships and plans: save one scholarship card, check it in the dashboard, create one plan task and reload. Confirm both persist.
9. Language: switch EN → FA → PS on Home, `#/find`, `#/check` and `#/prepare`. Confirm direction, title, heading wrapping and URL field alignment.
10. AI consent states on the preview: because the review backend reports `groqConsent.offered: false`, the AI panel is expected to stay hidden (no provider enabled). Confirm nothing claims AI reading is available. For the full state verification, see section 5; the emulator evidence is already complete and deterministic.
11. Record any failure with the exact page, locale, width, account type and timestamp. Do not promote the preview to production.

- [ ] Preview protection intact and authorized access only
- [ ] Frontend build SHA = branch head; preview `/health` backend SHA = `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`; capabilities confirmed
- [ ] Synthetic sign-in, email-verification refusal, pilot refusal, sign-out
- [ ] Profile persistence, synthetic document review/delete/isolation, saved scholarship and plan task persistence
- [ ] EN/FA/PS switching and direction at 390px and 1280px
- Operator/account type: ______________________  Date (UTC): ____________

---

## 5. AI consent state verification evidence (M20-02 / M20-03)

Automated emulator-backed browser evidence is in `evidence/screenshots/ai-consent/` and `VERIFICATION-RESULTS.md`:

| State | Evidence screenshot | What the owner should confirm |
|---|---|---|
| Checking (EN/FA/PS) | `checking-en.png`, `checking-fa.png`, `checking-ps.png` | Compact bar, neutral heading in the chosen locale, no provider name, no privacy note, no consent controls. |
| Blocked (not enrolled) | `blocked-not-enrolled.png` | Neutral heading, reason text, no controls, no suggestion that AI reading works. |
| Sign-in required | `sign-in-required.png` | Provider name and complete Amazon Bedrock disclosure visible; no consent control before sign-in. |
| Available | `available.png` | Provider name, complete disclosure visible above the adult/agree checkboxes and country select; Give consent does nothing until boxes are ticked. |
| Consented | `consented.png`, `consented-on-load.png` | Disclosure still visible, recorded date/country shown, Withdraw consent available. |
| Consent withdrawal | `withdrawn.png` | Withdrawal message names Amazon Bedrock; disclosure and consent controls return. |
| Backend request failure | `backend-save-failure.png`, `backend-check-failure.png` | Failure is stated honestly once; nothing is recorded or misrepresented. |

- Suite: `npm run test:ai-consent-browser` — Firebase Auth emulator, synthetic account `ai.consent.m21@example.test`, mocked `/api/ai-consent` capability responses, `/api/analyze` refused, all external requests aborted. **No real external AI provider was called or enabled.**
- **Owner check on preview:** the review backend keeps AI reading off, so the expected hosted state is hidden. If a provider is enabled later, repeat the available/consented/withdrawn checks on a protected preview before release.
- [ ] Owner confirms the hosted preview does not misrepresent AI availability (expected: hidden with `groqConsent.offered: false`).

---

## 6. Remaining gates before any merge to `main`

- [ ] Owner visual acceptance M20-05 (section 1)
- [ ] Native Dari/Pashto review of all section 2 strings; record approvals in the translation review record
- [ ] Real VoiceOver and NVDA smoke (section 3)
- [ ] Signed-in pilot smoke on the protected preview with synthetic identities (section 4)
- [ ] Mission 21 branch CI green on the final head (verify/emulator/browser jobs; see `VERIFICATION-RESULTS.md`)
- [ ] Mission 18 owner decisions and research rows remain current on release day (`docs/mission18/OWNER-APPROVALS.md`, `npm run check:research`; next due dates 2026-12-25 and 2026-12-28)
- [ ] Explicit owner approval to run the Mission 18 backend-first release runbook; **do not merge to `main` or deploy publicly before that**
