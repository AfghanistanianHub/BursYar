// Creates, disables or deletes the made-up student accounts for phone testing.
//   node ops/staging/accounts.mjs create 4 /private/folder/accounts.csv
//   node ops/staging/accounts.mjs disable
//   node ops/staging/accounts.mjs delete
// Run by the owner, signed in to the staging project only (for example in
// Google Cloud Shell). Passwords go to the named file and are never printed.
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectId = process.env.FIREBASE_PROJECT_ID ?? '';
if (!/^bursyar-phone-staging(-[a-z0-9]{1,12})?$/.test(projectId)) throw Error('FIREBASE_PROJECT_ID must be the bursyar-phone-staging project');
const [action, count, file] = process.argv.slice(2);
const auth = getAuth(initializeApp({projectId, ...(process.env.FIREBASE_AUTH_EMULATOR_HOST ? {} : {credential: applicationDefault()})}));
const address = number => `phone-tester-${String(number).padStart(2, '0')}@bursyar.test`;
const ours = async () => (await auth.listUsers(1000)).users.filter(user => /^phone-tester-\d\d@bursyar\.test$/.test(user.email ?? ''));

if (action === 'create') {
 const total = Number(count);
 if (!Number.isInteger(total) || total < 1 || total > 20) throw Error('Create between 1 and 20 accounts');
 const root = fileURLToPath(new URL('../../', import.meta.url));
 if (!file || !relative(root, resolve(file)).startsWith('..')) throw Error('Name a file outside the repository for the passwords');
 writeFileSync(file, 'email,password\n', {flag: 'wx', mode: 0o600});
 for (let number = 1; number <= total; number++) {
  const email = address(number), password = randomBytes(12).toString('base64url');
  const {uid} = await auth.createUser({email, password, emailVerified: true, displayName: `Phone tester ${number}`});
  // The only claim: entry to the closed pilot as a student. No studio, admin
  // or research role is ever set here.
  await auth.setCustomUserClaims(uid, {bursyarDemo: true});
  writeFileSync(file, `${email},${password}\n`, {flag: 'a'});
 }
 console.log(`${total} student accounts created. Passwords are in the file you named.`);
} else if (action === 'disable') {
 const users = await ours();
 for (const {uid} of users) { await auth.updateUser(uid, {disabled: true}); await auth.revokeRefreshTokens(uid); }
 console.log(`${users.length} accounts disabled.`);
} else if (action === 'delete') {
 const users = await ours();
 if (users.length) await auth.deleteUsers(users.map(user => user.uid));
 console.log(`${users.length} accounts deleted.`);
} else throw Error('Use create, disable or delete');
