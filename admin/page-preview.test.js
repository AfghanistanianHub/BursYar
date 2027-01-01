import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPageText } from './page-preview.js'

test('page settings target only the intended copy, and never remove navigation or privacy controls', () => {
  const hero = { textContent: 'Original hero' }
  const lead = { textContent: 'Original lead' }
  const footer = { textContent: 'Original tagline' }
  const links = [{ textContent: 'Find', href: '#find' }, { textContent: 'Help', href: '#about' }]
  const privacy = { textContent: 'Private documents stay private' }
  const nav = {
    children: [...links],
    setAttribute(name, value) { this[name] = value },
    querySelector() { return this.children.find((c) => Object.hasOwn(c.dataset ?? {}, 'studioNavigationLabel')) },
    prepend(child) { this.children.unshift(child) },
  }
  const doc = { title: 'Original', createElement: () => ({ dataset: {} }) }
  const nodes = {
    '#bx-hero-title': hero,
    '.hero-copy > .bx-lead': lead,
    '.bx-footer-brand > p:not(.bx-note)': footer,
    '.editorial-nav': nav,
  }
  const app = { ownerDocument: doc, querySelector: (selector) => nodes[selector] }
  for (const [section, text] of [['hero', 'New hero'], ['home', 'New lead'], ['footer', 'New tagline'], ['navigation', 'New navigation'], ['seo', 'New title']]) {
    assert.equal(applyPageText(app, section, text), true)
  }
  assert.equal(hero.textContent, 'New hero')
  assert.equal(lead.textContent, 'New lead')
  assert.equal(footer.textContent, 'New tagline')
  assert.equal(doc.title, 'New title')
  assert.equal(nav['aria-label'], 'New navigation')
  assert.equal(nav.children[0].textContent, 'New navigation')
  assert.deepEqual(nav.children.slice(1), links)
  assert.equal(privacy.textContent, 'Private documents stay private')
  applyPageText(app, 'navigation', 'Revised navigation')
  assert.equal(nav.children.length, 3)
  assert.equal(nav.children[0].textContent, 'Revised navigation')
  assert.equal(applyPageText(app, 'unknown', 'Unsupported'), false)
})
