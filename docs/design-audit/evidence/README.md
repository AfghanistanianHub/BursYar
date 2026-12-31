# Evidence

- `*.png`: screenshots of the audited build, or of #207 where the filename says so. All names and documents are synthetic. In full-page captures, fixed bars and the “Skip to main content” link can appear mid-page; that is a capture artefact.
- `data/`: raw measurements for the three builds (`verify-*`, where 207 and 208 are the PR builds), interface states, keyboard checks and fix trials (`fix2-*`).
- `harness/`: the scripts used. They are reference material, not part of the application or its test suite, and expect a local build path in the `CAND` variable.

The per-page results are in `../responsive-matrix.csv`.
