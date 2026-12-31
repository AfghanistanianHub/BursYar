# Decisions for the owner

**31 December 2026, Mission 57:** the owner approved a separate non-production Firebase project for staging. This replaces decision C1 of 27 December 2026 (sharing the production project). Preview sign-in stays off until the owner authorizes it.

Decisions 2 and 5 are open and nothing in them has been applied. On 31 December the owner approved decision 1: the disabled upload form becomes a sign-in prompt. It is on #207 and not merged. The same day the owner approved the merge order (3) and both patches (3 and 4), which are now on #207 (`8cbd981`) and #208 (`8687a19`).

## 1. Signed-out document upload (#207): approved

**Recommendation: accept #207's change, and add a short document-first preview beside the sign-in as a follow-up.**

Pictures: `evidence/upload-390.jpg` (three languages), `evidence/upload-1440.jpg` (English and Pashto).

### What happens today

A signed-out visitor sees the full form, but its Upload button is disabled. I also forced a submission with a file and consent given. Nothing was read or sent; the page only said to sign in.

| Question | Signed out, today | Signed out, #207 | Signed in, both |
|---|---|---|---|
| Is a document read on the device? | No | No | Yes, in the browser |
| Is OCR run? | No | No | Yes, in the browser |
| Is anything stored on the server? | No | No | Only the reviewed text, after consent |
| Is private student data involved? | No | No | Yes |

So #207 does not remove a working feature. It removes a form that cannot be used.

### Effect

| Area | Today | #207 |
|---|---|---|
| Product discovery | Shows file types, OCR languages and steps | Mostly hidden; a privacy note and one line on formats remain |
| Onboarding | Visitor fills the form, then meets a disabled button | One clear next step |
| Privacy | A consent box is shown for something that cannot happen | Explains on-device reading before sign-in |
| Security | No difference found | No difference found |
| Conversion | Not measured. Wasted effort is likely | Not measured. Shorter, but gives less reason to sign in |
| Accessibility | 7 controls, one dead end | 2 controls, no dead end |
| Document-first promise | Visible but not real | Honest but thin |
| Page section height, 390px | 1,154–1,386px (both widths) | 548–688px (both widths) |

### Options

- **A. Accept #207 and add a preview later (recommended).** The preview would show what can be uploaded, what BursYar reads and a fictional example. It needs copy in three languages and native review.
- **B. Accept #207 as it is.** Fastest. The document-first message is weaker for visitors.
- **C. Keep the old form.** Not recommended, because it invites work that cannot be finished.
- **D. Real local trial without an account.** Closest to document-first, but it changes OCR and privacy behaviour, so it needs its own mission.

## 2. Homepage spacing

**Recommendation: use the documented spacing.**

Pictures: `evidence/spacing-390.jpg`, `spacing-768.jpg`, `spacing-1440.jpg`, and a close-up in `spacing-390-detail.jpg`. The documented value was applied only inside the comparison pages.

| Width | Space between sections, current | Documented | Page length, English | Dari | Pashto |
|---|---|---|---|---|---|
| 390px | 24px | 64px | 7,735 → 8,055 | 7,590 → 7,910 | 7,768 → 8,088 |
| 768px | 28px | 64px | 7,649 → 7,937 | 8,018 → 8,306 | 8,174 → 8,462 |
| 1440px | 44px | 108px | 5,122 → 5,634 | 5,257 → 5,769 | 5,390 → 5,902 |

- **Hierarchy and separation:** on phones, 24px between sections is close to the spacing inside them, so chapters run together. 64px makes each one read as a new step.
- **Whitespace:** at 1440px the documented value is generous but not empty.
- **Page length:** about 4% longer on phones and tablets, 10% on desktop.
- **Phone use:** under half a screen of extra scrolling. No sideways scrolling in any case.

**Where the difference came from:** commit `21b0f31` (Mission 16, 20 December) set the tighter value. Its notes describe making the page more compact but record no approved number. The documented value, `clamp(32px, 3.8vw, 54px)`, is in `docs/VISUAL-UX-REMEDIATION-2026-12-20.md`. If you asked for the compact version then, keep the current one and correct the note instead.

If approved, the full visual checks must be rerun; only page length and overflow were measured here.

## 3. Merge order and #207

**Recommendation: #209 → #208 → Mission 56 → #207.** Reasons are in `INTEGRATION-REHEARSAL.md`. The BY-19 patch is applied. Merge #207 only after decision 1 and its Firebase and Vercel setup are done.

## 4. Test fix for #208

Approve adding `patches/pr-208-stable-semantic-colour-check.patch` to #208. It changes only how the check waits; every assertion is unchanged.

## 5. Canonical branch

Approve the text in `CANONICAL-BRANCH.md`.
