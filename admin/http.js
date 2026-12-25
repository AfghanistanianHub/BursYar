import { identityMetrics } from './accounts.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { identify } from '../engine/auth.js'
import { groups, kindsForRole } from './schema.js'
import { requireThat } from './store.js'
import {
  researchRoleForTokenRole,
  capabilitiesForRole,
} from './research-access.js'
import {
  checkStagingToken,
  contentSecurityPolicy,
} from './staging.js'

const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  woff: 'font/woff',
  woff2: 'font/woff2',
}
export function studioServer({
  store,
  origin,
  projectId,
  verify,
  lookup,
  directory,
  staging = false,
  allowedEmails = [],
}) {
  const limits = new Map()
  function limit(key, max) {
    const now = Date.now()
    if (limits.size >= 5000)
      for (const [k, v] of limits) if (v.until <= now) limits.delete(k)
    let entry = limits.get(key)
    if (!entry || entry.until <= now) {
      requireThat(limits.size < 5000, 429)
      limits.set(key, (entry = { until: now + 60000, n: 0 }))
    }
    requireThat(++entry.n <= max, 429)
  }
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      contentSecurityPolicy({ demo: !staging, origin, projectId, directory }),
    )
    if (staging) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      )
      res.setHeader('X-Frame-Options', 'DENY')
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
      res.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=(), payment=()',
      )
    }
    res.setHeader('Content-Type', 'application/json')
    let actor = 'anonymous'
    try {
      requireThat(req.headers.host === new URL(origin).host, 403)
      if (req.method === 'GET') {
        const path = req.url === '/' ? '/index.html' : req.url
        requireThat(
          /^\/(index\.html|assets\/[\w.-]+\.(js|css|woff2?))$/.test(path),
          404,
        )
        const bytes = await readFile(
          new URL('../.work/studio' + path, import.meta.url),
        ).catch(() => null)
        requireThat(bytes, 404)
        res.setHeader('Content-Type', types[path.split('.').pop()])
        return res.end(bytes)
      }
      requireThat(req.method === 'POST' && req.url === '/api/studio', 404)
      limit('ip:' + req.socket.remoteAddress, 180)
      requireThat(
        req.headers.origin === origin &&
          req.headers['content-type'] === 'application/json',
        403,
      )
      let token
      const { uid } = await identify(
        req.headers.authorization,
        async (value) => (token = await verify(value)),
        projectId,
      )
      actor = uid
      limit('uid:' + uid, 90)
      const age = Date.now() / 1000 - token.auth_time
      requireThat(
        Number.isInteger(token.auth_time) &&
          age >= -30 &&
          age < 1800 &&
          !store.blocked(uid),
        401,
      )
      const role = token.studioRole
      const secondFactor = !!token.firebase?.sign_in_second_factor
      const researchRole = researchRoleForTokenRole(role)
      // Privileged roles (owner and verification lead) must sign in with a
      // second factor. Staging is stricter: every staging session must be an
      // invited, verified email with a second factor and a research role.
      requireThat(
        token.email_verified === true &&
          typeof role === 'string' &&
          (role === 'super' || Object.hasOwn(groups, role)) &&
          ((role !== 'super' && role !== 'lead') || secondFactor) &&
          (!staging ||
            (!!researchRole && checkStagingToken(token, allowedEmails))),
        403,
      )
      const kinds = kindsForRole(role)
      let size = 0
      const chunks = []
      for await (const chunk of req) {
        size += chunk.length
        requireThat(size <= 750000, 413)
        chunks.push(chunk)
      }
      let body
      try {
        body = JSON.parse(Buffer.concat(chunks))
      } catch {
        requireThat(false)
      }
      requireThat(body && typeof body === 'object' && !Array.isArray(body))
      const { kind, action, id } = body
      requireThat(typeof action === 'string')
      const count = Object.keys(body).length
      let result
      requireThat(
        !store.blocked(uid) && Date.now() / 1000 - token.auth_time < 1800,
        401,
      )
      if (action === 'session' && count === 1)
        result = {
          uid,
          role,
          kinds,
          expires: (token.auth_time + 1800) * 1000,
          directory: !!directory,
          research: researchRole,
          // Presentation hints only. The server re-checks every capability on
          // every request.
          researchCapabilities: researchRole ? capabilitiesForRole(role) : [],
        }
      else {
        const recent =
          Number.isInteger(token.auth_time) &&
          Math.abs(Date.now() / 1000 - token.auth_time) <= 300
        if (kind === 'research') {
          // Research Studio is a separate least-privilege workspace on the same
          // session, store, audit and publication pipeline. Owner, verification
          // lead and researcher use only the structured research API. Admin
          // Studio capabilities are denied for those roles by the role table.
          requireThat(researchRole, 403)
          result = await store.research(
            {
              uid,
              role,
              recent,
              mfa: secondFactor,
            },
            body,
          )
        } else {
          // The legacy unstructured scholarship kind is closed for every role.
          // Scholarship publication is possible only through the research
          // approval and publication workflow.
          requireThat(kind !== 'scholarship', 403)
          requireThat(kinds.includes(kind), 403)
          if (kind === 'account' && action !== 'lookup') {
            requireThat(recent && secondFactor, 403)
            result = await store.operate({ uid, role }, body, directory)
          } else if (kind === 'account') {
            requireThat(
              action === 'lookup' &&
                count === 3 &&
                typeof id === 'string' &&
                /^[\w-]{1,128}$/.test(id),
            )
            requireThat(recent && secondFactor, 403)
            store.log(uid, 'lookup', id)
            requireThat(lookup, 503)
            const u = await lookup(id).catch(() => null)
            requireThat(u, 404)
            result = {
              verified: u.emailVerified,
              disabled: u.disabled,
              created: u.metadata.creationTime,
            }
          } else if (action === 'read' && count === 2) {
            result = store.read({ uid }, kind)
            if (kind === 'report')
              result.identities = await identityMetrics(directory)
          } else if (
            action === 'history' &&
            count === 3 &&
            typeof id === 'string' &&
            /^[\w.-]{1,80}$/.test(id)
          ) {
            store.log(uid, 'history', kind + '/' + id)
            result = store.history(kind, id)
          } else {
            requireThat(recent, 403)
            if (['publish', 'approve', 'archive'].includes(action))
              requireThat(secondFactor, 403)
            result = await store.change({ uid, role }, body)
          }
        }
      }
      res.end(JSON.stringify(result))
    } catch (e) {
      res.statusCode = [400, 401, 403, 404, 409, 413, 429, 503].includes(
        e.status,
      )
        ? e.status
        : 500
      if ([401, 403].includes(res.statusCode)) {
        try {
          store.log(actor, 'denied', 'studio')
        } catch {}
      }
      res.end('{"error":"Request rejected"}')
    }
  })
}
