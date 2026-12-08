// Path routes for the public site. Every page is rendered once into the shell and
// the router shows one at a time, so lazy-mounted tools keep their state (an
// analysed source, a half-filled profile) while the reader moves between pages.
// No student data is ever placed in a URL: the only parameter is a public
// scholarship id from the research catalogue.

export const pages = Object.freeze(['home', 'scholarships', 'scholarship', 'check', 'workspace', 'demo', 'profile', 'how', 'privacy', 'notfound']);

const fixed = Object.freeze({
 '/': 'home',
 '/scholarships': 'scholarships',
 '/check': 'check',
 '/workspace': 'workspace',
 '/demo': 'demo',
 '/profile': 'profile',
 '/how-it-works': 'how',
 '/privacy': 'privacy'
});
export const pagePaths = Object.freeze(Object.fromEntries(Object.entries(fixed).map(([path, page]) => [page, path])));

// Bookmarks from the single-page era keep working.
export const legacyHashes = Object.freeze({'#/find': '/scholarships', '#/check': '/check', '#/prepare': '/profile'});

export function resolvePath(pathname = '/') {
 if (typeof pathname !== 'string') return {page: 'notfound'};
 const clean = pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
 if (Object.prototype.hasOwnProperty.call(fixed, clean)) return {page: fixed[clean]};
 const match = /^\/scholarships\/([a-z0-9][a-z0-9-]{0,80})$/.exec(clean);
 if (match) return {page: 'scholarship', id: match[1]};
 return {page: 'notfound'};
}

export function scholarshipPath(id) {
 return `/scholarships/${encodeURIComponent(id)}`;
}

// A link the router may handle itself: same origin, a path we own, plain click.
export function routableLink(event) {
 if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
 const link = event.target.closest?.('a[href]');
 if (!link || link.target || link.hasAttribute('download') || link.dataset.external !== undefined) return null;
 const href = link.getAttribute('href');
 if (!href || !href.startsWith('/') || href.startsWith('//')) return null;
 const url = new URL(href, location.origin);
 if (url.origin !== location.origin || url.pathname.startsWith('/api')) return null;
 return url;
}
