# Mission 41/42 final consolidation

Date: 2026-12-26
Status: consolidated student-facing release candidate ready for independent
review. **Not merged, not deployed, not promoted.**

## 1. Authoritative baseline and candidate commits

| Item | Exact value |
| --- | --- |
| Draft PR | https://github.com/AfghanistanianHub/BursYar/pull/203 (base `work/mission34-public-beta-readiness`) |
| Authoritative baseline branch | `work/mission41-final-closure` |
| Baseline SHA | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` |
| Baseline CI | https://github.com/AfghanistanianHub/BursYar/actions/runs/51874092747 (success) |
| Mission 42 remediation branch | `claude/gracious-cori-kdbnoy` |
| Remediation SHA | `a9fc223b877e5fefe59c852298cb921efeca180e` |
| Remediation CI | https://github.com/AfghanistanianHub/BursYar/actions/runs/51890718470 (success) |
| Merge base | `cfc90982e7e46ff92872bc9a3eab9c52853b9591` |
| Divergence | baseline 6 commits ahead, remediation 4 commits ahead |
| M42 fix source commit | `c6c2f9a760f4b584b9324a746488f153e60e7ade` (`Fix Mission 42 document findings M42-01 to M42-06`) |
| M42 integration commit | `5555377ed7834d6aac7a347f7bb0d4df5d14708c` (applies M42-01..06 onto the Mission 41 baseline) |
| Parallel OCR-language implementation | `5906c4290f383cfdc7425240a9a6c20ff75c4b44` (`src/ocr-language.js`, combined `eng+fas+pus` automatic worker, detection metadata, override UI, benchmark, 11 pending translation rows) |
| OCR docs commit | `c8b26de` (Mission 42 OCR closure and benchmark docs) |
| Reconciliation merges | `25b8c8f2401837c702e70a9730870d3c091034db` (M42 audit fixes + OCR-language work), `752fa8e` (docs), `dff3bbba` (PNG/race-test fixes) |
| WebKit PNG/D-16 fix | `33e90e89b2bbd034a05349cf70aaabd6798a9049` (`Report a damaged PNG as invalid before the dimension guard`) |
| PNG header + Pashto race test fix | `e0267b246a339715c02e11d1eed6b8e9cfe9b7db` (`Keep oversize headerless PNGs and uncached Pashto OCR race tests working`) |
| Remote tip before final merge | `0eb0b92046be0259a0326d2cb61bbf24735c6166` (parallel-branch docs head; its CI 51901739778 passed verify/emulator/WebKit/integration and failed only the Mission 25 faint-scan noise check) |
| Intermediate green code candidate | `36f499d2101105caeb9d530f5831cc97c7184ce9` (merge of both lines + automatic wordless-noise gate); CI push [51903103451](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903103451) and pull_request [51903108868](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903108868) both **success** |
| Readability and test/docs commits | `7327813a95fbe145c4e83c6dbca0314f38e84fb7` (medium-confidence stray-mark readability guard), `754492d` (benchmark/verification docs), `189205ad1f03fe3dda027fb6f0b571437f13c7cc` (19/50-page unit test and five handoff docs) |
| Merge code head | `9d598294020f3bf468ea9bb62d7f86984aaa8a67` (merge of `189205a`, `7327813`, `754492d`; both illegible-scan guards) |
| **Final code head** | `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (keeps manual medium-confidence OCR readable for review and flags unmarked Arabic under manual mixed/combined choice as ambiguous; 1,437 tests) |
| Final code CI | Local full `npm test` 1,437 tests / 1,432 pass / 0 fail / 5 skipped, build, benchmark, OCR integration and browser suites passed; GitHub Actions results for final code head `6cf3b89` and the documentation tip are recorded on PR #203 and in `FINAL-REGRESSION-RESULTS.md` |

## 2. How the work was reconciled

1. Fetched `origin/main`, `origin/m41` (`work/mission41-final-closure`) and
   `claude/gracious-cori-kdbnoy`; verified the exact SHAs, ancestry, merge base,
   tree IDs and baseline CI runs above.
