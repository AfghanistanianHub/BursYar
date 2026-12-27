# Evidence notes

- Every account, document and key here is synthetic.
- The scripts were written for the audit machine and contain its temporary paths. Set `AUDIT_ROOT` to a checkout with `npm ci` done, and change the paths before reusing them.
- `auth.mjs` starts the real `src/auth.js`, the real Firebase SDK, the Auth emulator and the real BursYar server. Google's own pages and some error answers are simulated.
- The CSP scripts use real builds and the headers from `vercel.json`.
