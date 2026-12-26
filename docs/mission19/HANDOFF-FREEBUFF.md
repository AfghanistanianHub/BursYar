# Mission 19 — Freebuff Integration & Handoff (`HANDOFF-FREEBUFF.md`)

- **Repository**: `AfghanistanianHub/BursYar`
- **Target Integration Base Branch**: `work/mission18-release-ready-2026-12-20`
- **Exact Baseline SHA**: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Isolated Delivery Branch**: `work/mission19-final-visual-refinement`
- **Production / `main` Status**: **Untouched** (no merge into `main`, no production deployment, no Firebase/Vercel/Render configuration changes).

---

## 1. Changed Files Inventory (Strict Frontend / Tests / Docs Scope)

### Modified Source Files (5)
1. `src/approved-story-copy.js` — VIS-01: Dari (`با آنچه دارید` / `شروع کنید.`) and Pashto (`له هغه څه پیل کړئ` / `چې لرئ.`) natural heading splits eliminating orphaned prepositions.
2. `src/home-shell.js` — VIS-01: Space before `<br>` in all 7 split chapter/closing headings to prevent screen-reader word concatenation.
3. `src/ai-consent.js` — VIS-07: Explicit `data-state` attribute (`checking`, `blocked`, `signIn`, `available`, `consented`, `hidden`) and `note.hidden` gating so lengthy provider privacy text is hidden while checking or blocked/unavailable, and displayed whenever the server confirms `available` or `signIn`.
4. `src/documents.js` — VIS-03: Document-first mobile visual order — early manual-profile pill (`.document-quick-alt`) directly below `h2` + limits, essential `privacyNote` (`.document-privacy-note`) directly above `#document-consent`, supplementary `details.document-format` after `#document-upload-form`.
5. `src/workspace-refinements.css` — VIS-01..VIS-10: Balanced headings, FA/PS line-height polish, hero illustration contrast/clearance/example-pill, mobile `#documents` compaction, single-column `<= 639px` scholarship filters + RTL select chevron, scholarship card hierarchy, workbench surface alignment, compact AI consent `checking`/`blocked` bar, left-aligned LTR URL/email/password inputs in RTL, `320px` mobile drawer & scroll-bounded account dialog, and 200% zoom header wrapping.

### Added Regression Tests (1)
6. `tests/mission19-visual.test.js` — Automated unit assertions for VIS-01, VIS-03, VIS-04, VIS-07, VIS-08, VIS-09, and VIS-10.

### Added Documentation Deliverables (6)
7. `docs/mission19/VISUAL-AUDIT.md`
8. `docs/mission19/DESIGN-REFINEMENT.md`
9. `docs/mission19/RESPONSIVE-VERIFICATION.md`
10. `docs/mission19/ACCESSIBILITY-REPORT.md`
11. `docs/mission19/LANGUAGE-REVIEW-PENDING.md`
12. `docs/mission19/HANDOFF-FREEBUFF.md`

---

## 2. Applying Into `work/mission18-release-ready-2026-12-20`

### Option A — Direct Git Branch / PR (if pushed)
```bash
git fetch origin
git checkout work/mission18-release-ready-2026-12-20
git merge --no-ff origin/work/mission19-final-visual-refinement
```

### Option B — Offline Handoff Archive (`BursYar-Mission19-Final-Visual-Refinement.zip`)
If sandbox GitHub push permissions returned HTTP 403, apply from the verified ZIP archive:
```bash
# 1. Verify archive integrity
sha256sum -c SHA256SUMS.txt

# 2. Verify exact base commit
git checkout work/mission18-release-ready-2026-12-20
test "$(git rev-parse HEAD)" = "fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d"

# 3. Import from Git bundle (preserves exact commit SHA) OR apply patch
git checkout -b work/mission19-final-visual-refinement
git pull ./mission19-final-visual-refinement.bundle work/mission19-final-visual-refinement
# (Alternative: git apply --check mission19-final-visual-refinement.patch && git apply mission19-final-visual-refinement.patch)

# 4. Re-verify
npm test && npm run build && npm run test:evaluation && npm run test:evaluation:kit
node verification/public-route-matrix.mjs
node verification/account-dialog-focus.mjs
```

---

## 3. Remaining Defects & Unverified Assumptions

- **No P0/P1 visual or accessibility defects remain** across all 8 tested widths (`320`–`1920px`) and 3 locales (`en`/`fa`/`ps`).
- **Real assistive-technology testing not executed**: Automated `axe-core` and Playwright keyboard tests passed with 0 violations, but real macOS/iOS VoiceOver and Windows NVDA checks could not be executed in this headless Linux VM (manual procedure included in `ACCESSIBILITY-REPORT.md`).
- **Native Afghan Dari & Pashto linguistic sign-off pending**: Listed explicitly in `LANGUAGE-REVIEW-PENDING.md`.
- **Live Vercel preview hostname**: Local Vite preview and Firebase Auth emulator were verified; live preview deployment on `bursyar-git-work-mission18-release-*.vercel.app` was not modified and remains protected. Confirm Google-unavailable banner behavior on the new preview URL once deployed.
- **Sticky story-thread scroll on narrow Pashto (`390px`)**: The horizontal chapter strip `.v0-story-chapters` scrolls horizontally when 6 Pashto chapter labels exceed `390px`; `padding-inline-end: 8px` was added, though long chapter labels still rely on horizontal scroll inside the nav strip (not page overflow; page overflow is `0px`).

---

## 4. Manual Acceptance Checklist (Before Owner Approval / Merge)

- [ ] Verify clean fast-forward or merge onto `work/mission18-release-ready-2026-12-20` (`fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`).
- [ ] Inspect preview deployment on `390×844` mobile in EN, FA, and PS:
  - [ ] Homepage hero readiness illustration clear of captions/floating badges; `با آنچه دارید / شروع کنید.` and `له هغه څه پیل کړئ / چې لرئ.` wrap cleanly without orphaned prepositions.
  - [ ] `#/find` filter drawer shows single-column full-width selects with zero text truncation in Dari/Pashto.
  - [ ] `#/prepare` shows `Continue to profile` pill above the fold and upload form significantly higher on mobile, with privacy notice directly above the consent checkbox.
  - [ ] `#/check` aligns `https://` URL input to the left in Dari/Pashto and does not display the full Amazon Bedrock disclosure while checking or unavailable.
  - [ ] Account dialog at `320px` opens with focus on the primary button, scrolls cleanly within viewport height, and preserves Google-unavailable notice on unauthorized preview hostnames.
- [ ] Complete native Afghan Dari & Pashto review of items in `LANGUAGE-REVIEW-PENDING.md`.
- [ ] Run manual VoiceOver / NVDA smoke test from `ACCESSIBILITY-REPORT.md`.
- [ ] Confirm `engine/`, auth verification rules, Firebase settings, Phase C gates, and `main` remain untouched.
