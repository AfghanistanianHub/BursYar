// Mission 52B: keep email addresses (and other left-to-right identifiers) as a
// single left-to-right run inside Persian/Pashto text. Unicode isolates preserve
// every character, including very long addresses, without changing stored data.
// The same characters render correctly as plain textContent and in copy/paste.
export const LRI = '\u2066';
export const PDI = '\u2069';

export function isolateLtr(value) {
 const text = String(value ?? '');
 if (!text) return '';
 // Avoid stacking isolates when a caller passes an already isolated value.
 if (text.startsWith(LRI) && text.endsWith(PDI)) return text;
 return `${LRI}${text}${PDI}`;
}

export function containsIsolateLtr(value) {
 const text = String(value ?? '');
 return text.includes(LRI) && text.includes(PDI);
}
