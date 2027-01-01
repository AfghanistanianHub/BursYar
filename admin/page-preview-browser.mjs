import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { applyPageText } from './page-preview.js'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const page = await browser.newPage()
  for (const lang of ['en', 'fa', 'ps']) {
    await page.setContent(`<html lang="${lang}" dir="${lang === 'en' ? 'ltr' : 'rtl'}"><div id="app">
      <header><nav class="editorial-nav" aria-label="Original"><a href="#find">Find</a><a href="#about">About</a></nav></header>
      <main><section class="hero"><div class="hero-copy"><h1 id="bx-hero-title">Hero</h1><p class="bx-lead">Lead</p></div></section><p class="bx-lead" id="unrelated">Other lead</p></main>
      <footer class="bx-footer"><div class="bx-footer-brand"><strong>BursYar</strong><p>Tagline</p><p class="bx-note">Keep documents private</p></div><a href="#privacy">Privacy policy</a></footer>
      </div></html>`)
    const result = await page.evaluate(({ fn, lang }) => {
      // Browser-side function comes from the checked-in preview module.
      const apply = (0, eval)('(' + fn + ')')
      const app = document.querySelector('#app')
      const expected = { en: 'Review only', fa: 'فقط بازبینی', ps: 'یوازې بیاکتنه' }[lang]
      for (const section of ['hero', 'home', 'footer', 'navigation', 'seo']) {
        if (!apply(app, section, expected)) throw Error(section)
      }
      apply(app, 'navigation', expected)
      return {
        expected, title: document.title,
        hero: app.querySelector('#bx-hero-title').textContent,
        home: app.querySelector('.hero-copy > .bx-lead').textContent,
        other: app.querySelector('#unrelated').textContent,
        footer: app.querySelector('.bx-footer-brand > p:not(.bx-note)').textContent,
        privacy: app.querySelector('.bx-note').textContent,
        footerLink: app.querySelector('footer a').getAttribute('href'),
        nav: app.querySelector('.editorial-nav').getAttribute('aria-label'),
        navLabels: [...app.querySelectorAll('[data-studio-navigation-label]')].map(el => el.textContent),
        navLinks: [...app.querySelectorAll('.editorial-nav a')].map(el => [el.textContent, el.getAttribute('href')]),
      }
    }, { fn: applyPageText.toString(), lang })
    for (const key of ['title', 'hero', 'home', 'footer', 'nav']) assert.equal(result[key], result.expected, lang + key)
    assert.equal(result.other, 'Other lead')
    assert.equal(result.privacy, 'Keep documents private')
    assert.equal(result.footerLink, '#privacy')
    assert.deepEqual(result.navLabels, [result.expected])
    assert.deepEqual(result.navLinks, [['Find', '#find'], ['About', '#about']])
  }
  console.log('PASS page preview preserves navigation, footer privacy links and unrelated copy in EN/FA/PS')
} finally { await browser.close() }
