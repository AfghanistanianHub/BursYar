// The staging custom domain and *.vercel.app hosts sit behind Vercel Deployment
// Protection (SSO, "all" deployments). Vercel checks its own session cookie
// before it forwards /api to the Render server, so a request that omits
// cookies is redirected to the Vercel login and never reaches BursYar. Send
// same-origin cookies there; Firebase bearer tokens still authorize the API
// itself, and the server never uses cookies for authentication.
export function apiCredentials(hostname = globalThis.location?.hostname) {
 return typeof hostname === 'string' && (hostname.endsWith('.vercel.app') || hostname === 'staging.borsiyeh.com') ? 'same-origin' : 'omit';
}
