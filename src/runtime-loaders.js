// Mission 52B (M52-04): retry PDF and OCR runtime imports after a network
// interruption. Safari/WebKit can keep a failed dynamic import in its module map
// for the same URL, so later retries must request a fresh URL. The build plugin
// replaces the two placeholder constants in vite.config.js with the emitted
// chunk paths; the dev server uses the source module URLs instead.
//
// Only a successfully imported module is cached. The runtime factory runs on
// each load call, so worker/model recovery keeps the same retry counters and
// fresh worker setup as the original direct imports.
const PDF_BUILD_URL = '__BURS_YAR_PDF_RUNTIME_URL__';
const OCR_BUILD_URL = '__BURS_YAR_OCR_RUNTIME_URL__';
export const MAX_RUNTIME_RETRY_URLS = 5;
const modules = new Map();
const attempts = new Map();

function runtimeUrl(placeholder, moduleName, attempt) {
  if (attempt <= 1) return '';
  const devBase = import.meta.url.slice(0, import.meta.url.lastIndexOf('/') + 1);
  const base = placeholder.startsWith('__') ? `${devBase}${moduleName}` : placeholder;
  return `${base}${base.includes('?') ? '&' : '?'}retry=${attempt}`;
}

async function load(key, placeholder, moduleName, firstUrl, pick, secondUrl) {
  let module = modules.get(key);
  if (!module) {
    // M52-04: keep the query-busted URL set bounded. After the maximum number
    // of fresh URLs, retries cycle through the same small set instead of
    // accumulating unbounded ?retry=N URLs in the browser cache.
    const attempt = ((attempts.get(key) ?? 0) % MAX_RUNTIME_RETRY_URLS) + 1;
    attempts.set(key, attempt);
    const url = runtimeUrl(placeholder, moduleName, attempt);
    module = attempt === 1 ? await firstUrl() : await secondUrl(url);
    modules.set(key, module);
    attempts.delete(key);
  }
  return await pick(module);
}

export function loadPdfRuntime() {
  return load('pdf', PDF_BUILD_URL, 'pdf-runtime.js',
    () => import('./pdf-runtime.js'),
    module => module.pdfRuntime(),
    url => import(/* @vite-ignore */ url));
}

export function loadOcrRuntime() {
  return load('ocr', OCR_BUILD_URL, 'ocr-runtime.js',
    () => import('./ocr-runtime.js'),
    module => module.ocrRuntime(),
    url => import(/* @vite-ignore */ url));
}
