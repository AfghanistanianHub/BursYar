# Mission 52B — Low-Bandwidth Benchmarks

> **UPDATED BY FINAL RECONCILIATION (2026-12-28):** CLS/font-swap layout stability is now instrumented in `verification/mission52b-stability-browser.mjs`: Chromium 186/186 pass (max CLS 0.0755, limit 0.10), WebKit 156/156 geometry pass, Firefox 84/84 geometry checks with font-swap geometry NOT VERIFIED (engine ignores `size-adjust` on `local()` fallback faces). Low-bandwidth benchmark final rerun result is in `VERIFICATION-RESULTS.md`; the “CLS not instrumented” limitation below is historical.

**Date:** 2026-12-28  
**Script:** `verification/mission52b-low-bandwidth.mjs`  
**Baseline JSON:** `docs/mission52b/evidence/benchmarks/baseline-ede8a74.json`  
**After JSON:** `docs/mission52b/evidence/benchmarks/after-final.json`  
**Intermediate JSON (kept for traceability):** `docs/mission52b/evidence/benchmarks/subagent-integrated-after.json`

## Method

- Browser: Playwright Chromium (only browser used for this benchmark).
- Local CDP network throttling approximation, viewport 390x844, production `dist` served locally.
- Conditions:
  - **400 kbit/s**: 50,000 bytes/s, 150 ms RTT;
  - **1.6 Mbit/s**: 200,000 bytes/s, 60 ms RTT;
  - **offline/reconnect**: offline start, no false app shell, reconnect succeeds;
  - **slow-feedback**: while the application bundle is delayed, localized slow-connection guidance appears.
- Languages: English, Persian/Dari (`fa`), Pashto (`ps`).
- Modes: cold load (fresh context/cache) and warm load.
- Repeats: 3 runs per language/condition for cold, warm and reconnect; report contains median, worst and best. Failure target is **first visible text <= 2500 ms** for both median and worst at 400 kbit/s.
- Baseline was measured from `ede8a74`; after was measured from the final production build on 2026-12-28.

## Results — first visible text (ms, 3 runs)

### Cold load at 400 kbit/s

| Language | Baseline median | Baseline worst | After median | After worst | Result |
|---|---:|---:|---:|---:|---|
| English | 5696 | 5700 | 476 | 496 | PASS (<= 2500 ms) |
| Persian/Dari | 5732 | 5776 | 468 | 472 | PASS (<= 2500 ms) |
| Pashto | 5736 | 5736 | 460 | 464 | PASS (<= 2500 ms) |

### Cold load at 1.6 Mbit/s

| Language | Baseline median | After median |
|---|---:|---:|
| English | 1532 | 192 |
| Persian/Dari | 1696 | 192 |
| Pashto | 1624 | 176 |

### Warm load (median ms)

| Language | 400 kbit/s baseline | 400 kbit/s after | 1.6 Mbit/s baseline | 1.6 Mbit/s after |
|---|---:|---:|---:|---:|
| English | 312 | 236 | 176 | 120 |
| Persian/Dari | 356 | 244 | 344 | 284 |
| Pashto | 336 | 228 | 416 | 220 |

Warm runs are cache-warm local measurements and vary run to run; every cold 400 kbit/s worst run passed the target. App-shell readiness was slower than first-text paint (EN/FA/PS 400 cold medians `appShellReadyMs` 3832/3863/3821 ms) because the boot splash paints meaningful brand/direction feedback before the full application bundle is ready; the benchmark gates first visible text and slow-connection guidance separately.

## Asset and font observations

| Language | 400 kbit/s cold transferred bytes baseline -> after | Requests baseline -> after | Fonts observed after |
|---|---:|---:|---|
| English | 290,409 -> 302,482 (+12,073, ~4%) | 10 -> 11 | Inter 400/600/700 + Newsreader; no Arabic-script files |
| Persian/Dari | 419,703 -> 348,637 (-71,066, ~17%) | 17 -> 16 | No Newsreader or bold/medium Latin UI files |
| Pashto | 552,179 -> 481,113 (-71,066, ~13%) | 17 -> 16 | No Newsreader or bold/medium Latin UI files |

- The HTML no longer preloads Latin font files for every language; font CSS and `@font-face` policy in `src/fonts.css` limit downloads by language/script.
- The boot splash in `index.html` and its Vite plugin in `vite.config.js` render localized brand, language and text direction before the main bundle finishes; it is hidden after the app shell renders and does not remain as a false app shell on offline start.
- OCR and PDF runtimes stay lazy-loaded; no OCR model was deleted or weakened.

## Pass/fail checks

After (`after-final.json`): **19/19 checks pass**:

- EN/FA/PS 400 kbit/s cold median and worst first visible text <= 2500 ms (6 checks);
- EN loads no Arabic-script font files; FA/PS load no Newsreader or bold/medium Latin UI files (3 checks);
- boot splash hidden after app shell renders, localized language/brand/direction, and slow-connection guidance appears for EN/FA/PS (9 checks);
- offline start does not show a false app shell and reconnect succeeds (1 check).

Baseline (`baseline-ede8a74.json`): 10 checks, 8 fail (the baseline predates the new gates and shows the original 5.7 s first-text delay and Latin font downloads in FA/PS). The baseline JSON is retained as measured, not altered.

## Reproduce

```bash
source /tmp/pw-env.sh
npm run build
node verification/mission52b-low-bandwidth.mjs --label=after-final --runs=3 --langs=en,fa,ps
```

CI runs `npm run test:mission52b-low-bandwidth` (`--label=ci --runs=2 --langs=en,fa,ps`) in the dedicated `mission52b` job.

## Limitations

- This is **CDP throttling in local Chromium**, not a physical phone, real cellular network or Safari/WebKit timing.
- Only Chromium was benchmarked; WebKit/Chromium functional suites exist, but no WebKit timing comparison is claimed.
- Cached/warm results vary with local cache and run order and should not be read as a strict regression between individual runs.
- Slow-connection feedback and first-text paint were measured on synthetic throttling; real 2G/3G radio behavior (latency spikes, connection handoff) was not tested.
- Cumulative Layout Shift (CLS) and font-swap layout stability were **not** instrumented in this benchmark. There is no quantitative CLS result here. The responsive/RTL suites check for horizontal overflow and caption/counter overlap at each width, and the boot splash provides an early localized shell, but the Phase 4 no-layout-shift requirement remains a visual/structural check, not a measured CLS score.