2. Kept PR #203 and its base branch. The Claude branch was **not** merged and
   was **not** used to replace PR #203. A branch merge would have reverted
   Mission 41 D-13..D-21 fixes and the PR #197 proxy hardening already present
   on the baseline.
3. Extracted only the M42 code patch from `c6c2f9a` and applied it with
   `git apply --3way --index` onto the Mission 41 baseline. The patch applied
   cleanly; semantic conflicts were resolved by hand (see
   `MISSION42-RECONCILIATION.md`). `5555377` carried M42-01..06 plus the first
   OCR-language fix.
4. A parallel line of work from the same baseline (`5906c42` and `c8b26de`)
   implemented OCR document language as a pure module with one combined
   `eng+fas+pus` worker, conservative language detection, review/override UI
   and a before/after benchmark. It merged the M42 work through `25b8c8f` and
   the PNG/race fresh fixes (`33e90e8`, `e0267b2`) through `dff3bbb`.
5. CI on `33e90e8` exposed two problems: the D-16 over-limit PNG unit test
   expected a header-only probe to report `imageDimensions`, and the Pashto
   model-race test no longer saw a network fetch after auto mode warmed the
   combined worker. `e0267b2` fixed both (integrity check only after a complete
   IHDR; clear the cached Pashto entry before pausing its fetch).
6. CI on `e0267b2` and on `0eb0b92` showed the remaining real-browser failure:
   the Mission 25 faint-scan test produced wordless glyph noise with ordinary
   confidence instead of manual transcription. `36f499d` merged the parallel
   combined-worker implementation and added the automatic wordless-noise gate
   (at least one 3+ letter word and >=40% word-like tokens; manual choices are
   left untouched); CI on `36f499d` was green. `7327813` added a second guard
   in `hasReadableText` (below 80 overall confidence, require a word confidence
   >=60), `189205a` added the 19/50-page regression and handoff docs, and
   `9d59829` merged those lines with refreshed evidence from `754492d`.
   `6cf3b89` fixed the review finding that manual choices must keep the legacy
   medium-confidence readability threshold and that manual mixed choices over
   unmarked Arabic stay ambiguous.
7. Copied `audit/mission42/` from `claude/gracious-cori-kdbnoy` unchanged as
   review evidence. The reports there describe the separate branch; their
   claims are reconciled against this candidate in `MISSION42-RECONCILIATION.md`
   and `docs/mission42/`.
8. PR #197 and PR #198 changes were **not** duplicated. The baseline already
   contains PR #197 hardening; only the M42 patch content from `c6c2f9a` was
   applied on top of it.

## 3. Candidate contents

- M42-01 scanned-document provenance survives text editing.
- M42-02 valid JPEG with trailing metadata accepted; truncated/malformed
  rejected.
- M42-03 finished pages kept when later pages exceed dimensions or text limits;
  unread pages and reasons named.
- M42-04 student-edited lines attributed to `user_declared` /
  `corrected_by_user` / empty `claimIds`, while keeping uncertainty for
  picture-read values.
- M42-05 damaged PNG reported as invalid; sound undecodable PNG still offers
  the low-memory path; header-only over-limit probe still reports the size
  limit.
- M42-06 owner export includes `profileHistory`; family export excludes it.
- OCR language-selection fix (`5906c42`, merged in `36f499d`, `9d59829` and `6cf3b89`):
  - `auto` is the default in every interface and never follows the interface
    language; manual English, Dari, Pashto and mixed choices remain.
  - `src/ocr-language.js` parses selections, maps `auto`/`mixed` to the pinned
    combined `eng+fas+pus` worker, and detects English, Dari, Pashto and mixed
    scripts from local OCR text only.
  - Uncertain detection (ambiguous Arabic without markers, manual script
    mismatch, confidence below 70, short auto text, no text) stays in review
    with `language_uncertain`; the review pane shows the detected language and
    offers a per-page language override that reprocesses only that page and
    keeps edit protection.
  - Automatic wordless noise is refused as empty (`plausibleAutoText` word/
    token gate) and auto-mode stray marks below 80 overall need a credible
    word (>=60) in `hasReadableText`; unreadable/faint scans keep the existing
    manual-transcription path instead of showing garbage. Manual language
    choices keep the legacy readability threshold and bypass the noise gate,
    while manual mixed choices over unmarked Arabic stay in review.
  - All OCR runs locally from self-hosted `public/ocr` assets; no external AI
    service or document upload is added. Previews/detection are never uploaded
    and OCR documents stay `not_verified` with pending claims.
