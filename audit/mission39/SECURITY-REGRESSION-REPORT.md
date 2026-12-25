# Security regression report

## Mission 37: client address and rate limits

Script: `scripts/proxy-adversarial.mjs`. 0 failures.

| Attack or check | Result |
| --- | --- |
| 20,000 random forged `X-Forwarded-For` prefixes | Resolved address never changed |
| Untrusted peer, all entries trusted, malformed right-hand entry | No address resolved (safe) |
| `X-Real-IP`, `Forwarded`, `CF-Connecting-IP`, `True-Client-IP` and similar | Ignored |
| Changing the forged address on every request, end to end | Still limited after 10 bad sign-ins |
| Duplicate `X-Forwarded-For` lines | The last, trusted one is used |
| Ingress mode with a missing or wrong secret | No address resolved |
| Proxy diagnostic | Hidden (404) without the token and outside the review service; no raw addresses |
| Logs | No addresses |

**Limits that remain**

- **D-13 (P2)** `BURSYAR_CLIENT_ADDRESS_MODE` defaults to `off`. In that mode, 700 bad-token requests from one caller were all answered 401 and never slowed by address. Only the global 600 per minute limit for requests with no token, and the cap on simultaneous sign-in checks, apply. This is a safe default because it cannot be spoofed, but the per-address protection does not exist until the hosted proxy chain is measured and the mode is set.
- **D-14 (P2)** The application does not enforce origin isolation. In `ingress` mode, direct requests without the secret were not refused: a valid student got 200 and 100 bad tokens got 401. It must come from the hosting network or a future refusal in code.
- **D-17 (P3)** In `ingress` mode without the explicit client header, the first forwarded address is used, so the ingress must overwrite that header, never append.
- **D-18 (P3)** Each IPv6 address has its own allowance: 500 addresses in one /64 network gave 500 allowances.
- **D-19 (P3)** Students sharing one address share the limit. A valid student received 429 after someone else on that address exhausted it. This matters for mobile carriers and universities.

## Document processing

Production build with the exact headers from `vercel.json`. Scripts: `scripts/hostile-files.mjs`, `scripts/ui-reprocess.mjs`.

| Input | Result |
| --- | --- |
| PDF with JavaScript, launch and link actions | Text read; nothing ran; no request |
| PDF naming a remote image and an injected font matrix | Nothing fetched or run |
| 14,400 pt page, 5,000 pages, page-tree loop, truncated file | Refused with a clear message |
| HTML renamed to PDF, SVG renamed to PNG | Refused |
| 30,000 x 30,000 image | Refused, no memory growth |
| **12,000 x 12,000 image, 17.6 KB file** | Refused, but only after about 550 MB was allocated (D-16, P3, predates the PR) |

## Private documents and external providers

- **0 off-origin requests** and **0 CSP violations** in every document run, in all three languages.
- The upload body contained only `text`, `mime`, `consent`, `extractionMethod` and `requestId`, plus page numbers for PDFs. No image, preview or original file was sent.
- The PR's product code adds no network call, browser storage write, `eval` or raw HTML insertion.
- Previews stay in memory and are cleared on save, cancel or a new file.

Limit: this shows what the code does with made-up files. It is not a review of hosted logs.

## Dependencies and assets

- Neither PR changes `package-lock.json`. All 899 locked packages have integrity hashes and come from the npm registry.
- `npm audit --omit=dev`: 0 vulnerabilities. Including development tools: 12 (11 moderate, 1 high, in `tar`); these are not shipped to students.
- The served OCR language files and worker match the pinned packages byte for byte.
- npm registry **signatures were not verified**: a required host is blocked in this environment.
- **D-12 (P2)** A browser that already used OCR keeps the old model in IndexedDB under a name with no version. After the upgrade it neither downloaded nor used the new file. Clearing the CDN or HTTP cache, as the staging guide says, does not fix this, and a rollback has the same problem.

## CSP note (P3, D-20)

`connect-src` names the production API host in every environment, including review. Requests are same-origin today, so this is only wider than needed.
