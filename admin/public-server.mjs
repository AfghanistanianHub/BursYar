import { build, preview } from 'vite'
import { openStudio } from './store.js'
import { publicEdition } from './projection.js'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { mkdirSync } from 'node:fs'

if (
  process.env.NODE_ENV === 'production' ||
  process.env.FIREBASE_PROJECT_ID !== 'demo-bursyar' ||
  process.env.VERCEL ||
  process.env.RENDER
)
  throw Error('Local demo only')
process.umask(0o077)
const dir = join(
  process.env.STUDIO_HOME || homedir(),
  '.bursyar-studio',
  'demo-bursyar',
)
mkdirSync(dir, { recursive: true })
const store = openStudio(join(dir, 'editorial.sqlite'))
let requests = 0
setInterval(() => {
  requests = 0
}, 60000).unref()
const config = {
  configFile: false,
  envFile: false,
  envPrefix: 'STUDIO_PUBLIC_DISABLED_',
  build: { outDir: '.work/public-test' },
  worker: { format: 'es' },
  plugins: [
    {
      name: 'review-edition',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html.replace('src="/src/main.js"', 'src="/admin/public-entry.js"'),
      },
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          res.setHeader('Cache-Control', 'no-store')
          res.setHeader(
            'Content-Security-Policy',
            "frame-ancestors http://127.0.0.1:4190 http://127.0.0.1:4192; connect-src 'self'; form-action 'none'; object-src 'none'",
          )
          if (req.headers.host !== '127.0.0.1:4191') {
            res.writeHead(403)
            return res.end()
          }
          if (req.url.startsWith('/event/')) {
            if (
              req.method !== 'POST' ||
              req.headers.origin !== 'http://127.0.0.1:4191' ||
              ++requests > 150
            ) {
              res.writeHead(403)
              return res.end()
            }
            try {
              store.count(req.url.slice(7))
              res.writeHead(204)
            } catch {
              res.writeHead(400)
            }
            return res.end()
          }
          if (req.url !== '/edition.json') return next()
          res.setHeader('Content-Type', 'application/json')
          try {
            res.end(JSON.stringify(publicEdition(store.snapshot())))
          } catch {
            res.writeHead(503)
            res.end('[]')
          }
        })
      },
    },
  ],
  preview: { host: '127.0.0.1', port: 4191, strictPort: true, cors: false },
}
await build(config)
const server = await preview(config)
server.printUrls()
