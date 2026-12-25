import { applyText } from './resources.js'

import { researchScholarships } from '../src/research-catalog.js'
function count(name) {
  fetch('/event/' + name, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  }).catch(() => {})
}
async function boot() {
  let rows = []
  try {
    const response = await fetch('/edition.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    })
    if (response.ok) {
      rows = await response.json()
      count('edition-ready')
    }
  } catch {
    /* Defaults remain usable when the review store is offline. */
  }
  if (!Array.isArray(rows)) rows = []
  for (const r of rows) if (r.kind === 'translation') applyText(r.id, r.data)
  const app = document.querySelector('#app')
  const locale = new URLSearchParams(location.search).get('lang')
  if (['en', 'fa', 'ps'].includes(locale))
    localStorage.setItem('bursyar-language', locale)
  await import('../src/main.js')
  window.addEventListener('error', () => count('page-error'))
  document.addEventListener(
    'change',
    ({ target }) => {
      if (target.id === 'research-search') count('catalog-search')
      if (target.type === 'file' && target.files?.length) count('file-selected')
    },
    true,
  )
  document.addEventListener(
    'click',
    ({ target }) => {
      if (
        target.closest(
          '[data-task-route="prepare"],[data-research-prepare],[data-verified-prepare]',
        )
      )
        count('prepare')
      const url = target.closest('a')?.href
      const row = researchScholarships.find((r) => r.sourceUrl === url)
      if (row) count('open-' + row.id)
    },
    true,
  )
  const render = () => {
    const main = app.querySelector('main')
    if (!main || main.dataset.edition) return
    main.dataset.edition = 'review'
    const lang = document.documentElement.lang.split('-')[0]
    if (['en', 'fa', 'ps'].includes(lang)) count('visit-' + lang)
    const blocks = document.createElement('section')
    blocks.id = 'review-content'
    const set = (selector, value) => {
      const target = app.querySelector(selector)
      if (target) target.textContent = value
    }
    for (const { kind, data: d, id } of rows
      .slice()
      .sort((a, b) => (+a.data.order || 0) - (+b.data.order || 0))) {
      const text = d[lang] ?? d.en
      if (kind === 'theme') {
        const font = d[{ en: 'english', fa: 'dari', ps: 'pashto' }[lang]]
        const css = document.createElement('style')
        css.textContent = `
     body,#app .hero,#app .header,#app footer{background:${d.background}!important;color:${d.text}!important}
     #app,#app p,#app button,#app h1{font-family:"${font}",sans-serif!important;line-height:${d.leading}!important}
     #app p{font-size:${d.body}px!important}
     #app h1{font-size:clamp(1.5rem,5vw,${d.heading}px)!important;font-weight:${d.weight}!important;color:${d.primary}!important}
     #app .primary-link{background:${d.button}!important;color:white!important;border-radius:${d.buttons === 'square' ? 0 : d.radius}px!important}
     #app .header{border-bottom:${d.header === 'plain' ? 0 : 1}px solid ${d.border}}
     #app footer{border-top:${d.footer === 'plain' ? 0 : 1}px solid ${d.border}}
     #review-content{display:grid;gap:${d.spacing}px;max-width:${d.width}px;margin:auto;grid-template-columns:${d.layout === 'stack' ? '1fr' : 'repeat(auto-fit,minmax(min(100%,320px),1fr))'}}
     #review-content article{padding:${d.spacing}px;border:${d.card === 'outlined' ? 1 : 0}px solid ${d.border};background:${d.surface};border-radius:${d.radius}px;overflow-wrap:anywhere}`
        main.append(css)
      } else if (kind === 'image') {
        if (d.usage === 'favicon' || d.usage === 'social') {
          const meta = document.createElement(
            d.usage === 'favicon' ? 'link' : 'meta',
          )
          if (d.usage === 'favicon') {
            meta.rel = 'icon'
            meta.href = d.png
          } else {
            meta.setAttribute('property', 'og:image')
            meta.content = d.png
          }
          document.head.append(meta)
        } else {
          const img = new Image()
          img.alt = text
          img.src = d.png
          img.style.maxWidth = '100%'
          if (d.usage === 'logo') {
            img.width = 42
            app.querySelector('.logo-mark')?.replaceChildren(img)
          } else if (d.usage === 'hero')
            app.querySelector('.hero-copy')?.append(img)
          else blocks.append(img)
        }
      } else if (kind === 'page' && d.visible === 'no') continue
      else if (d.section === 'hero') set('#bx-hero-title', text)
      else if (d.section === 'home') set('.bx-lead', text)
      else if (d.section === 'navigation') set('.editorial-nav a', text)
      else if (d.section === 'footer') set('.bx-footer', text)
      else if (d.section === 'seo') document.title = text
      else if (kind !== 'translation') {
        const article = document.createElement('article')
        article.textContent = text
        article.dataset.item = id
        if (kind === 'scholarship') {
          const link = document.createElement('a')
          link.textContent = d.provider + ' · ' + d.deadline
          link.href = d.source
          link.rel = 'noreferrer'
          article.append(' ', link)
        }
        blocks.append(article)
      }
    }
    main.querySelector('.hero')?.after(blocks)
  }
  render()
  new MutationObserver(render).observe(app, { childList: true })
}
boot()
