# Groq student consent (self-declared)

Status: code only. Nothing is enabled until the owner changes the Render
configuration below.

## What changes

Until now every `/api/analyze` request needed an administrator-written policy
record in `BURSYAR_POLICY_RECORDS_JSON`, valid for at most 24 hours, with
verified age, location and consent. No part of the app wrote those records, so
no student could reach AI analysis.

This adds one explicit, owner-enabled exception for **Groq only**:

- A signed-in student sees a panel above the analyzer. They tick "I am 18 or
  older", choose the country they are in from the configured `regions`, and tick
  consent to send pasted scholarship text to Groq. They can withdraw at any time.
- The answer is stored in the student's private document state (`aiConsent`,
  same Supabase row as their profile; no database migration). It is included in
  export and removed by erase.
- On each analysis request, if no current administrator record exists for that
  account, the server derives a 15-minute record from the stored consent
  (`selfDeclared: true`). The existing trusted-policy resolver, provider policy,
  spending gate, quotas and region list all still apply.
- Consent expires after 180 days or when `consentVersion` changes; the student
  is asked again.

Age and country are **the student's own statements**. They are not verified.
This deliberately relaxes the rule in MULTI-PROVIDER-IMPLEMENTATION.md ("never
trust browser-submitted age, geolocation ... or consent") for Groq, on the
owner's decision of 2026-12-14. Groq's own terms also rely on users stating they
are 18 or older. Meta and Gemini cannot use this path, and family deployments
(`BURSYAR_FAMILY_GRANTS`) never enable it.

## Turning it on

In the `groq` entry of `BURSYAR_PROVIDER_JSON` (see docs/HOSTED-META.md for the
other required fields), add:

```json
"selfDeclaredConsent": true,
"regions": ["AF"]
```

`regions` is the list of countries offered in the panel. Without
`selfDeclaredConsent: true` the panel stays hidden and `/api/ai-consent`
answers `{"available": false}`. An invalid `consentVersion` or `regions`
disables the path and logs one line; it does not stop the server.

## API

`/api/ai-consent` (signed-in, enrolled account; family routes refused):

- `GET` → `{available, provider, version, regions, consent}`
- `PUT {provider, version, adult: true, consent: true, country}` → stores it.
  `422 {code: "region"}` for a country not offered, `409` for an old version.
- `DELETE` → withdraws.

## Not done

- fa/ps strings in src/ai-consent.js need fluent human review.
- Text elsewhere still says documents are "never sent to Meta"; it does not
  mention Groq.
- No live Groq call has been made.
