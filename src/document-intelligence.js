// Local-only document intelligence helpers (Mission 38).
// Pure functions: no DOM, no network, no storage. They decide raster density,
// reading order, embedded-text quality, OCR retry policy and review hints.
// All limits are deterministic and resource-bounded.

export const EXTRACTION_MODES = ['standard', 'high'];
export const RASTER_LIMITS = {
  standard: {targetDpi: 300, maxScale: 4.2, maxSide: 3600, maxPixels: 9_000_000},
  high: {targetDpi: 400, maxScale: 5.6, maxSide: 4500, maxPixels: 12_000_000}
};
// A standard scan is drawn at its own density within this range: more pixels
// than the scan holds add no detail, but cost memory and time on every page.
const MIN_SCAN_DPI = 200;
// Low-memory reading: about half the pixels of a 200 DPI page. The detail pass
// of high accuracy mode is held to the normal scan density.
const LOW_MEMORY_DPI = 150;
const LOW_MEMORY_IMAGE_PIXELS = 4_000_000;
// Documents longer than this use the lower density throughout, so a phone can
// finish them.
export const LONG_SCAN_PAGES = 10;
// Existing image hard limits (kept for compatibility with validDimensions).
export const MAX_IMAGE_SIDE = 4500;
export const MAX_IMAGE_PIXELS = 12_000_000;
// A phone's own photos may be larger than any image that is processed: the
// default is 4032 x 3024 on many iPhones and 5712 x 4284 on recent ones. They
// are accepted up to this size and drawn within the limits above.
export const MAX_PHOTO_SIDE = 6000;
export const MAX_PHOTO_PIXELS = 25_000_000;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isPositiveFinite = value => Number.isFinite(value) && value > 0;

// Choose a bounded render scale for a PDF page whose size is given at scale 1
// (PDF points). Standard mode targets ~300 DPI, high accuracy mode ~400 DPI,
// then caps by side and total pixel budget. The caller still checks the legacy
// minimum dimensions before allocating a canvas.
export function chooseRasterScale(widthPt, heightPt, {mode = 'standard', scanDpi = null, longScan = false, lowMemory = false} = {}) {
  const limits = RASTER_LIMITS[mode];
  if (!limits) throw new TypeError('Unknown extraction mode');
  if (!isPositiveFinite(widthPt) || !isPositiveFinite(heightPt)) throw new TypeError('Invalid page dimensions');
  let targetDpi = limits.targetDpi;
  if (mode === 'standard') {
    if (longScan) targetDpi = MIN_SCAN_DPI;
    else if (isPositiveFinite(scanDpi)) targetDpi = clamp(scanDpi, MIN_SCAN_DPI, limits.targetDpi);
  }
  // Drawing a scan above its own density adds no detail, only larger blurred
  // edges that make the reader confuse digits.
  if (mode === 'high' && isPositiveFinite(scanDpi)) targetDpi = clamp(scanDpi, MIN_SCAN_DPI, limits.targetDpi);
  if (lowMemory) targetDpi = mode === 'high' ? MIN_SCAN_DPI : LOW_MEMORY_DPI;
  const target = Math.min(targetDpi / 72, limits.maxScale);
  const maxSide = limits.maxSide / Math.max(widthPt, heightPt);
  const maxArea = Math.sqrt(limits.maxPixels / (widthPt * heightPt));
  // Do not apply a minimum scale here: extreme aspect ratios or huge pages must
  // shrink until both the side and pixel caps fit rather than exceeding them.
  let scale = Math.min(target, maxSide, maxArea);
  if (!isPositiveFinite(scale)) throw new TypeError('Invalid page dimensions');
  // Account for the caller's Math.ceil() canvas allocation so the real raster
  // never exceeds the side/pixel caps (e.g. 3045 x 3941 > 12 MP).
  const fits = value => {
    const w = Math.ceil(widthPt * value), h = Math.ceil(heightPt * value);
    return w >= 1 && h >= 1 && w <= limits.maxSide && h <= limits.maxSide && w * h <= limits.maxPixels;
  };
  for (let guard = 0; !fits(scale) && guard < 200; guard += 1) scale *= 0.999;
  const width = Math.max(1, Math.ceil(widthPt * scale));
  const height = Math.max(1, Math.ceil(heightPt * scale));
  const limited = scale < target - 1e-9;
  return {scale, dpi: Math.round(scale * 72), width, height, mode, limited};
}

