# Canonical branch: findings and proposed correction

**Recommendation: name `work/mission34-public-beta-readiness` as the integration branch.** `docs/SINGLE-SOURCE-OF-TRUTH.md` has not been edited, and no branch was changed.

| | `work/restore-approved-ai-studio-hero` | `work/mission34-public-beta-readiness` |
|---|---|---|
| Head | `b0183d05cdd3d309c31630abb3782aba96a91535` | `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` |
| Commits the other lacks | 0 | 315 |
| Relationship | Fully contained in the other branch | Contains it |

`main` (`c0b52e954389ab2ba1b6a1fee7a994497a1d5254`) is also fully contained, 231 commits behind.

## Were approved features lost?

Nothing is recoverable only from the old branch. Eleven hooks in its homepage no longer appear in today's homepage. Each traces to a later commit that changed it on purpose:

| Hooks | Changed by |
|---|---|
| `#country`, `#detail`, `#explore`, `#level`, `#sample-listing`, `#sample-results`, `#search` | `c88e30b`, 14 December: removed the three fictional sample scholarships |
| `v0-ring` | `f3eba09`, 16 December: homepage coherence work |
| `v0-example-badge` | `ed9e10a`, 18 December: one way of drawing statuses |
| `v0-ecosystem` | `21b0f31`, 20 December: Mission 16 |
| `v0-system-disclaimer` | `b36a5e9`, 26 December: audit fixes |

I read the history, not the approvals behind it. Please confirm these removals were wanted. `src/catalog.js` was the only source file removed.

## Proposed text

Replace the second bullet under "Canonical sources" with:

> - Approved integration branch for ongoing work: `work/mission34-public-beta-readiness`. Always inspect the live branch HEAD before modifying anything; do not assume an old SHA is current.
> - Historical branch: `work/restore-approved-ai-studio-hero` (`b0183d05`). Every commit in it is contained in the integration branch. Keep it for reference; do not develop on it, delete it or restore from it.

## Other places that still use the old name

- `RELEASE.md:10`
- `docs/CLOUD-WORKSPACE.md`, `docs/CLAUDE-CODE-HANDOFF.md`, `docs/AUDIT-REMEDIATION.md`
- Workflows: `bursyar-cloud-audit.yml`, `bursyar-cloud-verification.yml`, `motion-primitives-install.yml`, `recovery-verification.yml`
- Open pull requests #129, #130 and #131 target it and need a separate decision.
