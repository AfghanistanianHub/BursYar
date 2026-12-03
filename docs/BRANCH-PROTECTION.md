# Branch and production safety

This record closes the branch-safety gap that allowed a development push to
advance `main` and create a production deployment on 2026-11-30.

## 1. What happened

The delivery tool `cloud_git push` defaults an omitted branch to the repository
connection's **starting branch**, which is `main` — not the checked-out branch.
A push without `branch:` therefore sent the candidate HEAD to `main`. The
repository had no branch protection or ruleset on `main`, so GitHub accepted it,
and the project's Vercel git integration created and promoted a production
deployment from it.

The branch was reset and production was rolled back with the owner's explicit
authorization. Section 7 of `docs/RELEASE-READINESS.md` records the incident.

## 2. Observed repository and deployment state — 2026-11-30

| Surface | Observed | Consequence |
| --- | --- | --- |
| `main` branch | `protected: false`, classic protection `enabled: false` | A push can advance `main` directly |
| Repository rulesets | none | No server-side required review or status checks |
| Vercel project `bursyar` | production branch `main`; `gitProviderOptions.createDeployments: "disabled"` yet a push to `main` still produced a production deployment | Treat every `main` push as a production deploy; do not rely on the dashboard label alone |
| Render `bursyar-api` | `autoDeploy: false` in `render.yaml` | A GitHub push does not deploy the backend; deployment is explicit |
| Workflows | `web-checks.yml`, `bursyar-cloud-verification.yml`, `recovery-verification.yml`, `bursyar-cloud-audit.yml`, `research-freshness.yml`, `ocr-vendor-candidate.yml` | None deploys or writes to production; `research-freshness` opens an issue; no deployment secret is exposed |

No repository permission, ruleset, Vercel setting or production service was
changed while collecting this evidence.

## 3. Local fail-closed guard

`scripts/dev/push-guard.mjs` is the development-command guard. It refuses:

- a missing destination (`branch_required`);
- `main`, `master`, `production` and `prod`, including `refs/heads/main`
  (`protected_branch`);
- any destination outside the authorized integration allowlist
  (`branch_not_authorized`);
- deletions (`delete_refused`), force flags (`force_refused`), non-branch refs
  and non-fast-forwards (`non_fast_forward`);
- malformed names such as `-upload` or `work/../main` (`invalid_branch`).

The default allowlist is the repository's two authorized integration
destinations:

```
work/restore-approved-ai-studio-hero
work/academic-profile-workspace
```

Widen it only for a branch the owner has authorized:

```sh
BURSYAR_ALLOWED_PUSH_BRANCHES="work/restore-approved-ai-studio-hero,work/new-candidate"
```

Install the tracked hook once per clone:

```sh
npm run hooks:install   # git config core.hooksPath .githooks
```

Check an intended destination before a tool-mediated push:

```sh
npm run guard:push -- --branch work/academic-profile-workspace
```

Use it as a rejection test: `--branch main` must exit non-zero. The guard is
also covered by `tests/push-guard.test.js`, which builds a throwaway repository,
runs the real hook, and proves that an authorized branch passes while `main`, a
deletion and a non-fast-forward fail.

Delivery rule for this repository: **every** `cloud_git push` must pass
`branch: "work/academic-profile-workspace"` (or the other authorized branch)
explicitly. Never omit it.

## 4. Required repository protections (owner action)

The local guard cannot stop a tool or a person that bypasses Git hooks. The
server-side controls below are required. They change repository permissions, so
the owner must apply them; this workspace did not.

Create a repository ruleset targeting `refs/heads/main`:

| Setting | Required value |
| --- | --- |
| Enforcement | Active |
| Target branches | `refs/heads/main` (include), no exclusions |
| Restrict deletions | On |
| Block force pushes | On |
| Require a pull request before merging | On |
| Required approvals | 0 if the owner is the only reviewer; otherwise 1 |
| Require review from Code Owners | On if `.github/CODEOWNERS` exists |
| Require status checks | `verify`, `emulator`, `browser` from **BursYar web checks**; add `verify` from **BursYar recovery verification** |
| Require conversation resolution | On |
| Require linear history | Optional; `merge --no-ff` is used, so leave off unless the workflow changes |
| Bypass list | Empty. Do not add the delivery app or an administrator bypass |

Also protect the integration branch
`work/restore-approved-ai-studio-hero` with the same required checks, while
leaving `work/academic-profile-workspace` and other `work/*` branches pushable
by the delivery app.

For Vercel, either keep production deploys manual (the current
`createDeployments: "disabled"` setting is not sufficient on its own) or require
approval before a production promotion. Do not point the production branch at a
development branch. For Render, keep `autoDeploy: false` and deploy only the
tested `main` commit from the dashboard.

## 5. Verification

```sh
node --test tests/push-guard.test.js
npm run guard:push -- --branch main                 # must fail
npm run guard:push -- --branch work/academic-profile-workspace  # must pass
```

A passing local guard is not proof of repository protection. Confirm the
ruleset in **Settings → Rules → Rulesets** and record the result here.
