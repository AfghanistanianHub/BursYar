// Country flags, self-hosted from flag-icons (CSP allows only same-origin images).
// A region with no single country shows a globe instead of a guessed flag.
import {icon} from './icons.js';

const codes = {
 'Afghanistan': 'af', 'Austria': 'at', 'Bangladesh': 'bd', 'Canada': 'ca', 'China': 'cn', 'Germany': 'de',
 'Japan': 'jp', 'Netherlands': 'nl', 'Saudi Arabia': 'sa', 'Sweden': 'se', 'Switzerland': 'ch',
 'United Arab Emirates': 'ae', 'United Kingdom': 'gb', 'United States': 'us'
};
// Vite rewrites each `new URL(..., import.meta.url)` into a hashed asset URL.
const urls = {
 af: new URL('../../node_modules/flag-icons/flags/4x3/af.svg', import.meta.url).href,
 at: new URL('../../node_modules/flag-icons/flags/4x3/at.svg', import.meta.url).href,
 bd: new URL('../../node_modules/flag-icons/flags/4x3/bd.svg', import.meta.url).href,
 ca: new URL('../../node_modules/flag-icons/flags/4x3/ca.svg', import.meta.url).href,
 cn: new URL('../../node_modules/flag-icons/flags/4x3/cn.svg', import.meta.url).href,
 de: new URL('../../node_modules/flag-icons/flags/4x3/de.svg', import.meta.url).href,
 jp: new URL('../../node_modules/flag-icons/flags/4x3/jp.svg', import.meta.url).href,
 nl: new URL('../../node_modules/flag-icons/flags/4x3/nl.svg', import.meta.url).href,
 sa: new URL('../../node_modules/flag-icons/flags/4x3/sa.svg', import.meta.url).href,
 se: new URL('../../node_modules/flag-icons/flags/4x3/se.svg', import.meta.url).href,
 ch: new URL('../../node_modules/flag-icons/flags/4x3/ch.svg', import.meta.url).href,
 ae: new URL('../../node_modules/flag-icons/flags/4x3/ae.svg', import.meta.url).href,
 gb: new URL('../../node_modules/flag-icons/flags/4x3/gb.svg', import.meta.url).href,
 us: new URL('../../node_modules/flag-icons/flags/4x3/us.svg', import.meta.url).href
};

export function flagStack(countries = []) {
 const known = countries.map(country => codes[country]).filter(Boolean).slice(0, 3);
 if (!known.length) return `<span class="ui-flags ui-flags-region">${icon('globe', {size: 14})}</span>`;
 return `<span class="ui-flags">${known.map(code => `<img src="${urls[code]}" alt="" width="20" height="15" loading="lazy" decoding="async">`).join('')}</span>`;
}
