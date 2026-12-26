# Mission 05 — Physical-device and screen-reader test plans

## 1. Evidence boundary (read first)

**Automated browser evidence exists and is separate from real-device evidence.** No physical phone/tablet was used and no real screen reader (VoiceOver/TalkBack/NVDA/JAWS/Orca) was run in Mission 04 or Mission 05. Automated axe scans and Chromium viewport checks do not replace real assistive-technology testing.

| Evidence type | What was actually executed | Status |
| --- | --- | --- |
| Automated Chromium browser + viewport checks | Public browser EN/FA/PS, route matrix, dashboard visual, Mission 24 widths, Mission 25 PDF, Mission 27, Mission 31 320px, Mission 33 two-tab, Mission 38–41 OCR/review flows, document review/library/local PDF/preview, Research browser (30 EN/FA/PS×10-view×6-width checks), Studio browser | PASS locally/emulator-browser (see [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md)); Mission 05 reran OCR integration, Mission 41 closure and Research browser |
| Automated axe-core scans | Auth browser 24 scans; Mission 34 public-beta 30 scans; Research browser 61 runs; other suites listed in Mission 04 verification | PASS locally; **automated checks only, not a screen-reader audit** |
| Desktop WebKit CI | Existing `scan-webkit` job (if run) is Linux desktop WebKit, not iOS Safari/iPhone | Not a physical-device result |
| Physical iOS/Android/desktop devices | None | **NOT RUN** |
| Real screen readers | None | **NOT RUN** |

## 2. Physical-device test plan

Targets (synthetic data only; public pages and, only after owner approval, protected staging with `test-*@*.invalid` identities):

| Device / OS | Browser | Required coverage |
| --- | --- | --- |
| iPhone (recent iOS) | Safari | Public EN/FA/PS RTL/LTR; 320/390px layout; sign-in page/TOTP if staging; document upload, photo capture/choose file, OCR progress, review tabs, enlarge dialog, save/delete, consent; no horizontal overflow; touch targets ≥24px; safe-area/notch and keyboard overlap |
| Android phone | Chrome | Same flows; file picker/camera; back button; rotation/portrait-landscape; low-memory/background resume during OCR; network loss/offline fallback message |
| Android tablet / iPad | Chrome/Safari | Wider layout, RTL mirroring, dialog sizing, PDF page navigation, pinch/zoom readability |
| Desktop Windows/macOS | Chrome, Firefox, Safari/Edge as available | Keyboard-only flow, file upload/PDF/OCR, high-contrast/forced colors, 200% zoom, reduced-motion setting, screen reader pairings below |

For each flow record: device/OS/browser version, interface language, synthetic fixture name, steps, expected/actual, pass/fail, screenshot or recording reference (synthetic data only), date, tester. Stop and report if real data is exposed, OCR uploads leave first-party origin, layout blocks controls, or upload/delete/consent breaks.

## 3. Real screen-reader test plan

| Platform | Screen reader | Browser pair |
| --- | --- | --- |
| iOS | VoiceOver | Safari |
| Android | TalkBack | Chrome |
| Windows | NVDA (current) | Firefox and Chrome |
| macOS | VoiceOver | Safari |
| Windows (optional) | JAWS | Chrome/Edge |

Scripted checks (EN/FA/PS where applicable):

1. **Document language/direction:** page exposes correct `lang`/`dir`; VoiceOver/NVDA switches language/pronunciation appropriately; RTL reading order matches visual order.
2. **Landmarks/headings:** one main landmark, logical heading order, skip/navigation links, page title updates by route/view.
3. **Public forms and document upload:** labels/instructions announced; consent checkbox state and required errors associated; file input has accessible name; OCR status/progress announced without excessive chatter; manual transcript fallback focus moves to it and is announced.
4. **Document review:** accessible page-tab names and selected state; "View original page" control announced and activates retained/original preview; enlarge dialog traps focus, Escape closes, returns focus to trigger; extracted claims/confidence/uncertainty readable; edit protection/confirm dialogs announced; delete confirmation clearly destructive.
5. **Auth:** error/success messages announced, TOTP/password field labels, focus order, sign-out confirmation.
6. **Research Studio (staging only, if approved):** navigation landmarks, view title announcements, forms/buttons accessible names, queue/draft actions, notification/unread semantics, dialogs focus-managed, no keyboard traps.
7. **Zoom/reflow:** 200%/400% zoom and 320px CSS width no loss of content/function; touch target spacing.

Pass criteria: all tasks completable keyboard-only and with screen reader; no unlabeled controls, unreachable actions, focus traps, or unannounced critical status/errors; documented deviations triaged by severity. Record exact AT/browser versions and synthetic fixtures; do not claim WCAG conformance from a single pass.

## 4. Execution status and owner action

- All physical-device and real screen-reader items above are **NOT RUN**. They remain blockers/risk items for production; owner must fund/assign testers or formally accept the documented risk for a limited local/emulator candidate.
- Recommended order after owner approval: (a) hosted staging auth/headers/network checks, (b) physical mobile flows on synthetic data, (c) screen-reader passes per platform, (d) document results in the staging evidence record.
