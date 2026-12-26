# Mission 42: independent consolidated release audit

Date: 25 December 2026. Nothing was merged, deployed or published. Admin Studio (PR #199) and Research Studio (PR #201) were not touched.

> **Update:** M42-01 to M42-06 were fixed after this audit. See [FIXES.md](FIXES.md). The findings and decisions below describe the code as it was audited.

## Decision

| Question | Decision |
| --- | --- |
| Protected staging integration | **CONDITIONAL GO.** Not ready today: the combined commit does not exist on GitHub yet. Conditions are in [STAGING-GO-NO-GO.md](STAGING-GO-NO-GO.md) |
| Real student documents | **NO-GO.** Fix M42-01 and M42-04 first; the legal and privacy gates also apply |
| Public release | **NO-GO.** Every human and hosted gate is still open |

## The Mission 41 candidate was not found

No branch, tag, pull request or commit message on GitHub holds a commit that combines #195, #197 and #198. The only "Mission 41" files are old, unrelated documents under `docs/archive/`. So this audit tested a merge made locally:

| Item | Value |
| --- | --- |
| Local audit merge (never pushed) | `cb75454fcd8425c5b5adefb0a8113ff31074c220` |
| **Tree to compare against** | `807e05f6c3431ea3516f94ab81283e17ad847d48` |
| Parents | `ae8b848` (#197) and `cfc9098` (#198) |
| Conflicts | None |

If a Mission 41 commit exists elsewhere, compare `git rev-parse <commit>^{tree}` with this tree. A different tree has **not** been audited.

## Lineage

| PR | Head | State | Contains |
| --- | --- | --- | --- |
| #195 | `4bfdd761c0202d7e303b0feface4032357cce73b` | Open draft, base `2155bf5` | Mission 34, and #196 |
| #197 | `ae8b848137dc3f437a53a722167bbd171b4e9adf` | Open draft, base `4bfdd76` | Mission 37 proxy work. **In no other branch** |
| #198 | `cfc90982e7e46ff92872bc9a3eab9c52853b9591` | Open draft, base `4bfdd76` | Mission 38 (`e8376a0`), #200 and #202 |

The fixes for the Mission 39 findings are in #200 and #202, labelled Mission 39 and 40. Both are merged into #198. This audit treats them as the "Mission 41 fixes".

Branch `claude/project-thread-jiwjyk` (`aca014f`) is #198 plus staging files under `ops/staging/`. It has green CI but **does not contain #197**.

## Results

- All four Mission 39 P1 findings were reproduced on the original commit, and none occurs on the combined code.
- Of D-01 to D-12: nine are closed, two are partly closed (D-03, D-11) and one can only be reduced (D-06). D-13 to D-20 are still open.
- 51 of 53 test commands passed. The two failures are one layout defect in Pashto that already exists in #195.
- Accounts stay separate, unverified email is refused, and deletion removes the data from the database file.
- Seven new findings: no P0, no P1, four P2 and three P3.

## New findings

| ID | Severity | Finding | New or old |
| --- | --- | --- | --- |
| M42-01 | P2 | In a scanned PDF, an edit that changes the text length removes the "read from a picture" mark from **every** value. Accepted values are then stored without the check mark. The screen says page numbers are lost, but not this | Gap in the D-11 fix |
| M42-02 | P2 | A JPEG with extra bytes after its end marker is refused as "Invalid image file". Some phones, including Samsung models, are known to add such bytes. Tested with made-up files, not a real phone | Old, also in #195 and main |
| M42-03 | P2 | One oversized page, or passing the 48 KB text limit, throws away all pages already read. A timeout or crash keeps them | Old; gap in the D-03 fix |
| M42-04 | P2 | If a student changes a number in the text box and accepts it, the profile records it as `document_extracted`, not as the student's own value. It is still `not_verified` | Old, also in #195 |
| M42-05 | P3 | A damaged PNG gives the message "check your connection" | Not compared |
| M42-06 | P3 | Up to 20 earlier versions of the profile are stored but missing from the data download, and the download text does not say so. Deletion does remove them | Not compared |
| M42-07 | P3 | The Pashto home page jumps while loading: 0.37 at 390 px, where the project limit is 0.1. The check is not part of pull-request CI | Old, also in #195 |

### Where, and a suggested fix

- **M42-01:** `src/documents.js` (`previewProvenanceValue`) sends no page data after such an edit, and `engine/documents.js:173` needs that data to set the mark. Send a "read from a picture" flag that does not depend on page positions, and mark every value when page data is missing for a scan.
- **M42-02:** `src/document-extraction.js:28` requires the last two bytes to be the end marker. Check the start of the file and let the browser decode the rest.
- **M42-03:** the `catch` in `readPdf`, `src/document-extraction.js:525-532`. Keep finished pages for these errors too, and name the page that failed.
- **M42-04:** compare each accepted value with the original extraction. If it is not there, store it as `user_declared`.
- **M42-06:** add the earlier versions to the download, or say plainly that they are left out.

## What this audit could not check

Hosted staging, real phones, real Google sign-in, real emails, a screen reader, the owner's 19-page PDF, and Dari or Pashto wording. A local pass is not evidence for any of these.

## Other reports

[Defects](DEFECT-CLOSURE-VALIDATION.md) · [Security and privacy](SECURITY-AND-PRIVACY-AUDIT.md) · [Tests](FINAL-REGRESSION-RESULTS.md) · [Staging decision](STAGING-GO-NO-GO.md) · [Evidence](evidence/)
