const fields = new Set(['givenName', 'familyName', 'nationality', 'residenceCountry']);

export function validatePersonalDetails(values, {patch = false} = {}) {
 if (!values || typeof values !== 'object' || Array.isArray(values)) throw new TypeError('Invalid personal details');
 return Object.fromEntries(Object.entries(values).map(([field, value]) => {
  if (!fields.has(field)) throw new TypeError('Unknown personal detail');
  if (patch && value === null) return [field, null];
  if (typeof value !== 'string' || value.length > 120 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value) || !value.trim()) {
   throw new TypeError('Invalid personal detail');
  }
  return [field, value.trim()];
 }));
}
