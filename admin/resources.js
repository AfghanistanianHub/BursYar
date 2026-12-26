import { translations as base } from '../src/i18n.js'
import { homeCopy } from '../src/home-copy.js'
import { dashboardCopy } from '../src/dashboard-copy.js'
import { authCopy } from '../src/auth-copy.js'
import { journeyCopy } from '../src/journey-copy.js'
import { analysisWorkspaceCopy } from '../src/analysis-workspace-copy.js'

// Register plain text leaves only. Never follow a path supplied by a client.
export const translations = { en: {}, fa: {}, ps: {} }
const slots = new Map()
function walk(source, key) {
  if (typeof source.en === 'string') {
    if (key.length > 80 || /[<>]/.test(source.en)) return
    for (const lang of Object.keys(translations))
      translations[lang][key] =
        typeof source[lang] === 'string' ? source[lang] : ''
    return
  }
  if (!source.en || typeof source.en !== 'object' || Array.isArray(source.en))
    return
  for (const name of Object.keys(source.en)) {
    const id = key ? key + '.' + name : name
    const branch = Object.fromEntries(
      Object.keys(translations).map((l) => [l, source[l]?.[name]]),
    )
    if (
      typeof branch.en === 'string' &&
      Object.values(source).every(
        (x) => x && typeof x[name] === 'string' && !Object.isFrozen(x),
      )
    )
      slots.set(id, { source, name })
    walk(branch, id)
  }
}
for (const [name, table] of Object.entries({
  '': base,
  home: homeCopy,
  dashboard: dashboardCopy,
  auth: authCopy,
  journey: journeyCopy,
  analysis: analysisWorkspaceCopy,
}))
  walk(table, name)
export function applyText(id, data) {
  const slot = slots.get(id)
  if (slot && Object.hasOwn(translations.en, id))
    for (const l of Object.keys(translations))
      slot.source[l][slot.name] = data[l]
}
