// Shared synthetic fixtures and pinned metadata for Mission 42 remediation
// OCR regressions/benchmarks. All documents are invented for testing. Fonts are
// loaded from node_modules and their SHA-256 hashes, the browser version and
// the served OCR model hashes are recorded with each run so results can be
// reproduced or compared later. No network or inference service is used.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export const PINNED_FONTS = [
  {family: 'BenchLatin', weight: 400, file: 'node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2'},
  {family: 'BenchLatin', weight: 700, file: 'node_modules/@fontsource/inter/files/inter-latin-700-normal.woff2'},
  {family: 'BenchArabic', weight: 400, file: 'node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2'},
  {family: 'BenchArabic', weight: 700, file: 'node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2'},
  {family: 'BenchNaskh', weight: 400, file: 'node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2'},
  {family: 'BenchNaskh', weight: 700, file: 'node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-700-normal.woff2'}
];

export function fontMetadata() {
  return PINNED_FONTS.map(font => {
    const bytes = readFileSync(join(ROOT, font.file));
    return {...font, bytes: bytes.length, sha256: sha256(bytes)};
  });
}

export function ocrModelMetadata() {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'public/ocr/manifest.json'), 'utf8'));
  const files = manifest.files.map(entry => {
    const bytes = readFileSync(join(ROOT, 'public/ocr', entry.path));
    const actualSha256 = sha256(bytes);
    return {...entry, bytes: bytes.length, actualSha256, matchesManifest: actualSha256 === entry.sha256};
  });
  return {
    generatedBy: manifest.generatedBy,
    servedFrom: manifest.servedFrom,
    modelSet: manifest.modelSet,
    packages: manifest.packages,
    files,
    allManifestHashesMatch: files.every(entry => entry.matchesManifest)
  };
}

export async function installPinnedFonts(page) {
  const fonts = Object.fromEntries(PINNED_FONTS.map(font => {
    const bytes = readFileSync(join(ROOT, font.file));
    return [`${font.family}:${font.weight}`, {
      family: font.family, weight: font.weight, file: font.file,
      bytes: bytes.length, sha256: sha256(bytes), base64: bytes.toString('base64')
    }];
  }));
  const loaded = await page.evaluate(async fontMap => {
    const status = {};
    for (const [key, font] of Object.entries(fontMap)) {
      const face = new FontFace(font.family, `url(data:font/woff2;base64,${font.base64})`, {weight: String(font.weight)});
      await face.load();
      document.fonts.add(face);
      status[key] = {loaded: true, check: document.fonts.check(`${font.weight} 32px ${font.family}`)};
    }
    await document.fonts.ready;
    return status;
  }, fonts);
  return {
    fonts: Object.values(fonts).map(({base64, ...rest}) => rest),
    loaded,
    allLoaded: Object.values(loaded).every(entry => entry.loaded && entry.check)
  };
}

export function browserMetadata(browser) {
  return {
    name: 'Chromium (Playwright)',
    version: browser.version(),
    headless: true,
    platform: process.platform,
    node: process.version
  };
}

const LTR = (weight, px, family = 'BenchLatin') => `${weight} ${px}px ${family}`;
const item = (text, x, y, font, extra = {}) => ({text, x: Math.round(x), y: Math.round(y), font, ...extra});

const COURSE_ROWS = [
  ['MTH 101', 'Calculus I', '3', 'A', '12.0'],
  ['PHY 110', 'General Physics', '4', 'B+', '13.2'],
  ['CHM 120', 'Organic Chemistry', '4', 'B', '12.0'],
  ['ENG 105', 'Academic Writing', '2', 'A-', '7.4'],
  ['CSC 210', 'Data Structures', '3', 'A', '12.0'],
  ['STA 230', 'Applied Statistics', '3', 'B', '9.0'],
  ['ECO 150', 'Microeconomics', '3', 'C+', '6.9'],
  ['HIS 140', 'World History', '2', 'B-', '5.4'],
  ['BIO 115', 'Cell Biology', '4', 'A', '16.0'],
  ['CSC 340', 'Operating Systems', '3', 'B+', '9.9'],
  ['MTH 220', 'Linear Algebra', '3', 'A-', '11.1'],
  ['CSC 410', 'Machine Learning', '3', 'A', '12.0']
];
const HEADER = ['HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person'];
const FOOTER = 'Cumulative GPA: 3.52 / 4.00';
const FOOT_NOTE = 'This synthetic document is for OCR testing only.';

