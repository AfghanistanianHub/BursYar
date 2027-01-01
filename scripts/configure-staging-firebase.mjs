#!/usr/bin/env node
// Point the repository at the separate staging Firebase project.
//
//   node scripts/configure-staging-firebase.mjs PROJECT_ID           preview only
//   node scripts/configure-staging-firebase.mjs PROJECT_ID --write   write files
//
// It changes config/auth-environments.json and vercel.json, nothing else: no
// network, no Firebase, Vercel or Render call, and no key. It refuses the
// production project. The staging host gets its own sign-in rewrites and its own
// Content-Security-Policy, so production is never served a staging origin and
// staging is never served a production one. The result is checked by the same
// validator the build uses before anything is written.
import {cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {CONTRACT_PATH, sourceMatchesPath, validateRepository} from './validate-auth-environment.mjs';

const rootDefault = dirname(dirname(fileURLToPath(import.meta.url)));
// Google Cloud project IDs: 6 to 30 characters, no trailing hyphen.
const FIREBASE_PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const clone = value => JSON.parse(JSON.stringify(value));
const isCsp = header => String(header?.key ?? '').toLowerCase() === 'content-security-policy';

export function configureStaging({contract, vercel, projectId}) {
 const id = String(projectId ?? '').trim();
 if (!FIREBASE_PROJECT_ID.test(id)) throw Error('Give the exact Firebase project ID (6 to 30 lower-case letters, digits or hyphens)');
 const production = contract.environments.production;
 if (id === production.firebaseProjectId) throw Error('Staging must not use the production Firebase project');
 if (id.startsWith('demo-')) throw Error('demo- projects exist only in the local emulator');
 const current = contract.environments.staging.firebaseProjectId ?? null;
 if (current !== null && current !== id) throw Error(`Staging already names ${current}; review that change by hand`);

 const nextContract = clone(contract);
 const nextVercel = clone(vercel);
 const authDomain = `${id}.firebaseapp.com`;
 const staging = nextContract.environments.staging;
 Object.assign(staging, {status: 'active', firebaseProjectId: id, firebaseAuthDomain: authDomain});
 const host = nextContract.stagingHost;
 const onStaging = {type: 'host', value: host};
 const isStagingRule = rule => rule.has?.some(condition => condition.type === 'host' && condition.value === host);

 nextVercel.rewrites = nextVercel.rewrites.filter(row => !(row.source.startsWith('/__/') && isStagingRule(row)));
 const lastAuthRow = nextVercel.rewrites.findLastIndex(row => row.source.startsWith('/__/'));
 nextVercel.rewrites.splice(lastAuthRow + 1, 0, ...['/__/auth/:path*', '/__/firebase/init.json'].map(source => ({source, has: [onStaging], destination: `https://${authDomain}${source}`})));

 nextVercel.headers = nextVercel.headers.filter(rule => !(isStagingRule(rule) && rule.headers.some(isCsp)));
 const shared = nextVercel.headers.filter(rule => rule.headers.some(isCsp));
 if (shared.length !== 2 || !shared.some(rule => sourceMatchesPath(rule.source, '/'))) throw Error('vercel.json no longer has the two reviewed Content-Security-Policy rules');
 for (const rule of shared) {
  const own = {source: rule.source, has: [onStaging], headers: rule.headers.filter(isCsp).map(header => ({...header, value: header.value.replaceAll(production.firebaseAuthDomain, authDomain)}))};
  rule.missing = [onStaging];
  nextVercel.headers.push(own);
 }
 return {contract: nextContract, vercel: nextVercel};
}

// Check the result in a scratch copy, so a refused result never reaches the tree.
export function checkConfiguration({root = rootDefault, contract, vercel}) {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-staging-config-'));
 try {
  mkdirSync(join(dir, 'config'), {recursive: true});
  for (const file of ['render.yaml', 'package.json', '.env.example', '.github/workflows/web-checks.yml']) cpSync(join(root, file), join(dir, file));
  writeFileSync(join(dir, CONTRACT_PATH), JSON.stringify(contract));
  writeFileSync(join(dir, 'vercel.json'), JSON.stringify(vercel));
  return validateRepository({root: dir});
 } finally {
  rmSync(dir, {recursive: true, force: true});
 }
}

export function main(argv = process.argv.slice(2), root = rootDefault) {
 const [projectId, ...flags] = argv;
 const files = {contract: join(root, CONTRACT_PATH), vercel: join(root, 'vercel.json')};
 let next;
 try {
  next = configureStaging({contract: JSON.parse(readFileSync(files.contract, 'utf8')), vercel: JSON.parse(readFileSync(files.vercel, 'utf8')), projectId});
 } catch (error) {
  console.error(`Refused: ${error.message}.`);
  return 1;
 }
 const verdict = checkConfiguration({root, ...next});
 for (const failure of verdict.failures) console.error(`FAIL ${failure}`);
 if (verdict.failures.length) return 1;
 console.log(`PASS ${verdict.checks.length} checks with staging on ${next.contract.environments.staging.firebaseProjectId}.`);
 if (!flags.includes('--write')) { console.log('Nothing written. Add --write to change config/auth-environments.json and vercel.json.'); return 0; }
 writeFileSync(files.contract, JSON.stringify(next.contract, null, 2) + '\n');
 writeFileSync(files.vercel, JSON.stringify(next.vercel, null, 2) + '\n');
 console.log('Written: config/auth-environments.json and vercel.json.');
 return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
