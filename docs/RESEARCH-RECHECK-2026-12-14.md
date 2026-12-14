# Research source recheck

Date: 2026-12-14

Each overdue row's recorded `sourceUrl` was read again (automated source read; page copies retrieved 2026-12-13 UTC). A row is re-dated only when that official page supports every claim the student sees: title, provider, degree, funding label and deadline. A printed deadline alone is not enough. No cycle year is inferred where the page does not print one, and source time zones are recorded as printed.

## Re-dated (3)

| Row | Official source | Evidence |
|---|---|---|
| `uts-twente-2027` | [University of Twente Scholarship](https://www.utwente.nl/en/education/scholarship-finder/university-of-twente-scholarship/) | "€ 3,000 - € 22,000 for one year"; for "excellent students from non-EU/EER countries" applying to an MSc; "not available for EU/EEA students"; form opens 15 October 2026 09.00 CET and closes "1 April 2027, 16.00 CET" for September 2027 programmes. A second-year payment depends on progress conditions (already in the row's note). |
| `adb-jsp` | [ADB–Japan Scholarship Program](https://www.adb.org/work-with-us/careers/japan-scholarship-program) | Full tuition, monthly subsistence including housing, books, medical insurance and travel; 27 designated institutions (17 in Japan); applicants must be admitted to "an approved master's course at a Designated Institution"; Afghanistan is in the eligible citizenship list. No deadline is printed, so `deadline` stays `null`. |
| `radboud-2027` | [Radboud Scholarship Programme](https://www.ru.nl/en/education/scholarships/radboud-scholarship-programme) | For "non-EEA students"; applicants must be "fully admitted to the English-taught Master's programme starting 1 September 2027"; tuition reduced to "€2,771.- (amount to be confirmed)"; application submitted by "31 January 2027 23:59 CET", complete by 14 February 2027 23:59 CET. |

## Still overdue (9)

| Row | What the official page supports | What it does not support |
|---|---|---|
| `chevening-2027` | 2027/28 cycle; applications opened August 2026 and closed October 2026 (11:00 UTC; exact day on country pages). `deadline: null` is correct. A note now says the round has closed, so the null deadline no longer reads as "unknown" (added in the PR #138 audit; no check date changed). | "Fully-funded master's" is not printed on the recorded page. |
| `gates-cambridge-2027` | US residents: 14 October 2026; all others: "usually either Tuesday 8th December 2026 or Wednesday 6th January 2027", 11:59pm UK time, depending on the course. | Full-cost funding is not printed on the timeline page. **Data correction:** the row recorded only 8 December 2026, which made the award read as past for courses whose deadline is 6 January 2027. `deadline` is now `null` and a note states both course-dependent dates. |
| `nyuad-2027` | Page is reachable and mentions Early Decision. | No 2027 dates and nothing on need-based aid. A Key Dates page exists; switching the source URL needs a reviewer. |
| `auaf-online` | AUAF "has transformed itself into a virtual university" offering Afghan students online learning. | Specific online degree programmes and accreditation are not described. |
| `auw-bachelor` | Undergraduate admission is open; "need blind" admissions; "the majority of the women currently enrolled are on full scholarship". | No dates; nothing specific to applicants from Afghanistan on this page. |
| `mespom-2027` | 2027–2029 intake: financial-aid and visa-sensitive applicants by 7 January 2027 23:59 CET; self-financing non-EU/EEA by 15 April 2027; EU/EEA by 15 July 2027. The recorded 7 January deadline is the earliest and does not make a closed group look open. | The page does not call the programme an Erasmus Mundus Joint Master. |
| `kaust-2027` | Spring 2027 (PhD only) Round 1: 27 September 2026 (closed); Fall 2027 (MS, MS/PhD, PhD) Round 2: 3 January 2027, "tentative"; no time zone. A note now says the Spring round is closed. | Full funding is not printed on the timeline page. |
| `yenching-2027` | 2027 cohort: international candidates 30 November 2026, 9:00 am Beijing time (closed); Hong Kong, Macao and Taiwan candidates 8 January 2027 noon. The recorded deadline is the international one, so the later date never makes the row look open for Afghan applicants. Fellowship covers tuition, accommodation, stipend, travel and field study. | The page does not name a Master in China Studies. |
| `mmeg-us-canada` | "Accepts applications between September 15 and January 15 (11:59pm Eastern Standard Time)." | The page prints no year, so the recorded 15 January 2027 is an inferred cycle year and is not confirmed. |

Remaining overdue rows block `npm test` and `release:check` through `scripts/check-research.mjs` until a reviewer confirms them from the official pages named above (or a more specific official page is recorded as the source). The handoff ZIP with the five-record recheck and scoped-deadline patches was not available in this environment.

## Second pass, 2026-12-14 (live reads)

The nine overdue rows were read again on 2026-12-14 between 06:30 and 07:00 UTC, most of them as live page fetches (Chevening, Gates Cambridge, KAUST, Yenching, MMEG, MESPOM, AUW admissions, AUAF home, NYUAD key dates and financial aid). The AUW eligibility and aid pages and the AUAF admissions and accreditation pages were stored copies retrieved 2026-12-13. This is still an automated source read, not a human check.

### Changed

| Row | Change | Official evidence |
|---|---|---|
| `mespom-2027` | `provider` and `country` now include the University of the Aegean and Greece. | The deadlines page lists four "Consortium partners": Central European University, Lund University, University of Manchester and University of the Aegean. Deadlines unchanged: 7 January 2027 (financial aid and visa-sensitive applicants), 15 April 2027, 15 July 2027, all 23:59 CET. The row stays overdue: the page does not call the programme an Erasmus Mundus Joint Master (it says "funded with support from the European Commission"). |
| `auw-bachelor` | Re-dated to 2026-12-14. | [AUW admissions](https://asian-university.org/admissions/): "ADMISSIONS ARE OPEN!"; an undergraduate programme in the liberal arts and sciences; "need blind" admissions; "The majority of the women currently enrolled are on full scholarship". No dates are printed, so `deadline` stays `null`. Afghanistan is not named; the who-can-apply page names the region as "primarily South, Southeast, West Asia, and Middle East", so the Afghan-eligibility flag stays unreviewed. |

### Matches the record, still not re-dated

| Row | What the page supports now | Why it stays overdue |
|---|---|---|
| `chevening-2027` | Applications opened August 2026 and closed October 2026, 11:00 UTC; 2027-28 scholars start September/October 2027. | "Fully-funded master's" is not printed on the timeline page. |
| `gates-cambridge-2027` | Page modified 2026-11-18. US residents 14 October 2026; all others "usually either Tuesday 8th December 2026 or Wednesday 6th January 2027", 11:59pm UK time. The note matches. | Full-cost funding is not printed on the timeline page. |
| `nyuad-2027` | [Key Dates](https://nyuad.nyu.edu/en/apply/undergraduate/apply/key-dates-and-deadlines.html): Early Decision I November 1, Early Decision II January 1, Regular Decision January 5, 11:59pm EST (no year printed). [Financial aid](https://nyuad.nyu.edu/en/apply/undergraduate/scholarships-and-financial-aid.html): "All financial aid grants offered by NYUAD (for non-Emirati citizens) are based on financial need"; aid applications accepted "regardless of citizenship". The page also says the CSS Profile was temporarily disabled after a College Board security incident (updated 12/7/26). | The recorded source URL prints neither the dates nor the aid policy. Switching the source to the Key Dates page needs a reviewer; no year is printed, so no deadline is inferred. |
| `auaf-online` | Home page: "AUAF has transformed itself into a virtual university", "internationally accredited". Admissions page (stored copy): undergraduate (AA or BA) applications open October 2026 for Fall 2027, deadline "TBD"; a Spring 2027 MBA. Accreditation page: ACBSP for the BBA in Finance, BBA in Management and MBA. | The recorded source (home page) names no degree programmes. Whether `degrees` should add `master` for the MBA, and whether the MBA is taught online, needs a reviewer. |
| `kaust-2027` | Round 2 (Fall 2027: MS, MS/PhD, PhD) deadline 3 January 2027; "These dates are tentative"; no time zone. The note matches. | Full funding is not printed on the timeline page. |
| `yenching-2027` | International candidates: November 30, 2026, 9:00 am Beijing time (closed); fellowship covers tuition, accommodation, monthly stipend, one round-trip fare and field study. | The page does not name a Master in China Studies. |
| `mmeg-us-canada` | "September 15 and January 15 (11:59pm Eastern Standard Time)"; women at least 25; already enrolled full-time in the US or Canada; Afghanistan is on the [country eligibility list](https://www.mmeg.org/eligibility-country-list) (World Bank, July 2026). | No year is printed, so the recorded 15 January 2027 is still an inferred cycle year. |
