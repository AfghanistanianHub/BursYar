# Research source recheck

Date: 2026-12-23 (read on 2026-12-24)

All 13 shipped rows were read again on 2026-12-24 UTC. Some pages were served as copies retrieved on 2026-12-23, others were fetched live on 2026-12-24. The earlier day, 2026-12-23, is recorded for every row, so no date claims to be newer than the page behind it. Every check is an **automated source read** (`lastCheckedBy: "automated_source_read"`, AI-assisted page fetch and comparison), not a human source check. No row was promoted from `needs_reverification`.

| Row | Page read | What it prints now | Change made |
|---|---|---|---|
| `chevening-2027` | https://www.chevening.org/scholarships/application-timeline/ (live) | Opened August 2026, closed October 2026, results from mid-June 2027. "You will not be able to access the online application system after this date." No exact closing day. | **Round recorded as closed** (`cycleClosed`). Before this, the row had no deadline and so read as "unknown". The Afghanistan country page now returns the site's "page not found" page, so the closure notice read on 2026-12-16 could not be confirmed again; students are told both facts. |
| `gates-cambridge-2027` | https://www.gatescambridge.org/apply/timeline/ | 2027/8 applications "are now open"; usually 8 December 2026 or 6 January 2027, 11:59pm UK time. | None. Deadline stays `null`: it depends on the course. |
| `nyuad-2027` | https://nyuad.nyu.edu/en/apply/undergraduate/apply/key-dates-and-deadlines.html (live) | Early Decision II January 1, Regular Decision January 5, 11:59pm EST. No year. | Note added with the dates and the missing year. Deadline stays `null`. |
| `auaf-online` | https://www.auaf.edu.af/admissions (live) | "The Fall 2027 application is not yet available." No Spring 2027 undergraduate application. Spring 2027 MBA priority deadline October 1; later MBA applications may be considered until the group is full. | Note added. Two ledger excerpts that the page no longer prints were replaced. |
| `auw-bachelor` | https://asian-university.org/admissions/ | "ADMISSIONS ARE OPEN!" No dates. | None. |
| `mespom-2027` | https://mespom.eu/application-deadlines-and-admissions-calendar | 7 January 2027 23:59 CET for financial aid and visa-sensitive applicants; later self-funded dates; calendar marked "(tbc)". | None. |
| `kaust-2027` | https://admissions.kaust.edu.sa/how-to-apply/admission-timelines | Fall 2027 open, deadline 3 January 2027, marked tentative. Spring round closed 27 September 2026. | None. |
| `yenching-2027` | https://yenchingacademy.pku.edu.cn/ADMISSIONS.htm and https://yenchingacademy.pku.edu.cn/info/1040/5833.htm (live) | Main page prints 30 November 2026, 9:00 Beijing time. The later notice extends it to 12:00 noon on 1 December 2026. | None to the date: `2026-12-01` is right and **has passed**. The card now says the round is closed. |
| `mmeg-us-canada` | https://www.mmeg.org/apply/ | "between September 15 and January 15 (11:59pm Eastern Standard Time)". No year. | Note added with the window and the missing year. Deadline stays `null`. |
| `uts-twente-2027` | https://www.utwente.nl/en/education/scholarship-finder/university-of-twente-scholarship/ | Open 15 October 2026 to 1 April 2027, 16:00 CET. EUR 3,000 to 22,000. Afghanistan listed. | None. |
| `adb-jsp` | https://www.adb.org/work-with-us/careers/japan-scholarship-program | 27 designated institutions, Afghanistan listed, no central deadline. | None. |
| `radboud-2027` | https://www.ru.nl/en/education/scholarships/radboud-scholarship-programme | 31 January 2027 23:59 CET; EUR 2,771 "to be confirmed"; at most 32 scholarships. | None. |
| `sfu-communication-phd-2027` | https://www.sfu.ca/communication/students/future-students/phd/how-to-apply.html (live) | The visible page prints "January 15, 2027". Its description metadata says "Accepting Applications October 1 to January 3". | **Conflict recorded.** The visible, dated line is kept. Students are told about both dates and advised to confirm or apply before 3 January. |

## Limits

- Only the pages above were read. Secondary pages (funding, FAQ, checklists) keep their earlier `readOn` date in [data/research-verifications.json](../data/research-verifications.json).
- Eligibility of Afghan applicants, visa outcomes and funding amounts were not established by this pass.
- The rows fall due again after 2027-01-06. KAUST (3 January), NYUAD (1 and 5 January), Gates Cambridge (6 January) and MESPOM (7 January) have dates inside or right after that window, so the next read should happen on 2027-01-04 or sooner.
