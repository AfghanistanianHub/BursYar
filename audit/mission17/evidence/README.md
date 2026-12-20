# Mission 17 raw regression evidence

- `raw/`: unedited stdout/stderr of every command in `../VERIFICATION-RESULTS.md`. Only `vite` proxy `ECONNREFUSED` noise from the stubbed `/api` was stripped, and the local checkout path was replaced with `<repo>`. Each file ends with `EXIT <code> (wall <s>)` where the command was timed.
- `scripts/`:
  - `independent-regressions.audit.mjs`, `final-regressions.audit.mjs` and `pr184-probes.mjs`: copied unchanged from the Mission 11 audit branch `claude/jolly-bohr-84w0q8` @ `141ebd5`.
  - `auth-probe.mjs`, `consent-contrast-repro.mjs` and `layout-sweep.mjs`: written for Mission 17. They use synthetic data only and make no network calls beyond a local static server.
- `screenshots/`: first-viewport captures (844 px high) of home and `#/find` at 390 and 1920 px in en/fa/ps, for RC `60dfb04` (`rc60dfb04-*`) and candidate `fc9d8cd` (`candidate-*`). Built locally with the API stubbed to 503. They are not hosted previews.

How to rerun (from a checkout of the candidate, with `npm ci` done):

```bash
BURSYAR_ROOT=$PWD node --test audit/mission17/evidence/scripts/independent-regressions.audit.mjs
BURSYAR_ROOT=$PWD node --test audit/mission17/evidence/scripts/final-regressions.audit.mjs
node audit/mission17/evidence/scripts/pr184-probes.mjs $PWD
node audit/mission17/evidence/scripts/auth-probe.mjs $PWD
npm run build && node audit/mission17/evidence/scripts/consent-contrast-repro.mjs dist candidate
node audit/mission17/evidence/scripts/layout-sweep.mjs dist candidate --axe
```
