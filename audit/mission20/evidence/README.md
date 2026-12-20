# Mission 20 evidence

- `raw/`: command output. `phase-a-recovery.txt` covers archive, bundle, ancestry and patch equivalence. `npm-test-*`, `build-*`, `evaluation-*`, `layout-sweep-*` and one file per browser or emulator suite are named after the suite. `m17-*` are the reused Mission 17 audit scripts. `probe-fbf4ab6.json` and `probe-af4df23.json` hold the side-by-side metrics. Local absolute paths were stripped.
- `scripts/`: the harnesses used. Run them from a directory where `node_modules` resolves to the repository's: `node m20-probe.mjs <dist> <label> <shotDir>`, `node layout-sweep.mjs <dist> <label> --axe --shots <dir>`.
- `screenshots/before-after/`: Mission 18 (left) next to Mission 19 (right), same harness and viewport.
- `screenshots/baseline-fbf4ab6/` and `screenshots/candidate-af4df23/`: extra single-build views at widths Mission 19 did not capture (home at 320 and 1920, filters at 768, 200% zoom at 1024).
- `delivered/MANIFEST.txt`: the archive's own manifest. The Mission 19 before and after screenshots stay in the original ZIP. All 72 baseline screenshots from this audit, plus the full probe set, are in the project's shared files (`mission20/`).

All screenshots use synthetic or public catalog data with the API stubbed. No personal data is included.
