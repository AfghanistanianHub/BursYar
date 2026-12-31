# Proposed mission: BY-16, design-system architecture

Not started. Needs its own approval.

**Problem.** Styles are spread over about 20 stylesheets that override each other by load order and selector strength. Correct-looking fixes can silently do nothing. Mission 56 met this again: the source-address field needed an extra, stronger rule because `v0-integration.css` sets its own colour.

**Baseline figures from the design audit:** 135 tokens, 17 of them unused; 435 raw colours; 124 distinct text sizes; more than 25 one-off shadows.

**Goal.** One place decides each visual value, with no intended change in appearance.

**Suggested steps, each its own pull request**
1. Record screenshots of all pages, languages and widths as the reference.
2. Put existing stylesheets into named cascade layers without editing rules.
3. Replace raw colours, sizes and shadows with tokens, one component family at a time, forms first.
4. Remove rules proven unused.
5. Add a check that rejects new raw colours and sizes.

**Start after** #207, #208, #209 and Mission 56 are merged. All of them edit the same files.

**Done when** screenshots match the reference except for approved differences, and all existing checks pass.
