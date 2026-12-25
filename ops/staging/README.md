# Protected phone-testing staging

Prepared, **not deployed and not approved**. Nothing here changes DNS, hosted
sign-in or infrastructure until the owner says yes. App code is unchanged from
`cfc9098`.

A tester opens `staging.borsiyeh.com`, gets a code by email (Cloudflare
Access), then signs in to BursYar with a made-up student account.

    phone -> Cloudflare Access -> worker.js (site files) -> server.mjs -> engine/server.js

| File | Purpose |
| --- | --- |
| `worker.js` | Checks the Access token and the person's end date on every request, serves the site, forwards `/api` |
| `wrangler.jsonc` | Cloudflare settings without any tester address or secret |
| `server.mjs` | Refuses production settings and anyone who skips Cloudflare, then starts the unchanged server |
| `build.mjs` | Builds the site for the staging Firebase project and refuses a production build |
| `accounts.mjs` | Creates, disables and deletes the made-up student accounts |
| `staging.test.mjs` | `node --test ops/staging/staging.test.mjs` |

## Rules

- This repository is public. Never commit tester addresses, passwords or the
  gate secret; they are stored only as Cloudflare and Render secrets.
- The website and the server must be built from the same commit.
- Made-up documents only. Storage is temporary and is wiped whenever the free
  server sleeps or restarts.
- Vercel protection stays exactly as it is.
- Research Studio staging needs its own hostname, Firebase project and Access
  application. Do not use a wildcard Access application.

## Settings

Render service `bursyar-phone-staging`: free plan, automatic deploys off, build
`npm ci --no-audit --no-fund`, start `node ops/staging/server.mjs`, health check
`/gate-health`.

    NODE_VERSION=24.22.1
    FIREBASE_PROJECT_ID=bursyar-phone-staging-<suffix>
    FIREBASE_WEB_API_KEY=<staging web key>
    BURSYAR_ORIGIN=https://staging.borsiyeh.com
    BURSYAR_DOCUMENT_DB=/tmp/bursyar-staging/staging.sqlite
    BURSYAR_STORAGE_SCOPE=review
    BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE=1
    GATE_SECRET=<random, 32 characters or more>

Cloudflare Worker `bursyar-phone-staging`: build `npm ci --no-audit --no-fund &&
node ops/staging/build.mjs` with `NODE_VERSION`, `VITE_FIREBASE_PROJECT_ID`,
`VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_APP_ID`; deploy `npx wrangler@4.177.0
deploy -c ops/staging/wrangler.jsonc`. Then set `ACCESS_AUD`, `TESTERS_JSON` and
`GATE_SECRET`. The site answers 503 until all of them exist.

`TESTERS_JSON` maps each address to its end date, at most seven days ahead:

    {"person@example.org": "2027-01-08T00:00:00Z"}
