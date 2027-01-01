// Presentation-only helpers for the Research Studio workspace. They render
// localized text and DOM nodes; they never decide access. Authorization is
// enforced by the server capability policy in admin/research-access.js.

import { terms } from './terms.js'
import { researchCopy } from './research-copy.js'

const langIndex = { en: 0, fa: 1, ps: 2 }

export function createResearchPresentation({ language, alert }) {
  const copy = { ...terms, ...researchCopy }
  const t = (key) => {
    const values = copy[key]
    if (!values) return key
    return values[langIndex[language.value] ?? 0] || values[0] || key
  }
  const localized = (value) => value?.[language.value] || value?.en || ''
  const dirFor = (lang) => (lang === 'en' ? 'ltr' : 'rtl')
  const el = (tag, text = '', props = {}) => {
    const node = document.createElement(tag)
    if (text !== null && text !== undefined) node.textContent = String(text)
    return Object.assign(node, props)
  }
  const button = (label, fn, props = {}) => {
    const node = el('button', label, { type: 'button', ...props })
    node.addEventListener('click', async () => {
      alert.textContent = ''
      try {
        await fn()
      } catch (error) {
        if (error?.status === 409) alert.textContent = t('status_version_conflict')
        else if (error?.status === 400) alert.textContent = t('status_check_failed')
        else if (error?.status === 403) alert.textContent = t('status_request_failed')
        else alert.textContent = t('status_request_failed')
      }
    })
    return node
  }
  const select = (options, value = '') => {
    const node = el('select')
    for (const [optionValue, label] of options) node.add(new Option(label, optionValue))
    node.value = value
    return node
  }
  const field = (labelText, input) => {
    const wrapper = el('label')
    wrapper.append(el('span', labelText), input)
    return wrapper
  }
  const badge = (text, kind = '') =>
    el('span', text, { className: 'badge' + (kind ? ' badge-' + kind : '') })
  const link = (href, text) =>
    el('a', text, { href, target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' })
  const ltr = (text) => el('span', text, { dir: 'ltr' })
  const statusLabel = (state, prefix = 'state_') => {
    if (!state) return '—'
    if (copy[prefix + state]) return t(prefix + state)
    if (copy['task_' + state]) return t('task_' + state)
    return state
  }
  const messageText = (message) =>
    message.code ? t('notify_' + message.code) : message.body
  const roleLabel = (role) =>
    role === 'super'
      ? t('role_owner')
      : role === 'lead'
        ? t('role_lead')
        : t('role_researcher')
  const today = () => new Date().toISOString().slice(0, 10)
  const freshLabel = (freshness) =>
    freshness === 'fresh'
      ? t('source_fresh')
      : freshness === 'stale'
        ? t('source_stale')
        : t('source_unknown_freshness')
  const freshKind = (freshness) =>
    freshness === 'fresh' ? 'ok' : freshness === 'stale' ? 'warn' : 'muted'

  return {
    copy,
    t,
    localized,
    dirFor,
    el,
    button,
    select,
    field,
    badge,
    link,
    ltr,
    statusLabel,
    messageText,
    roleLabel,
    today,
    freshLabel,
    freshKind,
  }
}
