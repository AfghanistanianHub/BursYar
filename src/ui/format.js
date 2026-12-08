// Human dates only: no raw ISO strings ever reach the page.
import {formatLocalizedDate} from '../localized-date.js';

const atNoonUtc = iso => new Date(iso + 'T12:00:00Z');
export function formatDay(iso, language = 'en') {
 if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
 return formatLocalizedDate(iso.length === 10 ? atNoonUtc(iso) : new Date(iso), language);
}
// Whole days between today (UTC) and a recorded day.
export function daysUntil(iso, now = new Date()) {
 const today = Date.parse(now.toISOString().slice(0, 10) + 'T00:00:00Z');
 return Math.round((Date.parse(iso + 'T00:00:00Z') - today) / 86400000);
}
