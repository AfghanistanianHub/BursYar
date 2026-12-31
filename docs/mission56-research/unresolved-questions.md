# Unresolved Source & Eligibility Questions + Draft Institutional Inquiries

> **STATUS**: **DRAFTS ONLY — DO NOT SEND WITHOUT SEPARATE AUTHORIZATION.** No institution has been contacted and no personal data has been transmitted.

## Open Questions Requiring Human Review or Institutional Confirmation

| Record | Priority | Unresolved Question | Blocking / Risk |
|---|---|---|---|
| `chevening-2027` | Critical | `https://www.chevening.org/scholarship/afghanistan/` redirects to `/not-found/`. Has the Afghanistan page been permanently removed, moved, or temporarily suspended under the 26 March 2026 UK Student visa brake? Will there be any pathway in 2028/29? Preserve `cycleClosed`. | Eligibility & source traceability |
| `auw-bachelor` | Critical | Does AUW currently offer institutional scholarships to Afghan applicants (contradicting main site `"85% receive support"` vs. indexed-search-only undated portal notice)? Also, please fix the missing intermediate CA certificate (`Sectigo Public Server Authentication CA DV R36`) on `apps.auw.edu.bd:443` and update insecure `http://` port `8087` links. | Funding, eligibility & portal security |
| `kaust-2027` | High (Jan 3) | What exact cutoff time and time zone apply to the tentative **3 January 2027** Fall 2027 Round 2 deadline? Does the wording change from `"MS, MS/PhD, and PhD"` to `"MS and PhD"` mean the combined MS/PhD track is closed? | Deadline & degree level |
| `gates-cambridge-2027` | High (Jan 6) | For Afghan nationals applying to 6 January 2027 courses, does Gates Cambridge offer deferral or remote/alternative arrangements if the UK Student visa brake prevents entry clearance in 2027/28? Also, confirm 2027-28 maintenance rate. | Visa feasibility & funding |
| `mespom-2027` | High (Jan 7) | Are full EMJM scholarships (€1,400/month; €33,600 max — page last updated Oct 2023) available for the 2027–2029 cohort? How does the UK Student visa brake affect Afghan nationals admitted to the consortium's University of Manchester track? | Funding & visa feasibility |
| `nyuad-2027` | Medium | Confirm cycle year for Key Dates table and updated post-incident CSS Profile reopening date (currently anticipated January 15; ED II aid extended to January 22). Verify UAE visa rules for Afghan nationals. | Deadline & financial aid submission |
| `auaf-online` | Medium | Reconcile contradictory Fall 2027 UG copy (`"will open in October 2026"` vs. `"not yet available"`). Clarify Spring 2027 MBA closing date and eligibility for Afghans residing outside Afghanistan. | Availability & diaspora eligibility |
| `yenching-2027` | Low (Closed) | Confirm whether Year 2 fellowship renewal criteria changed and Chinese student visa rules for Afghan nationals (for future 2028 cycle). | Future cycle planning |
| `mmeg-us-canada` | Medium | Confirm which cycle year the `September 15 – January 15` window denotes (and map degree levels to catalog enums). | Deadline year & mapping |
| `uts-twente-2027` | Low | Verify Dutch entry-visa outcomes for Afghan nationals. | Visa feasibility |
| `adb-jsp` | Medium | Clarify whether displaced Afghan applicants residing outside Afghanistan may qualify for any waiver of the home-country residence rule. | Eligibility |
| `radboud-2027` | Low | Confirm final 2027/2028 reduced tuition rate (currently marked `"€2,771.- (amount to be confirmed)"`) and Dutch visa feasibility. | Funding & visa feasibility |
| `sfu-communication-phd-2027` | Low (Jan 15) | Confirm cutoff time/time zone for `January 15, 2027`, intake term (`Fall 2027`), and Canadian study-permit outcomes for Afghan nationals. | Deadline & visa feasibility |

---

## Draft Inquiries (UNSENT — Require Owner Review & Authorization)

