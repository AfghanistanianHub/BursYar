# Research automation and source monitoring

Status: local implementation and verification only. Nothing is deployed to
production, and no recurring cloud infrastructure is created. The AWS design
evaluation is in [RESEARCH-AUTOMATION-AWS.md](RESEARCH-AUTOMATION-AWS.md).

## Purpose

This extends the existing research tools instead of replacing them:

- `scripts/check-research.mjs` remains the freshness gate. It still requires a
  dated evidence record for every shipped `lastCheckedAt`.
- `scripts/research-recheck.mjs` remains the one-row/whole-catalog re-read
  assistant. It never writes check dates.
- `scripts/research-monitor.mjs` and `scripts/research-monitor-lib.mjs` add
  scheduled official-source monitoring, change detection, duplicate detection,
  confidence classification, an append-only audit trail and a human-review queue.
- `engine/source-fetch.js` is reused for SSRF-guarded retrieval (HTTPS-only,
  public-address DNS and socket checks, redirect and size limits, signed
  receipts). The monitor does not add a second fetcher.
- `data/research-verifications.json` records exact official-source excerpts and
  SHA-256 digests for the eleven shipped rows reviewed on 2026-12-16.

The monitor never edits `src/research-data.js`, never advances a check date,
never publishes a discovery lead, and never merges duplicates.

## Usage

```bash
# Inspect a run without writing state, audit or queue files.
npm run research:monitor -- --dry-run

# Check one row and print the JSON summary.
npm run research:monitor -- --only=chevening-2027 --dry-run --json

# Check the recorded source URL plus every official URL in the verification ledger.
npm run research:monitor -- --all-sources

# Write state, queue and audit files under a chosen directory.
npm run research:monitor -- \
  --state=artifacts/research-monitor/state.json \
  --queue=artifacts/research-monitor/human-review-queue.json \
  --audit=artifacts/research-monitor/audit.jsonl
```

Options: `--now=YYYY-MM-DD`, `--only=id,id`, `--all-sources`, `--dry-run`,
`--json`, `--max-attempts=1..3`, `--state=path`, `--queue=path`,
`--audit=path`, `--help`. Invalid arguments exit 2 before any fetch or write.
Default output paths are under `artifacts/`, which is gitignored.

`--all-sources` can be noisy on pages that block automated clients; the default
checks each row's recorded `sourceUrl`, which is the page the catalog cites.

## Behaviour

| Capability | Implementation |
|---|---|
| Scheduled official-source monitoring | The read-only `monitor` job in `.github/workflows/research-freshness.yml` runs the CLI on the weekly schedule with `--all-sources --max-attempts=2`, so it checks the row's `sourceUrl` plus every official URL in the verification ledger. It restores the previous run's state and audit trail from the Actions cache, then saves them back so change detection compares against the previous run. It uploads the queue, state and audit files together as the `research-review-queue` artifact. It has `contents: read` only and never commits, edits the catalog or advances a check date. It reads public catalog rows and checks official URLs only. |
| Trustworthy discovery | `discoverScholarships` accepts a candidate only when its URL is HTTPS and its host matches an explicit trusted-institution allowlist. Leads get `reviewStatus: "needs_reverification"`, `verificationMethod: "discovery_lead_unverified"`, `lastCheckedAt: null` and human-review queue items. Nothing is published. |
| Deadline and eligibility change detection | Compares the previous state digest with the new pages: recorded deadline evidence, new date candidates when the row has no deadline, and requirement-like sentences (eligibility, nationality, age, visa, degree, deadline wording). Recorded deadline evidence may come from any official page in the verification ledger; the matched page URL is retained. Changes become events with exact before/after excerpts and are queued for review. |
| Evidence extraction and provenance | Exact excerpt, SHA-256 excerpt digest, page text digest, optional raw wire digest from the source fetcher receipt, requested/final URL, retrieval timestamp and confidence. The ledger validator rejects an excerpt whose digest does not match. |
| Duplicate detection | Deterministic URL canonicalisation plus token Jaccard similarity for titles and providers, with shared deadline/degree overlap. Output is candidate pairs for human review only; nothing is merged. |
| Confidence and uncertainty | `high` = primary page reachable, official host, no injection signal, recorded deadline found; `medium` = reachable with no recorded deadline; `low` = unreachable, blocked redirect, injection-like content, recorded deadline missing or a monitored secondary source unreachable. Every ledger record also carries named uncertainties. |
| Change history and audit trail | State snapshot (`state.json`) and append-only JSONL audit records with deterministic event IDs. Rerunning an unchanged page emits no new events. |
| Expired opportunities | A recorded deadline before `--now` marks the result `expired` and adds `expired_opportunity` to the queue. Rows are not deleted or silently changed. |
| Human-review queue | JSON queue items: `unreachable_source`, `blocked_source`, `needs_human_review`, `expired_opportunity`, `change_event`, `possible_duplicate`, `discovery_lead`, `discovery_duplicate`, `source_uncertainty`. Source-failure items include a `failureCode` such as `response_too_large`, `content_too_large` or `challenge`. All are `status: "open"` and `requiresHumanReview: true`. |
| Multilingual preparation | `prepareMultilingualContent` prepares English source content and empty `fa`/`ps` translator slots marked `UNREVIEWED`, plus existing catalog glossary labels. `aiTranslationUsed` is always `false`. Existing `researchCopy` key parity across en/fa/ps is tested. |
| AI interpretation boundary | AI output is never a verified fact. The ledger validator allows only `automated_source_read` and `human_source_check`, requires `aiInterpretationUsed: false`, and `evaluateAiInterpretation` always returns `acceptedAsFact: false`. |

