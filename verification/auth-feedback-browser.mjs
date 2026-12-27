// Mission 50: real Firebase SDK (firebase/auth) and the real src/auth.js
// against the Auth emulator. Replaces the old mock-only src/auth.js check.
// Focus: visible localized feedback, duplicate-request prevention, cooldowns,
// abandoned popup recovery and EN/FA/PS mobile layouts.
process.env.MISSION50_ONLY ??= 'POPUP_RECOVERY|EMAIL_LIMITS|LOCALIZED_FEEDBACK';
await import('./mission50-auth-emulator-browser.mjs');