function transcriptHeader(lines) {
  lines.push(item(HEADER[0], 95, 150, LTR(700, 34)));
  lines.push(item(HEADER[1], 95, 220, LTR(700, 38)));
  lines.push(item(HEADER[2], 95, 285, LTR(400, 28)));
}
function transcriptFooter(lines, gpa = FOOTER) {
  lines.push(item(gpa, 95, 1110, LTR(700, 32)));
  lines.push(item(FOOT_NOTE, 95, 1500, LTR(400, 22), {color: '#333333'}));
}

export const TRANSCRIPT_LAYOUTS = {
  'layout-a-code-credits-grade-points': {
    label: 'A: code, credits, grade, points',
    lines: [
      'HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person',
      ...COURSE_ROWS.map(row => `${row[0]} ${row[2]} ${row[3]} ${row[4]}`),
      FOOTER
    ],
    fields: ['HERAT INVENTED UNIVERSITY', 'MTH 101', '3.52', '4.00']
  },
  'layout-b-code-title-credits-grade-points': {
    label: 'B: code, title, credits, grade, points',
    lines: [
      'HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person',
      ...COURSE_ROWS.map(row => `${row[0]} ${row[1]} ${row[2]} ${row[3]} ${row[4]}`),
      FOOTER
    ],
    fields: ['HERAT INVENTED UNIVERSITY', 'MTH 101', 'General Physics', '3.52', '4.00']
  },
  'layout-c-title-credits-grade': {
    label: 'C: title, credits, grade (no course code)',
    lines: [
      'HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person',
      ...COURSE_ROWS.map(row => `${row[1]} ${row[2]} ${row[3]}`),
      FOOTER
    ],
    fields: ['HERAT INVENTED UNIVERSITY', 'General Physics', 'Applied Statistics', '3.52', '4.00']
  },
  'layout-d-title-marks-max-credits-grade': {
    label: 'D: number, title, marks, maximum, credits, grade',
    lines: [
      'HERAT INVENTED UNIVERSITY', 'Official Academic Transcript', 'Student name: Test Person',
      ...COURSE_ROWS.map((row, index) => `${index + 1} ${row[1]} ${70 + index} 100 ${row[2]} ${row[3]}`),
      FOOTER
    ],
    fields: ['HERAT INVENTED UNIVERSITY', 'General Physics', 'Applied Statistics', '3.52', '4.00']
  }
};

export const MARKS_SHEET = {
  label: 'numeric-heavy marks sheet',
  lines: ['101 3 78 B', '102 4 85 A', '103 3 91 A', '104 2 66 C', '105 3 74 B', 'Total 15 394'],
  fields: ['101', '78', 'B', 'Total', '15', '394']
};

function layoutSpec(name) {
  const lines = [];
  transcriptHeader(lines);
  let y = 400;
  if (name === 'layout-a-code-credits-grade-points') {
    COURSE_ROWS.forEach(row => {
      lines.push(item(row[0], 95, y, LTR(400, 28)));
      lines.push(item(row[2], 430, y, LTR(400, 28)));
      lines.push(item(row[3], 560, y, LTR(400, 28)));
      lines.push(item(row[4], 680, y, LTR(400, 28)));
      y += 52;
    });
  } else if (name === 'layout-b-code-title-credits-grade-points') {
    COURSE_ROWS.forEach(row => {
      lines.push(item(`${row[0]}  ${row[1]}  ${row[2]}  ${row[3]}  ${row[4]}`, 95, y, LTR(400, 26)));
      y += 52;
    });
  } else if (name === 'layout-c-title-credits-grade') {
    COURSE_ROWS.forEach(row => {
      lines.push(item(row[1], 100, y, LTR(400, 27)));
      lines.push(item(row[2], 840, y, LTR(400, 27)));
      lines.push(item(row[3], 960, y, LTR(400, 27)));
      y += 52;
    });
  } else {
    COURSE_ROWS.forEach((row, index) => {
      lines.push(item(`${index + 1}  ${row[1]}  ${70 + index}  100  ${row[2]}  ${row[3]}`, 95, y, LTR(400, 26)));
      y += 52;
    });
  }
  transcriptFooter(lines);
  return {width: 1275, height: 1650, paper: '#f6f3ec', color: '#222222', lines};
}

