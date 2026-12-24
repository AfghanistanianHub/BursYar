# Protected-staging integration instructions

This is a draft-PR integration plan for the owner. It is **not** a request to
merge into `main`, publish publicly, or deploy automatically.

- Branch: `security/mission38-academic-document-intelligence`
- Base commit: `4bfdd761c0202d7e303b0feface4032357cce73b`
- Target for rehearsal: protected staging (`staging.borsiyeh.com`) only, after
  owner approval.
- Do not merge or cherry-pick this branch into `main` or the public beta branch
  unless the owner separately approves a release. Keep PR #197 / Mission 37
  unchanged.

## 1. Pre-flight checks

1. Record the current protected-staging commit and database backup snapshot.
   Confirm the baseline is `4bfdd761c0202d7e303b0feface4032357cce73b`.
2. Confirm staging access controls remain in place (approved demo accounts and
   existing authentication); no auth or storage migration is introduced by this
   branch.
3. On a clean checkout of the Mission 38 branch:

   ```bash
   npm ci
   npm run prepare:ocr
   node -e "const m=require('./public/ocr/manifest.json'); console.log(m.modelSet, m.files.length, m.files.reduce((s,f)=>s+f.bytes,0))"
   ```

   Expected: `4.0.0 9 26517...` bytes (25.3 MiB) and all language models under
   `lang/` come from `4.0.0`, not `4.0.0_best_int`. `public/ocr/` remains
   generated and untracked.
4. Run the verification gates in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md):
   `npm test`, `npm run build`, Mission 38 unit/browser tests, OCR integration,
   Mission 25 PDF regressions and Mission 27 hosted-functional browser checks.
5. Confirm no new origin appears in CSP/network traces: all OCR/font/PDF assets
   must resolve to the application origin under `/ocr/` and the PDF.js worker.

## 2. Protected-staging deployment (owner-approved)

1. Deploy **only** the Mission 38 branch artifact to the protected staging
   target, not `main` and not the public domain.
2. Serve the existing `vercel.json` headers unchanged (CSP with
   `'wasm-unsafe-eval'`, `X-Content-Type-Options`, `Referrer-Policy`,
   `Strict-Transport-Security`, permissions policy). No CSP relaxation or new
   third-party origin is needed.
3. Invalidate any CDN/Vercel edge cache and browser cache for `/ocr/` before the
   first staging upload. The traineddata filenames keep the stable paths
   `/ocr/lang/{eng,fas,pus}.traineddata.gz`; without cache invalidation a client
   could still hold the old `best_int` bytes while the manifest says `4.0.0`.
   Verify the served asset hashes against `public/ocr/manifest.json` (or check
   the manifest response and force-reload a staging browser).
4. Keep the build reproducible: `package-lock.json` pins the npm packages and
   `scripts/prepare-ocr-assets.mjs` validates non-empty gzip models and writes
   SHA-256 hashes into `public/ocr/manifest.json`.

## 3. Post-deploy smoke checks on staging (synthetic first, real second)

Use a synthetic multi-page English PDF and a short Dari/Pashto certificate first:

1. Standard mode completes; preview shows original page image beside the
   single editable text area, page tabs and confidence. Nothing is saved before
   explicit confirmation.
2. High-accuracy radio changes the request and completes within the higher
   timeout; per-page reprocess updates only the selected page; editing that page
   first produces the "was edited" protection notice.
3. Poor embedded text layer triggers local OCR retry and records a review
   warning; tolerant values such as `Cumulative GPA: 3.48 / 4.00` appear as
   pending claims with `uncertain: true`; two conflicting degree pages show
   `discrepancy_requires_review` and apply no claim.
4. Saved records keep `authenticity: "not_verified"`, and pending claims keep
   `verificationStatus: "not_verified"`. No raw preview image is present in the
   upload request body.
5. Only then repeat with the owner's 19-page English PDF: check extracted table
   rows/columns, numeric fields, page provenance, pending and conflicting claims
   with the original page side-by-side. If a page is weak, use high accuracy or
   per-page reprocess and compare before saving.
6. Confirm the browser network panel shows zero off-origin OCR/PDF requests and
   zero CSP violations.

## 4. Rollback

- Roll back staging to `4bfdd761c0202d7e303b0feface4032357cce73b` (or the
  previously recorded staging deployment) using the normal protected-staging
  deployment mechanism.
- Invalidate `/ocr/` caches and ensure the old `best_int` model bytes are served
  with the old bundle; restore the database backup only if a data migration is
  needed (this branch adds no schema migration, so a code rollback is normally
  sufficient).
- Existing saved documents remain readable: no claim fields were removed and
  `uncertain` is additive on pending claims. Records created by Mission 38 with
  tolerant pending claims remain valid JSON for the baseline reader.

## 5. Mission 37 coexistence

Mission 37 work lives on PR #197 and the separate profile/dashboard erasure
surface. This branch starts from the same baseline `4bfdd76` and does not touch
Mission 37's evidence, erasure or account-panel files. The shared files touched
here are limited to:

- `engine/documents.js` (claim extraction call and conflict rule; request,
  ownership and review logic unchanged);
- `engine/profile-staging.js` (carries the additive `uncertain` flag);
- `src/documents.js` / `src/style.css` (Mission 38 upload/review block only,
  preserving existing selectors/order and `.document-preview-actions`);
- `package.json` (new Mission 38 test/benchmark scripts only).

If Mission 37 merges first, rebase this branch onto the updated protected-staging
branch and resolve only those shared-file hunks. Re-run Mission 37's browser and
storage checks plus this branch's verification list before opening the draft PR
or deploying to protected staging. Do not rewrite or force-push another chat's
branch.