## Verification ledger

`data/research-verifications.json` has one record per reviewed row with:

- `verifiedOn` (real ISO day, not in the future), `verificationMethod`
  (`automated_source_read` or `human_source_check`), `requiresHumanReview: true`,
  `confidence` (`high`/`medium`/`low`), `aiInterpretationUsed: false`.
- `sources`: official HTTPS URL, role, short exact excerpt (4–400 characters)
  and `excerptDigest` = SHA-256 of that excerpt. Unexpected source fields are
  rejected.
- `checks`: deadline, availability, funding, degree levels,
  nationality/eligibility, documentation, each with a status (`supported`,
  `uncertain`, `restricted`, `not_recorded`) and a note.
- `uncertainties`: non-empty strings surfaced in the review queue.

The validator also rejects private/personal fields (for example email, phone,
student profile, document text, guardian, passport number). The monitor's row
sanitiser keeps only public catalog fields before any fetch, state write or
audit write, so student profiles and private documents cannot enter the
monitoring system.

## Security and reliability safeguards

- **SSRF and unsafe URLs**: the CLI uses `createSourceFetcher` from
  `engine/source-fetch.js`. URLs must be HTTPS without credentials, ports,
  fragments or private hosts. DNS and connected peer addresses must be public.
  Redirects are limited and re-checked. The monitor also rejects a page whose
  final URL is not on the row's official URL host list.
- **Untrusted source content**: external pages are data. The monitor extracts
  only deterministic deadline/requirement evidence; instruction-like content
  (`ignore previous instructions`, `system prompt`, role overrides, assistant
  markers, secret exfiltration, active-content markers, control characters) is
  flagged and forces `needs_human_review` with low confidence. Flagged lines are
  excluded from extracted requirement sentences.
- **Prompt injection**: no model is called by the monitor. A future model step
  may only draft review notes from exact excerpts, with the source labelled
  untrusted and every result routed to a human.
- **No student data**: inputs are sanitised to public scholarship metadata.
  There is no upload, document reader or profile path in the monitor.
- **Duplicate processing and idempotency**: each run compares against the saved
  page/status digest. Event IDs are deterministic hashes of row, event kind,
  previous digest, new digest and change detail. Unchanged reruns emit no
  events. `--state` makes runs resumable; `--dry-run` writes nothing.
- **Bounded retries**: at most 3 attempts; only transient codes `timeout` and
  `busy` retry, with exponential backoff. `blocked_url`, `blocked_address`,
  content-type/size failures and other permanent errors are not retried. One
  failing row does not stop the others; a global concurrency limit of 2 protects
  source sites.
