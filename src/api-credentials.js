// Vercel checks its own session cookie before forwarding Preview API requests.
// Firebase bearer tokens still authorize the API itself.
const protectedPreviewHost = 'bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app';

export function apiCredentials(hostname = globalThis.location?.hostname) {
 return hostname === protectedPreviewHost ? 'same-origin' : 'omit';
}