// Density of a scanned page: one image with the page's own proportions. Returns
// null when the images do not look like a full-page scan.
export function scanDpiFromOperators(operators, paintImage, dims) {
  if (paintImage === undefined || !isPositiveFinite(dims?.width) || !isPositiveFinite(dims?.height)) return null;
  let largest = null;
  for (const [index, fn] of operators.fnArray.entries()) {
    const args = fn === paintImage ? operators.argsArray?.[index] : null;
    if (!Array.isArray(args)) continue;
    const [, width, height] = args;
    if (isPositiveFinite(width) && isPositiveFinite(height) && width * height > (largest ? largest.width * largest.height : 0)) largest = {width, height};
  }
  if (!largest) return null;
  // A rotated page stores its image on its side.
  const long = Math.max(largest.width, largest.height), short = Math.min(largest.width, largest.height);
  const pageLong = Math.max(dims.width, dims.height), pageShort = Math.min(dims.width, dims.height);
  if (Math.abs((long / short) / (pageLong / pageShort) - 1) > 0.1) return null;
  return Math.round(long / pageLong * 72);
}

// Upscale only small raster images (low-resolution scans) to a bounded size.
// This never invents detail; it gives Tesseract a more usable x-height.
export function chooseImageScale(width, height, {mode = 'standard', lowMemory = false} = {}) {
  const limits = RASTER_LIMITS[mode];
  if (!limits) throw new TypeError('Unknown extraction mode');
  if (!isPositiveFinite(width) || !isPositiveFinite(height)) throw new TypeError('Invalid image dimensions');
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  const targetShort = mode === 'high' ? 1600 : 1200;
  const maxFactor = mode === 'high' ? 2.5 : 2;
  // A wide 900px screenshot already has enough pixels for its text; stretching
  // its short side 2x would make glyphs too large for Tesseract. Only upscale
  // genuinely small rasters (both sides below the useful scan width).
  let scale = shortSide >= targetShort || longSide >= 900 ? 1 : clamp(targetShort / shortSide, 1, maxFactor);
  const sideCap = limits.maxSide / Math.max(width, height);
  const areaCap = Math.sqrt(limits.maxPixels / (width * height));
  scale = Math.min(scale, sideCap, areaCap);
  if (lowMemory) scale = Math.min(scale, Math.sqrt(LOW_MEMORY_IMAGE_PIXELS / (width * height)));
  return {
    scale,
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
    mode,
    upscaled: scale > 1.001
  };
}

// ---------------------------------------------------------------------------
// Embedded PDF text layer reconstruction (reading order + columns)
// ---------------------------------------------------------------------------

const LEGACY_TEXT = items => items.map(x => (x.str ?? '') + (x.hasEOL ? '\n' : ' ')).join('').trim();
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u;
const LATIN_LETTER = /[A-Za-z]/;

function itemTransform(item) {
  const transform = item?.transform;
  return Array.isArray(transform) && transform.length >= 6 && transform.every(Number.isFinite) ? transform : null;
}

function rowDirection(items) {
  let arabic = 0, latin = 0;
  for (const item of items) {
    for (const char of String(item.str ?? '')) {
      if (ARABIC_SCRIPT.test(char)) arabic++;
      else if (LATIN_LETTER.test(char)) latin++;
    }
  }
  if (arabic > latin) return 'rtl';
  const declared = items.filter(item => item.dir === 'rtl').length;
  return declared > items.length / 2 ? 'rtl' : 'ltr';
}

function joinRow(items, rtl, lineHeight) {
  const sorted = items.filter(item => typeof item.str === 'string' && item.str.length > 0)
    .map((item, index) => ({item, index, ...item._geometry}));
  if (!sorted.length) return '';
  sorted.sort((a, b) => rtl ? b.x - a.x : a.x - b.x || a.index - b.index);
  let line = '';
  let previous = null;
  for (const entry of sorted) {
    const text = entry.item.str;
    if (previous) {
      // Horizontal separation between the previous and current text boxes,
      // independent of writing direction. Large gaps become a column tab.
      const gap = Math.max(entry.x - (previous.x + previous.width), previous.x - (entry.x + entry.width));
      const threshold = Math.max(14, lineHeight * 1.35);
      if (gap > threshold) line += '\t';
      else if (!/\s$/u.test(line) && !/^\s/u.test(text)) line += ' ';
    }
    line += text;
    previous = entry;
  }
  return line.replace(/[ \t]+$/u, '');
}

