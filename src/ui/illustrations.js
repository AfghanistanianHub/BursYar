// Paper & Ink drawings for empty and missing states. One stroke style: ink
// hairlines on a paper sheet, a highlighter mark, a dashed route and an empty
// stamp outline. Purely decorative, so always aria-hidden, and wordless so no
// language needs its own version. Colours come from CSS (.ui-art-*).

const sheet = `<path class="ui-art-paper" d="M30 14h70l22 22v92H30z"/><path class="ui-art-fold" d="M100 14v22h22"/>`;

const art = {
 // Nothing here yet: a blank sheet with ruled lines waiting to be filled.
 empty: `${sheet}
  <rect class="ui-art-ink" x="44" y="34" width="40" height="6" rx="2"/>
  <rect class="ui-art-mark" x="40" y="56" width="56" height="12" rx="2"/>
  <path class="ui-art-line" d="M44 62h48M44 80h62M44 94h40M44 108h54"/>
  <rect class="ui-art-stamp" x="112" y="92" width="38" height="20" rx="3" transform="rotate(-8 131 102)"/>
  <path class="ui-art-route" d="M8 120c12-14 18-30 22-48"/>`,
 // Not found: the route runs off the edge of the sheet and stops at an open circle.
 lost: `${sheet}
  <rect class="ui-art-ink" x="44" y="34" width="40" height="6" rx="2"/>
  <path class="ui-art-line" d="M44 54h56M44 68h44M44 82h60"/>
  <path class="ui-art-route" d="M70 98c22 10 50 4 64-18s16-46 2-60"/>
  <circle class="ui-art-stop" cx="134" cy="18" r="6"/>
  <circle class="ui-art-dot" cx="70" cy="98" r="4"/>`
};

export function illustration(kind = 'empty', {size = 140} = {}) {
 return `<svg class="ui-art" viewBox="0 0 160 140" width="${size}" height="${Math.round(size * 0.875)}" aria-hidden="true" focusable="false">${art[kind] ?? art.empty}</svg>`;
}
