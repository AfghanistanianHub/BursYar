# Dependency remediation

Fresh audit on 2026-12-24 with `npm audit`. The fix was `npm audit fix` without `--force`. No version range in `package.json` changed.

| | Before | After |
| --- | ---: | ---: |
| Critical | 1 | 0 |
| High | 2 | 1 |
| Moderate | 14 | 11 |
| Total | 17 | 12 |
| **In shipped code (`npm audit --omit=dev`)** | **0** | **0** |

CI runs `npm audit --omit=dev` on every push and fails on any finding.

## Fixed

| Package | Severity | Change |
| --- | --- | --- |
| `cross-spawn` | Critical | 7.0.6 → 7.1.2 |
| `ws` | High | 8.22.0 → 8.23.4 |
| `firebase-tools` | carrier of most findings | 15.34.1 → 15.40.0, same major |
| `hono`, `@hono/node-server`, `semver`, `glob` and related | Moderate or carried along | Minor or patch updates |

The update of `firebase-tools` brought `chokidar` 3 → 4 and `readdirp` 3 → 4. These are major versions, chosen by `firebase-tools` itself, and used only by that development tool. All new files come from registry.npmjs.org.

## Left open: `tar` (high) and 11 moderate findings

All come from `firebase-tools`, which is used only for local and CI emulators.

| Question | Answer |
| --- | --- |
| Why not fixed? | `firebase-tools` 15 requires `tar` 7; the fixed versions are 8.0.2 and later. `npm audit fix` cannot cross that range. For most of the others npm offers only a downgrade to `firebase-tools` 13. Forcing either would be an uncontrolled major change |
| Can it be exploited here? | The `tar` findings concern **unpacking** a hostile archive. In the installed `firebase-tools`, its own code calls `tar` in one place, to **create** an archive for Firebase App Hosting, which BursYar does not use. The other findings need hostile file patterns or archives given to the tool |
| Who is exposed? | A developer machine or CI runner, never a student or the server. CI has read-only repository permission |
| What to do | Do not run `firebase-tools` on archives from strangers. Take the next `firebase-tools` 15 or 16 release that moves to `tar` 8, with the emulator suites run again |

Remaining launch risk: low. It does not block public beta.
