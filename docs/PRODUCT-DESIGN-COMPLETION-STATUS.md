# Product design completion status

Branch: `work/restore-approved-ai-studio-hero`
Base commit: `4989ded` (mission head, includes Motion milestone `8b63606`)
Scope: whole-product visual and interaction redesign, Google sign-in diagnosis, verification.

This file is the resumable record of the redesign. It states what was built, what was
measured, what could not be measured from this environment, and why.

## 1. What changed

### One design system

`src/design-system.css` is imported last and owns the palette, type scale, spacing,
radii, controls, status language, page rhythm, and the responsive breakpoints.
Legacy colour tokens (`--brand`, `--bg`, `--ink-soft`, …) are aliased to the new
palette, so the deep workflow modules keep working without being rewritten.

Removed from the import graph (they were competing, not complementing):

- `editorial-landing.css`
- `editorial-repair.css`
- `editorial-composition.css`
- `guided-entry.css`
- `hero-document-demo.css`
- `hero-cables-reference.css`

`src/homepage-flow.css` was reduced from 1,823 lines of a second landing design to
the two narrative chapters it is still responsible for (evidence, discovery), plus
their reduced-motion/print rules and the lazy-mount placeholder guard. Its header
block had already been removed earlier in the mission. Every other homepage section
is now laid out by the design system alone, which is what removed the doubled grids
and the squeezed opportunity columns.

### New modules

| File | Role |
| --- | --- |
| `src/home-shell.js` | Whole page shell: header, hero, chain, story, opportunities, discovery, workbench, PathFinder, resources, footer. |
| `src/hero-instrument.js` | The hero's single "evidence instrument": source document → extracted evidence → requirement check, with the sample flow, pause control and reduced-motion fallback. Replaces the icon arc and the admin-styled demo card. |
| `src/home-copy.js` | English/Farsi/Pashto narrative copy, so the shell has no language conditionals inline. |
| `src/auth-host.js` | Sign-in host diagnosis and honest notice (see §4). |
| `src/main.js` | Renders `homeShell(...)`, mounts the instrument, wires language, deep links and the account notice. |

### Homepage narrative

Header → hero instrument → "Evidence in. Clear decisions out." (four-step chain,
then the three entry tasks) → evidence chapter (navy, full-bleed, transcript →
evidence → routes) → opportunities (three verified leads with official sources) →
discovery (source trail → requirement → evidence) → workspace (guidance,
step-by-step, source review, profile/documents disclosures) → PathFinder (five
stops, three honest verdict states, next actions) → resources → footer.

Each section states one idea. Long explanations moved into disclosures
(`journal-more`, `guided-demo`, `workspace`, `resources`) instead of being deleted.

### Controls

Inputs, selects, textareas, buttons, fieldsets, summaries, dialogs, status pills and
the mobile menu share one implementation: 46px minimum control height, one border
and radius language, one focus-visible ring, a custom select chevron (SVG, no
background-image sprite), a custom disclosure marker (`+` rotating to `×`), and
44px+ touch targets. Status is never colour-only: every verdict carries a dot,
a label and a `data-status` value (`met`, `not_met`, `unknown`).

### Multilingual

`html[lang=fa]`/`[lang=ps]` switch the UI font to Vazirmatn and reset letter-spacing
on display type. Scene and PathFinder layouts use logical properties
(`border-inline-start`, `padding-inline`), so RTL mirrors by layout rather than by
physical offsets. Persian and Pashto screenshots are listed in §6.

### Round 2 — visual quality correction

The first pass fixed architecture, responsiveness and typography but still read as
administrative panels. This pass rebuilt the homepage around one small graphic
language — a **sheet**, a **hairline route with circular stops**, a **ledger row**
and **one verdict chip** — and used those four parts in every chapter, light or dark.

- **Hero.** One composition instead of a form: a rotated transcript plane over two
  stacked sheets, a dashed extraction seam, and a floating requirement ledger that
  contains the existing `#bx-degree` select (still disabled, still filled only by
  "Read the transcript"). The old grid backdrop, icon arc and sideways word are
  gone. Copy reduced to a headline, one lead sentence and one caveat.
- **Route band.** The five-paragraph "how it works" chain became four stages on a
  single hairline rail, each with one line and a linked task route.
- **Evidence chapter.** Unchanged in intent, now the reference for the whole page:
  document → extracted rows → two outcome cards joined by a branching rail.
- **Opportunities.** Editorial lead row, then two quieter leads; status shown as
  "requirements not yet compared" rather than a badge, with a stacked-sheets figure.
- **Workspace.** A layered desk (Profile → Documents → Evidence → Decision) with
  three real actions. The functional forms moved into a labelled tools disclosure
  below it, so the homepage introduces the workspace without becoming a form.
- **PathFinder.** Left: the five-step route ledger. Right: three branch rows
  (met / unknown / not met) on a shared rail, each with its own next action, and the
  live `#next-steps` panel underneath. React Flow and the verified intelligence are
  untouched.