### Draft 1 — Asian University for Women (Admissions & IT Security)
- **Topic**: Afghan candidate scholarship status + `apps.auw.edu.bd` TLS certificate chain
- **Body**:
  > Dear AUW Admissions and IT Support Team,
  >
  > We maintain a public, non-commercial scholarship information guide for students in English, Dari, and Pashto. While reviewing AUW's official pages on 31 December 2026, we noticed two items we would like to clarify so we do not misinform prospective Afghan applicants:
  > 1. Your main website (`https://asian-university.org/admissions/scholarships-financial-aid/`) states that 85% of students receive scholarship support with need-blind admissions. However, an indexed copy of your admission portal displays an undated notice stating that scholarships are currently unavailable for Afghan candidates unless they have third-party sponsorship or personal funding. Could you please confirm the current scholarship eligibility status for Afghan applicants?
  > 2. Links on your website point to `http://apps.auw.edu.bd:8087/erp/auw/r/admission-portal/`, which redirects to `https://apps.auw.edu.bd:443/` where strict TLS verification fails with OpenSSL error 21 (`unable to verify the first certificate` — the intermediate CA `Sectigo Public Server Authentication CA DV R36` appears to be omitted from the server certificate chain). Fixing the full chain will help applicants access the portal securely.
  >
  > Thank you for your time and guidance.

### Draft 2 — Chevening Secretariat / FCDO
- **Topic**: Status of Afghanistan country page and 2027/28+ eligibility guidance
- **Body**:
  > Dear Chevening Secretariat,
  >
  > We maintain a public scholarship information resource for Afghan students. On 31 December 2026, we verified that `https://www.chevening.org/scholarship/afghanistan/` redirects to `/not-found/`, while GOV.UK guidance confirms the UK Student visa brake remains in effect for Afghan nationals applying from outside the UK. Could you confirm whether there is a canonical public URL stating Chevening's current status for Afghanistan and whether any guidance exists regarding future cycles?

### Draft 3 — KAUST Graduate Admissions
- **Topic**: Fall 2027 Round 2 deadline time zone and MS/PhD track availability
- **Body**:
  > Dear KAUST Graduate Admissions,
  >
  > On 31 December 2026, your Admissions Timelines page lists the tentative Fall 2027 Round 2 deadline as 3 January 2027 and states admission is open to "MS and PhD applicants" (previously "MS, MS/PhD, and PhD"). Could you confirm (1) the exact cutoff time and time zone for 3 January 2027, and (2) whether the combined MS/PhD track remains open for Fall 2027 Round 2?

### Draft 4 — MESPOM Consortium Secretariat
- **Topic**: 2027–2029 EMJM scholarship funding & University of Manchester UK visa impact
- **Body**:
  > Dear MESPOM Secretariat,
  >
  > We confirmed on 31 December 2026 that the 2027–2029 financial-aid / visa-sensitive deadline is 7 January 2027 (23:59 CET) and that Afghanistan appears on CEU's 2026–27 visa-sensitive country list. Could you confirm (1) whether full Erasmus Mundus Joint Master scholarships are available for the 2027–2029 cohort (the EMJM scholarship page is currently dated October 2023), and (2) whether admitted Afghan nationals have an alternative mobility pathway given the UK Student visa brake affecting entry clearance for the University of Manchester term?

### Draft 5 — Gates Cambridge Trust
- **Topic**: UK Student visa brake interaction for Afghan applicants
- **Body**:
  > Dear Gates Cambridge Trust,
  >
  > For eligible courses with a 6 January 2027 deadline, could you advise whether Afghan nationals residing outside the UK who apply for 2027/28 entry may defer or be accommodated if the UK Student visa brake (effective 26 March 2026) prevents entry clearance? Also, could you confirm when the 2027–28 maintenance allowance rate will be published?

### Draft 6 — AUAF Admissions
- **Topic**: Fall 2027 undergraduate opening status and diaspora eligibility
- **Body**:
  > Dear AUAF Admissions,
  >
  > On 31 December 2026, `https://www.auaf.edu.af/admissions` states both that Fall 2027 undergraduate applications "will open in October 2026" and that "The Fall 2027 application is not yet available." Could you clarify the current undergraduate application status, any final closing date for Spring 2027 MBA, and whether Afghan applicants residing outside Afghanistan are eligible?
