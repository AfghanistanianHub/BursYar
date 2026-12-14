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
