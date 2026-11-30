# Academic record (Qualification V2 workspace)

The academic record is the student-facing reading of a qualification. It consumes
the interpretation the server already owns; the browser classifies nothing,
converts no grade and never states an equivalency.

- Server: `engine/afghan-qualification.js` (`interpretAfghanQualification`,
  `qualificationActions`), exposed at `GET /api/qualification` with
  `{contractVersion, qualification, actions}`. The endpoint reads the signed-in
  student's stored profile; a guardian scope is refused before the record is
  read.
- Client: `src/academic-profile.js`. Mounted at `#academic-profile-mount` in the
  workspace (after the document reader) and carried into the dashboard's
  documents view. The editor writes through `PUT /api/profile` with consent and
  marks the facts `origin: user_declared`, `reviewStatus: confirmed_by_user`.

## What the panel shows

| Section | Source | Rule |
| --- | --- | --- |
| Qualification type | `qualification.classification` | Rendered as the classification code; no human-readable "equivalent to X" claim |
| Institution, programme | `qualification.institution` / `.programme` | Shown as reported; no recognition claim |
| Attendance | `qualification.attendance` | Each year keeps its declared calendar (Gregorian or Solar Hijri); a mismatched pair is flagged |
| Completion | `qualification.completion` | `awarded` is labelled "reported", never "verified" |
| Transcript, graduation certificate | `qualification.transcript` / `.graduationCertificate` | `available`, `missing` (reported by the student) or not recorded |
| Marks | `qualification.reportedGrade` | Shown on the original scale; no conversion and no secondary scale |
| Equivalency | always `unknown` | Displayed independently of classification |
| Evidence | `qualification.evidence[field]` | Origin, linked claim ids, review status, and whether the assessment used the fact |
| Contradictions | `qualification.conflicts`, `chronology` | Listed and left unresolved; nothing is chosen for the student |
| Guidance | `qualificationActions` | Code, the evidence it asks for, when to reassess, reviewed source |

## Correction, confirmation, rejection

Confirming, rejecting and correcting an extracted field stay in the document
reader, where the source excerpt and the claim id live (`POST /api/documents/:id/review`).
The academic record then shows the resulting `reviewStatus` (`confirmed_by_user`,
`corrected_by_user`, disputed/conflicting where present) beside the field, so a
correction does not hide that it came from a document. A photographer-style
"generic admin form" is deliberately avoided: the record is a reading of the
documents, the editor is a disclosure for facts the student must supply.

## Effect on later work

The assessment reads the same stored profile facts (`usableProfileFact`), so a
confirmed or corrected fact changes the next assessment, the plan it produces
and any recheck of a saved plan. `GET /api/qualification` returns the same
guidance codes the assessment payload carries.

## Verification

- `tests/academic-profile.test.js` — projection rules (no classification or
  conversion in the browser, unknown equivalency, conflicts, missing evidence,
  trilingual key parity, mount wiring).
- `tests/qualification-api.test.js` — authenticated interpretation, guidance
  codes for missing transcript/certificate, guardian refusal.
- `verification/dashboard-browser.mjs` — Class 14 record in English with two
  missing documents and three guidance items; correction via the editor with
  consent; axe scan; Dari at 390px with RTL and no horizontal overflow.

## Not done

- The record does not yet create qualification guidance as steps inside a saved
  application plan; the codes are returned to the client and displayed, and the
  plan is still built from the reviewed scholarship's requirements.
- No automatic reassessment runs in the background: the student triggers the
  recheck, and a correction affects the next assessment.
- Translations are marked unreviewed in `docs/TRANSLATION-REVIEW.json`; they
  need fluent review.
- The rendered panel was checked at 1280px and 390px in the browser journey; the
  108-shot visual matrix covers the dashboard, not this workspace panel.
