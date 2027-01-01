import {readFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {tmpdir} from 'node:os';

// Preserve the pre-isolation state for testing the fail-closed transition.
export const pendingContract = () => JSON.parse(readFileSync(new URL('./mission57-pending-contract.json', import.meta.url), 'utf8'));
export const pendingVercel = () => JSON.parse(readFileSync(new URL('./mission57-pending-vercel.json', import.meta.url), 'utf8'));
export function withPendingRoot(root, fn) {
 const dir = mkdtempSync(join(tmpdir(), 'bursyar-pending-auth-'));
 try {
  for (const file of ['render.yaml', 'package.json', '.env.example', '.github/workflows/web-checks.yml']) {
   mkdirSync(dirname(join(dir, file)), {recursive: true});
   copyFileSync(join(root, file), join(dir, file));
  }
  mkdirSync(join(dir, 'config'), {recursive: true});
  copyFileSync(new URL('./mission57-pending-contract.json', import.meta.url), join(dir, 'config/auth-environments.json'));
  copyFileSync(new URL('./mission57-pending-vercel.json', import.meta.url), join(dir, 'vercel.json'));
  return fn(dir);
 } finally { rmSync(dir, {recursive: true, force: true}); }
}
