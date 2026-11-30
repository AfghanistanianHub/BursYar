# Persona journeys and rendered evidence

Seven student personas are exercised end to end, through the API and through the
browser. One persona is not enough: the qualification rules, the guidance and the
plan steps depend on which evidence is present, missing or contradictory, and the
language record changes the verdict and the actions independently of the academic
record.

| Persona | Profile | What it proves |
| --- | --- | --- |
| `grade-12` | Afghan Grade 12 graduate, graduation certificate not yet issued | General secondary classification, missing-certificate guidance, review route without a test result |
| `class-14` | Class 14 vocational graduate (technical_vocational) | Vocational progression guidance, no invented degree equivalence |
| `interrupted` | University student, attendance ended before completion | Interrupted study stays `unknown`, actions ask for a transcript before any equivalence |
| `no-transcripts` | Graduate with unavailable transcripts | Transcript barrier and evidence request, no qualification claim without the document |
| `contradictory` | Two records disagree on completion/institution | Conflicts are surfaced per field, the classification is not silently chosen |
| `disputed` | Document claim rejected during review | Rejected evidence does not become a fact; the language record keeps the conflict visible |
| `unknown-equivalency` | International postgraduate record | `equivalency` stays not established, guidance requests institution-specific recognition |

Each persona has its own hashed account. No request is authenticated as another
persona, and the journeys assert that profiles and document libraries never
bleed across owners.

## The chain each persona runs

`verification/persona-journeys.mjs` (no browser):

1. Upload a synthetic academic record (and a language certificate where the
   persona has one) through `POST /api/documents`.
2. Extract it, read the claim review, accept/correct/reject the fields.
3. Read `GET /api/profile`, `GET /api/qualification` and `GET /api/language`.
4. Evaluate the reviewed scholarship (`POST /api/evaluate`), including
   `qualificationActions` and `languageGuidance`.
5. Build the durable plan with `buildAssessmentPlan`, save it on device A and push
   it to the account (version CAS, request id).
6. Open device B, pull the plan, complete a step there, push, and pull on A.
7. Trigger explicit reassessment and confirm the plan steps are re-derived from
   the new evidence rather than duplicated.
8. Delete the plan and confirm the deletion propagates and is not recreated.

Run it with `npm run test:personas`. The last run printed `{"ok":true}` with all
seven personas and every check in the chain.

## Browser journeys

`verification/persona-browser.mjs` repeats the visible half for all seven
personas: sign-in, documents route, academic record, language record, guidance,
reader review history, and one plan per persona written through the account API
and rendered on the assessments route.

It also runs:

- an axe scan (`wcag2a`, `wcag2aa`, `wcag21aa`) on the populated `class-14`
  record with zero violations;
- the matrix `class-14` × `en`/`fa`/`ps` × 320/390/768/1024/1440/1920 px, with a
  page-level horizontal-overflow assertion in every cell;
- zero unexpected page or console errors across the run.

Run it with `npm run test:personas:browser`. These two persona scripts are run
manually; the standing CI `browser` job runs the dashboard, visual-matrix,
document, OCR, preview and accessibility suites. The persona run writes 27 PNGs to
`verification/artifacts/personas/` (git-ignored, like the other evidence
directories):

- seven `<persona>-en-1440.png` full pages;
- eighteen `class-14-<locale>-<width>.png` matrix cells;
- `plans-en-1440.png` and `plans-fa-390.png` with the saved plan, its progress
  and the qualification/language steps.

Chromium needs its system libraries. This workspace had no root access, so the
libraries were extracted into `/tmp/chrome-libs` and the fonts config into
`/tmp/fonts`; the run used
`LD_LIBRARY_PATH=/tmp/chrome-libs/root/usr/lib/x86_64-linux-gnu FONTCONFIG_FILE=/tmp/fonts/fonts.conf`.
On a normal machine `npx playwright install --with-deps chromium` replaces that.

## Language record

`engine/language-profile.js` assembles the student's language record from the
private profile and the review decisions: the accepted tests (IELTS Academic,
TOEFL iBT, Duolingo, Cambridge), their original scales and section scores, the
test date and cycle position, the certificate claim and its review status,
institutional waiver evidence, conditional-offer evidence, conflicting language
claims and the reviewed policy for the scholarship.

The server decides the verdict. The browser renders `GET /api/language` and never
converts a score, applies an exemption or decides eligibility. A missing result,
a result outside the cycle, a below-threshold section and a disputed record each
produce their own barrier, evidence request and reassessment trigger.

The panel's action, evidence, reassessment and alternative-route text is
localized for English, Dari and Pashto, and the saved-plan card localizes the
language step's evidence and trigger the same way. Only an unknown barrier code
falls back to the engine's reviewed English sentence. The academic record also
localizes the server's classification code (`technical_vocational` and the
degree levels) for display; it never derives or renames the classification.

## Plan steps

`src/assessment-plan.js` maps the qualification guidance codes and the language
barrier to stable plan steps:

- `qualification:<code>` for each guidance action (`ask_for_accepted_transcript_evidence`,
  `ask_about_vocational_progression`, `request_institution_specific_recognition`,
  `ask_for_accepted_graduation_evidence`, `clarify_conflicting_records`);
- `language:<barrier>` for the language guidance.

Each step carries the code it came from, the evidence it needs and the condition
that would close it. `withReassessment` reopens a completed step whose condition
changed or disappeared and drops steps whose condition no longer exists, so a
second assessment does not duplicate actions.

## Durable deletion

The plan archive now keeps per-owner watermarks (`plan_meta.pruned_through`,
`plan_meta.erased_at`) that survive tombstone pruning. A create whose
`evaluatedAt` is older than the watermark is refused as `stale`; a tombstoned id
is refused unless the client sends `confirmNew`. The client never recreates a
deleted plan on its own, and the dashboard shows the conflict with an explicit
"revive" action. History is bounded (64 KiB) and the outbox is byte-bounded
(256 KiB), so capacity failures settle one operation instead of blocking the
queue.

## Not proven here

- Every record is synthetic. No real student document, issuer check or
  institutional decision is involved.
- Sign-in is the browser test's mocked auth surface; real Google OAuth is not
  exercised. `npm run test:workspace` still covers the Auth emulator separately.
- The live backend could not be probed: `bursyar-api.onrender.com` did not
  resolve during this run, and `bursyar.vercel.app` answers `302` to Vercel SSO,
  so no deployed behaviour was verified.
- Dari and Pashto copy remains unreviewed by a fluent reviewer
  (`docs/TRANSLATION-REVIEW.json`).
