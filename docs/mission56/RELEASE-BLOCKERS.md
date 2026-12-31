# Release blockers tracked outside Mission 56

| Blocker | State | Deadline or note |
|---|---|---|
| Scholarship freshness checks | **Open, urgent** | 13 scholarships were last checked on 23 December with a 14-day limit. CI starts failing on **7 January 2027** unless someone re-reads the sources. MESPOM's funding deadline is also 7 January |
| Native Dari and Pashto review | Open | About 40 places in the code are marked UNREVIEWED. #207 and #210 add more text |
| Real Android and iPhone check | Open | Include BY-18 on the iPhone |
| Manual screen-reader check | Open | Automated scans do not replace it |
| Real sign-in and email verification | Open | Only mocked accounts and local emulators were used here |
| Staging Firebase project and Vercel settings for #207 | Open, owner | The code is ready on #207 (Mission 57). The build stops on purpose until the separate project exists and its values are set. See `docs/mission57/OWNER-CHECKLIST.md` on #207 |
| Privacy policy and terms | Open | Both remain labelled as drafts. Not touched |
| Admin Studio | Open, separate workstream | Not reviewed or changed |
| Research Studio | Open, separate workstream | Not reviewed or changed |

Also open: [#210](https://github.com/AfghanistanianHub/BursYar/pull/210) appeared during this mission. It merges cleanly onto the combined candidate, but was not tested or reviewed.
