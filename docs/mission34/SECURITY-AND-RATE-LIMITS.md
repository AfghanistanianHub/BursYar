# Security and request limits (M30-PUB-04)

Limits are kept in memory in the single Node process. They need no paid service and no Redis.

## Limits

An invalid value keeps the default and is named in the startup log. No value switches a limit off, except the address limit, which starts off.

| Setting | Default | Range | What it bounds |
| --- | ---: | --- | --- |
| `BURSYAR_LIMIT_USER_PER_MINUTE` | 240 | 30 to 6,000 | All requests of one account |
| `BURSYAR_LIMIT_WRITES_PER_MINUTE` | 90 | 10 to 3,000 | Saves of one account |
| `BURSYAR_LIMIT_ASSESSMENTS_PER_MINUTE` | 60 | 6 to 3,000 | Eligibility checks of one account |
| `BURSYAR_LIMIT_HEAVY_PER_MINUTE` | 20 | 5 to 600 | Uploads, source reads, analysis, export and deletion of one account |
| `BURSYAR_LIMIT_USER_IN_FLIGHT` | 16 | 4 to 128 | Requests of one account at the same moment |
| `BURSYAR_LIMIT_ANONYMOUS_PER_MINUTE` | 600 | 60 to 60,000 | Requests without a token, all visitors together |
| `BURSYAR_LIMIT_ADDRESS_FAILURES_PER_MINUTE` | 60 | 10 to 6,000 | Failed sign-in checks of one address (inactive until the next row is set) |
| `BURSYAR_CLIENT_ADDRESS_MODE` | `off` | `off`, `socket`, `proxied`, `ingress` | How a trustworthy client address is found. Off means the address is unknown (Mission 37; the old hop count is retired) |
| `BURSYAR_LIMIT_AUTH_CONCURRENCY` | 16 | 2 to 128 | Token checks at the same moment |
| `BURSYAR_ROUTE_CONCURRENCY` | 4 | 2 to 64 | Work at the same moment, per kind of route |
| `BURSYAR_LIMIT_QUEUE` | 32 | 4 to 512 | Requests that may wait for a work slot |
| `BURSYAR_LIMIT_BODY_BYTES` | 48 MiB | 1 MiB to 1 GiB | Request bodies held in memory, all accounts together |
| `BURSYAR_LIMIT_CONNECTIONS` | 2,048 | 32 to 10,000 | Open connections |
| `BURSYAR_DOCUMENT_DB_MAX_BYTES` | 400 MiB | 1 MiB to 64 GiB | Size of the SQLite document file (a wrong value stops startup) |

`BURSYAR_ROUTE_CONCURRENCY` was misspelled in the code (M30-OBS-02). The right spelling now works and the old one is still read.

Unchanged: request bodies of 56 KiB in general, 160 KiB for a document and 400 KiB for a source import; 50 pages per PDF; 10 documents per account; 5 source reads per minute; header, request and idle timeouts.

## Why these numbers

- One dashboard load makes 12 to 16 requests, measured in the browser test. 240 per minute allows about 15 full loads in a minute.
- A per-minute allowance can be used at once and refills evenly, so a normal burst is not refused.
- With synthetic accounts on a 4-core machine, 100 students opening the dashboard at the same moment (900 requests) got no refusal and no dropped connection. The process used 109 MiB. See [INFRASTRUCTURE-AND-COST-REQUIREMENTS.md](INFRASTRUCTURE-AND-COST-REQUIREMENTS.md) for the figures and their limits.
- The first connection cap, 512, dropped legitimate connections in that test. It is now 2,048, and the body budget bounds the memory instead.

## What the student sees

HTTP 429 with a `Retry-After` header and `{error, code, retryAfterSeconds}`. `rate_limited` means the account's allowance is used up; `busy` means the server is full for a moment. The page says how long to wait, in English, Dari and Pashto, and keeps unsaved work.

Limits are applied before the body is read. If the student closes the page, waiting work is cancelled and its slot is released.

## Restarts and more than one instance

- A restart clears the counters, so an account can start a fresh minute.
- Two instances would each allow the full amount. Do not add a second instance before the owner has decided on shared limits.
- The AI quota is separate and durable.

## Before launch: the address limit

Mission 37 (M35-DEF-01) retired `BURSYAR_TRUSTED_PROXY_HOPS`: one proxy count cannot fit both a direct Render request and a request rewritten through Vercel, and a wrong count can collapse students into one bucket or accept a forged entry. Per-address limits stay **off** until the hosted topology is measured and an owner approves one of the trustworthy sources in [docs/mission37/SECURITY-REMEDIATION.md](../mission37/SECURITY-REMEDIATION.md). While the mode is `off`, unauthenticated traffic is bounded only for all visitors together, so one abuser can make signed-out calls fail for others. Signed-in students are not affected by that shared counter.

## Remaining security notes

| Item | State |
| --- | --- |
| Large network floods | Not solvable in the app; depends on Vercel and Render |
| Calling the Render address directly, past Vercel | Possible. All checks run in the Node process, so it gives no extra access |
| M30-SEC-02: inline styles in the content policy, action versions pinned by tag | Unchanged, low severity |
| M30-OBS-04: very small two-tab timing window in browser storage | Unchanged; the server's revision check stays the authority |
| M30-OBS-01: language-test expiry uses the server clock directly | Unchanged; server-authoritative, but not the shared evaluation time |

Tests: `tests/mission34-limits.test.js`, `npm run test:mission34-capacity`.
