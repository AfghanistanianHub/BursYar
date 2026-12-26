# Defect register

Candidate `4e03bf3`. P0 stops everything, P1 blocks staging, P2 must be fixed or accepted before public beta, P3 and P4 are follow-ups. Nothing was fixed here. All items are for Freebuff unless another owner is named.

## New findings

| ID | Grade | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- | --- |
| M42-01 | P2 | The reading language follows the interface language (`src/documents.js:291`). In the Dari and Pashto interfaces, 4 of 4 English scans returned 0 characters, and 2 of 2 English photos returned gibberish. The message asks the student to type everything and never mentions the reading language. The reverse (Dari scan in the English interface) also fails. | `evidence/default-language.txt` | Ask for the document's language, or on an empty or low-confidence result offer "Try reading it as English". New wording needs language review. |
| M42-02 | P2, latent | An accepted uncertain value decides a rule as met or not met, and the response carries no uncertainty flag. With the ETH entry, which has since closed, one uncertain "Master of Arts" line made the whole summary `not_met`. Profile pages do show the warning. | `evidence/uncertain-to-result.txt`; `engine/deterministic.js:94` | Carry the flag into each requirement result and show it beside the result, or return `unknown` until the student confirms the value. |
| M42-03 | P2, operations | In `ingress` mode `/health` needs a secret header. Render's documented health check has no option for one, and counts only 2xx or 3xx as healthy, so turning the mode on would make deployments fail. The Vercel rewrite also adds no secret today. | `evidence/ingress-e2e.txt`; [Render health checks](https://render.com/docs/health-checks) | Keep the mode off. Before use, give the platform a separate minimal liveness answer and design the header injection. |
| M42-04 | P2, owner | Vercel previews, including staging, are built with the production Firebase project. Test accounts made on staging are real production sign-in accounts. Student records stay separate. | Vercel project settings, read-only | A separate Firebase project for staging, or accept it for a few synthetic accounts and delete them afterwards. |
| M42-05 | P2, process | `staging.borsiyeh.com` follows the branch `work/mission34-public-beta-readiness`, which is PR #203's base. Merging the PR publishes the new page there at once. The server does not follow, because its automatic deployment is off. | Vercel domain and deployment list; Render service settings | Treat that merge as a staging deployment. |
| M42-06 | P3 | D-16 bypass: one stray byte between JPEG segments hides the size from the header check. Chromium then decodes a 144-megapixel picture (peak 791 MiB instead of 390 MiB) before it is refused. It affects only the person opening the file. | `evidence/jpeg-header-bypass.txt`; `src/image-preprocess.js:51` | Skip stray bytes as decoders do, or refuse a JPEG whose size cannot be read. |
| M42-07 | P3 | D-15 is partly fixed: on phones the "enlarged" page is only 1.17 times wider at 320 px and 1.11 times at 390 px. Browser pinch zoom is not blocked. | `evidence/ui-matrix.txt` | Show the picture at full stored size in a scrollable area. |
| M42-08 | P3 | A page can be marked "ok" while its GPA line is damaged, for example `۰ر۲:۳۳/۴` or `251/4.0`. No value is extracted, so nothing false results, but no warning points at the line. | `evidence/fresh-accuracy.txt` | Flag a line that has a GPA label and no readable value. |
| M42-09 | P3 | If the same value appears twice, even identically, every extracted value in the document is withheld as a conflict. Safe, but multi-page transcripts often repeat the GPA. | `evidence/repeated-fields.txt`; `engine/documents.js:176` | Merge identical repeats. Keep the block for different values. |
| M42-10 | P3 | The release documents count 371 pending translations. Another 80 rows from Mission 34 (legal, public beta, rate limit and research status text) wait in `docs/mission34/TRANSLATION-REVIEW-MISSION34.json`. The total is 451 rows, 0 approved. | `evidence/translation-reconcile.txt` | Report 451, or join the two lists. |
| M42-11 | P3 | Test gaps. Two breakages went unnoticed: counting policy refusals (403) against an address, and allowing every `https:` host in the page's security policy. | `evidence/mutation-check.txt`, `evidence/mutation-full-suite.txt` | Add one test for each. |
| M42-12 | P3 | An IELTS total rounded the wrong way (6.0 from an average of 6.25) is not flagged at review. The official rule rounds up. The evaluator refuses it as `inconsistent_test_scores`, so no false result follows. | `evidence/parser-language.txt`; [IELTS scoring](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail) | Use the evaluator's rounding in the parser. |
| M42-13 | P4 | Reading gaps that fail safely: 100-point averages, some common Pashto labels, and the correct spelling `تحصیلي کچه`, which is always marked uncertain. | `evidence/parser-language.txt` | Extend after fluent review. |
| M42-14 | P4 | The PR description names an older commit and test count. | PR #203 | Update it. |
| M42-15 | P4 | Two of the 12 development-only advisories can be fixed without a breaking change. | `npm audit fix` in a scratch copy: 12 to 10 | Optional. |
| M42-16 | P4, unconfirmed | An accessibility scan reported low contrast on the save buttons in 2 screens. One was repeated and passed. The likely cause is a colour transition. | `evidence/ui-matrix.txt` | Check once by eye. |

## Mission 39 findings, checked again

| ID | Status in the candidate | How it was checked |
| --- | --- | --- |
| D-01 to D-04 | Fixed | PDF, scan and recovery suites; model download at 1.5 and 5 Mbit/s; 19 and 50 pages |
| D-05 to D-12 | Fixed, with the "show beside results" part of D-11 still open as M42-02 | Parser and eligibility probes, memory runs, real tab kill in three languages |
| D-13 per-address limits | **Not fixed, deliberately off** | 100 bad sign-ins from one caller all answer 401. Needs a hosted measurement. |
| D-14 direct origin | Fixed in code, unusable on Render as it stands (M42-03) | 8 path and method variants without the secret, duplicated and mixed secrets |
| D-15 page tabs, original page, enlargement | Partly fixed (M42-07) | Three languages, four widths, PDF and photo, keyboard, focus return |
| D-16 size check before decoding | Partly fixed (M42-06). PNG is solid. | Crafted 12000 by 12000 files in Chromium |
| D-17 client header | Fixed | Missing, malformed, listed and duplicated headers never lock out a valid student and never fall back to a forwarded header |
| D-18 IPv6 /64 | Fixed | Rotation inside one /64 is limited; the next /64 is not |
| D-19 valid students behind a blocked address | Fixed | A valid student in an exhausted /64 is served |
| D-20 security policy | Fixed | Only the site itself and three Google sign-in hosts can be contacted; test gap in M42-11 |
| D-21 benchmark IDs, localized GPA, language totals | Fixed; rounding gap in M42-12 | Benchmark rerun, parser probe, breakage tests |
