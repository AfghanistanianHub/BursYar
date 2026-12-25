// Conservative local image preprocessing (Mission 38).
// No network, no storage. Pixel operations are pure and testable; canvas
// rotation/scale helpers are guarded so headless unit mocks keep working.

import {MAX_IMAGE_PIXELS, MAX_IMAGE_SIDE} from './document-intelligence.js';

export function createCanvas(width, height) {
  const w = Math.max(1, Math.ceil(width)), h = Math.max(1, Math.ceil(height));
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

export function clearCanvas(canvas) {
  if (!canvas) return;
  try { canvas.width = 0; canvas.height = 0; } catch { /* mocks may be read-only */ }
}

// Flatten an RGBA buffer onto white and compute luminance (0..255).
export function toGrayscale(imageData) {
  if (!imageData || !imageData.data) return null;
  const {data, width, height} = imageData;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || data.length < width * height * 4) return null;
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const alpha = data[p + 3] / 255;
    const r = data[p] * alpha + 255 * (1 - alpha);
    const g = data[p + 1] * alpha + 255 * (1 - alpha);
    const b = data[p + 2] * alpha + 255 * (1 - alpha);
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

function percentileFromHistogram(histogram, total, fraction) {
  const target = Math.max(1, Math.floor(total * fraction));
  let seen = 0;
  for (let value = 0; value < 256; value++) {
    seen += histogram[value];
    if (seen >= target) return value;
  }
  return 255;
}

// Contrast stretch only when the tonal range is compressed. This is the main
// helper for faded scans and low-contrast photocopies.
export function contrastStretch(gray, width, height) {
  if (!gray || gray.length !== width * height) return {gray, applied: false, low: 0, high: 255, gain: 1};
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) histogram[gray[i]]++;
  // The dark end is the darkest 0.05% of the page. Ink covers less than 0.5% of
  // a page with a few lines, so a larger share would measure soft glyph edges,
  // mistake dark print for a faded scan and turn paper specks into black marks.
  const low = percentileFromHistogram(histogram, gray.length, 0.0005);
  const high = percentileFromHistogram(histogram, gray.length, 0.995);
  const range = high - low;
  if (range < 12 || range >= 150) return {gray, applied: false, low, high, gain: 1};
  const gain = 255 / range;
  if (gain < 1.05) return {gray, applied: false, low, high, gain: 1};
  const output = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const value = (gray[i] - low) * gain;
    output[i] = value <= 0 ? 0 : value >= 255 ? 255 : Math.round(value);
  }
  return {gray: output, applied: true, low, high, gain};
}

// Estimate grain noise from adjacent-pixel differences on a sampled grid.
// Text edges contribute some difference; a clean page still stays low.
export function estimateNoise(gray, width, height) {
  if (!gray || gray.length !== width * height || width < 2 || height < 2) return 0;
  const step = Math.max(1, Math.floor(Math.min(width, height) / 300));
  let sum = 0, count = 0;
  for (let y = 0; y < height - 1; y += step) {
    const row = y * width;
    for (let x = 0; x < width - 1; x += step) {
      const value = gray[row + x];
      sum += Math.abs(value - gray[row + x + 1]) + Math.abs(value - gray[row + width + x]);
      count += 2;
    }
  }
  return count ? sum / count : 0;
}

// 3x3 median filter. Applied only when the noise estimate says it is needed.
export function medianDenoise(gray, width, height) {
  if (!gray || gray.length !== width * height || width < 3 || height < 3) return {gray, applied: false};
  const output = new Uint8Array(gray);
  const window = new Uint8Array(9);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const index = row + x;
      window[0] = gray[index - width - 1];
      window[1] = gray[index - width];
      window[2] = gray[index - width + 1];
      window[3] = gray[index - 1];
      window[4] = gray[index];
      window[5] = gray[index + 1];
      window[6] = gray[index + width - 1];
      window[7] = gray[index + width];
      window[8] = gray[index + width + 1];
      // Insertion sort on nine bytes: faster than allocating an array per pixel.
      for (let i = 1; i < 9; i++) {
        const value = window[i];
        let j = i - 1;
        while (j >= 0 && window[j] > value) { window[j + 1] = window[j]; j--; }
        window[j + 1] = value;
      }
      output[index] = window[4];
    }
  }
  return {gray: output, applied: true};
}

