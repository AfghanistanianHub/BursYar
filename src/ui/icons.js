// One icon vocabulary for the whole product (lucide, vanilla build). Only the
// icons named here are bundled. Icons are decorative unless a label is given.
import {
 ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Bookmark, BookmarkCheck, Calendar, CalendarClock,
 Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleHelp, CircleX, Clock, Download, ExternalLink,
 FileSearch, FileText, Filter, Globe, GraduationCap, Info, Languages, LayoutDashboard, Link, ListChecks, Lock,
 Menu, RefreshCw, Route, Search, ShieldCheck, Sparkles, Trash2, Upload, User, Wallet, X
} from 'lucide';

const nodes = {
 'arrow-left': ArrowLeft, 'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, 'badge-check': BadgeCheck,
 book: BookOpen, bookmark: Bookmark, 'bookmark-check': BookmarkCheck, calendar: Calendar, 'calendar-clock': CalendarClock,
 check: Check, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight, alert: CircleAlert, 'circle-check': CircleCheck,
 help: CircleHelp, 'circle-x': CircleX, clock: Clock, download: Download, external: ExternalLink, 'file-search': FileSearch,
 file: FileText, filter: Filter, globe: Globe, graduation: GraduationCap, info: Info, languages: Languages,
 dashboard: LayoutDashboard, link: Link, list: ListChecks, lock: Lock, menu: Menu, refresh: RefreshCw, route: Route,
 search: Search, shield: ShieldCheck, sparkles: Sparkles, trash: Trash2, upload: Upload, user: User, wallet: Wallet, x: X
};

// Icons that point along the reading direction and must mirror in RTL.
const directional = new Set(['arrow-left', 'arrow-right', 'chevron-right', 'arrow-up-right', 'external']);
const escAttr = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function icon(name, {size = 18, label = '', className = ''} = {}) {
 const node = nodes[name];
 if (!node) return '';
 const body = node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${escAttr(v)}"`).join(' ')}/>`).join('');
 const a11y = label ? `role="img" aria-label="${escAttr(label)}"` : 'aria-hidden="true" focusable="false"';
 const classes = ['ui-icon', directional.has(name) ? 'ui-icon-flip' : '', className].filter(Boolean).join(' ');
 return `<svg class="${classes}" ${a11y} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
