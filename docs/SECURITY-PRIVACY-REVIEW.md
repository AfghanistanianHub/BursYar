# Security and privacy review (engineering record)

Scope: what BursYar sends where, what it stores, and which gates enforce it.
This is an engineering record, not a security certification or legal privacy
assessment. Unverified items are labeled **UNVERIFIED**.

## Provider data boundary

The provider sees **only pasted public source text**. Per `engine/evidence.js`
(`evidencePrompt`), the model message is `{untrustedSource: text}`:

| Datum | Sent to provider? | Evidence |
|---|---|---|
| Pasted/fetched public source text | Yes | `engine/evidence.js` |
| Source URL | No (attribution only) | `engine/evidence.js:15-17` |
| Student UID / tokens | No | `engine/evidence.js`, [HACKATHON-READINESS](archive/HACKATHON-READINESS-2026-10-28.md) |
| Profile / documents / quota state | No | `engine/evidence.js` |
| Private personal details (name, nationality, residence) | No | `engine/evidence.js`; asserted per provider in `engine/provider-gateway.test.js` |
| Credentials / raw errors | No (allowlisted diagnostics only) | `engine/capabilities.js` |

The outbound request is built from the reviewed source text and a static prompt
only. `engine/provider-gateway.test.js` populates a private store with a document,
a profile fact and personal details, then inspects what each real provider
serialiser actually sends and asserts none of those values appear.

## Enforcement gates (in request order)

1. **Auth** — `engine/auth.js`: Firebase Admin verification; emulator hosts
   throw; `bursyarDemo` claim + aud/iss + non-anonymous enforced. A
   password-provider session is never enrolled until Firebase reports its email
   verified, even when the pilot claim is present.
2. **Trusted policy** — `engine/trusted-policy.js` + `engine/provider-policy.js`:
   24h verified window, adult caller+subject, active consent (matching
   version/provider/subject), allowlisted country, jurisdiction allowed,
   Standard models only. Evaluated **before** prompts, quota, or provider call
   (`engine/http.js`).
3. **Privacy screening** — `engine/presidio.js`, mandatory for every external
   provider. Only an explicit `false` from the scanner permits a third-party
   call; a detection is a `422`, and an absent, failing, timed-out or
   non-boolean answer is a `503` with no model request and no quota reserved.
   The scanner uses labelled email, phone, passport, date-of-birth, address,
   full-name and Afghan Tazkira/national-ID patterns in English, Dari/Pashto;
   it is not a comprehensive personal-data detector. See
   [PRIVACY-SCANNER-DEPLOYMENT.md](PRIVACY-SCANNER-DEPLOYMENT.md) for the
   separate installation, runtime readiness and deployment requirements.
   The authenticated `GET /api/privacy/scanner` route runs two fixed synthetic
   probes and reports only fixed readiness fields; it accepts no source text,
   calls no model and reserves no quota. Deterministic assessment remains
   available when the scanner is failing.
4. **Spending + quota** — `engine/spending.js` triple-gate;
   `engine/remote-quota.js` (Supabase CAS RPC, SHA-256 UID) or `engine/quota.js`
   (SQLite WAL, owner-only). No retries or refunds; failures consume the
   reservation.
5. **Adapter** — `engine/meta.js`: pinned endpoint, `stream:false`, low
   reasoning, strict `bursyar_evidence_v1` schema, 128 KiB cap, single deadline.
   `finish_reason=length` is a hard failure.
6. **Evidence validation** — `engine/evidence.js`: exact-substring excerpts,
   Dari/Pashto script checks, verbatim deadline/funding; output carries
   `requiresHumanReview=true`, `selection.complete=false`.
7. **No fallback** — no provider/model fallback exists; the only fallback is the
   offline deterministic path (`engine/deterministic.js` on reviewed catalog).

## Storage

- Documents: Supabase (service-role RPC, RLS, SHA-256 owner hash) XOR local
  SQLite (0600); 10-doc cap; labels parsed, authenticity never asserted
  (`engine/documents.js`, `database/durable-documents.sql`).
- Firestore rules (`firestore.rules`, **UNVERIFIED whether applied to
  production**): published-only scholarship reads; drafts/review logs denied;
  default deny including user data.
- No Firebase token is forwarded to Supabase; Supabase keys are server-only;
  no `VITE_*` secrets (`.env.example` taxonomy; `engine/private-config.js`
  enforces owner-only 600 files or env JSON, mutually exclusive).
- Auth persistence defaults to browser-session persistence; "Keep me signed
  in on this device" explicitly opts into local persistence of the Firebase
  refresh token until sign-out (`src/auth.js`, `src/auth-persistence.js`). No
  password is stored by BursYar; Firebase handles credentials.

## SSRF boundary (source retrieval)

Every hop of a redirect chain is validated, not only the first. `engine/source-fetch.js`:

- **Scheme and shape** — HTTPS only; credentials, explicit ports, trailing-dot
  and percent-encoded hostnames, and URLs over 2048 characters are refused
  (`sourceURL`). Applied to the original URL and to every redirect target.
- **DNS** — every resolved address must be public unicast; a host that resolves
  to both a public and a private address fails closed (`resolvePublic`).
- **Pinning** — the connection is made to the validated address, and the peer
  actually connected to is re-checked against it, so a DNS rebind between
  resolution and connect is refused (`connection_denied`).
- **Redirects** — at most 3, each re-resolved and re-validated; loops detected.
- **Response** — 512 KiB wire cap for interactive previews (2 MiB for the
  operator reader), decoded size capped by `maxOutputLength`, UTF-8 only, and
  `text/html`/`text/plain` only. Compressed bodies are accepted only by the
  explicitly configured research transport, never by the preview path.
- **Content** — a page that answers HTTP 200 but is a "not found" page is refused
  (`softNotFound`), and pasted text that does not match its cited address raises
  a warning (`src/source-match.js`). Neither is bypassed by the operator reader.
- **Receipts** — the receipt is signed over the requesting user, the final URL,
  the text digest and the retrieval time; `verify` re-checks all four, so a
  receipt cannot be replayed for another account, another address or edited text.

## Known limits and UNVERIFIED items

- **UNVERIFIED**: production applied-state of Firestore rules and Supabase SQL;
  backups unconfirmed.
- **UNVERIFIED**: currently-serving Render/Vercel SHAs (no hosting API access).
- **UNVERIFIED**: whether any live deployment has the mandatory privacy scanner
  installed. The authenticated `GET /api/privacy/scanner` probe now reports only
  fixed readiness fields; `GET /health` still does not report scanner readiness.
  Until an owner provisions `BURSYAR_PRESIDIO_PYTHON` and confirms that probe,
  every external AI reading is fail-closed.
- **Not comprehensive PII detection**: the reviewed pattern set covers labelled
  email, phone, passport, date of birth, address, full name and Afghan
  Tazkira/national ID in EN/FA/PS. Unlabelled details and other national-ID
  formats can pass; institution addresses/names may be flagged by reviewed
  labels. Human review of the pattern set is pending.
- Human semantic + Dari/Pashto fluency review pending
  (`docs/TRANSLATION-REVIEW.json`: `PENDING_HUMAN_REVIEW`).
- Live document file-upload UI check unfinished.
- Meta geo-policy flag: serving Afghan-located end users via Meta is
  restricted; deterministic/self-hosted path required unless authorized
  ([HACKATHON-RELEASE-HANDOFF.md](archive/HACKATHON-RELEASE-HANDOFF.md)).
- All six [release gates](archive/MISSION-01-RELEASE-GATES.md) recorded at the time remain **BLOCKED**.