// Estimate document skew with a projection-profile search. Returns the
// clockwise slope of the content in degrees; rotating the image by -angle
// straightens it. Confidence is the best concentration over the average.
export function estimateSkewAngle(gray, width, height, {maxAngle = 8, step = 0.5} = {}) {
  if (!gray || gray.length !== width * height || width < 40 || height < 40) return {angle: 0, confidence: 1, dark: 0};
  const sampleStep = Math.max(1, Math.floor(Math.max(width, height) / 700));
  const sw = Math.floor(width / sampleStep), sh = Math.floor(height / sampleStep);
  let mean = 0, meanSquare = 0, samples = 0;
  for (let y = 0; y < height; y += sampleStep) {
    for (let x = 0; x < width; x += sampleStep) {
      const value = gray[y * width + x];
      mean += value; meanSquare += value * value; samples++;
    }
  }
  if (!samples) return {angle: 0, confidence: 1, dark: 0};
  mean /= samples;
  const deviation = Math.sqrt(Math.max(0, meanSquare / samples - mean * mean));
  if (deviation < 4) return {angle: 0, confidence: 1, dark: 0};
  const threshold = Math.max(10, Math.min(225, mean - deviation * 0.65));
  const points = [];
  for (let y = 0; y < sh; y++) {
    const row = y * sampleStep * width;
    for (let x = 0; x < sw; x++) {
      if (gray[row + x * sampleStep] < threshold) points.push([x, y]);
    }
  }
  if (points.length < 80) return {angle: 0, confidence: 1, dark: points.length};
  // Bound work on noisy/dense scans before searching projection profiles.
  const stride = Math.max(1, Math.ceil(points.length / 250000));
  const sampled = stride === 1 ? points : points.filter((_, index) => index % stride === 0);
  const OFFSET = 2048, BIN_COUNT = 4096;
  const bins = new Int32Array(BIN_COUNT);
  const scoreAt = degrees => {
    const rad = degrees * Math.PI / 180;
    const sin = Math.sin(rad), cos = Math.cos(rad);
    bins.fill(0);
    for (const [x, y] of sampled) {
      const bin = Math.round((y * cos - x * sin) * 1.5) + OFFSET;
      if (bin >= 0 && bin < BIN_COUNT) bins[bin]++;
    }
    let sum = 0;
    for (let i = 0; i < BIN_COUNT; i++) { const count = bins[i]; sum += count * count; }
    return sum / (sampled.length * sampled.length);
  };
  const scores = [];
  let bestAngle = 0, bestScore = -1, total = 0;
  for (let angle = -maxAngle; angle <= maxAngle + 1e-9; angle += step) {
    const score = scoreAt(angle);
    scores.push(score); total += score;
    if (score > bestScore) { bestScore = score; bestAngle = angle; }
  }
  // Refine around the coarse winner for sub-degree accuracy.
  for (let angle = bestAngle - step; angle <= bestAngle + step + 1e-9; angle += 0.1) {
    const score = scoreAt(angle);
    if (score > bestScore) { bestScore = score; bestAngle = angle; }
  }
  const average = total / Math.max(1, scores.length);
  const confidence = average > 0 ? bestScore / average : 1;
  const angle = Math.abs(bestAngle) < 0.05 ? 0 : Math.round(bestAngle * 10) / 10;
  return {angle, confidence, dark: points.length};
}

export function preprocessGray(gray, width, height, {mode = 'standard'} = {}) {
  if (!gray || gray.length !== width * height) return {gray, applied: [], metrics: {}};
  const applied = [];
  const metrics = {};
  const contrast = contrastStretch(gray, width, height);
  let current = contrast.gray;
  metrics.contrast = {applied: contrast.applied, low: contrast.low, high: contrast.high, gain: Math.round(contrast.gain * 100) / 100};
  if (contrast.applied) applied.push('contrast');
  const noise = estimateNoise(current, width, height);
  metrics.noise = Math.round(noise * 100) / 100;
  const noiseThreshold = mode === 'high' ? 10 : 12;
  if (noise > noiseThreshold) {
    const denoised = medianDenoise(current, width, height);
    if (denoised.applied) { current = denoised.gray; applied.push('denoise'); }
  }
  const skew = estimateSkewAngle(current, width, height, {maxAngle: mode === 'high' ? 10 : 8});
  metrics.skew = {angle: skew.angle, confidence: Math.round(skew.confidence * 1000) / 1000, dark: skew.dark};
  return {gray: current, applied, metrics};
}

function writeGray(context, canvas, gray, width, height) {
  try {
    if (!context || typeof context.putImageData !== 'function' || typeof context.createImageData !== 'function') return false;
    const imageData = context.createImageData(width, height);
    if (!imageData || !imageData.data || imageData.data.length < width * height * 4) return false;
    const data = imageData.data;
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      const value = gray[i];
      data[p] = value; data[p + 1] = value; data[p + 2] = value; data[p + 3] = 255;
    }
    context.putImageData(imageData, 0, 0);
    return true;
  } catch { return false; }
}

