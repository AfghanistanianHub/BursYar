import { openStudio } from './store.js'
import { studioServer } from './http.js'
import { once } from 'node:events'
export async function fixture() {
  const projectId = 'demo-bursyar'
  const store = openStudio(':memory:')
  let origin
  const verify = async (uid) => {
    if (uid === 'invalid') throw Error()
    return {
      uid,
      aud: projectId,
      iss: 'https://securetoken.google.com/' + projectId,
      email_verified: uid !== 'unverified',
      studioRole: ['unverified', 'stale', 'weak', 'second'].includes(uid)
        ? 'super'
        : uid,
      auth_time: uid === 'stale' ? 1 : Math.floor(Date.now() / 1000),
      firebase: {
        sign_in_provider: 'password',
        sign_in_second_factor: uid === 'weak' ? undefined : 'totp',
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
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  origin = 'http://127.0.0.1:' + listener.address().port
  const handler = studioServer(options)
  listener.on('request', handler.listeners('request')[0])
  return {
    origin,
    close() {
      listener.close()
      store.close()
    },
  }
}