function simpleSpec(lines, {font = LTR(400, 34), background = '#faf9f5', color = '#111111', width = 1275, height = 1650, degrade = {}} = {}) {
  return {
    width, height, paper: background, color, degrade,
    lines: lines.map((text, index) => item(text, 95, 170 + index * 78, font))
  };
}

function mixedSpec({bidi = false, localDegree = true} = {}) {
  const lines = [
    item('SYNTHETIC MIXED ACADEMIC RECORD', 95, 135, LTR(700, 32)),
    item('Kabul Synthetic University', 95, 200, LTR(700, 38)),
    item('Degree: Bachelor of Science', 95, 265, LTR(400, 30)),
    item(bidi ? '\u200fCumulative GPA: 3.27 / 4.00\u200e' : 'Cumulative GPA: 3.27 / 4.00', 95, 330, LTR(400, 30)),
    item('این سند آزمایشی است و مدرک رسمی نیست', 1185, 430, LTR(400, 30, 'BenchNaskh'), {dir: 'rtl', align: 'right'}),
    item('دانشگاه نمونه کابل', 1185, 510, LTR(700, 34, 'BenchNaskh'), {dir: 'rtl', align: 'right'}),
    ...(localDegree ? [item('مدرک تحصیلی: لیسانس', 1185, 590, LTR(400, 30, 'BenchNaskh'), {dir: 'rtl', align: 'right'})] : [item('نام: مریم نمونه', 1185, 590, LTR(400, 30, 'BenchNaskh'), {dir: 'rtl', align: 'right'})]),
    item('دا سند یوازې د ازموینې لپاره دی', 1185, 700, LTR(400, 28, 'BenchArabic'), {dir: 'rtl', align: 'right'}),
    item('نمونه پوهنتون کابل', 1185, 780, LTR(700, 34, 'BenchArabic'), {dir: 'rtl', align: 'right'}),
    ...(localDegree ? [item('درجه تحصیلی: لېسانس', 1185, 860, LTR(400, 30, 'BenchArabic'), {dir: 'rtl', align: 'right'})] : [item('د زده کوونکي شپږنه: 1405-0042', 1185, 860, LTR(400, 30, 'BenchArabic'), {dir: 'rtl', align: 'right'})])
  ];
  return {width: 1275, height: 1650, paper: '#fbfaf6', color: '#111111', lines};
}

function straySpec() {
  const lines = [];
  const dari = [
    'سند موقت تحصیلی - نمونه آزمایشی',
    'دانشگاه نمونه کابل',
    'نام: مریم نمونه',
    'مدرک تحصیلی: لیسانس',
    'معدل: 3.60/4.0',
    'این سند فقط برای آزمایش است'
  ];
  dari.forEach((text, index) => lines.push(item(text, 1185, 180 + index * 90, LTR(index === 0 || index === 1 ? 700 : 400, 34, 'BenchNaskh'), {dir: 'rtl', align: 'right'})));
  // Put a short lowercase Latin token on the same baseline as an Arabic line.
  lines.push(item('pole', 620, 180 + 3 * 90, LTR(400, 30)));
  return {width: 1275, height: 1650, paper: '#fbfaf6', color: '#111111', lines};
}

function noiseSpec() {
  return {
    width: 1000, height: 1200, paper: '#ffffff', color: '#111111',
    degrade: {specks: 9000, grain: 0, jpegQuality: 0.85},
    lines: []
  };
}

function bookletSpec(number, total, kind) {
  const width = 900, height = 1160;
  const lines = [];
  const add = (text, y, weight = 400, size = 26) => lines.push(item(text, 70, y, LTR(weight, size)));
  if (number === 1) {
    if (kind === 19) {
      add('SYNTHETIC NINETEEN PAGE ACADEMIC RECORD', 130, 700, 30);
      add('Kabul Synthetic University', 230, 700, 34);
      add('Degree: Bachelor of Science', 340);
      add('Cumulative GPA: 3.25 / 4.00', 440);
    } else {
      add('SYNTHETIC FIFTY PAGE ACADEMIC RECORD', 130, 700, 30);
      add('Kabul Synthetic University', 230, 700, 34);
      add('Degree: Bachelor of Science', 340);
      add('Student ID: STU-2026-05050', 440);
    }
  } else if (number === total) {
    if (kind === 19) {
      add('GPA: 3.25/4.0', 300, 700, 30);
      add('Award Date: 2026-07-15', 390);
      add('SYNTHETIC END OF RECORD', 500, 700, 28);
    } else {
      add('GPA: 3.50/4.0', 300, 700, 30);
      add('Award Date: 2026-08-01', 390);
      add('SYNTHETIC END OF RECORD', 500, 700, 28);
    }
  } else {
    add(`SYNTHETIC TRANSCRIPT PAGE ${number} OF ${total}`, 160, 700, 28);
    add('Kabul Synthetic University', 250, 400, 28);
    add(`Course Code: CS-${100 + number}`, 350);
    add(`Course Title: Synthetic Course ${number}`, 440);
    add('Credits: 3', 530);
    add('Grade: A', 620);
  }
  add('This synthetic document is for OCR testing only.', height - 70, 400, 20);
  return {width, height, paper: '#faf9f5', color: '#111111', lines};
}