// Rebuild lines from PDF.js text items using geometry when available. Items are
// grouped into rows top-to-bottom (PDF user space has y growing upward), then
// ordered left-to-right for LTR or right-to-left for Arabic-script rows. Gaps
// wider than a normal word space become a tab, preserving table columns.
// Items without a transform keep the original content-stream order so older
// callers and fixtures stay byte-compatible.
export function reconstructTextLayer(items) {
  if (!Array.isArray(items) || !items.length) return '';
  const usable = items.filter(item => item && typeof item.str === 'string');
  if (!usable.length) return '';
  const geometric = usable.filter(item => itemTransform(item));
  if (geometric.length < usable.length) return LEGACY_TEXT(usable);
  const prepared = usable.map((item, index) => {
    const transform = itemTransform(item);
    const x = transform[4];
    const y = transform[5];
    const fontHeight = Math.abs(transform[3]) || Number(item.height) || 10;
    const width = Number.isFinite(Number(item.width)) && Number(item.width) > 0 ? Number(item.width) : Math.max(1, item.str.length * fontHeight * 0.5);
    const geometry = {x, y, width, height: fontHeight};
    return {...item, _index: index, _geometry: geometry};
  });
  prepared.sort((a, b) => b._geometry.y - a._geometry.y || a._geometry.x - b._geometry.x || a._index - b._index);
  const rows = [];
  for (const item of prepared) {
    const geometry = item._geometry;
    const last = rows.at(-1);
    const tolerance = last ? Math.max(2, 0.5 * Math.max(geometry.height, last.height)) : 0;
    if (last && Math.abs(last.y - geometry.y) <= tolerance) {
      last.items.push(item);
      last.y = (last.y * (last.items.length - 1) + geometry.y) / last.items.length;
      last.height = Math.max(last.height, geometry.height);
    } else {
      rows.push({y: geometry.y, height: geometry.height, items: [item]});
    }
  }
  const lines = rows.map(row => {
    const rtl = rowDirection(row.items) === 'rtl';
    return joinRow(row.items, rtl, row.height);
  }).filter(line => line.trim().length > 0);
  const output = lines.join('\n').trim();
  return output || LEGACY_TEXT(usable);
}

// ---------------------------------------------------------------------------
// Embedded text-layer quality
// ---------------------------------------------------------------------------

