// Mission 50: real Firebase SDK (firebase/auth) and the real src/auth.js
// against the Auth emulator. Replaces the old mock-only src/auth.js check.
// Focus: Google popup/redirect collision, email/password linking outcomes,
// pending credential preservation and redirect error display.
process.env.MISSION50_ONLY ??= 'POPUP_LINK|REDIRECT_ISSUES|LINK_OUTCOME';
await import('./mission50-auth-emulator-browser.mjs');
