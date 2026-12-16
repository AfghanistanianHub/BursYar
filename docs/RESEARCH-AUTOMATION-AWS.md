# AWS assessment for scholarship research monitoring

Status: **assessment only — nothing created or deployed.** No AWS credentials
or deploy authorization were provided in this cloud workspace, and the task
forbids creating recurring paid infrastructure without explicit authorization.
The existing Amazon Bedrock integration for student AI readings is untouched.

## Existing repository AWS footprint

- The only existing AWS integration is the optional Amazon Bedrock provider in
  `engine/providers.js` (`BEDROCK_REGIONS`: `us-east-1`, `us-east-2`,
  `us-west-2`), with its quota database migration and tests
  (`engine/bedrock-provider.test.js`). The noted project region is `us-east-2`.
- There is no AWS SDK client, EventBridge rule, Lambda, SQS, DynamoDB, S3,
  CloudWatch or CodeBuild resource in the repository.
- The repository's existing Amazon Amplify Gen 3 app `bursyar` in `us-east-2`
  posts pull-request preview builds (for example the PR #159 preview at commit
  `9baf86e`). That app is existing external infrastructure, has no configuration
  in this repository, and was not modified by this work.
- The existing scheduled research freshness check runs in GitHub Actions
  (`.github/workflows/research-freshness.yml`) and uses no AWS resources. Its
  separate read-only `monitor` job runs the monitor weekly with `--all-sources`
  and `--max-attempts=2`, keeps state and audit history in the Actions cache
  between runs, and uploads the queue, state and audit files as one artifact
  without committing or changing catalog dates. The monitor CLI can also be
  scheduled from EventBridge once authorized.

## Service-by-service assessment

| Service | Need | Decision |
|---|---|---|
| Amazon EventBridge | Weekly trigger for the monitor | **Use when authorized.** One schedule rule in `us-east-2` targeting the monitor Lambda is enough. Keep the existing GitHub Actions freshness gate for date-window enforcement; do not duplicate the same alerting in two places. Not created now because a schedule is recurring infrastructure and needs owner authorization. |
| AWS Lambda | Stateless run of the monitor CLI | **Use when authorized.** Node 24 runtime, one function, reserved concurrency 1, timeout 120 s, memory 256–512 MB. Package the CLI with locked dependencies (`parse5`, `ipaddr.js`) and the repository data files, or use a container image. No VPC attachment: public internet egress only, and the existing source fetcher blocks private/link-local addresses. No student data in request or environment. Not deployed. |
| Amazon SQS | Dead-letter handling for failed invocations | **Use as a DLQ only.** One standard queue with encryption, 14-day retention and a Lambda dead-letter config. It is not the main pipeline queue: there is one scheduled batch per week and no high-volume stream. A DLQ captures failed async invocations for CloudWatch alarms and human follow-up. Do not retry forever. Not created. |
| Amazon DynamoDB | Durable state, idempotency and review-queue queries | **Not required for the first single-writer deployment.** A versioned S3 object plus reserved concurrency 1 is enough for one weekly run; DynamoDB would be a redundant second store today. Add one on-demand table (`rowId` partition key, event/queue sort key, conditional writes, TTL only for transient items) only if multiple writers, concurrent schedulers or a review UI/API need atomic conditional updates and queries. |
| Amazon S3 | Immutable evidence snapshots, state and audit history | **Use when authorized.** One private, versioned, encrypted bucket in `us-east-2`. Prefixes: `state/latest.json`, `snapshots/<row-id>/<digest>.json` (exact excerpts/digests only, never full student documents), `audit/events-YYYY-MM.jsonl`, `queue/latest.json`. Lifecycle: keep audit records for a documented retention period; expire snapshots after that period. IAM allows only the monitor role to write its prefix and reviewers read-only access. Block public access; TLS-only bucket policy. Not created. |
| Amazon CloudWatch | Logs and failure alarms | **Use when authorized.** Log group with 30-day retention; alarms for Lambda errors, DLQ message count > 0, and invalid verification ledger/schema exit. Alarm action can be the existing operational email/SNS if one exists; do not create a redundant alerting stack. Not created. |
| AWS CodeBuild | CI for tests and packaging | **Not needed.** Existing GitHub Actions already runs `npm test`, the evaluation suite and the build. If the organization later mandates AWS CI, one on-demand CodeBuild project running the same commands and zipping the Lambda artifact is sufficient; no always-on project now. |
| Amazon Bedrock (existing) | Optional AI interpretation | **Do not use for research facts.** The monitor's deadline/eligibility evidence and verification ledger are deterministic. The existing Bedrock integration remains for student AI readings only. Any future use to draft reviewer notes must be off by default, use public source text only (never student documents), validate exact excerpts, label output as an unverified draft, and require human approval before any catalog change. No Bedrock calls were made by this work. |

## Minimal target architecture (not deployed)

```
EventBridge weekly schedule (us-east-2)
        │
        ▼
Lambda: BursYar research monitor (Node 24, reserved concurrency 1)
  ├─ reads public catalog rows + data/research-verifications.json
  ├─ fetches official HTTPS pages via engine/source-fetch.js
  │    (public-address DNS/socket checks, redirect/size/type limits)
  ├─ evaluates deadlines, requirement cues, duplicates, expiry, confidence
  ├─ writes S3: state, snapshots, audit JSONL, review queue
  └─ logs to CloudWatch; async failures -> SQS DLQ -> CloudWatch alarm
                          │
                          ▼
          Human reviewer exports/reads queue
          and changes the catalog through a reviewed PR
```

The monitor never edits the catalog. S3 state is the cross-run baseline; a
human opens a PR with evidence in `docs/RESEARCH-RECHECK-<date>.md` when a row
is genuinely re-read.

## Security controls for the AWS shape

- Least-privilege IAM role: S3 read/write only under the monitor prefixes, SQS
  `SendMessage` to the DLQ, CloudWatch Logs write. No Bedrock permissions.
- Function environment has no student data and no API keys; source pages are
  public web data. Secrets, if ever needed, belong in AWS Secrets Manager or
  Parameters Store and must not be committed.
- Egress is public internet only. The reused source fetcher rejects private,
  loopback, link-local and mapped addresses and verifies the connected peer
  address; a VPC with a NAT would add reachable private networks without
  benefit. Blocking address checks must stay in the Lambda package.
- Deterministic idempotency from the state digest and event IDs prevents
  duplicate audit events if a schedule retries. Lambda retries are bounded; the
  DLQ catches permanent failures after the retry limit.
- CloudWatch alarms and the review queue carry only public scholarship IDs,
  URLs, excerpts and digests — never student profiles or documents.

## Authorization and next steps

To deploy this design, the owner must explicitly authorize recurring AWS
resources and provide a deployment identity restricted to the resources above
in `us-east-2` (or another approved region). Recommended sequence:

1. Approve the EventBridge schedule, Lambda, S3 bucket, SQS DLQ and CloudWatch
   alarms, and the retention/cost budget.
2. Package the monitor CLI (dependencies plus `data/` files) and run a one-off
   dry-run in the target account; compare output with the local run.
3. Enable the weekly schedule, verify one clean run and one simulated failure
   alarm, then connect the queue to the reviewer workflow.
4. Keep Bedrock out of the fact path; evaluate any later AI drafting separately
   with human approval and exact-excerpt validation.

Until then, the monitor runs locally or in the existing GitHub Actions pattern
with zero AWS resources.