// Preprocess a rendered page/image canvas in place for contrast and noise, then
// deskew when a reliable angle is found. Returns a canvas that may be a new
// rotated canvas; the caller must clear both the input and the returned canvas.
export function preprocessCanvas(canvas, {mode = 'standard'} = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return {canvas, applied: [], metrics: {}, skipped: true};
  let context;
  try { context = canvas.getContext('2d', {willReadFrequently: true}); } catch { context = null; }
  if (!context || typeof context.getImageData !== 'function') return {canvas, applied: [], metrics: {}, skipped: true};
  const width = Math.floor(canvas.width), height = Math.floor(canvas.height);
  if (!(width > 0 && height > 0 && width <= MAX_IMAGE_SIDE && height <= MAX_IMAGE_SIDE && width * height <= MAX_IMAGE_PIXELS)) {
    return {canvas, applied: [], metrics: {}, skipped: true};
  }
  let imageData;
  try { imageData = context.getImageData(0, 0, width, height); } catch { imageData = null; }
  const gray = toGrayscale(imageData);
  if (!gray) return {canvas, applied: [], metrics: {}, skipped: true};
  const processed = preprocessGray(gray, width, height, {mode});
  if (!writeGray(context, canvas, processed.gray, width, height)) return {canvas, applied: [], metrics: {}, skipped: true};
  const applied = [...processed.applied];
  const metrics = {...processed.metrics};
  let working = canvas;
  const skew = processed.metrics.skew;
  const minConfidence = mode === 'high' ? 1.06 : 1.08;
  if (skew && Math.abs(skew.angle) >= 0.4 && skew.confidence >= minConfidence) {
    const rotated = rotateCanvas(canvas, -skew.angle);
    if (rotated && rotated !== canvas) { working = rotated; applied.push('deskew'); metrics.deskewDegrees = skew.angle; }
  }
  return {canvas: working, applied, metrics, skipped: false};
}

// Rotate a canvas around its centre with a white background. Supports exact
// 90-degree multiples and arbitrary small angles (for deskew). Returns the
// source canvas unchanged when a real 2D canvas is not available.
export function rotateCanvas(source, degrees) {
  if (!source || typeof source.getContext !== 'function') return source;
  const normalized = ((degrees % 360) + 360) % 360;
  if (Math.abs(normalized) < 0.001 || Math.abs(normalized - 360) < 0.001) return source;
  const width = Math.floor(source.width), height = Math.floor(source.height);
  if (!(width > 0 && height > 0)) return source;
  const rightAngle = Math.abs(normalized / 90 - Math.round(normalized / 90)) < 1e-6;
  const rad = normalized * Math.PI / 180;
  // Small deskew rotations keep the original canvas dimensions. Expanding the
  // canvas would push an already near-limit high-accuracy page over the pixel
  // budget and silently skip deskew; page margins absorb the clipped corners.
  const quarter = Math.round(normalized / 90);
  const outW = rightAngle ? (quarter % 2 ? height : width) : width;
  const outH = rightAngle ? (quarter % 2 ? width : height) : height;
  if (!(outW > 0 && outH > 0 && outW <= MAX_IMAGE_SIDE && outH <= MAX_IMAGE_SIDE && outW * outH <= MAX_IMAGE_PIXELS)) return source;
  const target = createCanvas(outW, outH);
  if (!target || typeof target.getContext !== 'function') return source;
  let context;
  try { context = target.getContext('2d'); } catch { context = null; }
  if (!context || typeof context.drawImage !== 'function' || typeof context.translate !== 'function' || typeof context.rotate !== 'function') return source;
  try {
    if (typeof context.fillRect === 'function') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, outW, outH);
    }
    context.translate(outW / 2, outH / 2);
    context.rotate(rad);
    context.drawImage(source, -width / 2, -height / 2);
    return target;
  } catch { return source; }
}