- All Mission 38/39/40/41 OCR work, auth/storage security, per-address rate
  limiting OFF, public enrollment OFF, eligibility unknown semantics,
  server-authoritative clock, account isolation/erasure, EN LTR and FA/PS RTL,
  دانشگاه/پوهنتون terminology and translation-review gates are preserved.

M42-07 (Pashto mobile layout shift) remains **OPEN** pending measurement on
physical Android and iPhone devices. No emulator result is claimed as physical
device evidence.

## 4. Deployment safety verification

Before pushing, the connected Vercel integration was queried read-only:

- Project `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`, team
  `afghan-hub-s-projects`) links `AfghanistanianHub/BursYar` and has
  `productionBranch: "main"`.
- Production aliases include `bursyar.vercel.app`; the production deployment
  observed was from `main` (`c0b52e954389ab2ba1b6a1fee7a994497a1d5254`).
- `staging.borsiyeh.com` is a preview domain bound to
  `work/mission34-public-beta-readiness`, not to `work/mission41-final-closure`.
- A branch push creates only a Preview deployment (target `null`, branch alias,
  Vercel Authentication `all`). Therefore pushing
  `work/mission41-final-closure` cannot change the production deployment or
  `staging.borsiyeh.com`.

No merge, deploy, promote, production-config, DNS, Firebase, Render, Supabase
or AWS change was made. No paid service was enabled. Admin Studio and Research
Studio were not modified.

## 5. Verification and blockers

See `FINAL-REGRESSION-RESULTS.md` for local command exits, test counts and
GitHub Actions run/job evidence. See `REMAINING-RELEASE-GATES.md` and
`docs/mission42/REMAINING-RELEASE-GATES.md` for owner gates and Mission 42
limits. Remaining blockers:

- M42-07 open on physical devices.
- All 382 translation rows, including the 11 Mission 42 OCR-language rows
  (`ocrLanguageAuto`, `ocrLanguageMixed`, detected/uncertain labels, override
  copy), remain `PENDING` with 0 human approvals.
- Mission 41 owner gates (legal review, public-beta enablement, deployment and
  production configuration approvals) are unchanged and still closed.
- Independent review of this consolidated candidate has not yet happened.
- Chromium 159 ran locally for Mission 25/38/39/40/41/42 and local-PDF suites;
  WebKit, emulator and physical-device evidence comes from GitHub Actions or
  remains owner work.

## 6. Rollback

This candidate is not deployed. If it is later merged and deployed:

1. Frontend rollback follows `docs/RELEASE-TOPOLOGY-AND-ROLLBACK.md` section 7:
   Vercel dashboard → project `bursyar` → Deployments → promote the recorded
   previous production deployment after confirming it is the intended pair.
   Never unpublish the hostname or weaken Vercel Authentication.
2. Backend rollback follows the same document: Render → `bursyar-api` → deploy
   the previously accepted commit SHA and confirm `/health`.
3. Code rollback before deployment: revert `6cf3b89`, merge `9d59829` and the
   documentation commits (or return the branch to
   `4e03bf39876e2b00b8dbac585ce033dedb3f953a`) and do not merge. No schema
   migration was added by this candidate; records saved before these fixes are
   not rewritten.

## 7. Stop point

Work stops after delivery of this verified consolidated candidate for
independent review. Mission 43 is not started. PR #203 is not merged.
