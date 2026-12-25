# Staging integration handoff

## Decision

- **Combined PR #197 + PR #198: NO-GO.**
- **PR #198: NO-GO** until the exit criteria below are met.
- **PR #197: CONDITIONAL GO** for protected staging on its own.

This is advice. Merging, deploying and changing hosted settings need the owner's approval.

## PR #197: conditions

1. Merge only into `work/mission34-public-beta-readiness`, never `main`. Confirm the head is still `ae8b848`.
2. Deploy with `BURSYAR_CLIENT_ADDRESS_MODE` **off**, and use the token-protected diagnostic on the review service to record the real proxy chain.
3. Choose `proxied` or `ingress` only from that record. Then repeat the spoofing test against staging, from two different networks.
4. Until step 3 is done, do not describe per-address limiting or origin isolation as active.
5. If `ingress` is chosen, the ingress must set the explicit client header and overwrite `X-Forwarded-For`, and direct access to the origin must be closed at the network.

Roll back by setting the mode to `off`; no data changes.

## PR #198: exit criteria

| Defect | Proof required |
| --- | --- |
| D-01 | `test:mission25-pdf` passes unchanged on GitHub, and every later `browser` step runs and passes |
| D-02 | A browser test with **real** OCR reprocesses a photo and finds one copy of the text |
| D-03 | A 50-page scan that hits the limit keeps its finished pages, labelled partial; 19 pages finish at 700 MB in `pages.mjs` |
| D-04 | A first photo finishes at 1.5 Mbit/s in `slow-net.mjs` |

Smallest path: go back to the smaller models (which also makes D-12 harmless for this release), fix the empty-text rule and photo reprocessing, and return partial results. Fix D-05 to D-12 before beta students use the feature. D-08 to D-10 are small changes in the same file.

## When both are ready

1. Merge PR #197 first, then update PR #198 from the target. The order does not affect the result: today both orders give tree `6b2094b`.
2. Keep all four added `package.json` scripts: `proxy:measure`, `test:mission38`, `test:mission38-browser`, `benchmark:mission38`.
3. Add `test:mission38-browser` to CI; it is not there today.
4. Re-run the whole suite on the **merged** commit and require green CI.
5. On protected staging, with made-up documents only: one photo and one 19-page scan on a low-cost Android phone and an iPhone, in English, Dari and Pashto.

## Still open

- The owner's original 19-page PDF has not been tested. It should be read on the owner's own device; the text stays in the browser until they choose to save.
- Fluent review of the new Dari and Pashto wording.
- Research sources must be read again by 4 January 2027 or CI will start failing on 7 January, according to the Mission 34 record.
- The earlier Mission 36 launch blockers are outside this decision and still stand.
