# Domain launch checklist

Nothing here has been carried out. Every hosted step needs the owner's approval.

## State on 2026-12-24

| Address | DNS | Vercel | Serves BursYar? |
| --- | --- | --- | --- |
| `staging.borsiyeh.com` | CNAME to Vercel, valid | Attached to branch `work/mission34-public-beta-readiness` | Yes, protected, review server |
| `borsiyeh.com` | Cloudflare name servers, **no web record** | In the team, **not attached** to the project | No |
| `borsiyeh.org` | Cloudflare name servers, **no web record** | Not in the team | No |
| `bursyar.vercel.app` | Vercel | Production, behind the Vercel login by setting | Only for the team |

Read directly in Cloudflare on 2026-12-24:

| | `borsiyeh.com` | `borsiyeh.org` |
| --- | --- | --- |
| Registrar | Cloudflare | Cloudflare |
| Registered / expires | 2026-12-24 / 2027-12-24 | 2026-12-24 / 2027-12-24 |
| Automatic renewal, transfer lock, hidden owner details | On, on, on | On, on, on |
| DNS records | One: `staging`, CNAME to Vercel, "DNS only" | None |
| DNSSEC | Off | Off |
| CAA and mail records (MX, SPF, DMARC) | None | None |

The pages themselves could not be opened from the audit.

## Recommended design

One public address: **`https://borsiyeh.com`**. Permanently redirect `www.borsiyeh.com`, `borsiyeh.org`, `www.borsiyeh.org` and `bursyar.vercel.app` to it.

One address is required, not just tidy: the server accepts exactly one `BURSYAR_ORIGIN` (`engine/server.js`). Saving from any other address returns 403.

## 1. Code changes, in the launch pull request

- [ ] `vercel.json`: add `/api` and `/health` rules for host `borsiyeh.com` to `bursyar-api.onrender.com`. **Without them, student requests go to the review server.** Keep the existing `bursyar.vercel.app` rules for rollback.
- [ ] `src/auth-host.js`: add `borsiyeh.com` to the allowed hosts and make it the main site. Today the default is `bursyar.vercel.app`, and email return links are only sent for listed hosts.
- [ ] `render.yaml`: origin `https://borsiyeh.com`.
- [ ] `scripts/release-smoke.mjs`, `RELEASE.md`, `README.md`, `package.json`: new address.
- [ ] Tests: `borsiyeh.com` reaches production; `staging.borsiyeh.com` and every unknown host still reach review; `borsiyeh.org` never reaches an API directly.
- [ ] Decide on the HSTS header. It has `includeSubDomains` for one year, so once `borsiyeh.com` serves it, every subdomain must work over HTTPS.

`src/api-credentials.js` needs no change if production is public. While the Vercel login still covers production, signed-in calls on `borsiyeh.com` will fail, because that address does not send cookies.

## 2. DNS and TLS

- [x] Registrar, renewal dates and automatic renewal: confirmed, see above.
- [ ] Turn on two-step sign-in for the Cloudflare account and store the recovery codes offline. Check that the payment card will still be valid in December 2027.
- [ ] Turn on DNSSEC for both. Free, and Cloudflare is also the registrar.
- [ ] Neither domain sends mail, and nothing says so, so a stranger could send mail in BursYar's name. Add SPF `v=spf1 -all` and DMARC `p=reject` on both. If alert or sign-in email will later use `borsiyeh.com`, set that sender up first and adjust SPF.
- [ ] Attach the domains to the Vercel project and copy the exact records Vercel shows. Vercel's general values today: apex A `76.76.21.21`, or CNAME `cname.vercel-dns.com`.
- [ ] In Cloudflare, use "DNS only" for these records, so that Vercel can issue certificates and see the real visitor address.
- [ ] No CAA records exist, so nothing blocks Vercel certificates. If you add CAA later, allow the authority Vercel uses.
- [ ] Do not change the existing `staging` record.
- [ ] Wait for valid certificates on all addresses before announcing.

## 3. Vercel

- [ ] Deployment Protection: change **All Deployments** to **Standard Protection**. Vercel documents that it protects everything except production domains, at no extra cost.
- [ ] Immediately check in a private window: `borsiyeh.com` opens, `staging.borsiyeh.com` and a preview address still ask for the Vercel login. If staging opens, revert at once.
- [ ] Set the redirects listed above.
- [ ] Remove old branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS` entries. Keep the one for the staging branch.
- [ ] After the merge, staging needs a long-lived branch. It is tied to the Mission 34 branch now.

## 4. Firebase (current state unverified)

- [ ] Authorized domains: add `borsiyeh.com`. Keep `staging.borsiyeh.com`, `bursyar.vercel.app` and the `firebaseapp.com` address. Remove old preview addresses.
- [ ] `borsiyeh.org` and `www` need no entry if they only redirect.
- [ ] Check that only email/password and Google are enabled.
- [ ] Test Google sign-in by pop-up on Safari, Chrome and a phone. The code falls back to a full-page redirect when a pop-up is blocked; with the sign-in helper on another domain, some browsers can block that. If it fails, a separate `auth.` address is the usual fix.
- [ ] Verification email: arrives, the link works, and "continue" returns to `https://borsiyeh.com/#dashboard/account`. Repeat for password reset, in all three languages. Check the sender name and the spam folder.

Staging and production use the **same** Firebase project. A staging account is also a production sign-in account, although records are separate.

## 5. Server

- [ ] `bursyar-api`: `BURSYAR_ORIGIN=https://borsiyeh.com`, exact, without a slash at the end. It takes effect on deploy.
- [ ] From that moment, saving from `bursyar.vercel.app` fails with 403. Do steps 3 and 5 in one short window.
- [ ] Keep the review service's origin at `https://staging.borsiyeh.com`.

## 6. Cutover order

1. Prepare DNS, certificates and Firebase entries. No student sees a change.
2. Deploy the server with enrollment closed and the new origin.
3. Merge the launch pull request; the website publishes.
4. Change Vercel protection, then enable redirects.
5. Run the checks below with a pilot account.
6. Only then open enrollment.

This order matters: the full signed-in path on `borsiyeh.com` can only be tested once the Vercel login is off, so open the site while enrollment is still closed.

## 7. Evidence to record

| Check | Expected |
| --- | --- |
| `https://borsiyeh.com/health` | Production, approved commit, `closed_pilot` |
| `https://staging.borsiyeh.com/health`, after Vercel login | Review, never production |
| Signed-out `/api/me` | 401 |
| Save from `borsiyeh.com` with a pilot account | 200 or 201 |
| Save with another origin | 403 |
| `www`, `.org`, `bursyar.vercel.app` | One permanent redirect to `borsiyeh.com` |
| Google and email journeys | Pass, with screenshots |

## 8. Domain rollback

Close enrollment, set `BURSYAR_ORIGIN` back to `https://bursyar.vercel.app` and deploy, remove the redirect from that address, and set `VITE_PUBLIC_SITE_URL` to it for a rebuild. Keep the DNS records. Browsers cache permanent redirects and HSTS, so **use temporary redirects (307) for the first week** and make them permanent afterwards.
