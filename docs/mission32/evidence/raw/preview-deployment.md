# Candidate preview deployment record (observed 2026-12-23 UTC)

- Repository: `AfghanistanianHub/BursYar`
- Branch: `work/mission32-final-release-candidate`
- Commit built: `757c935c09bd469c11840a4ca0e9f1cc6b669a49` (docs/evidence head at push; application source tree equals `d0fcdb63...`)
- Vercel project: `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`), team `team_Y05xe0lqP2ATXkB4JLUNycKQ`
- Vercel status on the commit: **success**, context `Vercel`, description `Deployment has completed`, created/updated `2026-12-23T05:28:19Z`, status ID `62356580931`
- Vercel status target URL: `https://vercel.com/afghan-hub-s-projects/bursyar/CfUUTgrp8qmYdUH53PndV1bBU9AE`
- Deployment path ID in the Vercel target URL: `CfUUTgrp8qmYdUH53PndV1bBU9AE` (Vercel deployment ID form `dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`)
- Preview hostname (branch alias, from the Vercel Preview Comments check on the same commit): `bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`
- Branch preview URL: `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`
- Vercel Preview Comments check: completed/success, ID `158328064682`, 0 unresolved / 0 resolved feedback
- Deployment SHA: `757c935c09bd469c11840a4ca0e9f1cc6b669a49`

## Protection and boundary observation (no bypass used)

Unauthenticated requests made at 2026-12-23T05:29Z:

- `HEAD https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app/` → `HTTP/2 302`, `location: https://vercel.com/sso-api?url=...` (Vercel SSO; `x-robots-tag: noindex`).
- `HEAD https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app/health` → `HTTP/2 302`, `location: https://vercel.com/sso-api?url=.../health...` (Vercel SSO precedes the rewrite to the review backend).

Vercel Authentication is active on the candidate preview. No protection bypass, share link, SSO session or hosting/access-control change was used or created.

## Not observed / owner actions

- Vercel deployment metadata API/MCP could not be re-read at this time: the Vercel API requires an authentication token, and the device Vercel MCP session requires the owner to sign in again. The deployment facts above come from the GitHub Vercel commit status and the Vercel Preview Comments check on `757c935`.
- The preview page, rewrites and `/health` behind SSO were **not** exercised (M26-B01); Mission 28 performs hosted acceptance with an owner-authorized Vercel session.
- Review backend `bursyar-release-review` was **not** re-probed by Mission 32. Last recorded state (Mission 26): deployment `dep-dcldfel9fdbs73f0csig` at `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, persistent review SQLite, `BURSYAR_STORAGE_SCOPE=review`, origin allowing the Mission 24 preview host. The owner must confirm `BURSYAR_ORIGIN` allows this candidate preview origin before Mission 28; candidate backend tree equals `72d32c6`.
- Candidate preview hostname is not yet known to be added to Firebase Authentication authorized domains or branch-scoped Vercel Preview `VITE_AUTH_AUTHORIZED_HOSTS`; required only if Google sign-in/linking is in scope (owner action; see `PROTECTED-PREVIEW-RUNBOOK.md`).

- Amplify Gen 3 preview check `158328035833` was still `in_progress` at 05:42Z (15 minutes after start; AWS console deployment `b7p2wygivi`). It is an AWS infrastructure check, not an application-test job. Known repository state: Amplify Gen 3 previews hit the AWS account preview-branch limit (`BRANCH_LIMIT_EXCEEDED`), which is an infrastructure limit, not an application failure. Final state is on PR #194 checks.

## Final delivery update

GitHub CI for `757c935` completed: push run `51256413131` and pull_request run `51256460838` both **success** (all seven jobs green on both), Mission 31 audit run `51256413153` success (`reconcile`, no bot commit). Raw results: `ci-results.md`. The candidate is delivered in consolidated draft PR **#194** (https://github.com/AfghanistanianHub/BursYar/pull/194). A docs-only delivery commit updates the documentation with PR/CI/preview references and triggers its own CI run and Vercel rebuild of the same branch alias; the Vercel build used for hosted acceptance should be matched to the exact head commit shown on the PR page.
