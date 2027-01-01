# Privacy data inventory

What the code does today, to help the owner write the policy. This is a technical description, **not a policy, a legal opinion or a compliance claim**. Items marked OWNER have no answer in the code.

## Account records on the server

The owner of each record is a SHA-256 of the Firebase UID. This is a pseudonym, not anonymity: whoever knows the UID can compute it.

| Data | Purpose | Removed when |
| --- | --- | --- |
| Academic profile (education, grades, tests, citizenship and similar) and up to 20 earlier versions | Eligibility checks | Student deletes the data |
| Personal details entered by the student | Shown back to the student; own accounts only, never through family access | Same |
| Up to 10 documents: name, type, checksum and **extracted text** (up to 48 KB each) and the reviewed facts | Evidence for the profile | Student deletes the document or all data |
| Application plans, tasks and notes | Planning | Same |
| Saved scholarships (up to 100) | Lists on every device | Same |
| Verification requests and their history | Credential checking | Same |
| AI consent record | Proof of the choice; not offered in public beta | Same |
| Deletion mark: hashed owner and time | Stops old data from coming back | **Kept** |
| AI quota counters by hashed owner | Limits | **Kept** |

The original PDF or image is **not uploaded**. The browser reads it, OCR included, and sends only the text the student reviewed. The stored text can still contain names, addresses, ID numbers and family details.

## In the browser

Language, "keep me signed in", application plans, unsent plan changes, saved scholarships, an upload-recovery record, email-delivery state, and the Firebase session. A shared computer keeps these until the student signs out or clears them; some are tied to the account and some, such as language, stay.

## In memory only

Request counters by hashed owner, and by network address if that limit is switched on. Lost at restart.

## Logs

The app logs event names, routes, status codes and random request numbers. It does not log account IDs, email addresses, tokens or document text. Vercel, Render, Supabase and Google keep their own logs, which can include network addresses. OWNER: check their retention.

## Services that process data

| Service | Receives |
| --- | --- |
| Google Firebase Authentication | Email address, password hash or Google identity, sign-in times, network address. Sends verification and reset emails |
| Vercel | Every page and API request in transit |
| Render (`bursyar-api`) | Every API request; processes private records |
| Supabase (project in `ca-central-1`, Canada) | Stored production records |
| Scholarship websites | A page address, when the student asks for a source to be read |
| AI providers | Nothing in public beta |

## What students can do

| Action | Works today | Gap |
| --- | --- | --- |
| See and correct data | Yes | |
| Export | Yes: profile, personal details, documents, plans, saved scholarships, AI consent, verification requests | |
| Delete all data | Yes, at once on the server | **The Firebase sign-in account is not deleted.** Backups keep data until they expire |
| Do this after a return to closed pilot | **No** | The operator would have to do it |

## Questions the policy must answer (OWNER)

1. Who is responsible for the service, and how can students contact them?
2. Minimum age, and the rule for minors. Family access exists in the code but is not open to the public.
3. How long are records, backups, deletion marks and logs kept?
4. How is a sign-in account deleted, and how quickly?
5. In which countries is data processed, and which rules apply?
6. What happens to data when the beta ends?
7. How are students told about a policy change or a data breach?

Many students are Afghans whose documents could put them or their families at risk if exposed. The owner should have the final text reviewed by a qualified person.

## State in the app

Privacy and Terms pages exist in English, Dari and Pashto and are linked from registration, account settings and the footer. They are clearly marked as **review-only drafts** and name no company, retention period or legal commitment. Public beta cannot start while `engine/legal-status.js` says `approved: false`.
