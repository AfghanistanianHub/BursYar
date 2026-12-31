# Mission 57: final verification report

31 December 2026. Code: [#207](https://github.com/AfghanistanianHub/BursYar/pull/207), commit `aaa54b6`, draft and not merged.

**Result: the code is ready, but #207 must not merge yet.** The staging Firebase project does not exist, so a merge would stop the staging build. Merge authorization is not requested.

## What changed

| Area | Result |
|---|---|
| Build guard | Accepts staging only when Vercel reports `VERCEL_ENV=preview` and `VERCEL_TARGET_ENV=staging`. Unknown, missing or contradictory reports stop the build |
| Previews | Built with sign-in off. Any Firebase variable stops the build. Confirmed on a real Vercel build, which stopped because the production values still reach previews |
| Same-origin sign-in | `authDomain`, popup, redirect, proxy and security policy use the staging address and the staging project only |
| Security policy | Each address names only its own Firebase project. A policy naming both is refused |
| Staging set-up | One script fills in the project ID, proxy and policy. It refuses the production project |
| Deletion | Four gaps fixed, listed below |

No production setting, account, document, key or database was touched. No Vercel, Render or Firebase setting was changed. `main` is still `c0b52e9` and staging is still `d9dc911`.

## Document lifecycle: 176 of 176 checks pass

Run in English, Dari and Pashto at 390px, with the real Auth emulator, server, database and OCR.

| Requirement | Checked |
|---|---|
| Upload, cancel, retry | Yes |
| OCR, preview, editing | Yes |
| Deletion by keyboard, with focus kept in place | Yes. Automated only |
| Permanent deletion, on disk and in the tab | Yes, on SQLite, which staging uses. Production's Supabase store has its own unit tests with a simulated service |
| Persistence after refresh and sign-in | Yes |
| A deleted document does not come back | Yes |
| One account cannot reach another's document | Yes |
| Mobile layout and automated accessibility scan | Yes |

The same test on the earlier code failed on these four gaps, now fixed:

1. The card stayed when a later profile read failed.
2. A late list still counted the deleted document.
3. Profile facts stayed on screen when another tab had deleted the document.
4. The page picture of a deleted scan stayed in memory.

A low-contrast moment on the reader's review button was also fixed.

## Suites

| Suite | Result |
|---|---|
| Unit | 1,580 pass, 0 fail, 5 skipped (optional tools) |
| Emulator lane | 15 of 15 suites pass |
| Browser lane | 31 of 34 pass here. The other three are explained below |
| Release, storage and design lane | 15 of 15 pass, one after a rerun |
| Staging sign-in | 47 checks pass, with a stand-in project and simulated Google |
| GitHub | All 25 checks pass. The Vercel preview build stops, as intended until the settings change |

- `semantic-search-cancellation` failed on a port clash. It passes alone and on GitHub.
- `document-ocr-integration` fails here on one Pashto sample. An earlier run on the staging code failed the same way. It passes on GitHub.
- `mission42-tables` fails here the same way on the previous commit. It passes on GitHub.
- `mission52b-stability` failed once: at 360px in English with slow fonts, a decorative homepage ring sometimes shifts the layout (0.15, limit 0.1). The previous commit does it too, in 2 of 8 runs against 1 of 8 now. The full rerun passed 186 of 186. Not fixed.

One existing test fixture changed: its staging example had one policy shared by both projects, which is now refused. Every existing assertion was kept.

## Not verified

- A real Google sign-in on staging. It needs the project.
- Real phones and manual screen readers.

## Known limits

- Restoring an old database backup could bring back single documents deleted after it. The replay script covers whole-account deletion only.
- If an upload's reply is lost and the document is then deleted in another tab, the same text is refused until the tab is reopened.

## Before merge

The one list is `docs/mission57/OWNER-CHECKLIST.md` on #207.
