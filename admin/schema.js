export const languages = ['en', 'fa', 'ps']
// Admin Studio capabilities by Firebase studioRole. Researcher and lead roles
// have no Admin Studio content kinds: they use only the structured Research
// Studio API. The legacy unstructured `scholarship` Admin Studio kind is not
// granted to any role; scholarship publication is reachable only through the
// Research Studio workflow (owner approval of the exact submitted version).
export const groups = {
  content: ['page', 'notice', 'theme', 'image'],
  translator: ['translation'],
  researcher: [],
  lead: [],
  support: ['account'],
  analyst: ['report'],
  auditor: ['audit'],
}
// Single source of truth for Admin Studio kinds by role. `super` also owns the
// workspace-level edition and services kinds. Unknown roles get no kinds.
export function kindsForRole(role) {
  if (role === 'super')
    return ['edition', 'services', ...Object.values(groups).flat()]
  return Object.hasOwn(groups, role) ? groups[role] : []
}
export const fields = {
  page: {
    section: [
      'home',
      'hero',
      'about',
      'faq',
      'contact',
      'footer',
      'navigation',
      'resources',
      'help',
      'seo',
      'privacy',
      'legal',
    ],
    order: [1, 2, 3, 4, 5],
    visible: ['yes', 'no'],
  },
  notice: {
    category: ['information', 'alert', 'maintenance', 'deadline'],
    audience: ['everyone', 'students', 'visitors'],
    start: 'date',
    end: 'date',
  },
  translation: {},
  scholarship: {
    provider: 'text',
    source: 'url',
    deadline: 'date',
    checked: 'date',
    decision: ['unreviewed', 'conflict', 'source checked'],
    evidence: 'text',
    level: 'text',
    funding: 'text',
    nationality: 'text',
    residence: 'text',
    language: 'text',
    documents: 'text',
    eligibility: 'text',
  },
  theme: {
    primary: '#1e3a5f',
    secondary: '#49384a',
    accent: '#855319',
    background: '#fefdfb',
    surface: '#ffffff',
    text: '#1a1a1a',
    border: '#776e66',
    success: '#20613a',
    error: '#992222',
    button: '#1e3a5f',
    english: ['Inter', 'Georgia'],
    dari: ['Vazirmatn', 'Noto Naskh Arabic'],
    pashto: ['Noto Naskh Arabic', 'Vazirmatn'],
    body: [16, 18, 20],
    heading: [28, 32, 40],
    weight: [500, 600, 700],
    leading: [1.5, 1.8, 2],
    spacing: [12, 16, 24],
    radius: [0, 8, 16],
    width: [960, 1080, 1200],
    layout: ['stack', 'columns'],
    header: ['plain', 'ruled'],
    footer: ['plain', 'ruled'],
    card: ['plain', 'outlined'],
    buttons: ['square', 'rounded'],
  },
  services: {
    model: ['disabled', 'deterministic'],
    ocr: ['disabled', 'local'],
    extraction: ['disabled', 'local'],
  },
  image: {
    usage: ['logo', 'hero', 'icon', 'illustration', 'favicon', 'social'],
    png: 'file',
  },
}
for (const [name, schema] of Object.entries(fields)) {
  if (!['theme', 'services'].includes(name))
    for (const lang of languages) schema[lang] = 'textarea'
}
export function contrast(a, b) {
  function light(color) {
    return color
      .slice(1)
      .match(/../g)
      .reduce((total, x, i) => {
        const n = parseInt(x, 16) / 255
        return (
          total +
          [0.2126, 0.7152, 0.0722][i] *
            (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
        )
      }, 0.05)
  }
  const ratio = light(a) / light(b)
  return Math.max(ratio, 1 / ratio)
}
