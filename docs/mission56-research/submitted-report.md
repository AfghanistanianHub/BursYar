# BursYar — Mission 56-R.2: Authoritative Live Scholarship Re-verification Report

- **Package**: `BursYar-Mission56-R2-LiveSourceEvidence.zip`
- **Retrieval Window (UTC)**: `2026-12-31T20:23:03Z` – `2026-12-31T20:26:51Z` (7 days ahead of the 7 January 2027 deadline)
- **Verification Method**: `automated_source_read` (direct certificate-validated HTTPS via Node.js `v22.24.0` with `rejectUnauthorized: true`, plus read-only OpenSSL TLS handshake diagnostic on `apps.auw.edu.bd:443`)
- **Human Verification Claimed**: **NO** — every record carries `"requiresHumanReview": true` and `"aiInterpretationUsed": false`
- **TLS Validation Bypassed**: **NO** — zero insecure overrides used anywhere
- **Catalog / Freshness Gate Modified**: **NO** — `src/research-data.js`, `data/research-verifications.json`, `data/scholarship-sources.json`, and `RESEARCH_RECHECK_DAYS` (`14d` automated / `30d` human) were left untouched
- **External Emails Sent / Production Touched**: **NO**

---

## Executive Retrieval Summary

| Metric | Count |
|---|---:|
| Total URL requests attempted (3 passes) | 76 |
| Live strict-TLS HTTP 200 captures (HTML, PDF, JSON, XML) | 63 |
| HTTP 404 (not found / moved) | 9 |
| Network / TLS / DNS failures (strict TLS enforced) | 4 |
| Anti-bot / WAF challenge blocks | 0 |
| Insecure `https://` -> `http://` redirect downgrades | 0 |
| Scholarship records covered | **13 / 13** |
| Verbatim excerpts verified inside live captures | **104** |

> **Important Distinction (Live vs. Indexed Search)**: Every entry inside `evidence-register.json -> records[].sources[]` and `repository-schema/research-verifications-candidate.json` was verified **verbatim** inside a dated raw capture saved in `captures/`. The **sole** indexed-search-only reference in this entire package is AUW's undated bilingual portal notice (`"Afghan Candidates — Scholarship Update"`), which sits behind a TLS-misconfigured host (`apps.auw.edu.bd:443`). It is **quarantined** in `indexedSearchOnlyNotes[]` and never promoted to live-verified evidence.

---

## How Mission 56-R.2 Resolves PR #212 Review Critiques

Read directly from `https://github.com/AfghanistanianHub/BursYar/pull/212` on `2026-12-31 UTC` (captured in `captures/repo-reference/pr-212.html`):

| PR #212 Finding | Mission 56-R.2 Resolution |
|---|---|
| Direct HTTPS blocked before origin TLS negotiation | All 13 scholarships directly negotiated strict TLS with their official origins (`63` HTTP 200 captures, `tls.authorized: true`). |
| Missing 13 `checks` objects in register | All 13 records contain complete `checks` objects (`deadline`, `availability`, `funding`, `degreeLevels`, `nationalityEligibility`, `documentation`). |
| Unexpected `redirect` field rejected by validator | Strict-schema companion `repository-schema/research-verifications-candidate.json` uses ONLY the exact keys of `data/research-verifications.json`. Full redirect chains live in `retrieval-manifest.json` and `captures/*/*.headers.json`. |
| Missing per-source read dates | Every source entry in `evidence-register.json` carries exact `retrievedAtUtc`, `httpStatus`, `finalUrl`, and `capturePath` (and the strict candidate embeds `[retrieved <UTC>]` in `role`). |
| Chevening `cycleClosed` removed in prior draft | Explicitly preserved and flagged in `preservedCatalogSafeguards.preserveCycleClosedField: true`. Note: `cycleClosed` does not exist in this checkout's base `src/research-data.js`; Codex must preserve it from PR #212 / target branch when integrating. |
| AUW undated portal notice & TLS failure | Exact root cause proved via read-only `openssl s_client`: missing intermediate CA (`Sectigo Public Server Authentication CA DV R36`, OpenSSL verify code `21`). Funding marked `uncertain`. |

---

## Priority Investigations (1–5) & Remaining Records (6–13)

### 1. `chevening-2027` — Chevening Scholarship 2027/28 (PRIORITY 1)
- **Status**: Cycle closed (October 2026, 11:00 UTC); **preserve `cycleClosed` field**.
- **Critical Live Delta vs. 2026-12-16**: `https://www.chevening.org/scholarship/afghanistan/` (also tested without trailing slash and `/scholarships/afghanistan/`) now **redirects to `https://www.chevening.org/not-found/`**. The 2026-12-16 closure quote can no longer be live-re-verified from that URL.
- **Authoritative GOV.UK Live Proof**: Captured `https://www.gov.uk/guidance/visa-brake-changes-to-the-uk-visa-system` (`HTTP 200`, strict TLS) confirming:
  - *"Any applications submitted online after 12:01am on 26 March 2026 will be refused if you are applying for: a Student visa and you are a national of Afghanistan, Cameroon, Myanmar and Sudan"*
  - *"The visa brake applies to visa applications made outside the UK (entry clearance) based on the nationality of the main applicant. It does not depend on where you live or from where you apply."*
  - *"The visa brake will be reviewed regularly. It is not permanent, but it will only end when the UK government considers it appropriate to do so."*
