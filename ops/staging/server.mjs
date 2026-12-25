// Starts the unchanged BursYar server on loopback and puts a small gate in
// front of it. The Render address is on the public internet, so without this a
// stranger could talk to the staging API directly and skip Cloudflare Access.
import {createServer, request as httpRequest} from 'node:http';
import {createHash, timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const digest = value => createHash('sha256').update(String(value)).digest();
const PRODUCTION_PROJECT = 'afghanistanian-scholarships';

// Refuse to start on anything that belongs to production or to the review
// service, instead of trusting whoever filled in the settings.
export function checkEnvironment(env) {
 if (!/^bursyar-phone-staging(-[a-z0-9]{1,12})?$/.test(env.FIREBASE_PROJECT_ID ?? '') || env.FIREBASE_PROJECT_ID === PRODUCTION_PROJECT) throw Error('A bursyar-phone-staging Firebase project is required');
 if (!env.FIREBASE_WEB_API_KEY) throw Error('FIREBASE_WEB_API_KEY required');
 if (env.BURSYAR_ORIGIN !== 'https://staging.borsiyeh.com') throw Error('BURSYAR_ORIGIN must be https://staging.borsiyeh.com');
 if (typeof env.GATE_SECRET !== 'string' || env.GATE_SECRET.length < 32) throw Error('GATE_SECRET of at least 32 characters required');
 if (!/^\/tmp\/[\w-]+\/[\w./-]+\.sqlite$/.test(env.BURSYAR_DOCUMENT_DB ?? '') || env.BURSYAR_DOCUMENT_DB.includes('..')) throw Error('BURSYAR_DOCUMENT_DB must be a temporary .sqlite file under /tmp');
 if (env.BURSYAR_STORAGE_SCOPE !== 'review' || env.BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE !== '1') throw Error('Set BURSYAR_STORAGE_SCOPE=review and BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE=1');
 const forbidden = Object.keys(env).filter(name => /SUPABASE|^BURSYAR_(PROVIDER|BEDROCK|POLICY_RECORDS|ENROLLMENT|FAMILY|REVIEW_PILOT)|^(META|GEMINI|GROQ|EXPLABS|BEDROCK|QWEN)_|^(GOOGLE_APPLICATION_CREDENTIALS|FIREBASE_AUTH_EMULATOR_HOST)$/.test(name));
 if (forbidden.length) throw Error(`Not allowed on phone staging: ${forbidden.join(', ')}`);
}

export function createGate({secret, port, host = '127.0.0.1'}) {
 const expected = digest(secret);
 return createServer((req, res) => {
  // Render's own health check carries no secret. It learns only up or down.
  const probe = req.method === 'GET' && req.url === '/gate-health';
  const given = req.headers['x-staging-gate'];
  if (!probe && (typeof given !== 'string' || !timingSafeEqual(digest(given), expected))) {
   res.writeHead(403, {'content-type': 'text/plain', 'cache-control': 'no-store'}).end('Forbidden\n');
   req.resume();
   return;
  }
  const headers = {...req.headers};
  delete headers['x-staging-gate'];
  const upstream = httpRequest({host, port, method: req.method, path: probe ? '/health' : req.url, headers}, answer => {
   if (probe) { answer.resume(); res.writeHead(answer.statusCode === 200 ? 204 : 503).end(); return; }
   res.writeHead(answer.statusCode, answer.headers);
   answer.pipe(res);
  });
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(503, {'cache-control': 'no-store'}); res.end(); });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
 });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
 checkEnvironment(process.env);
 const {GATE_SECRET, PORT = '10000', ...rest} = process.env;
 mkdirSync(dirname(rest.BURSYAR_DOCUMENT_DB), {recursive: true, mode: 0o700});
 const port = 18080;
 const child = spawn(process.execPath, [fileURLToPath(new URL('../../engine/server.js', import.meta.url))],
  {stdio: 'inherit', env: {...rest, PORT: String(port), BURSYAR_HOST: '127.0.0.1'}});
 const gate = createGate({secret: GATE_SECRET, port}).listen(Number(PORT), '0.0.0.0');
 child.on('exit', code => { gate.close(); process.exit(code ?? 1); });
 for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { gate.close(); child.kill(signal); });
}
