# Scholarship freshness (M30-PUB-03)

Official pages were read again on 2026-12-24 (some as copies stored on 2026-12-23). These are automated, AI-assisted source reads, not human checks. Page addresses and findings for the 13 research rows: [RESEARCH-RECHECK-2026-12-23.md](../RESEARCH-RECHECK-2026-12-23.md).

## Two different facts

| Fact | Meaning | Shown as |
| --- | --- | --- |
| Opportunity closed | The official deadline has passed | Closed for this round; kept as history |
| Evidence review due | Our reading is too old | Not offered as reviewed until read again; not called closed |

## Reviewed catalogue (`engine/default-catalog.js`)

| Entry | Finding | Result |
| --- | --- | --- |
| ETH Zurich ESOP 2027 | Application window 1 to 30 November 2026 has ended | **Closed**, in history |
| UBC international scholars 2027 | Deadline 2 December 2026, 12:00 Pacific time, has passed | **Closed**, in history |
| Cambridge Jameel PhD | Read again 2026-12-31: still offered to PhD applicants from Afghanistan. The [Cambridge Trust award page](https://www.cambridgetrust.org/scholarship/jameel-education-foundation-cambridge-scholarship/) requires the course funding deadline. Cambridge's [central funding page](https://www.postgraduate.study.cam.ac.uk/funding) lists 6 January 2027, 23:59 GMT as a main deadline but notes that some funders have different deadlines. No universal closing date confirmed | **Not extended**; evidence review due from 2027-01-07, not shown as closed |
| Oxford Clarendon exclusions | Read again 2026-12-31: both quoted rules still on the page. Applications count until the course's December or January deadline; the last one seen is 27 January 2027 | **Renewed**; next review by 2027-01-14 |
| Oxford Basij Rasikh master's | Still described, but no entry year and no deadline | **Not renewed.** Review due, not offered |
| SFU Communication PhD 2027 | Page text says 15 January 2027; page metadata says 3 January | Open. The conflict is shown and students are advised to apply before 3 January. Closes itself after 15 January |

So of the four entries Mission 30 called expired, two are closed opportunities and two were only overdue for review.

`reviewedAt` was not changed. A separate `reconfirmedAt` records the new reading.

## UK visa suspension (student-facing warning still outstanding)

Oxford's [visa page](https://www.ox.ac.uk/admissions/graduate/international-applicants/visas-and-immigration), read 2026-12-31, says that since 26 March 2026 nationals of Afghanistan cannot apply from outside the UK for a student visa, and recommends that people it applies to do not submit an application. People already in the UK who can extend their visa there are not affected. This is a visa rule, not a scholarship rule, so it does not close Clarendon or Jameel, but the app does not tell students about it on these entries. Independent review on 2027-01-01 cross-checked the [official GOV.UK visa brake guidance](https://www.gov.uk/guidance/visa-brake-changes-to-the-uk-visa-system): the restriction applies to Student visa applications from outside the UK by Afghan nationals, regardless of their country of residence. Visa eligibility must remain separate from the scholarship assessment. A clear, non-exclusionary student-facing warning with official source and reviewed EN/FA/PS wording is still outstanding; this patch does not claim to implement it.

## Research records (`src/research-data.js`)

All 13 were read again. Chevening 2027 and Yenching 2027 are closed for this round, are labelled closed and are listed last. KAUST, NYUAD, AUAF, MMEG and SFU carry a note where the page gives no year or dates conflict. None was promoted from "needs verification".

## Next dates

| When (UTC) | What happens |
| --- | --- |
| 2027-01-07 | Jameel leaves the reviewed list (evidence review due; course-specific closure not established) |
| 2027-01-14 | Clarendon leaves the reviewed list unless read again |
| 2027-01-15 | Research records (read again 2026-12-31) are overdue and the CI freshness gate fails |
| 2027-01-16 | SFU closes |

**The reviewed list is thin: three open entries on 31 December, and none after 16 January without new review work.** Someone must own a reading at least every two weeks during the beta.

Tests: `tests/mission34-freshness.test.js`, `tests/research-monitor.test.js`, `npm run check:research`.