- **Deadline**: `null` (exact day per country page; 2027/28 window closed October 2026).

### 2. `auw-bachelor` — Asian University for Women (PRIORITY 2)
- **Main Site Live Check**: `https://asian-university.org/admissions/` (`200`), `/who-can-apply/` (`200`), `/scholarships-financial-aid/` (`200`), `/tuition-fees/` (`200`). Main site prints `"ADMISSIONS ARE OPEN!"`, `"need blind"`, `"Currently 85% of AUW students receive scholarship support."` — NO Afghanistan restriction printed on these pages.
- **Note on URL hygiene**: Main site links to legacy `http://auwsf.wpengine.com/admissions/scholarships-financial-aid/` and insecure `http://apps.auw.edu.bd:8087/erp/auw/r/admission-portal/`. `/admissions/fees-financial-aid/` returns `404`.
- **Exact Portal TLS Root Cause (STRICT TLS — NOT BYPASSED)**:
  - `https://apps.auw.edu.bd:8087/...` -> **`EPROTO` (`wrong version number`)** because port `8087` serves plaintext HTTP, not TLS.
  - `http://apps.auw.edu.bd:8087/...` -> headers-only probe confirms **`HTTP/1.1 302`** to **`https://apps.auw.edu.bd/erp/auw/r/admission-portal/`** (port 443).
  - `apps.auw.edu.bd:443` -> **`UNABLE_TO_VERIFY_LEAF_SIGNATURE` (OpenSSL Verify return code `21`)**. Leaf cert `CN = *.auw.edu.bd` (valid `Nov 20 00:00:00 2026 GMT` – `Jun 6 23:59:59 2027 GMT`, SHA-256 `F3:7B:08:89:...`) is served **without** its intermediate CA (`Sectigo Public Server Authentication CA DV R36`).
- **Afghan Scholarship Restriction**: An indexed search summary reports an undated bilingual notice on `apps.auw.edu.bd` stating scholarships for Afghan candidates are unavailable while third-party/self-funded applicants may apply. **Quarantined as `INDEXED_SEARCH_ONLY_NOT_LIVE_VERIFIED`**. AUW funding & nationality eligibility remain `uncertain` pending direct institutional confirmation (draft inquiry included).

### 3. `kaust-2027` — KAUST Graduate Admission (PRIORITY 3)
- **Deadline**: **`2027-01-03`** (`Round 2 application deadline 3 January 2027`, **marked tentative**; **no cutoff time or time zone printed**). Decisions by 17 March 2027. Spring 2027 PhD Round 1 (`27 September 2026`) is closed.
- **NEW Live Delta vs. 2026-12-16**: Timeline page now reads **`"Fall 2027 admission is open to MS and PhD applicants."`** (on 2026-12-16 it listed `"MS, MS/PhD, and PhD"`). Confirm whether the combined `MS/PhD` track remains open.
- **Funding**: Full tuition + bench fees (up to USD $35,000/yr), stipend (USD $20,000 MS / $25,000–$30,000 PhD), base accommodation, relocation. External sponsorship caveat confirmed.

### 4. `gates-cambridge-2027` — Gates Cambridge Scholarship (PRIORITY 4)
- **Deadlines**: `null` remains correct because deadlines are course-specific:
  - US citizens resident in USA: `14 October 2026` (passed)
  - All other eligible applicants: usually `8 December 2026` (passed) or **`6 January 2027`** (upcoming, **11:59pm UK time**) — *earlier Course Application Deadline overrides Course Funding Deadline*.
- **Key Risk**: Live GOV.UK Visa Brake guidance blocks UK Student visa entry clearance from outside the UK for Afghan nationals regardless of scholarship award. Gates Cambridge pages do not address an exception or deferral path.
- **Funding**: Full cost (~70 awards/yr); maintenance figure printed is `£23,152` (2026-27 rate; 2027-28 not yet published); bench fees/scientific equipment excluded.

### 5. `mespom-2027` — MESPOM Erasmus Mundus Joint Master (PRIORITY 5)
- **Deadline**: **`2027-01-07` at `23:59 CET`** confirmed live for financial aid AND visa-sensitive countries.
- **NEW Live PDF Proof**: Downloaded & parsed `https://www.ceu.edu/sites/default/files/media/document/2025-07/list-visa-sensitive-countries-202627.pdf` (`HTTP 200`, 2 pages). **Afghanistan is listed #1 on page 1.**
- **Stale Funding Page Verified**: `https://mespom.eu/erasmus-mundus-scholarships` prints `€1,400/month` (`€33,600` max over 24 months) but is explicitly marked **`Updated: October 25, 2023`**.
- **Consortium UK Visa Risk**: University of Manchester (UK) is one of four consortium partners; Afghan nationals' UK mobility semester may be impacted by the UK Student visa brake.

