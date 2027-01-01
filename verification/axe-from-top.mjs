// Run an accessibility scan from the top of the page, then return to where it was.
// The sticky header covers whatever is scrolled under it, so a control that comes
// to rest there by chance would be reported as too small (WCAG 2.5.8 target size).
export async function analyzeFromTop(page, builder) {
 const rest = await page.evaluate(() => { const y = scrollY; scrollTo({top: 0, behavior: 'instant'}); return y; });
 try { return await builder.analyze(); }
 finally { await page.evaluate(y => scrollTo({top: y, behavior: 'instant'}), rest); }
}