// Downscale a canvas for orientation probing or previews. Returns null when a
// real canvas is unavailable (unit-test mocks).
export function scaleCanvas(source, maxSide) {
  if (!source || typeof source.getContext !== 'function') return null;
  const width = Math.floor(source.width), height = Math.floor(source.height);
  if (!(width > 0 && height > 0) || !(maxSide > 0)) return null;
  const factor = Math.min(1, maxSide / Math.max(width, height));
  const outW = Math.max(1, Math.round(width * factor)), outH = Math.max(1, Math.round(height * factor));
  const target = createCanvas(outW, outH);
  if (!target || typeof target.getContext !== 'function') return null;
  let context;
  try { context = target.getContext('2d'); } catch { context = null; }
  if (!context || typeof context.drawImage !== 'function') return null;
  try {
    if (typeof context.fillRect === 'function') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, outW, outH);
    }
    context.drawImage(source, 0, 0, outW, outH);
    return target;
  } catch { return null; }
}

// Draw an image bitmap (already decoded) onto a white canvas at the chosen
// bounded size. Returns null when a real canvas is unavailable.
export function drawBitmapToCanvas(bitmap, width, height) {
  if (!bitmap) return null;
  const target = createCanvas(width, height);
  if (!target || typeof target.getContext !== 'function') return null;
  let context;
  try { context = target.getContext('2d'); } catch { context = null; }
  if (!context || typeof context.drawImage !== 'function') return null;
  try {
    if (typeof context.fillRect === 'function') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, Math.ceil(width), Math.ceil(height));
    }
    context.drawImage(bitmap, 0, 0, Math.ceil(width), Math.ceil(height));
    return target;
  } catch { return null; }
}

// Trim empty top/bottom margins (for example a single-line scan surrounded by
// blank page space) while keeping the full width. Raw-line OCR (PSM 13) works
// much better on tight single-line crops. Returns the source unchanged when
// there is nothing to trim or a real canvas is unavailable.
export function cropVerticalWhitespaceCanvas(source, {padding = 10, threshold = 235} = {}) {
  if (!source || typeof source.getContext !== 'function') return source;
  const width = Math.floor(source.width), height = Math.floor(source.height);
  if (!(width > 0 && height > 0 && width <= MAX_IMAGE_SIDE && height <= MAX_IMAGE_SIDE && width * height <= MAX_IMAGE_PIXELS)) return source;
  let context;
  try { context = source.getContext('2d', {willReadFrequently: true}); } catch { context = null; }
  if (!context || typeof context.getImageData !== 'function') return source;
  let imageData;
  try { imageData = context.getImageData(0, 0, width, height); } catch { return source; }
  if (!imageData?.data || imageData.data.length < width * height * 4) return source;
  const data = imageData.data;
  let top = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    let dark = false;
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      const p = row + x * 4;
      const alpha = data[p + 3];
      if (alpha < 32) continue;
      const gray = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
      if (gray < threshold) { dark = true; break; }
    }
    if (dark) { if (top < 0) top = y; bottom = y; }
  }
  if (top < 0) return source;
  const pad = Math.max(0, Math.floor(padding));
  const y0 = Math.max(0, top - pad), y1 = Math.min(height, bottom + 1 + pad);
  const outH = y1 - y0;
  if (outH >= height || height - outH < 6) return source;
  if (!(outH > 0 && outH <= MAX_IMAGE_SIDE)) return source;
  const target = createCanvas(width, outH);
  if (!target || typeof target.getContext !== 'function') return source;
  let outContext;
  try { outContext = target.getContext('2d'); } catch { outContext = null; }
  if (!outContext || typeof outContext.drawImage !== 'function') return source;
  try {
    if (typeof outContext.fillRect === 'function') {
      outContext.fillStyle = '#ffffff';
      outContext.fillRect(0, 0, width, outH);
    }
    outContext.drawImage(source, 0, y0, width, outH, 0, 0, width, outH);
    return target;
  } catch { return source; }
}

// Produce a bounded JPEG data URL for the review pane. If the source is
// already scaled, pass maxWidth equal to its width to avoid a second canvas.
export function canvasPreviewDataUrl(source, {maxWidth = 1000, quality = 0.7} = {}) {
  if (!source || typeof source.width !== 'number' || typeof source.height !== 'number') return null;
  if (source.width <= 0 || source.height <= 0) return null;
  try {
    if (source.width <= maxWidth && typeof source.toDataURL === 'function') {
      const direct = source.toDataURL('image/jpeg', quality);
      return typeof direct === 'string' && direct.startsWith('data:image/') ? direct : null;
    }
    const scaled = scaleCanvas(source, maxWidth);
    if (!scaled) return null;
    try {
      if (typeof scaled.toDataURL !== 'function') return null;
      const url = scaled.toDataURL('image/jpeg', quality);
      return typeof url === 'string' && url.startsWith('data:image/') ? url : null;
    } finally { clearCanvas(scaled); }
  } catch { return null; }
}