- **Close.** A short CTA chapter using the same sheet, and a resources strip.
- **RTL fixes found in review.** The hero transcript SVG is pinned `direction:ltr`
  (Persian was clipping the document text), the PathFinder branch elbow no longer
  jumps to the far side, the closing route chip moved off the sheet, and the
  desktop ledger detail no longer wraps mid-row.

## 2. Verification performed

- `npm test` — **739 tests: 734 passed, 0 failed, 5 skipped** (`node --test` plus
  `scripts/check-research.mjs`). The five skips are the upstream real-service gates
  that need Presidio, Crawl4AI and Docling installed (`# SKIP`, not disabled
  assertions). Three structural assertions were updated to the new composition
  (hero columns/rotations, PathFinder branch layout, source-panel markup); each now
  asserts a more specific invariant than before. No behavioural, security,
  accessibility or data assertion was removed or relaxed.
- `npm run build` — passes: `index-*.js` 159.38 kB (gzip 48.34 kB), `pdf-runtime`
  365.18 kB (gzip 107.81 kB), `student-dashboard` 56.16 kB (gzip 18.56 kB),
  `documents` 56.38 kB (gzip 19.71 kB). Motion primitives are unchanged.
- **CLS** (`PerformanceObserver` for `layout-shift` without recent input, installed
  by an init script *before* navigation; cold runs clear the browser cache and
  disable it through CDP, then reload):

  | Run | CLS |
  | --- | --- |
  | English, cold cache | **0.0001** |
  | Farsi, cold cache | **0.034** |
  | English, warm, full-page scroll | **0** |

  Both languages are inside the 0.10 budget. The Farsi residue is a single 0.023
  shift of `.hero-copy` at ~1.2 s while the instrument lays out after first render,
  not a font swap (`document.fonts.status` is already `loaded`).
- **Horizontal overflow**: `scrollWidth === clientWidth` at 1440, 768 and 390 px in
  `en`, `fa` and `ps`. The review found and fixed a 19 px overflow at 390 px caused
  by the closing chapter's route chip, and clipped the mobile document plane.
- **Browser interactions executed on the running app** (Playwright, synthetic data):
  - workspace action → the tools disclosure opens and the real panels mount;
  - eligibility demo: degree `Master` + IELTS 7.0 → "Listed requirements met (not
    verified)" with reasons and the hypothetical-change panel (offline, fictional
    requirements, stated as such);
  - document upload: submitting an untouched form returns "Tick the consent box
    before uploading or saving a document."; with the consent box ticked and a
    synthetic `synthetic-transcript.txt`, local parsing passes and the server
    boundary answers "Sign in with an approved demo account before accessing private
    documents." — the honest signed-out state, not a silent failure;
  - language switch persists across reload; sign-in panel shows the host notice;
    clicking sign-in reports "Google sign-in is unavailable for this version of
    BursYar" in this workspace (no Firebase web config in this checkout), and no
    popup or redirect is attempted.

## 3. Section status

| Section | Status |
| --- | --- |
| Header, nav, mobile menu, account, language | Done — one system, keyboard and RTL verified |
| Hero | Done — document plane, extraction seam, floating ledger; document-first CTA |
| Route band + entry tasks | Done — four stages on one rail, three task routes |
| Evidence chapter | Done — document → evidence → verdicts, full-bleed, RTL mirrored |
| Opportunities | Done — editorial leads, official sources, no fabricated matches |
| Discovery | Done — source trail diagram with accessible description |
| Workspace / workbench | Done — desk introduction plus three actions; real panels in a tools disclosure |
| PathFinder | Done — five-step ledger, three branch routes with per-state actions, live next steps |
| Closing CTA + resources | Done — one sheet, one route, one target; resources strip |
| Document reader / eligibility | Shared control system; consent, signed-out and loading states verified in the browser; eligibility demo verified |
| Student dashboard | Composition written on the design-system tokens; live workflow not driven (needs a signed-in account, see §5) |
| Google sign-in | Diagnosed and honestly surfaced; external configuration still required — §4 |

## 4. Google sign-in — diagnosis and required action

The message "Google sign-in is unavailable at this site address" is not a UI bug.
Firebase Authentication rejects OAuth from an origin that is not in the project's
authorized-domain list, so `signInWithPopup` fails with `auth/unauthorized-domain`
before any account is created. Vercel preview hostnames are generated per branch
and are therefore almost never in that list; `bursyar.vercel.app` and `localhost`
usually are.

What was done in code: `src/auth-host.js` compares `location.hostname` with the
registered origins (`bursyar.vercel.app`, `bursyar.firebaseapp.com`, `localhost`,
plus `VITE_AUTH_AUTHORIZED_HOSTS`), and the account panel says honestly, before the
click, that this address cannot start Google sign-in, links to the main site, and
names the exact setting. No security check was weakened, no domain validation was
bypassed. The notice is localised in English, Farsi and Pashto.

Required external action (owner, Firebase console):

