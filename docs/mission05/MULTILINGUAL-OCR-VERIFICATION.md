# Mission 05 — Independent multilingual OCR verification

## 1. Defect found

The UI defaults the OCR language selector to the interface language: Dari (`fa`) selects `fas`, Pashto (`ps`) selects `pus`. A probe with a synthetic English PNG showed:

| Interface | Selector | Before fix | After fix |
| --- | --- | --- | --- |
| Dari (`fa`) | default `fas` | `""` (empty; manual fallback shown) | `SYNTHETIC ENGLISH TRANSCRIPT\nDegree: bachelor\nGPA: 3.4/4` |
| Dari (`fa`) | explicit `eng` | full English text | full English text |
| Pashto (`ps`) | default `pus` | `""` (empty) | `SYNTHETIC ENGLISH TRANSCRIPT\nDegree: bachelor\nGPA: 3.4/4` |
| Pashto (`ps`) | explicit `eng` | full English text | full English text |

Pre-fix probe: `.work/m05-probe-ocr.log`; post-fix probe: `.work/m05-probe-ocr-after.log` (both ignored scratch logs, commands reproducible from this branch).

## 2. Change

In `src/document-extraction.js`:

- `needsEnglishFallback(outcome, language)` triggers only when `language !== 'eng'` and the rich OCR outcome is weak: compact text shorter than 8 characters, confidence below 55, or non-Arabic-script text shorter than 24 characters.
- `betterEnglishFallback` accepts the `eng` outcome only when it outranks the primary outcome by a margin (+5 using the existing `rankOcrCandidate`).
- For images, the English worker is created lazily only when needed; for PDFs, pages share one lazily created English worker; both primary and fallback workers are always terminated in `finally`.
- Non-rich/legacy mocks return before fallback, so existing extraction behavior and tests are preserved.

## 3. Automated verification executed

### 3.1 Unit tests — PASS

`node --test tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js` → **27 tests, 27 pass, 0 fail** (includes existing extraction/PDF/OCR cleanup tests and 3 new fallback tests: English image fallback under Pashto, English scanned PDF page fallback under Dari, no fallback for English selection or a strong Pashto reading).

Also `node --test admin/research-architecture.test.js admin/research.test.js …` combined targeted run: **51 tests, 51 pass, 0 fail** (log `.work/m05-targeted-unit.log`).

### 3.2 Independent browser verification — PASS (30 checks)

`verification/mission05-multilingual-ocr.mjs` starts a real Vite app, real Tesseract assets from first-party `/ocr/lang/*`, real document store/API and headless Chromium with synthetic fixtures only. It runs the checks below for **both `fa` and `ps` interfaces** plus two explicit-English checks (30 checks total). The script prints each check live and prints the final summary again, so the log has 60 `PASS` lines for 30 checks (clean log `.work/m05-multilingual-ocr-final.log`, exit 0):

| Check | Observed result |
| --- | --- |
| RTL document | `html lang=fa/ps`, `dir=rtl` |
| Default OCR selector | `fas` for fa, `pus` for ps |
| Text-layer PDF | English text read with no OCR model loaded (two checks) |
| English scanned PNG, default selector | Full expected English text; network requests `/ocr/lang/<fas|pus>.traineddata.gz -> /ocr/lang/eng.traineddata.gz` |
| Saved photo | Saved as `local_image_ocr`, `authenticity=not_verified`, pending claims present |
| Photo privacy | `/api/documents` upload body 186 bytes; no image data URL or preview included |
| Saved single-photo original | Localized “view original page” control works (Dari `دیدن صفحهٔ اصلی ۱`, Pashto `اصلي پاڼه ۱ وګورئ`) |
| English scanned PDF, default selector | Full expected English text; selector stays on default; English model was already cached from the earlier image fallback (no second network fetch) |
| Local-script OCR with default model | Dari synthetic line read correctly; Pashto line read as `تحصیلی کچه: لبسانس` (see limitation) |
| First-party-only | No off-origin requests in either interface |
| Page errors | None in either interface |
| Explicit `eng` in Pashto UI | Reads English scan and loads only `/ocr/lang/eng.traineddata.gz` |

### 3.3 Existing OCR/regression suites — PASS

- `npm run test:ocr` → `OCR REAL-INTEGRATION PASSED`, exit 0 (real assets; synthetic fixtures; text/scanned PDF, PNG/JPEG, Dari/Pashto, privacy, offline, retries). The fallback change did not regress existing OCR integration.
- `npm run test:mission41-browser` → pass for saved single-photo source preview, accessible tabs/enlargement/mobile dialog in EN/FA/PS.
- `npm run studio:research-browser` → 30 researcher view/width checks, 61 axe runs, owner/lead flows (`RESEARCH_BROWSER_OK`).

## 4. Observations and limits

- **Pashto OCR remains probabilistic.** In one clean synthetic browser pass the Pashto default model read the synthetic word `لېسانس` as `لبسانس` (script accepts both spellings for that fixture because the shipped model has produced either historically). Dari OCR read its synthetic fixture correctly. Do not advertise Pashto OCR accuracy.
- The English-fallback verification uses synthetic English fixtures only; no real student document or personal data was used. Exact OCR quality on real English photos/scans remains unbenchmarked.
- The PDF fallback check proves the correct English reading while the selector stays on `fas`/`pus`; the English model request is observed once per browser context on the first image fallback and reused from browser cache for the later PDF page.
- OCR output is never issuer verification; saved extraction remains `not_verified` with pending claims.
- Hosted private PDF/OCR testing on staging was not run (no hosted staging); physical-device testing was not run.

## 5. Verdict

**Independent multilingual OCR verification: GO for local/emulator candidate scope** — English documents under Dari and Pashto interface defaults now extract English text via bounded fallback, with first-party assets, privacy and existing OCR behavior preserved. Real-document accuracy, hosted staging and physical devices remain NOT VERIFIED.