- **No weakening of the freshness gate**: `scripts/check-research.mjs`,
  `tests/check-research.test.js` and `tests/research-evidence.test.js` are
  unchanged. Re-dating still requires a dated record in `docs/`.

## Tests

`tests/research-monitor.test.js` covers ledger validation (including rejected
AI interpretations, invented excerpts, unsafe URLs, future dates and private
fields), row sanitisation, official-host redirect blocking, prompt-injection
handling, confidence classes, secondary official-page deadline matching,
failure codes in the queue, bounded retries, deadline/eligibility change
events, deterministic event IDs, idempotent reruns, expiry detection, retry and
failure simulation, unsafe URL non-fetch, duplicate detection, trusted-host
discovery, three-language preparation parity and an end-to-end mocked pipeline.
Existing research tests continue to cover the freshness gate, dated evidence
records, notes and catalog filters.

## Verification run on 2026-12-16

- `npm test`: 880 tests, 875 passed, 0 failed, 5 skipped; the research freshness
  gate reported 13 shipped rows and 0 overdue.
- `npm run test:evaluation`: 60 offline deterministic checks passed.
- `node --test verification/independent-evidence.test.mjs`: 41 passed, 0 failed.
- `node --test tests/research-monitor.test.js`: 19 tests, 19 passed, 0 failed.
- `npm run build`: passed.
- Live `node scripts/research-monitor.mjs --dry-run --now=2026-12-16 --all-sources --max-attempts=2`
  finished in 19 seconds. Results: MESPOM and Radboud `verified_automated`
  (high confidence); Chevening, Gates Cambridge, NYUAD, AUW and MMEG
  `automated_read_no_deadline` (medium); AUAF `unreachable [response_too_large]`;
  UTS Twente and SFU `unreachable [content_too_large]`; ADB-JSP
  `unreachable [challenge]`; KAUST `unreachable [unsupported_encoding]` on this
  run because its server returned a compressed response; Yenching
  `needs_human_review` because the shared extractor returned only site
  navigation from the extension notice. No page was claimed as verified when
  it could not be read, and source-failure queue items carried their
  `failureCode`.
- Earlier live state/queue/audit write run on 2026-12-16 and two successful
  `workflow_dispatch` runs (`49728140786`, `49728240064`) confirmed the
  restore/save cache path, artifact upload and append-only audit behavior.
- No new AWS resources were created and no AWS credentials are present in the
  workspace. The existing Amazon Bedrock provider is unchanged. The repository's
  existing Amazon Amplify Gen 3 preview for PR #159 was built in `us-east-2` by
  the connected Amplify app.

## Current limits

- Automated source reads are not human checks and never create an eligibility
  decision. Catalog rows keep `reviewStatus: "needs_reverification"`.
- fa/ps translations are not drafted by AI and remain UNREVIEWED pending a
  fluent reviewer.
- Some official sites use JavaScript or bot challenges; the monitor reports
  them as `unreachable` for human review rather than bypassing them.
- `engine/source-fetch.js` caps extracted article text at 12,000 characters and
  responses at 512 KiB; pages above either cap fail closed and are queued with a
  `failureCode`. The Wix-hosted AUAF pages are about 1.3–2.3 MiB, so the monitor
  reports AUAF as `unreachable [response_too_large]`; UTS Twente and SFU exceed
  the extracted-text cap (`content_too_large`); ADB returns a bot challenge
  (`challenge`); compressed responses such as KAUST can return
  `unsupported_encoding`. Each fails closed for manual review.
- The separate security PR #155 introduces a larger research-page reader
  (`scripts/research-page.mjs`: 2 MiB wire, 200,000 extracted characters and
  compressed-response support) and changes the shared `engine/source-fetch.js`.
  This branch does not edit or duplicate those shared files while #155 is open.
  Integrating that documented interface after #155 lands is the next step for
  the monitor's size and compression limits.
- Some official pages place the article body outside the semantic landmark the
  shared extractor chooses. The Yenching extension notice currently extracts as
  navigation only, so its row stays in human review; the extractor is shared
  with PR #155 and is not changed here.
- Discovery has no live feed configured. Callers must pass candidates and an
  explicit trusted-host list.
- AWS deployment is not performed. See the AWS assessment and authorization
  requirements.