export function buildFixtures() {
  const fixtures = {};
  for (const [name, definition] of Object.entries(TRANSCRIPT_LAYOUTS)) {
    fixtures[name] = {
      ...definition,
      kind: 'transcript-layout',
      languages: ['eng'],
      spec: layoutSpec(name)
    };
  }
  fixtures['marks-sheet'] = {
    ...MARKS_SHEET, kind: 'numeric-transcript', languages: ['eng'],
    spec: {
      width: 1275, height: 1000, paper: '#f6f3ec', color: '#222222',
      lines: MARKS_SHEET.lines.flatMap((text, index) => {
        const cells = text.split(' ');
        const y = 260 + index * 105;
        return cells.map((cell, column) => item(cell, [130, 460, 700, 940][column] ?? 940, y, LTR(column === 0 && index === MARKS_SHEET.lines.length - 1 ? 700 : 400, 36)));
      })
    }
  };
  fixtures['mixed-en-fa-ps'] = {
    kind: 'mixed-language', languages: ['eng', 'fas', 'pus'], bidi: false,
    fields: ['Kabul Synthetic University', '3.27', 'دانشگاه نمونه کابل', 'مدرک تحصیلی', 'لیسانس', 'نمونه پوهنتون کابل', 'لېسانس'],
    spec: mixedSpec()
  };
  fixtures['bidi-gpa-mixed'] = {
    kind: 'bidi-gpa', languages: ['eng', 'fas'],
    fields: ['Kabul Synthetic University', '3.27', 'دانشگاه نمونه کابل', 'نام: مریم نمونه'],
    spec: mixedSpec({bidi: true, localDegree: false})
  };
  fixtures['stray-latin-dari'] = {
    kind: 'stray-latin', languages: ['fas'],
    fields: ['دانشگاه نمونه کابل', 'مدرک تحصیلی', 'لیسانس'],
    strayToken: 'pole',
    spec: straySpec()
  };
  fixtures['faint-readable'] = {
    kind: 'faint-readable', languages: ['eng'],
    fields: ['Kabul Synthetic University', 'Bachelor of Science', '3.27', '4.00'],
    spec: simpleSpec([
      'SYNTHETIC ACADEMIC RECORD - NOT A CERTIFICATE', 'Kabul Synthetic University',
      'Degree: Bachelor of Science', 'Cumulative GPA: 3.27 / 4.00',
      'This synthetic document is for OCR testing only.'
    ], {font: LTR(400, 38), background: '#f4f2ec', color: '#555555', degrade: {jpegQuality: 0.82}})
  };
  fixtures['faint-unreadable'] = {
    kind: 'faint-unreadable', languages: ['eng'], expectRejected: true,
    fields: [],
    spec: {
      width: 900, height: 420, paper: '#f9f9f9', color: '#f8f8f8',
      degrade: {jpegQuality: 0.25, blur: 0.6},
      lines: [
        item('SYNTHETIC ILLEGIBLE SCAN', 30, 130, LTR(400, 34)),
        item('Degree: master', 30, 210, LTR(400, 34))
      ]
    }
  };
  fixtures['random-noise'] = {
    kind: 'random-noise', languages: [], expectRejected: true, fields: [],
    spec: noiseSpec()
  };
  fixtures['garbage-grid'] = {
    kind: 'content-rejected', languages: ['eng'], expectRejected: true, fields: [],
    spec: {
      width: 1275, height: 1400, paper: '#ffffff', color: '#111111',
      lines: ['1 2 3 4', '5 6 7 8', '9 0 1 2', '3 4 5 6', '7 8 9 0', '1 3 5 7']
        .map((row, index) => item(row, 140, 250 + index * 150, LTR(400, 52)))
    }
  };
  fixtures['table-pdf-pages'] = {
    kind: 'table-pdf', languages: ['eng'],
    fields: ['SYNTHETIC PDF PAGE ONE', 'HERAT INVENTED UNIVERSITY', 'MTH 101', '3.52', 'SYNTHETIC PDF PAGE THREE'],
    pageSpecs: [
      simpleSpec(['SYNTHETIC PDF PAGE ONE', 'Kabul Synthetic University', 'Degree: Bachelor of Science'], {width: 1000, height: 1300}),
      layoutSpec('layout-a-code-credits-grade-points'),
      simpleSpec(['SYNTHETIC PDF PAGE THREE', 'Award Date: 2026-07-15', 'This synthetic document is for OCR testing only.'], {width: 1000, height: 1300})
    ]
  };
  fixtures['booklet-19'] = {
    kind: 'booklet-19', languages: ['eng'], pages: 19,
    fields: ['SYNTHETIC NINETEEN PAGE', 'Kabul Synthetic University', '3.25', 'SYNTHETIC END OF RECORD'],
    pageSpecs: Array.from({length: 19}, (_, index) => bookletSpec(index + 1, 19, 19))
  };
  fixtures['booklet-50'] = {
    kind: 'booklet-50', languages: ['eng'], pages: 50,
    fields: ['SYNTHETIC FIFTY PAGE', 'Kabul Synthetic University', '3.50', 'SYNTHETIC END OF RECORD'],
    pageSpecs: Array.from({length: 50}, (_, index) => bookletSpec(index + 1, 50, 50))
  };
  return fixtures;
}

