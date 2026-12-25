// Builds the website for phone staging and refuses a build that points at the
// production sign-in project.
import {spawnSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync, rmSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const project = process.env.VITE_FIREBASE_PROJECT_ID ?? '';
const fail = message => { console.error(message); process.exit(1); };
if (!/^bursyar-phone-staging(-[a-z0-9]{1,12})?$/.test(project)) fail('Set VITE_FIREBASE_PROJECT_ID to the bursyar-phone-staging project.');
if (!process.env.VITE_FIREBASE_API_KEY) fail('Set VITE_FIREBASE_API_KEY to the staging web API key.');

const env = {...process.env,
 VITE_FIREBASE_AUTH_DOMAIN: `${project}.firebaseapp.com`,
 VITE_AUTH_AUTHORIZED_HOSTS: 'staging.borsiyeh.com',
 VITE_PUBLIC_SITE_URL: 'https://staging.borsiyeh.com'};
for (const script of ['prepare:ocr', 'build']) {
 const run = spawnSync('npm', ['run', script], {cwd: root, env, stdio: 'inherit'});
 if (run.status !== 0) fail(`npm run ${script} failed.`);
}
// Cloudflare refuses files over 25 MiB. Vite emits one that is slightly larger:
// a runtime for the optional meaning-based search, which the search code never
// loads (it uses /models/ort/, and those models are not part of this build).
const all = () => readdirSync(join(root, 'dist'), {recursive: true, withFileTypes: true}).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name));
if (!existsSync(join(root, 'dist/models'))) for (const file of all()) if (/ort-wasm-simd-threaded\.asyncify-[\w-]+\.wasm$/.test(file)) rmSync(file);
const tooBig = all().filter(file => statSync(file).size > 25 * 1024 * 1024);
if (tooBig.length) fail(`Too large for Cloudflare: ${tooBig.join(', ')}`);
const files = all().filter(file => /\.(js|html)$/.test(file));
const bundle = files.map(file => readFileSync(file, 'utf8')).join('\n');
if (bundle.includes('afghanistanian-scholarships')) fail('The build contains the production Firebase project. Do not deploy it.');
if (!bundle.includes(project)) fail('The build does not contain the staging Firebase project.');
console.log(`Built for ${project}. ${files.length} script and page files checked.`);