const SUSPICIOUS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffd\ue000-\uf8ff]/u;
// Shared punctuation that is normal in academic records.
const COMMON_PUNCTUATION = /[\s.,;:!?'"`()\[\]{}\-–—_/\\@#%&*+=<>|~^$،؛؟٪٫٬«»“”‘’•·…]/u;

// Decide whether an embedded text layer is trustworthy or needs local OCR.
// Conservative: short text is never flagged without evidence of an image on the
// page, so small selectable-text fixtures never trigger OCR by length alone.
export function assessTextLayer(text, {width = 0, height = 0, hasImages = false} = {}) {
  const raw = typeof text === 'string' ? text : '';
  if (!raw.trim()) return {quality: 'empty', score: 0, reasons: ['empty'], alnum: 0, words: 0, garbageRatio: 0};
  let alnum = 0, suspicious = 0, letters = 0;
  for (const char of raw) {
    // Detecting corruption (controls/replacement/private-use) is safer than
    // treating every non-punctuation character as garbage: vocalized Arabic /
    // Dari / Pashto text has combining marks, and normal records use Unicode
    // punctuation, symbols, ZWNJ and directional format characters.
    if (SUSPICIOUS.test(char)) { suspicious++; continue; }
    if (/\p{L}/u.test(char)) { letters++; alnum++; }
    else if (/\p{N}/u.test(char)) alnum++;
  }
  const garbageRatio = suspicious / Math.max(1, raw.length);
  const words = raw.trim().split(/\s+/u).filter(Boolean);
  const pageArea = width * height;
  const reasons = [];
  if (garbageRatio > 0.12) reasons.push('garbled_characters');
  if (hasImages && pageArea > 100_000 && alnum < 40) reasons.push('incomplete_text_layer');
  if (hasImages && pageArea > 100_000 && words.length < 5) reasons.push('incomplete_text_layer');
  const unique = [...new Set(reasons)];
  const quality = unique.length ? 'poor' : 'good';
  let score = clamp(1 - garbageRatio * 4, 0, 1);
  if (unique.includes('incomplete_text_layer') || unique.includes('garbled_characters')) score = Math.min(score, 0.35);
  return {quality, score, reasons: unique, alnum, letters, words: words.length, garbageRatio};
}

// ---------------------------------------------------------------------------
// OCR result quality, page type and retry policy
// ---------------------------------------------------------------------------

function lineFromWords(line) {
  const words = Array.isArray(line.words) ? line.words.filter(word => word && typeof word.text === 'string' && word.text.trim()) : [];
  if (!words.length) return String(line.text ?? '').trim();
  const height = Math.max(8, Math.abs((line.bbox?.y1 ?? 0) - (line.bbox?.y0 ?? 0)) || Number(line.rowAttributes?.row_height) || 32);
  const threshold = Math.max(12, height * 0.95);
  let output = '';
  let previous = null;
  for (const word of words) {
    const box = word.bbox ?? {};
    if (previous && Number.isFinite(box.x0) && Number.isFinite(previous.bbox?.x1)) {
      const gap = Math.max(box.x0 - previous.bbox.x1, previous.bbox.x0 - box.x1);
      output += gap > threshold ? '\t' : ' ';
    } else if (previous) {
      output += ' ';
    }
    output += word.text.trim();
    previous = word;
  }
  return output.trim();
}

export function collectOcrLines(data) {
  const lines = [];
  const fromBlocks = () => {
    for (const block of Array.isArray(data?.blocks) ? data.blocks : []) {
      for (const paragraph of Array.isArray(block?.paragraphs) ? block.paragraphs : []) {
        for (const line of Array.isArray(paragraph?.lines) ? paragraph.lines : []) lines.push(line);
      }
    }
  };
  if (Array.isArray(data?.blocks) && data.blocks.length) fromBlocks();
  if (!lines.length && Array.isArray(data?.lines) && data.lines.length) {
    for (const line of data.lines) lines.push(line);
  }
  if (lines.length) {
    return lines.map(line => ({
      text: lineFromWords(line),
      ...(line.bbox ? {bbox: line.bbox} : {}),
      confidence: typeof line.confidence === 'number' && Number.isFinite(line.confidence) ? line.confidence : null
    })).filter(line => line.text.trim().length > 0);
  }
  const text = typeof data?.text === 'string' ? data.text : '';
  const fallbackConfidence = typeof data?.confidence === 'number' && Number.isFinite(data.confidence) ? data.confidence : null;
  return text.split(/\r?\n/u).map(value => ({text: value.trim(), confidence: fallbackConfidence}))
    .filter(line => line.text.length > 0);
}

// Tesseract turns specks and shadows into stray marks and one- or two-letter
// scraps. A page counts as read only if it holds a word the reader believes or,
// when the reader is confident overall, at least one number or short word.
const WORD = /\p{L}{3,}/u;
const SHORT_TOKEN = /[\p{L}\p{N}]{2}|\p{N}[.٫/]\p{N}/u;
function hasReadableText(data, text, confidence, lines, {strict = true} = {}) {
  if (!SHORT_TOKEN.test(text)) return false;
  // A confident page, or a confident number/short token, is readable. Below
  // that, auto mode requires a believable word because its combined models can
  // turn a faded illegible scan into stray marks. A manual language choice
  // keeps the legacy medium-confidence threshold so the student can inspect
  // the chosen reading.
  const highConfidence = strict ? 80 : 60;
  const wordConfidence = strict ? 60 : 50;
  if (confidence === null || confidence >= highConfidence) return true;
  const words = [];
  const add = line => { for (const word of Array.isArray(line?.words) ? line.words : []) words.push(word); };
  for (const block of Array.isArray(data?.blocks) ? data.blocks : []) {
    for (const paragraph of Array.isArray(block?.paragraphs) ? block.paragraphs : []) {
      for (const line of Array.isArray(paragraph?.lines) ? paragraph.lines : []) add(line);
    }
  }
  if (!words.length) for (const line of Array.isArray(data?.lines) ? data.lines : []) add(line);
  return (words.length ? words : lines).some(item => WORD.test(String(item.text ?? '')) && (item.confidence ?? 0) >= wordConfidence);
}

export function buildOcrOutcome(data, {lowConfidenceThreshold = 75, selectionMode = 'auto'} = {}) {
  const rawText = typeof data?.text === 'string' ? data.text : '';
  const confidence = typeof data?.confidence === 'number' && Number.isFinite(data.confidence) ? data.confidence : null;
  const lines = collectOcrLines(data);
  const rich = confidence !== null || lines.some(line => line.confidence !== null);
  const text = rich ? lines.map(line => line.text).join('\n').trim() : rawText;
  const lowConfidenceLines = rich ? lines
    .filter(line => line.confidence !== null && line.confidence < lowConfidenceThreshold && line.text.trim().length >= 2)
    .slice(0, 40)
    .map(line => ({text: line.text.trim().slice(0, 200), confidence: Math.round(line.confidence)})) : [];
  return {
    rich,
    text,
    rawText,
    confidence,
    lines,
    lowConfidenceLines,
    empty: !text.trim(),
    readable: rich ? hasReadableText(data, text, confidence, lines, {strict: selectionMode !== 'manual'}) : !!text.trim(),
    words: text.trim() ? text.trim().split(/\s+/u).filter(Boolean).length : 0
  };
}

export function classifyPageText(text) {
  const raw = typeof text === 'string' ? text : '';
  const lines = raw.split(/\r?\n/u).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return 'paragraph';
  const sample = raw.toLocaleLowerCase('en');
  const tableRows = lines.filter(line => {
    if (/\t/u.test(line) || /\s{2,}\S/u.test(line)) return true;
    const cells = line.split(/\s+/u).filter(Boolean);
    const numericCells = cells.filter(cell => /^[\d۰-۹٠-٩]+(?:[.,/][\d۰-۹٠-٩]+)*$/u.test(cell));
    return numericCells.length >= 1 && (numericCells.length >= 2 || (cells.length >= 3 && /[A-Za-z\u0600-\u06FF]/u.test(cells[0])));
  }).length;
  const tableRatio = tableRows / lines.length;
  const strongRows = lines.filter(line => /\t/u.test(line) || /\s{2,}\S/u.test(line)).length;
  if (lines.length >= 2 && (strongRows >= 2 || tableRows >= 4 || (tableRows >= 3 && tableRatio >= 0.4))) return 'table';
  if (/transcript|academic record|grade report|course\s+grade|رونوشت|کارنامه|نمره|نمرې|تحصيلي ریکارډ|ریکارډ/u.test(sample)) return 'transcript';
  if (/ielts|toefl|test report|score report|آیلتس|تافل/u.test(sample)) return lines.length >= 3 ? 'table' : 'certificate';
  if (/certificate|diploma|convocation|graduation|award|degree|سند|تصدیق|فارغ|graduation/u.test(sample)) return 'certificate';
  const averageWords = lines.reduce((sum, line) => sum + line.split(/\s+/u).length, 0) / lines.length;
  if (lines.length <= 8 && averageWords <= 8) return 'certificate';
  return 'paragraph';
}

// Page segmentation modes for each document type. The first pass always uses
// Tesseract's default (mode 3); these are ordered retry candidates.
export function psmCandidates(pageType, {empty = false} = {}) {
  if (empty) return ['11', '6', '4'];
  switch (pageType) {
    case 'table': return ['6', '4', '11'];
    case 'transcript': return ['4', '6', '3'];
    case 'certificate': return ['11', '3', '4'];
    default: return ['6', '4', '11'];
  }
}

const lowConfidenceRatio = outcome => {
  if (!outcome?.lines?.length || outcome.confidence === null) return 0;
  const scored = outcome.lines.filter(line => line.confidence !== null);
  if (!scored.length) return 0;
  const low = scored.filter(line => line.confidence < 70).length;
  return low / scored.length;
};

export function shouldRetryOcr(outcome, {mode = 'standard', pageType = 'paragraph'} = {}) {
  if (!outcome || !outcome.rich) return false;
  if (outcome.empty) return true;
  if (mode === 'high') return true;
  if (outcome.confidence !== null && outcome.confidence < 72) return true;
  if (outcome.confidence !== null && pageType === 'table' && outcome.confidence < 88) return true;
  if (lowConfidenceRatio(outcome) >= 0.35) return true;
  if (pageType === 'certificate' && (outcome.words < 12 || (outcome.confidence !== null && outcome.confidence < 88))) return true;
  return false;
}

export function rankOcrCandidate(outcome, pageType = 'paragraph') {
  if (!outcome) return -Infinity;
  if (!outcome.rich) return (outcome.text ?? '').trim().length;
  if (outcome.empty) return -100;
  const confidence = outcome.confidence ?? 0;
  const words = outcome.words ?? 0;
  const text = outcome.text ?? '';
  let suspicious = 0;
  for (const char of text) {
    if (['\ufffd'].includes(char) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(char)) suspicious++;
  }
  const garbagePenalty = suspicious * 2;
  let structureBonus = 0;
  if (pageType === 'table') {
    const rows = text.split(/\r?\n/u).filter(line => /\d/u.test(line) && (/\t/u.test(line) || /\s{2,}/u.test(line))).length;
    structureBonus = Math.min(20, rows * 2.5);
  }
  const lowRatio = lowConfidenceRatio(outcome);
  // Completeness matters: a sparse-page retry can have a slightly higher mean
  // confidence while dropping whole lines/headers. Reward recognised
  // characters/words so a full candidate beats a truncated one, while garbage
  // and low-confidence lines still subtract from the score.
  const chars = Math.min(text.length, 4000);
  return confidence + Math.min(words, 400) * 0.015 + chars * 0.05 + structureBonus - garbagePenalty - lowRatio * 12;
}

export function shouldProbeOrientation(outcome, {mode = 'standard'} = {}) {
  if (!outcome?.rich) return false;
  if (outcome.empty) return true;
  if (outcome.confidence === null) return false;
  const threshold = mode === 'high' ? 70 : 50;
  return outcome.confidence < threshold;
}

// ---------------------------------------------------------------------------
// Review helpers
// ---------------------------------------------------------------------------

const asciiDigits = text => text.replace(/[۰-۹]/gu, ch => String(ch.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/gu, ch => String(ch.charCodeAt(0) - 0x0660)).replace(/٫/gu, '.');
const reviewLine = line => ({text: line.text.trim().slice(0, 200), confidence: line.confidence === null ? null : Math.round(line.confidence)});
const numbersIn = text => asciiDigits(String(text ?? '')).match(/\d+(?:[.,/:-]\d+)*/gu) ?? [];

// Lines where a mark sits inside or right in front of a number, as in "2.8%/4.0"
// or "writing=>5.5": usually a misread digit or a speck taken for a sign.
const GARBLED_NUMBER = /\d[%§$&*"'’]+[\/.,]?\d|[=:]\s?[>"'“”<|]+\s?\d/u;
export function garbledNumberLines(lines) {
  return (lines ?? []).filter(line => GARBLED_NUMBER.test(asciiDigits(line.text)))
    .slice(0, 20).map(reviewLine);
}

// Lines of the chosen text holding a number that another believable attempt at
// the same page read differently. A misread digit often has a high confidence,
// so disagreement is the only signal the reader gives.
export function disputedNumberLines(best, others) {
  const believable = others.filter(other => other && !other.empty && (other.confidence ?? 0) >= 60
    && numbersIn(other.text).length >= numbersIn(best?.text).length * 0.6);
  if (!believable.length) return [];
  const seen = believable.map(other => new Set(numbersIn(other.text)));
  return (best.lines ?? []).filter(line => numbersIn(line.text).some(number => seen.some(set => !set.has(number))))
    .slice(0, 20).map(reviewLine);
}

// Count stretches of print that no recognised line covers: whole lines left out
// and lines cut short. `map` counts the sharp dark/light changes in each cell of
// the image that was read, `columns` cells for every pixel row.
export function countMissedLines(map, lines) {
  if (!map?.cells?.length || !Array.isArray(lines)) return 0;
  const boxes = lines.map(line => line.bbox).filter(box => Number.isFinite(box?.y0) && Number.isFinite(box?.y1) && box.y1 > box.y0);
  if (!boxes.length) return 0;
  const {cells, columns, width, height} = map;
  const cellWidth = width / columns;
  const heights = boxes.map(box => box.y1 - box.y0).sort((a, b) => a - b);
  const typical = heights[Math.floor(heights.length / 2)];
  let missed = 0, start = -1, peak = 0;
  // Whole lines. Rules, specks and stamps are thinner or have few changes; a
  // line of print is about as tall as its neighbours and changes many times.
  for (let y = 0; y <= height; y++) {
    let count = 0;
    if (y < height) for (let c = 0; c < columns; c++) count += cells[y * columns + c];
    if (count >= 12) { if (start < 0) start = y; peak = Math.max(peak, count); continue; }
    if (start >= 0) {
      const size = y - start;
      const covered = boxes.some(box => Math.min(box.y1, y) - Math.max(box.y0, start) > size * 0.3);
      if (size >= typical * 0.4 && size <= typical * 3 && peak >= 24 && !covered) missed++;
      start = -1; peak = 0;
    }
  }
  // Lines cut short: print level with a recognised line but beyond its end.
  for (const box of boxes) {
    if (!Number.isFinite(box.x0) || !Number.isFinite(box.x1)) continue;
    const size = box.y1 - box.y0, y0 = Math.round(box.y0 + size * 0.25), y1 = Math.min(height, Math.round(box.y1 - size * 0.25));
    const level = boxes.filter(other => Math.min(other.y1, box.y1) - Math.max(other.y0, box.y0) > size * 0.3);
    let run = 0, longest = 0;
    for (let c = 0; c < columns; c++) {
      const x0 = c * cellWidth, x1 = x0 + cellWidth;
      const read = level.some(other => x1 > other.x0 - size && x0 < other.x1 + size * 0.5);
      let changes = 0;
      if (!read) for (let y = y0; y < y1; y++) changes += cells[y * columns + c];
      run = !read && changes >= (y1 - y0) * 1.5 ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    if (longest >= 2) missed++;
  }
  return missed;
}
export function reviewPageStatus({method, confidence, lowConfidenceLines = [], warnings = [], languageDetection = null}) {
  if (warnings.length) return 'review';
  if (languageDetection?.uncertain) return 'review';
  if (method === 'ocr') {
    if (confidence === null || confidence === undefined) return 'review';
    if (confidence < 80 || lowConfidenceLines.length > 0) return 'review';
  }
  return 'ok';
}

// Replace one page's text inside the editable document text. When the text is
// still the original extraction, offsets are exact. When the student edited
// other pages, replace the page's original text only if it can be found
// unambiguously; never overwrite an edited page silently. A page without old text
// or a known position is refused, because inserting it would duplicate content.
export function replacePageText(currentText, {oldText = '', newText = '', start = null, originalUnchanged = false}) {
  if (typeof currentText !== 'string') return {text: currentText, applied: false};
  if (originalUnchanged && Number.isInteger(start) && start >= 0 && start + oldText.length <= currentText.length) {
    const candidate = currentText.slice(start, start + oldText.length) === oldText
      ? currentText.slice(0, start) + newText + currentText.slice(start + oldText.length)
      : null;
    if (candidate !== null) return {text: candidate, applied: true};
  }
  if (!oldText) return {text: currentText, applied: false};
  let index = currentText.indexOf(oldText);
  if (index < 0) return {text: currentText, applied: false};
  let second = currentText.indexOf(oldText, index + 1);
  if (second >= 0) {
    // Repeated identical page text: pick the occurrence closest to the page's
    // original offset. Two equally close matches stay untouched.
    let best = index, bestDistance = Math.abs(index - start);
    while (second >= 0) {
      const distance = Math.abs(second - start);
      if (distance < bestDistance) { best = second; bestDistance = distance; }
      index = second;
      second = currentText.indexOf(oldText, index + 1);
    }
    index = best;
  }
  return {text: currentText.slice(0, index) + newText + currentText.slice(index + oldText.length), applied: true};
}

// Numbers (from 0) of the lines in the final text that the reader did not
// produce. Spacing alone does not count as a change.
export function editedLineNumbers(extractedText, finalText) {
  const lines = value => String(value ?? '').split('\n').map(line => line.replace(/\s+/gu, ' ').trim());
  const extracted = new Set(lines(extractedText));
  return lines(finalText).flatMap((line, index) => line && !extracted.has(line) ? [index] : []);
}

// True when the student replaced the extracted text with their own instead of
// correcting it: almost none of the final words come from the extraction.
export function isRewrittenText(extractedText, finalText) {
  const words = value => String(value ?? '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const final = words(finalText);
  if (!final.length) return false;
  const extracted = new Set(words(extractedText));
  return final.filter(word => extracted.has(word)).length / final.length < 0.2;
}