// Draw one or more specs in the browser, returning JPEG/PNG bytes as base64.
// Deterministic degradation (grain, blur, specks) is seeded per engine case so
// repeated runs on the same browser/fonts compare the same pixels.
export async function renderSpecs(page, specs) {
  return page.evaluate(async list => {
    const randomFor = seed => {
      let state = seed >>> 0;
      return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
    };
    const toBase64 = blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const results = [];
    for (const spec of list) {
      const {width, height} = spec;
      const base = document.createElement('canvas');
      base.width = width; base.height = height;
      const g = base.getContext('2d');
      g.fillStyle = spec.paper || '#ffffff'; g.fillRect(0, 0, width, height);
      for (const entry of spec.lines || []) {
        g.save();
        g.font = entry.font; g.fillStyle = entry.color || spec.color || '#111111';
        g.direction = entry.dir || 'ltr'; g.textAlign = entry.align || 'left';
        g.textBaseline = 'alphabetic';
        g.fillText(entry.text, entry.x, entry.y);
        g.restore();
      }
      let out = base;
      const degrade = spec.degrade || {};
      if (degrade.speckles) {
        const random = randomFor(0x5eed1234 ^ (width * 31 + height));
        const ctx = out.getContext('2d');
        for (let index = 0; index < degrade.speckles; index++) {
          const shade = Math.floor(random() * 170);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          const size = 1 + Math.floor(random() * 3);
          ctx.fillRect(random() * width, random() * height, size, size);
        }
      }
      if (degrade.grain) {
        const random = randomFor(0x5eed1234 ^ (width * 17 + height));
        const ctx = out.getContext('2d');
        const image = ctx.getImageData(0, 0, width, height);
        for (let i = 0; i < image.data.length; i += 4) {
          const delta = Math.round((random() * 2 - 1) * degrade.grain);
          image.data[i] = Math.max(0, Math.min(255, image.data[i] + delta));
          image.data[i + 1] = Math.max(0, Math.min(255, image.data[i + 1] + delta));
          image.data[i + 2] = Math.max(0, Math.min(255, image.data[i + 2] + delta));
        }
        ctx.putImageData(image, 0, 0);
      }
      if (degrade.blur) {
        const blurred = document.createElement('canvas');
        blurred.width = width; blurred.height = height;
        const b = blurred.getContext('2d');
        b.fillStyle = spec.paper || '#ffffff'; b.fillRect(0, 0, width, height);
        b.filter = `blur(${degrade.blur}px)`; b.drawImage(out, 0, 0);
        out = blurred;
      }
      const type = degrade.type || 'image/jpeg';
      const quality = degrade.jpegQuality ?? 0.9;
      const blob = await new Promise(resolve => out.toBlob(resolve, type, quality));
      results.push({base64: await toBase64(blob), width, height, mime: type});
    }
    return results;
  }, specs);
}
