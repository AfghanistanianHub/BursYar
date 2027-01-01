// Local review edition only. Page records describe sections, not individual
// navigation destinations. Never replace a link or an entire structural region.
export function applyPageText(app, section, text) {
  const selectors = {
    hero: '#bx-hero-title',
    home: '.hero-copy > .bx-lead',
    footer: '.bx-footer-brand > p:not(.bx-note)',
  }
  if (Object.hasOwn(selectors, section)) {
    const target = app.querySelector(selectors[section])
    if (!target) return false
    target.textContent = text
    return true
  }
  if (section === 'navigation') {
    const nav = app.querySelector('.editorial-nav')
    if (!nav) return false
    nav.setAttribute('aria-label', text)
    let label = nav.querySelector('[data-studio-navigation-label]')
    if (!label) {
      label = app.ownerDocument.createElement('span')
      label.dataset.studioNavigationLabel = ''
      nav.prepend(label)
    }
    label.textContent = text
    return true
  }
  if (section === 'seo') {
    app.ownerDocument.title = text
    return true
  }
  return false
}
