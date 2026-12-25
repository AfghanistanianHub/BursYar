import { openStudio } from './store.js'
import { studioServer } from './http.js'
import { once } from 'node:events'
export async function fixture(port = 0, storeOptions = {}) {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.RENDER ||
    process.env.VERCEL
  )
    throw Error('Local tests only')
  const projectId = 'demo-bursyar'
  const store = openStudio(':memory:', storeOptions)
  let origin
  const verify = async (uid) => {
    if (['invalid', 'revoked'].includes(uid)) throw Error()
    const studioRole = ['unverified', 'stale', 'expired', 'weak', 'second'].includes(
      uid,
    )
      ? 'super'
      : uid.startsWith('lead')
        ? 'lead'
        : ['researcher', 'researcher2', 'researcher3'].includes(uid)
          ? 'researcher'
          : uid
    return {
      uid,
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: uid !== 'unverified',
      studioRole,
      auth_time:
        Math.floor(Date.now() / 1000) -
        (uid === 'stale' ? 600 : uid === 'expired' ? 1801 : 0),
      firebase: {
        sign_in_provider: 'password',
        sign_in_second_factor: ['weak', 'leadweak'].includes(uid)
          ? undefined
          : 'totp',
      },
    }
  }
  const options = {
    store,
    projectId,
    verify,
    get origin() {
      return origin
    },
    lookup: async () => ({
      emailVerified: true,
      disabled: false,
      metadata: { creationTime: '2026' },
      secret: 'never-return',
    }),
  }
  // Acquire a random loopback port before creating the handler.
  const { createServer } = await import('node:http')
  const listener = createServer().listen(port, '127.0.0.1')
  await once(listener, 'listening')
  origin = 'http://127.0.0.1:' + listener.address().port
  const handler = studioServer(options)
  listener.on('request', handler.listeners('request')[0])
  return {
    origin,
    store,
    close() {
      listener.close()
      store.close()
    },
  }
}
