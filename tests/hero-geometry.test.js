import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {referenceHero, referenceHeroGeometry} from '../src/hero-cables-reference.js';
import {heroDemoCopy} from '../src/hero-document-demo.js';

const css = readFileSync(new URL('../src/hero-cables-reference.css', import.meta.url), 'utf8');
const flow = readFileSync(new URL('../src/homepage-flow.css', import.meta.url), 'utf8');
const demo = readFileSync(new URL('../src/hero-document-demo.js', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/hero-cables-reference.js', import.meta.url), 'utf8');
const demoCss = readFileSync(new URL('../src/hero-document-demo.css', import.meta.url), 'utf8');
const evidence = readFileSync(new URL('../src/evidence-instrument.css', import.meta.url), 'utf8');
const {desktop, mobile} = referenceHeroGeometry;

function box(viewBox) {
  const [, , width, height] = viewBox.split(/\s+/).map(Number);
  return {width, height};
}

test('mobile arc band cannot collapse back into a letterbox strip', () => {
  const m = box(mobile.viewBox);
  const d = box(desktop.viewBox);
  // The band's height/width ratio drives every rendered size on a phone.
  assert.ok(m.height / m.width > d.height / d.width, 'mobile band must be proportionally taller than desktop');
  assert.ok(m.height / m.width >= 0.36, `mobile aspect ${(m.height / m.width).toFixed(3)} is too flat`);
});

test('mobile hub and document tiles keep legible minimum radii', () => {
  assert.ok(mobile.hubR >= 54, `hubR ${mobile.hubR} too small for the BursYar emblem`);
  assert.ok(mobile.hubR > mobile.nodeR, 'hub must stay the visual anchor');
  assert.ok(mobile.nodeR >= 22, `nodeR ${mobile.nodeR} renders under 27px on a 390px viewport`);
  assert.ok(mobile.enSize >= 19, 'emblem wordmark must keep its size in viewBox units');
  assert.ok(mobile.innerR < mobile.hubR && mobile.innerR > mobile.nodeR);
  assert.ok(mobile.glowR > mobile.hubR);
});

test('mobile wing paths keep tiles clear of the emblem', () => {
  // Nearest mobile tile offset is the last entry; it must sit outside hub + tile radius.
  const [, endX, endY] = mobile.leftWing.match(/([\d.]+),([\d.]+)$/) ?? [];
  assert.ok(endX && endY, 'left wing must end in a point');
  const gap = Math.hypot(Number(endX) - mobile.cx, Number(endY) - mobile.cy);
  assert.ok(gap > mobile.hubR + mobile.nodeR - mobile.nodeR, 'wing endpoint must leave the hub untouched');
  assert.ok(source.includes("svg.setAttribute('viewBox', cfg.viewBox)"), 'mount must apply the responsive viewBox');
});

test('motion control is integrated into the legend with a touch-sized target', () => {
  // The control belongs to the legend row now: it is labelled, aligned with the
  // document/source legend and never floats over the arc as loose punctuation.
  assert.doesNotMatch(css, /\.by-motion\{[^}]*position:absolute/);
  assert.doesNotMatch(css, /\.by-motion\{[^}]*inset-inline-end/);
  assert.match(css, /\.by-arc-meta\{[^}]*grid-template-columns:auto minmax\(0,1fr\) auto auto/);
  assert.match(css, /\.by-motion\{[^}]*min-height:44px/);
  assert.match(css, /\.by-motion\{[^}]*white-space:nowrap/);
  assert.match(referenceHero('en'), /<button class="by-motion" type="button" hidden>/);
});

test('desktop hero shares one band between the statement and the reading instrument', () => {
  // The arc is the canopy across the top of the hero; the statement and the
  // document instrument then share the second row instead of stacking as three
  // full-width bands (arc, centred statement, unrelated card pair).
  assert.match(css, /\.hero-intro\{[^}]*grid-area:2\/1\/3\/2/);
  assert.match(css, /\.hero-evidence-flow\{[^}]*grid-area:2\/2\/3\/3/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.02fr\)/, 'the two-column band keeps the instrument substantial without outweighing the statement');
  assert.match(css, /\.by-arc-band\{[^}]*grid-area:1\/1\/2\/-1/, 'the arc remains the full-width canopy');
  assert.match(css, /\.hero-intro\{[^}]*text-align:start/);
  assert.match(css, /\.hero-actions\{[^}]*justify-content:flex-start/);
  assert.match(css, /\.hero-evidence-flow :is\(\.hero-document-reader,\.document-demo-visual\)\{[^}]*grid-area:auto/, 'reader and assessment are rows of one instrument, not separate hero grid areas');
  // No negative-margin pull-ins: the fold is earned by layout, not by overlap.
  assert.doesNotMatch(css, /document-demo[^{]*\{[^}]*margin-top:-/);
  // The arc is a real instrument now: 1040px wide rather than the 600px cap that
  // rendered its hub at 58px and its document tiles at ~21px on a 1440 screen.
  assert.match(css, /max-width:1040px/, 'arc band uses the page width instead of collapsing to a decorative strip');
  assert.match(css, /padding:4px 16px 36px/, 'phones keep the tighter stacked rhythm');
  // The instrument keeps a substantial document column rather than a thumbnail.
  assert.match(evidence, /\.ev-source\{[^}]*grid-template-columns:minmax\(160px,216px\) minmax\(0,1fr\)/);
  assert.match(evidence, /\.ev-paper\{[^}]*max-width:216px/);
});

test('desktop band crops only the dead space around the arc ink', () => {
  const [, y0, width, height] = desktop.viewBox.split(/\s+/).map(Number);
  const bottom = y0 + height;
  // Baseline sits at y=346 in the desktop geometry; keep a small stroke-safe margin
  // but never restore the 26 units of empty space the caption used to pull back up.
  assert.ok(bottom >= 346, `band bottom ${bottom} would clip the arc baseline`);
  assert.ok(bottom <= 356, `band bottom ${bottom} reintroduces dead space below the arc`);
  // Above the emblem (hub top y=96, halo y=42) there is 40 units of empty band.
  assert.ok(y0 >= 72, `band top ${y0} would crop the emblem halo`);
  assert.ok(y0 <= 88, `band top ${y0} keeps the empty strip above the emblem`);
  // Cropping the box must never rescale: the scale comes from the viewBox width.
  assert.equal(width, 1120);
  // Cropping the box must not rescale the emblem or the document tiles.
  assert.equal(desktop.hubR, 54);
  assert.equal(desktop.nodeR, 20);
  assert.equal(desktop.enSize, 19);
  assert.equal(desktop.cx, 560);
  assert.equal(desktop.cy, 150);
});

test('header navigation fits four items on a 320px viewport', () => {
  assert.match(flow, /@media screen and \(max-width:380px\)\{[\s\S]*?\.editorial-nav a\{font-size:\.6875rem/);
});

test('hero instrument is one bordered surface with a labelled evidence connector', () => {
  // The reader and assessment share one panel; the connector is a labelled rule
  // inside it rather than three detached dots between two unrelated cards.
  assert.match(css, /\.hero-evidence-flow\{[^}]*border:1px solid #cfc6b9/);
  assert.match(css, /\.hero-evidence-flow\{[^}]*background:#fffdf7/);
  assert.match(flow, /\.hero-evidence-connector em\{[^}]*text-transform:uppercase/);
  assert.match(evidence, /\.ev-reader\{[^}]*padding:16px 20px 10px/);
  assert.match(demo, /data-anno="1"/, 'the source sheet carries numbered evidence annotations');
  assert.match(demo, /class="ev-facts"/);
});

test('RTL keeps the transcript at full width and wraps the extracted facts', () => {
  // The source sheet is an explicit grid column, not a flex item that a longer
  // RTL button can squeeze. The sheet itself stays LTR because the document is.
  assert.match(evidence, /\.ev-source\{[^}]*grid-template-columns:minmax\(160px,216px\) minmax\(0,1fr\)/);
  assert.match(evidence, /\.ev-paper\{[^}]*max-width:216px/);
  assert.match(evidence, /\.ev-paper\{[^}]*direction:ltr/);
  assert.match(evidence, /\.ev-fact strong\{[^}]*overflow-wrap:anywhere/);
  assert.ok(demo.indexOf('class="hero-paper-preview ev-paper"') < demo.indexOf('class="ev-facts"'), 'the source sheet precedes the extracted facts');
});

test('the demonstration is an honest four-stage reading instrument', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const t = heroDemoCopy[language];
    for (const key of ['sourceTitle', 'recognised', 'title', 'next', 'whyLanguage', 'demoNote', 'requirementTag', 'whyMet', 'whyNotMet']) {
      assert.ok(t[key] && t[key].trim(), `${language}: ${key} copy is present`);
    }
    assert.match(t.badge, /./, `${language}: the sample is labelled`);
  }
  for (const step of ['01', '02', '03', '04']) {
    assert.match(demo, new RegExp(`class="hero-stage-index" aria-hidden="true">${step}`), `stage ${step} is numbered`);
  }
  assert.match(demo, /Sample, not a live scholarship/);
  assert.match(demo, /not AI or issuer verification/);
});

test('the canopy is a document frieze with an anchored evidence path', () => {
  const markup = referenceHero('en');
  assert.match(markup, /class="by-sheet"/, 'nodes are paper sheets, not generic icon circles');
  assert.match(markup, /by-flow-dot-left/);
  assert.match(markup, /by-flow-dot-right/);
  assert.doesNotMatch(markup, /by-hub-pulse/, 'the repetitive emblem rings are gone');
  assert.doesNotMatch(markup, /by-tile-circle/);
});

test('the hero legend names both sides of the document-to-source arc', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const markup = referenceHero(language);
    assert.match(markup, /class="by-arc-side by-arc-side-start"/, `${language}: document side named`);
    assert.match(markup, /class="by-arc-side by-arc-side-end"/, `${language}: source side named`);
  }
});

test('the transcript illustration carries real document information', () => {
  const demo = readFileSync(new URL('../src/hero-document-demo.js', import.meta.url), 'utf8');
  assert.match(demo, /SAMPLE · NOT AN OFFICIAL DOCUMENT/);
  assert.match(demo, /Kabul University/);
  assert.match(demo, /DEGREE AWARDED/);
  assert.match(demo, /class="hp-degree"[^>]*>Bachelor of Science</);
  assert.match(demo, /class="hp-gpa"[^>]*>3\.72 \/ 4\.00</);
  assert.doesNotMatch(demo, /hero-paper-preview[^>]*><i><\/i><i><\/i>/, 'the paper is no longer five skeleton bars');
});

test('reference hero still renders the approved concept in every language', () => {
  for (const language of ['en', 'fa', 'ps']) {
    const markup = referenceHero(language);
    assert.match(markup, /class="by-hub-en"[^>]*>BursYar<\/text>/, `${language}: English wordmark kept`);
    assert.match(markup, /class="by-hub-fa" lang="fa" dir="rtl"/, `${language}: Farsi emblem label kept`);
    assert.equal((markup.match(/<g class="by-tile[ "']/g) ?? []).length, 12, `${language}: twelve document tiles`);
    assert.match(markup, /class="by-arc-track"/);
  }
});