### 6. `nyuad-2027` — NYU Abu Dhabi Undergraduate
- **Deadline**: `null` (Key Dates table prints ED I Nov 1, ED II Jan 1, RD Jan 5 at 11:59pm EST with no cycle year).
- **NEW Live 2026-12-31 Alert**: `scholarships-financial-aid.html` prints **`"CSS Profile Temporarily Disabled"`** due to a College Board security incident — anticipated reopen **January 15**; ED II financial aid deadline extended to **January 22**.
- **Eligibility**: Aid open regardless of citizenship; UAE visa rules for Afghan nationals unverified.

### 7. `auaf-online` — American University of Afghanistan (Online)
- **Status**: `admissions` prints **contradictory text**: `"Undergraduate applications will open in October 2026 for Fall 2027"` alongside `"The Fall 2027 application is not yet available."`
- **MBA**: Spring 2027 MBA open, **`"No scholarships are available to Spring 2027 MBA applicants"`**, tuition USD `$15,399.72`, `"Applicant is Afghan"`. Fall 2027 MBA is separate/later.
- **Accreditation**: ACBSP verified for business programs; institution-wide accreditation beyond ACBSP/Bard unverified.

### 8. `yenching-2027` — Yenching Academy (Peking University)
- **Deadline**: **`2026-12-01`** (official extension notice superseded Nov 30, extending international deadline to `12:00 noon on December 1, 2026` — **PASSED**). `8 January 2027` applies only to HK/Macao/Taiwan.
- **Funding**: Year 1 fellowship for all admitted; Year 2 conditional on good standing & separate application.

### 9. `mmeg-us-canada` — Margaret McNamara Education Grants
- **Deadline**: `null` (`September 15 – January 15, 11:59pm EST` printed without cycle year).
- **Eligibility**: Afghanistan is on the live World Bank low-income eligible country list, **BUT** applicant must be a self-identifying woman aged 25+, already enrolled full-time in-person in the US or Canada with valid student visa. Grants up to US$18,000.

### 10. `uts-twente-2027` — University of Twente Scholarship
- **Deadline**: **`2027-04-01` at `16:00 CET`** (opened 15 Oct 2026 09:00 CET; Sept 2027 entry).
- **Funding & Eligibility**: Partial (`€3,000–€22,000` for year 1; year 2 requires grade 7/10 and ≥50% credits). Afghanistan listed. Excludes EU/EEA, Dutch, current UT, ITC, and pre-Master students.

### 11. `adb-jsp` — ADB–Japan Scholarship Program
- **Deadline**: `null` (rolling by 27 designated institutions; apply ≥6 months prior to planned intake). Live `HTTP 200` on all 3 pages (no anti-bot challenge encountered).
- **Funding & Eligibility**: Full funding (tuition, housing/subsistence, books, insurance, travel). Afghanistan eligible, **BUT** requires: age ≤35 (unless waived), 2+ yrs full-time work experience, **not living/working outside home country**, not already enrolled in grad degree, and 2-year return commitment.

### 12. `radboud-2027` — Radboud Scholarship Programme 2027/2028
- **Deadline**: **`2027-01-31` at `23:59 CET`** (OSIRIS submission); application complete by **`14 February 2027 23:59 CET`**.
- **Funding & Eligibility**: Partial — reduces tuition to `€2,771` (*"amount to be confirmed"*) vs ~`€19,000`, plus visa/residence/insurance; living expenses not covered. Open to all non-EU/non-EEA countries; Dutch visa compliance required.

### 13. `sfu-communication-phd-2027` — Simon Fraser University PhD in Communication
- **Deadline**: **`2027-01-15`** confirmed live (no cutoff time/time zone printed; intake term not printed next to date).
- **Funding**: Minimum `CAD $30,000/yr` guaranteed for first 4 years from all sources (if not simultaneously professionally employed); tuition ~$8,437 (2026-27). CDN $150 international transcript fee; generative AI declaration required.

---

## Package Contents

- `VERIFICATION-REPORT.md` — this report
- `retrieval-manifest.json` — full technical manifest of all 76 HTTP/HTTPS/TLS retrieval attempts (UTC timestamps, HTTP status, full redirect chains, TLS cert metadata, response headers, capture paths & SHA-256)
- `evidence-register.json` — full forensic register with 104 verbatim-verified excerpts, per-source UTC timestamps, `checks`, `failedOrRedirectedSources`, `indexedSearchOnlyNotes`, and `uncertainties`
- `repository-schema/research-verifications-candidate.json` — strict schema-matched candidate for `data/research-verifications.json` (ready for Codex validation; DO NOT auto-promote without human review)
- `unresolved-questions-and-draft-inquiries.md` — unresolved questions and un-sent draft inquiry emails
- `captures/` — raw HTML/PDF/JSON/XML captures, extracted plain text, `.headers.json`, and AUW read-only TLS/redirect diagnostics
- `SHA256SUMS.txt` & `checksum-manifest.json` — SHA-256 integrity manifest for every file in this ZIP