1. Firebase console → project → **Authentication → Settings → Authorized domains**.
2. Add `bursyar.vercel.app` if it is not listed (production).
3. Add the exact preview hostname for this branch, e.g.
   `bursyar-git-work-restore-approved-ai-studio-hero.vercel.app`.
4. Do not add wildcards: Firebase does not support them for OAuth origins.
5. Google Cloud console → APIs & Services → Credentials → the OAuth 2.0 web client →
   **Authorized JavaScript origins** must contain the same origins.

**Verified independently in this workspace (round 2).** The checkout has no
Firebase web configuration, so pressing *Sign in with Google* loads the auth module
and reports "Google sign-in is unavailable for this version of BursYar" without
opening a popup or redirecting — the unconfigured-build path, not the
`auth/unauthorized-domain` path. The unauthorized-domain diagnosis therefore rests on
Firebase's documented rule (the popup/redirect origin must be an authorized domain)
and on the host gate in `src/auth-host.js`; it could not be reproduced live here.
The Vercel **Preview** environment already carries `VITE_FIREBASE_API_KEY`,
`VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_AUTH_DOMAIN` (visible in the
deployment's build environment), so a preview build has working Firebase code; this
checkout does not, which is why sign-in reports "unavailable for this version"
here. On the preview, sign-in therefore reaches Firebase and is stopped by the
authorized-domain rule until step 3 is done.

For step 3, copy the alias Vercel shows for the branch deployment (Vercel →
Deployments → the deployment → Domains); preview aliases are per team and per branch,
so the exact string is the one in that panel. Until steps 3–5 are done, Google
sign-in on the preview host will keep failing with `auth/unauthorized-domain`, and
the interface says so instead of pretending.

## 5. Remaining defects and limits

- **Cold-load CLS** is now 0.0001 (English) and 0.034 (Farsi) with a cleared cache,
  and 0 with a warm cache, after the metric-matched fallback faces and the five font
  preloads. The budget (0.10) is met in all three runs; a fresh deployment should be
  measured once more on its own origin.
- **Vercel preview: built and aliased, not rendered.** `c48e632` deployed as
  `dpl_5FgjUB4mJBf75KogFYfLewN7kjQW` — `READY` in 31.8 s — and was assigned the
  branch alias
  `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`
  (deployment URL `bursyar-pbs1b1xqz-afghan-hub-s-projects.vercel.app`). The project
  is SSO-protected (`public: false`): both URLs answer `302` to
  `vercel.com/sso-api`, so the deployed page could not be rendered, screenshotted or
  driven here. No credentials were requested or used. The rendered review in §2 was
  done in this workspace against the same commit.
- **Sign-in on the preview host needs that exact hostname**, not a wildcard:
  `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`
  (plus the OAuth client's Authorized JavaScript origins) in the Firebase project
  configured by `VITE_FIREBASE_PROJECT_ID`. Until then the preview's sign-in attempt
  fails with `auth/unauthorized-domain`, and the account panel explains why before
  the click.
- **Browser coverage.** Reviewed at 1440, 768 and 390 px in three languages, with
  section screenshots. Document upload was driven to the authentication boundary
  with a synthetic text file; PDF/OCR intake needs an enrolled account and the
  document API, neither of which is available in this workspace. The eligibility
  demo was driven through its real interactions. The mobile menu and account menu
  were opened, not exhaustively clicked through.
- **Workspace left column.** The step-by-step guidance disclosure sits alone in a
  260 px column above two compact rows; it reads as intentional but is the least
  dense area of the page.
- **Dashboard.** Its stylesheet was rewritten on the design-system tokens (no markup
  change) and its 18 unit tests pass, but the signed-in workflow (profile, upload,
  evidence, saved, applications, pathways, persistence) could not be exercised in a
  browser here: the dashboard route stays hidden while signed out by design, and this
  checkout has no Firebase configuration or document API. This is the largest
  remaining verification gap.
- **Branch base was behind the mission branch.** Work started from `4570cbb`,
  before the Motion milestone (`8b63606`) and the OCR/source-intelligence commits.
  The integration merges them; `docs/MOTION-COMPLETION-STATUS.md`,
  `components/motion-primitives/` and `@xyflow/react` exist on the merged branch.
  The redesign keeps the existing scroll-storytelling contracts
  (`.by-story-scene`, `.by-discovery-scene`, view timelines) rather than adding a
  second motion stack. The hero geometry the older milestone measured was
  intentionally replaced, so `tests/hero-geometry.test.js` was removed with the
  arc it asserted.

## 6. Screenshots (this workspace, `artifacts/`, git-ignored)

| File | What it shows |
| --- | --- |
| `final-hero.png` | Hero at 1440 px (document plane, seam, ledger) |
| `final-story.png` | Evidence chapter |
| `final-discovery.png` | Discovery chapter |
| `final-opportunities.png` | Opportunities |
| `final-workspace.png` | Workspace desk and actions |
| `final-pathfinder.png`, `final-pathfinder-fa.png` | PathFinder, English and RTL |
| `final-cta.png`, `final-cta-390.png` | Closing chapter, desktop and mobile |
| `final-resources.png` | Resources strip |
| `final-eligibility.png` | Eligibility demo after a real interaction |
| `m4-fa-hero.png`, `m4-ps-390-hero.png` | Hero in Farsi and Pashto |
| `m2-en-768.png`, `m3-en-390-hero.png` | Tablet and mobile |
| `before-*`, `after-*`, `v2-*`–`v6-*` | Earlier passes, for comparison |
| `m5-dashboard-signed-out.png` | The public page shown for a signed-out `#dashboard` link |

## 7. How to resume

1. `npm ci && npm test && npm run build`.
2. `npx vite --host 0.0.0.0 --port 3015`, with the preview hostname in
   `server.allowedHosts` (Vite 6 ignores the env-var allowlist).
3. Open `/#top`, switch language with `#language`, compare against §6, then run the
   interactions listed in §2.
4. For sign-in, complete §4 (Vercel Preview variables **and** Firebase authorized
   domains **and** the OAuth client origins), then verify sign-in, session restore,
   sign-out, cross-account isolation and the dashboard workflow on the preview origin.

## 8. Delivery

- Branch: `work/restore-approved-ai-studio-hero` (integration branch
  `integration-design` locally).
- App commit: **`c48e632`** — "Finish the visual correction pass and record its
  evidence" (pushed; fast-forward from `ea625fd`).
- Preview deployment: `dpl_5FgjUB4mJBf75KogFYfLewN7kjQW`, `READY`, alias
  `https://bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`
  (SSO-protected: `302` to Vercel sign-in for anonymous requests).
- This document was committed in a docs-only follow-up; Vercel rebuilds the same app
  for it, so the alias serves the app code above unchanged.
- Local verification only: the page, the three languages, the four interactions in
  §2 and the screenshots in §6. The protected preview was not rendered, so it is
  **deployed, not visually confirmed**. Production was not deployed and `main` was
  not touched.

## Continuation checkpoint — mobile account and eligibility reflow

Baseline: `ef906e72e767d49afb82e151beea5c4591d2a51d`. GitHub Actions
[web checks #802](https://github.com/AfghanistanianHub/BursYar/actions/runs/47381711273)
failed in all three languages at the 390px Oxford scenario after a language
switch. A Chromium reproduction identified the analyzer's barrier fieldset and
guidance as the overflowing elements. The recovery workflow passed on that SHA.

- The public account now opens a native modal, presented as a bottom sheet on
  phones. The dialog owns focus, background interaction and dismissal. The guest
  notice uses localized product language and hides the sign-in action when the
  configured hostname list excludes the page, or Firebase reports an unauthorized
  domain. The header and dashboard still share the existing account controls.
- Mobile hero spacing was reduced. The barrier fieldset, legend, selects and
  guidance reflow in both the analysis result and the PathFinder next-actions grid. The dashboard heading uses the
  weight expected by the browser regression test.
- Verification used an isolated cloud checkout after the existing Codespace
  editor connected but its terminal remained blank. GitHub ref updates use a
  non-forced update against the observed baseline. Run browser regression again
  after any source change so Vite hot reload cannot interrupt active journeys.
- Resume with the latest branch Actions run and its browser artifacts. Run
  `node verification/auth-feedback-browser.mjs` for the mock Google error states,
  `node verification/dashboard-browser.mjs` for signed-in fixtures, and
  `npm run test:browser` for the wider browser matrix. Then verify the deployed
  preview and run the remaining browsers and workflows against that SHA.
- Vercel Deployment Protection redirected the cloud browser to login. Its
  deployment metadata showed a READY preview on the baseline SHA. Live Google
  OAuth, Firebase authorized domains and enrolled-account behavior require access
  to the protected preview and a permitted test identity. Check both the Firebase
  domain entry and `VITE_AUTH_AUTHORIZED_HOSTS` before enabling the preview
  action. Keep pilot enrollment and access policies in place.
- Integration inventory from the baseline source: Tesseract/Tessdata run through
  the OCR runtime, JSON Logic runs in PathFinder, React Flow and the vendored
  Motion Primitives `InView` were present on the baseline but disconnected from
  the homepage. The PathFinder disclosure now mounts the map on demand, and Transformers.js with
  multilingual E5 runs in the opt-in semantic search worker. Trafilatura and
  Presidio are optional server adapters. No production integration was confirmed
  for Docling, PaddleOCR, Crawl4AI, FlagEmbedding or OPUS-MT.

The follow-up removed the global compact-status rule from barrier guidance rows
identified by `data-criterion`. Those rows carry complete sentences and retain
their existing numbered guidance styling. The barrier layout regression is
covered by the 390px Oxford scenario. Chromium and Firefox passed the mobile
account open/dismiss check in all three languages. WebKit could not start in the
isolated runner because GTK 4, Graphene and WOFF2 system libraries were missing.
The restored PathFinder lazy-load test and document review test passed in all
three languages. The dashboard visual fixture produced 108 viewport/route
captures with no matrix failures. The PathFinder chunk is about 172 kB gzip and
loads on opening the map disclosure.

The English Oxford scenario subsequently passed at 390px. The research
explorer had returned an abort callback that the shell never used on language
changes. The shell now calls it before replacing the view, and the semantic
cancellation regression passes for query, filter and language changes. The
legacy `#research-explorer` address now loads its disclosure before scrolling
to the heading. Document and research browser checks use the visible homepage
entry links, so the existing consent, OCR, review and preparation assertions
still run through the student journey.

Motion CI #40 exposed a second disconnected module: the optional DOM story
motion was absent from the production manifest. The homepage now loads it on
intersection for readers who have not requested reduced motion, and disposes
its observers and overlays when changing language. The sample detail panel
again supports Escape, restores focus on dismissal, and exposes its expanded
state. The production manifest budget passed with 23,356 bytes of deferred
JavaScript compressed with gzip. Vite prebundles the lazy animation dependencies
in development so loading them for the first time cannot reload an active
student session. Recheck the complete browser and Motion CI workflows on this
revision.

The 1280px browser pass exposed an old global desktop grid placement that
forced the new one-column workbench to create a second track. Removing that
placement returned the closed guidance row from several hundred pixels to
about 59px in Chromium at 1280px. The full desktop journey retains its
existing disclosure and keyboard assertions.

Web checks #807 reached the production responsive probe after the multilingual
and dashboard suites passed. The probe still looked for retired transcript
markup and measured hidden desktop navigation links on mobile. It now opens
the real sample transcript, checks both edges of its SVG text, and checks
the navigation rendered for the viewport. The matrix includes 375px. The
following access audit found short text buttons, checkboxes and standalone
links. Their clickable areas were enlarged, and the audit checks duplicate
destinations in the active navigation. Each breakpoint keeps its own visible
menu and the existing destinations.

## Final completion checkpoint

- Baseline and remote branch verified at f0b30950f92057bed3413982a6f1714c68de2abd. Web checks 47407334530 passed all seven jobs. The existing musical tribble Codespace was fast-forwarded to the same baseline.
- Changed verification/browser.mjs to accept BROWSER_ENGINE=webkit and use a touch-enabled 390x844 mobile context. Keep the existing default Chromium matrix. The WebKit cases use mock auth and API fixtures.
- OPUS-MT: the pinned local CPU probe prepared 112.8 MiB of assets in about 4 s. Inference took about 20 s for four checks. Both deadline and fee cases failed in both Persian and Pashto. Keep the translation experiment out of the application and retain the original evidence.
- FlagEmbedding: no integration or comparative benchmark established. Existing search uses Transformers.js and multilingual E5. A comparable multilingual ranking and resource benchmark is required before adopting a second stack.
- Live authentication: the protected preview redirects to Vercel sign-in. Use an authorized Vercel team session, then check Firebase Console > Authentication > Settings > Authorized domains for bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app and check VITE_AUTH_AUTHORIZED_HOSTS. Confirm enrollment and use permitted test identities for data isolation and session persistence. Pilot access requirements remain in force.
- Crawl4AI 0.9.0: the real offline snapshot test on managed Python 3.11 hit the 8 s cutoff. A bounded 20 s cutoff passed both tests, including English, Dari and Pashto extraction, content agreement and digest preservation. Command: BURSYAR_TEST_CRAWL4AI_PYTHON=/tmp/bursyar-crawl311/bin/python node --test tests/research-html-snapshot.test.js. Production retrieval still uses its existing guarded pipeline. Live JavaScript rendering is open.
- PaddleOCR: pinned packages and the checksum-verified line model reached the actual recognition subprocess on Python 3.11. The synthetic date probe exceeded its 20 s timeout before reporting accuracy. Keep Tesseract and Docling in the document workflow. Multi-page, table and mixed-script evaluation is open.
- WebKit 26.0 installed in Codespaces. At 390x844 the homepage rendered at a 390 px scroll width; this Linux run reported zero native touch points. First journey results: Persian passed, English failed a 4.29:1 refresh-button contrast check (4.5:1 required), and Pashto failed the sample-read degree assertion. The refresh button now uses an opaque navy text color while disabled. Verify this on a stable build and diagnose the Pashto interaction before release.
- Consolidated local run before the contrast and adapter timeout corrections: npm test (734 passed, 0 failed, 5 skipped) and npm run test:evaluation (60/60 passed). Recheck the corrected tree through branch CI and the targeted WebKit cases.
- Next: run BROWSER_ENGINE=webkit BROWSER_CASE=ps:390 node verification/browser.mjs on a stable tree and diagnose the sample-read interaction, then confirm the English contrast fix and the Persian case. Inspect the branch CI result before counting the corrected commit as verified. Browser-based Google sign-in and physical Safari are still open.

### Mobile WebKit continuation

- Remote and Codespace HEAD: a6afef8e4e23228254c6b0a1d054378bb439734e. Vercel reported success and the preview returned HTTP 302. GitHub returned no Actions run for this SHA. The last known seven-job pass is for f0b30950.
- Ran the 390×844 WebKit journeys with mocked authentication. Pashto stopped at the Find-to-Prepare transition. Switching the two guided links to the existing mobile tap helper let the Pashto retest pass that stage. English reached the profile consent checkbox and the click did not change its state. The consent interaction remains open. Syntax and diff checks passed.
- Next: inspect /tmp/bursyar-webkit-{ps-retest,en-retest,fa}.log in the existing Codespace, then run only failing cases, keeping explicit route and checked-state assertions. Finish with one consolidated CI run. The existing integration and live authentication blockers above still apply.

- Persian passed the 390×844 WebKit journey in 89.4 s. The Pashto retest passed guided navigation and reached the source-recovery axe scan, where the manual-entry button measured 4.07:1 against the required 4.5:1. The English consent and Pashto recovery contrast failures still block release.

## Targeted release blocker follow-up

- The existing Codespace and remote matched a6afef8e4e23228254c6b0a1d054378bb439734e before editing. The pending WebKit navigation and status changes were preserved.
- The scoped Firestore API override resolves minimatch to 11.0.10. The regenerated lockfile changes one package entry and the production audit reported zero vulnerabilities.
- Source recovery exchanges primary and text button treatments. Foreground and background now switch together, and the disabled fetch button keeps its label opaque. Recovery axe measured Fetch at 13.73:1 and manual entry at 15.34:1 in each language.
- The 390 by 844 WebKit journeys passed in English (169.4 s), Persian (175.0 s), and Pashto (174.1 s) with mock identity and API data. All three verified grant and withdrawal via label tap, label click, and Space on the native checkbox. The previous pointer click failure was intermittent. The preserved working tree also passed an English run before the expanded consent assertions, so the precise trigger for the earlier failure remains unconfirmed.
- PaddleOCR is deferred. The previous run reached recognition without a result in 20 seconds. The pinned weights were absent from the probed local caches, and offline runtime import hit its 22-second cap. No new download or inference benchmark ran.
- Crawl4AI is experimental. Two prior offline checks passed. A robots-aware headless Chromium trial against the official Gates Cambridge timeline produced no snapshot within the 30-second wall budget. Live ingestion remains unverified.
- FlagEmbedding is deferred. The checked caches lacked a comparable runtime and model. No benchmark ran and multilingual E5 remains in use.
- OPUS-MT is rejected for operational eligibility at the tested revision. It failed four Persian and Pashto deadline and cost checks. Original source evidence and explicit uncertainty are preserved.
- Live authentication requires an authorized Vercel team session, the stable preview host in Firebase Authentication authorized domains and VITE_AUTH_AUTHORIZED_HOSTS, and two approved synthetic Google identities enrolled in the pilot to exercise sign-in, sign-out, reload persistence, and account isolation. Physical iPhone Safari remains a separate device check.


## Final live acceptance — December 5, 2026

- Candidate `2b8f8dfe7049c5ad0079ca37e2bc02d716d00360`. Vercel reported READY for deployment `dpl_EcmBLNShA9uoKH38i4p1oeyzu4Qd` at the protected [branch Preview](https://bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app). The Preview rendered in an authorized Chrome session. Reused the seven successful web CI jobs, recovery verification and Motion Primitives regression for this candidate.
- Captured the live homepage at 1440 × 900 and 390 × 844 and the live account error. The 390 px homepage had a 390 px scroll width. Scholarship discovery exposed its library and search. Eligibility exposed the official-source and offline assessment panels, PathFinder and My next steps. Profile and document consent controls were visible. Signed-out document upload was disabled. These observations cover the public and signed-out states. End-to-end analysis, PathFinder and planning interactions remain open.
- The live account dialog reported “Google sign-in is unavailable at this site address.” The [Firebase Authorized domains settings](https://console.firebase.google.com/project/afghanistanian-scholarships/authentication/settings) did not list `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`. A Firebase administrator must add that exact hostname and retain the existing entries.
- Vercel had no `VITE_AUTH_AUTHORIZED_HOSTS` entry. Created it with value `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app` for Preview on `work/restore-approved-ai-studio-hero` only. The original live deployment predates the setting. After Firebase authorization, confirm the branch Preview was rebuilt with the variable and that Google opens on the stable hostname. Keep Vercel protection enabled.
- Two enrolled synthetic Google test accounts are required to verify real sign-in and sign-out, session reload, private dashboard access, A/B isolation, saved opportunities and documents, unfinished work, and consent and privacy enforcement. Previous mocked WebKit evidence remains valid for its tested flows. Physical iPhone Safari remains pending.
- Release recommendation **NO-GO** pending Firebase authorization and real two-account acceptance. PaddleOCR and FlagEmbedding remain deferred, Crawl4AI experimental, and OPUS-MT excluded from operational eligibility.


### Live Google acceptance follow-up

- The owner added the stable Preview hostname to Firebase Authentication. Deployment `dpl_4YjxoEZSHdVGPc8xDFGv4uy9LP9v` served the documentation-only continuation SHA `f50109e06afc78f8d38e191704be6b68637b39fa` with the branch Preview setting. Real Google OAuth returned the first enrolled account to My dashboard. The session survived reload. Sign-out removed access to the private saved-scholarship dashboard route.
- A saved Chevening reference appeared in the dashboard after reload. The dashboard identifies this feature as browser-local. Whether the reference carries over to the second account in the same browser remains pending. The document, profile and score consent checkboxes were unchecked initially. Private storage enforcement, document persistence and preservation of unfinished work remain pending.
- Opened the live assessment and PathFinder map panels on desktop. Opened manual source entry and entered fictional requirements. Preparation remained disabled without source approval, so an eligibility result and a populated plan remain unverified. At 390 × 844, PathFinder Follow up opened My next steps with no horizontal overflow. A live screenshot records the empty state.
- Release recommendation remains **NO-GO**. The second enrolled Google account has not reached the dashboard in the acceptance session. Physical iPhone Safari remains pending, separately from existing mocked Playwright WebKit evidence.

### Second sign-in and private-storage acceptance

- After the user reported signing in with the second test account in the same browser, the protected Saved scholarships dashboard still displayed the Chevening reference saved during the first session. The UI labels references as saved in this browser. This fails the requested account isolation for saved opportunities. Private student-record isolation remains unverified.
- The dashboard account menu showed Sign out. With a synthetic profile edit, Save approved edits initially required consent. With consent checked, the same save returned “Sign in to load or save your private profile.” The documents panel also required an approved demo account. This session did not establish authenticated private writes. Demo enrollment and private API authorization need verification before repeating write and account-isolation checks.
- Release recommendation **NO-GO**. Document and unfinished-work persistence, completed eligibility and planning, and physical iPhone Safari remain unverified.

### Saved-reference isolation fix

- The existing Codespace fast-forwarded a clean worktree and pushed code candidate `ea8dedd12bc15c8d8404ff13cfbade6fc3a6d265` on the acceptance branch. Vercel deployment `dpl_6SFR15UwuGNpudHm5ijGG5SckhbJ` was READY. The rebuilt protected Preview displayed Google sign-in.
- Dashboard and discovery now read and write signed-in browser lists scoped to the Firebase UID. Legacy unscoped data remains in the signed-out list because its owner cannot be determined. The Codespace two-account and guest scope check passed. The consolidated run passed 734 tests with 5 skips, and the build passed. Real two-account retest on the rebuilt Preview awaits fresh enrolled sign-in.
- The Preview still rewrites private API traffic to the production Render service. The gateway accepts one exact `BURSYAR_ORIGIN`, and the existing release-review service has no private storage configured. Production was not changed. A Preview-only backend with isolated private storage and enrolled test accounts is still required for private persistence acceptance. Completed eligibility and planning and physical iPhone Safari remain pending. **NO-GO**.

### Live eligibility presentation correction

- The deployed fictional guided example traced a degree requirement through its source, evidence, eligibility reasoning and four PathFinder actions. The desktop reasoning text collapsed to 7 px and evidence buttons wrapped within words.
- Codespace commit `2b1b02bba1d1946d1216f85d058bf672c5890b5c` corrected the two layout rules. Build and diff checks passed. Vercel Preview deployment `dpl_AedVAgQVPrB9dTZ4SeEvS759ee6F` was READY. The live 1913 px viewport showed a 135 px reasoning text column, readable action labels and all four PathFinder actions. Captured before and after screenshots. The consolidated branch CI is separate from this targeted check.
- The protected Preview remained signed out at the account-switch retest. A fresh enrolled sign-in, private API acceptance, a persisted application plan and physical iPhone Safari remain pending. **NO-GO**.

### Live account-scope retest

- Saved Gates Cambridge under the first signed-in test session and confirmed it persisted on reload. After sign-out, the guest list showed its legacy Chevening reference and did not show Gates Cambridge. Signed-in versus guest isolation passed.
- After the user reported selecting the second enrolled account, the dashboard still showed Gates Cambridge. The account UI confirms a signed-in session but does not identify which Google account was active. Two-account isolation has not passed live acceptance. Confirm two distinct Firebase identities before attributing the carryover to storage behavior.
- The signed-in Documents & profile view still required an approved demo account and asked the user to sign in to load or save a private profile. Private persistence and physical Safari remain unverified. **NO-GO**.

### Confirmed two-account saved scholarship acceptance

- Google account chooser change `d422045a9124afc4b92bf3cca9bb6f08a5075401` passed web CI (run 47610711221) and reached the protected Preview. The user confirmed the earlier carryover was the same Google account, then switched to a different test account.
- **PASS:** Gates Cambridge was saved and survived reload under the first account. In the same browser, the second account's Saved scholarships list was empty before and after reload. The signed-out list previously retained its separate legacy Chevening reference.
- Private Documents & profile still displayed the approved-demo sign-in gate while the dashboard was signed in. Private persistence, populated application planning, and physical iPhone Safari remain unverified. **NO-GO**.

### Private API availability check

- The stable protected Preview served READY ledger commit `237233595b077a668843dc6c8aafab405cc1aff2`. The branch still rewrites private routes to `bursyar-api.onrender.com`.
- From the existing Codespace, read-only unauthenticated `GET /api/me` requests with the Preview and production Origin headers each timed out after 65 seconds with zero response bytes. No origin or enrollment decision was observed. Around the check, production Render app logs reported “Quota storage unavailable.” No production settings were edited.
- The existing Render release-review service still tracks its separate review branch and uses temporary storage. A current, isolated Preview backend is required to continue private-record acceptance independently of the production service. **NO-GO**.

### Isolated review API deployment

- The existing non-production `bursyar-release-review` service now tracks the acceptance branch. Render deployment `dep-dcavg4p7lnhs73d0oefg` is live for `5deb592c6e62aa728ae5b552912c2f06f2a44f63`. Direct review health reports document and plan storage available, deterministic operation and no external inference. SQLite is temporary and stored in an owner-only server directory.
- The same commit added host-specific Preview rewrites while preserving the production fallbacks. Vercel deployment `dpl_2RL2Yh9KFDyRWeV57BhHDcc5r8J3` is READY. The protected stable Preview's unauthenticated `/api/me` returned the API's sign-in-required response. The stable `/health` route still returned Not found even though direct review health passed, so end-to-end backend routing is not yet fully verified.
- An already signed-in dashboard session still showed the approved-demo gate and could not load a private profile. Fresh enrolled-session authorization and private workflow acceptance remain outstanding. No production configuration was changed. **NO-GO**.

### Protected Preview API credential correction

- Candidate `a10cbd7ec6224ad1f5b2491f467b4fe7e8261dde` permits same-origin credentials for API calls on the exact protected Preview hostname while preserving Firebase bearer authorization and the existing credential mode elsewhere. The release checker now selects unconditional production rewrites.
- The scoped credential check and 23 targeted tests passed. Node tests passed 734 with 5 skips and the build passed. The aggregate `npm test` command separately failed the research catalog freshness gate on existing stale entries. Preview deployment `dpl_4Q9FJASGmjGkaKupUyk8fiC2ZqRh` reached READY.
- The signed-in dashboard still could not load a private profile after the rebuilt Preview was reloaded. No successful private write or backend enrollment decision was observed. Private persistence, plan acceptance, and physical Safari remain open. **NO-GO**.

### Review routing and Firebase account lookup diagnosis

- Protected Preview `/health` now resolves to the isolated Render review API and returned healthy with review backend commit `c7ca1c7bd83caf3732e2b153913ac402be2c08b9`. Health matching now tolerates a query string added by the proxy.
- Review-only redacted logs confirm private profile and document calls arrive with bearer authorization. The Firebase SDK signature check passes. Firebase Identity Toolkit `accounts:lookup` returns HTTP 400, which correctly fails closed as HTTP 401 before enrollment or storage access. The precise provider error code is not yet confirmed. The logs contain no tokens, account identifiers, or account bodies.
- The focused auth and HTTP tests passed 30/30. The account-lookup tests passed 10/10 and Render deployed lookup diagnosis commit `d8ede318317b7d9e3ea84098e2d0de4ee5d9b0da` to review only. Private workflow acceptance and physical Safari remain pending. **NO-GO**.

### First enrolled account private workflow acceptance

- The isolated Render review API rejected its old Firebase web key as invalid. The review service was updated with the protected Preview Firebase web client key and redeployed as `dep-dcb0hjdg1s2s73aprn7g`. The existing enrolled account then successfully loaded its private profile. Production configuration was untouched.
- The document form blocked a synthetic Northstar transcript before consent, accepted it after explicit consent and reopened it after page reload. The synthetic review record uses temporary isolated SQLite storage. Durability across service restarts or redeploys is outside this observed result.
- Frontend release candidate `6cb7382dc375037978a56fcfa79ade5e7c7d7604`, Vercel `dpl_7krWhsgmz2vfjWqu8MLpBTpZnuAS`, was READY. The deterministic workflow loaded the reviewed catalog, assessed Clarendon with missing evidence reported as unknown, displayed PathFinder next steps and created one application plan. The saved Clarendon plan reappeared after reload.
- The second-account private-record retest was blocked during browser sign-out by an interaction connection HTTP 401. The first account has a synthetic document and plan ready to verify against another enrolled account on the same review instance. Physical iPhone Safari, durability outside the temporary review storage and the stale catalog freshness gate remain open. **NO-GO**.
