# Mission 20 → Freebuff integration handoff

## What to integrate

- Commit `af4df23f35872c214fad03309ae91b9d1f840821`, one commit on top of `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`.
- Recovered branch on GitHub: `work/mission19-final-visual-refinement` (pushed by this audit, not merged). If that branch is unavailable, use the verified offline copy: the original ZIP (SHA-256 `d5428e9c4e5ad26ebdb64610c4770230a0d7d8489e44258c343ee05cb3ceaf0a`), whose bundle `mission19-final-visual-refinement.bundle` recreates the exact commit.
- Target: `work/mission18-release-ready-2026-12-20` (draft PR #187 → `main`). Do not target `main` directly.

## Steps

```bash
git fetch origin work/mission18-release-ready-2026-12-20 work/mission19-final-visual-refinement
git checkout work/mission18-release-ready-2026-12-20
test "$(git rev-parse HEAD)" = fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d   # stop if the RC moved; re-audit the delta
test "$(git rev-parse origin/work/mission19-final-visual-refinement)" = af4df23f35872c214fad03309ae91b9d1f840821
git merge --ff-only origin/work/mission19-final-visual-refinement
test "$(git rev-parse HEAD^{tree})" = c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e
```

Offline route: `git fetch <path>/mission19-final-visual-refinement.bundle work/mission19-final-visual-refinement:work/mission19-final-visual-refinement`, then run the same checks.

## Before pushing the RC

1. Re-run `npm test`, `npm run build`, `npm run test:evaluation`, `npm run test:evaluation:kit`, `node verification/public-route-matrix.mjs`, `node verification/account-dialog-focus.mjs` and `npm run test:auth-browser`. Expect 1,186 pass, 0 fail, 5 skipped, as long as no research row is overdue. After 2026-12-25 the research gate fails until the SFU row is rechecked. That is a data issue, not a Mission 19 regression.
2. Do not edit or weaken any existing test.
3. Leave `engine/`, auth, Firebase, hosting, Phase C policy and evaluation-clock files untouched. Mission 19 changed none of them.

## Optional P3 follow-ups (separate commit, only if the owner wants them)

- **M20-01:** in `src/workspace-refinements.css` §12, scope `.site .v0-story-visual{min-height:500px}` to `@media (min-width:901px)`, or add `min-height:0` to the §12 `@media (max-width:760px)` block. Then confirm the mobile hero height returns to the baseline (431 px EN at 390).
- **M20-02:** only after the owner picks the wording, use a neutral `<h3>` for the `checking`/`blocked` states. Any new Dari or Pashto text needs a native reviewer.
- **M20-03:** add an emulator scene that renders `.ai-consent[data-state="blocked"]` and `[data-state="available"]`, and assert that the disclosure is visible before consent controls appear.
- **M20-06:** add rendered assertions (single filter column at ≤639 px, RTL `#source-url` alignment, no overflow at 200% text at 1024 px) to `verification/public-route-matrix.mjs`.

## Do not

Do not merge to `main`, deploy, change hosting or deployment protection, enable Firebase providers, enable unresolved V4 or RULE policies, or claim native-language or screen-reader approval.
