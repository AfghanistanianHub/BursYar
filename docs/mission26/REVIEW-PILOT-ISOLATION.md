# Review-only pilot admission — Mission 26
Production keeps its existing signed `bursyarDemo === true` requirement.
The exact isolated Render review service instead checks a server-owned list of
verified Firebase UIDs. It does not honour the production claim, and does not
write a Firebase custom claim. An empty list denies every review account.

Configure `BURSYAR_REVIEW_PILOT_UIDS_JSON` on **bursyar-release-review only**
as a JSON array of exact approved test UIDs; keep `BURSYAR_STORAGE_SCOPE=review`.
The policy rejects configuration outside the exact review URL, malformed
lists and duplicates. Existing verified-token, provider, origin and storage
checks remain in place. Account A/B test UIDs must not be committed.
Remove the UID from the list and redeploy review after the test; no production
credential or Firebase admin permission needed. Do not configure this setting
on production. Review UI uses the same API /api/me contract; no frontend change.
Never merge or deploy this branch to production without a separate owner decision.
