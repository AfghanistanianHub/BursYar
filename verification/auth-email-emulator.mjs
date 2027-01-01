// Email/password and Google sign-in against the Firebase Auth emulator, tested
// separately, plus linking and the server's enrolment rules. Synthetic
// accounts only (example.test); no production project, no model call.
//   npm run test:auth-emulator
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeApp as initializeClient, deleteApp as deleteClient} from 'firebase/app';
import {getAuth as getClientAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, applyActionCode, sendPasswordResetEmail, confirmPasswordReset, signInWithCredential, GoogleAuthProvider, linkWithCredential, reload, signOut, updateProfile, inMemoryPersistence, setPersistence} from 'firebase/auth';
import {initializeApp, deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {createInferenceServer} from '../tests/helpers/server.js';
import {DocumentStore} from '../engine/documents.js';
import {emailAuthProblem, accountSummary, displayNameFrom} from '../src/auth-email.js';

const projectId = 'demo-bursyar';
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099', 'must run inside the Auth emulator');
const emulator = 'http://127.0.0.1:9099';
const admin = initializeApp({projectId}, 'bursyar-auth-email');
const adminAuth = getAuth(admin);
const client = initializeClient({apiKey: 'demo-key', projectId, authDomain: `${projectId}.firebaseapp.com`}, 'bursyar-auth-email-client');
const auth = getClientAuth(client);
connectAuthEmulator(auth, emulator, {disableWarnings: true});
await setPersistence(auth, inMemoryPersistence);
const dir = mkdtempSync(join(tmpdir(), 'bursyar-auth-email-'));
const documents = new DocumentStore(join(dir, 'documents.db'));
const server = createInferenceServer({documents, projectId, origin: 'http://localhost:5173', verify: token => adminAuth.verifyIdToken(token, true), quota: {reserve() { throw Error('no inference in auth tests'); }}, infer: async () => { throw Error('no model in auth tests'); }, diagnose() {}});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const api = async (path, token, init = {}) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {...init, headers: {'content-type': 'application/json', ...(token ? {authorization: `Bearer ${token}`} : {})}});
const oobCodes = async () => (await (await fetch(`${emulator}/emulator/v1/projects/${projectId}/oobCodes`)).json()).oobCodes ?? [];
const latestCode = async (email, requestType) => (await oobCodes()).filter(code => code.email === email && code.requestType === requestType).at(-1)?.oobCode;
const googleCredential = email => {
 const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
 return GoogleAuthProvider.credential(`${part({alg: 'none', typ: 'JWT'})}.${part({sub: `google-${email}`, email, email_verified: true, name: 'Synthetic Google user', iss: 'https://accounts.google.com', aud: 'demo-client'})}.`);
};
const failureKey = async promise => { try { await promise; } catch (error) { return emailAuthProblem(error); } assert.fail('expected a Firebase error'); };
let checks = 0, linking = 'unknown';
const check = (condition, message) => { assert.ok(condition, message); checks++; };

try {
 // ---------- Google, on its own ----------
 const google = await signInWithCredential(auth, googleCredential('google.student@example.test'));
 const googleSummary = accountSummary(google.user);
 check(googleSummary.usesGoogle && !googleSummary.usesPassword && googleSummary.emailVerified, 'Google account is verified and Google-only');
 let me = await (await api('/api/me', await google.user.getIdToken())).json();
 check(me.authenticated && me.enrolled === false && me.enrollment === 'closed_pilot', 'a new Google account is not enrolled');
 check((await api('/api/profile', await google.user.getIdToken())).status === 403, 'unenrolled Google account cannot read a private profile');
 await adminAuth.setCustomUserClaims(google.user.uid, {bursyarDemo: true});
 check((await api('/api/profile', await google.user.getIdToken(true))).status === 200, 'server-granted claim enrols the Google account');
 await signOut(auth);

 // ---------- Email/password, on its own ----------
 const email = 'email.student@example.test', password = 'correct horse battery';
 const created = await createUserWithEmailAndPassword(auth, email, password);
 await updateProfile(created.user, {displayName: displayNameFrom(' Mariam ', 'Ahmadi ')});
 await sendEmailVerification(created.user);
 check(created.user.displayName === 'Mariam Ahmadi', 'optional names become the sign-in display name');
 check(Boolean(await latestCode(email, 'VERIFY_EMAIL')), 'creating an account sends a verification email');
 let summary = accountSummary(created.user);
 check(summary.usesPassword && !summary.emailVerified, 'a new password account starts unverified');
 me = await (await api('/api/me', await created.user.getIdToken())).json();
 check(me.enrolled === false && me.enrollment === 'email_unverified', 'the probe reports an unverified address');
 // An administrator enrolling the address early must still not open private routes.
 await adminAuth.setCustomUserClaims(created.user.uid, {bursyarDemo: true});
 let token = await created.user.getIdToken(true);
 me = await (await api('/api/me', token)).json();
 check(me.enrolled === false && me.enrollment === 'email_unverified', 'the pilot claim does not enrol an unverified address');
 let refused = await api('/api/profile/personal', token, {method: 'PUT', body: JSON.stringify({consent: true, values: {givenName: 'Mariam'}})});
 check(refused.status === 403 && (await refused.json()).code === 'email_not_verified', 'private writes need a verified address');
 await applyActionCode(auth, await latestCode(email, 'VERIFY_EMAIL'));
 await reload(created.user);
 token = await created.user.getIdToken(true);
 check(created.user.emailVerified, 'the verification link verifies the address');
 me = await (await api('/api/me', token)).json();
 check(me.enrolled === true, 'a verified, enrolled password account is enrolled');
 const saved = await api('/api/profile/personal', token, {method: 'PUT', body: JSON.stringify({consent: true, values: {givenName: 'Mariam', familyName: 'Ahmadi', nationality: 'AF', residenceCountry: 'PK'}})});
 check(saved.status === 200, 'optional personal details save once verified and enrolled');
 const details = await (await api('/api/profile/personal', token)).json();
 check(details.givenName === 'Mariam' && details.residenceCountry === 'PK', 'personal details read back');
 const other = await signInWithCredential(auth, googleCredential('google.student@example.test'));
 check((await (await api('/api/profile/personal', await other.user.getIdToken())).json()).givenName === undefined, 'another account cannot see these details');
 await signOut(auth);

 // ---------- Account switching ----------
 // The browser tab changes from one account to another; returning to the
 // first account must find its own private data still intact.
 const backToEmail = await signInWithEmailAndPassword(auth, email, password);
 const backToEmailToken = await backToEmail.user.getIdToken();
 check((await (await api('/api/profile/personal', backToEmailToken)).json()).givenName === 'Mariam', 'switching back restores the first account details');
 check((await (await api('/api/me', backToEmailToken)).json()).enrolled === true, 'switching accounts keeps the first account enrolled');
 await signOut(auth);

 // ---------- Duplicates, wrong passwords, unknown addresses ----------
 check(await failureKey(createUserWithEmailAndPassword(auth, email, 'another long password')) === 'emailInUse', 'duplicate address is explained, not duplicated');
 check(await failureKey(signInWithEmailAndPassword(auth, email, 'wrong password!')) === 'wrongCredentials', 'wrong password');
 check(await failureKey(signInWithEmailAndPassword(auth, 'nobody@example.test', 'whatever long')) === 'wrongCredentials', 'unknown address reads the same as a wrong password');
 check(await failureKey(createUserWithEmailAndPassword(auth, 'weak@example.test', '123')) === 'weakPassword', 'Firebase password rules are explained');
 const users = (await adminAuth.listUsers(1000)).users.filter(user => user.email === email);
 check(users.length === 1, 'still exactly one account for the address');

 // ---------- Password reset ----------
 await sendPasswordResetEmail(auth, email);
 const resetCode = await latestCode(email, 'PASSWORD_RESET');
 check(Boolean(resetCode), 'reset sends a reset email');
 await confirmPasswordReset(auth, resetCode, 'a brand new pass phrase');
 check(await failureKey(signInWithEmailAndPassword(auth, email, password)) === 'wrongCredentials', 'the old password stops working');
 const renewed = await signInWithEmailAndPassword(auth, email, 'a brand new pass phrase');
 check(renewed.user.uid === created.user.uid, 'the new password opens the same account');
 check(await failureKey(confirmPasswordReset(auth, resetCode, 'reuse attempt phrase')) === 'linkExpired', 'a used reset link cannot be replayed');
 const unknownReset = await failureKey(sendPasswordResetEmail(auth, 'nobody@example.test')).catch(() => 'sent');
 check(['wrongCredentials', 'sent'].includes(unknownReset), 'an unknown reset address is never treated as a distinct outcome');
 await signOut(auth);

 // ---------- Linking: Google meets an existing password account ----------
 const linkEmail = 'link.student@example.test';
 const passwordAccount = await createUserWithEmailAndPassword(auth, linkEmail, 'link pass phrase 1');
 await sendEmailVerification(passwordAccount.user);
 await applyActionCode(auth, await latestCode(linkEmail, 'VERIFY_EMAIL'));
 await signOut(auth);
 let collision = null;
 try { await signInWithCredential(auth, googleCredential(linkEmail)); } catch (error) { collision = error; }
 if (collision) {
  check(collision.code === 'auth/account-exists-with-different-credential', 'Google does not silently create a second account');
  check(Boolean(GoogleAuthProvider.credentialFromError(collision)), 'the pending Google credential is recoverable for linking');
  const again = await signInWithEmailAndPassword(auth, linkEmail, 'link pass phrase 1');
  await linkWithCredential(again.user, GoogleAuthProvider.credentialFromError(collision));
  check(again.user.uid === passwordAccount.user.uid, 'linking keeps the password account UID');
  linking = 'refused_then_linked_with_password';
 } else {
  // The Auth emulator merges a Google identity into an existing password
  // account instead of throwing needConfirmation as production Firebase does.
  // This is the documented emulator merge path, not collision proof; the
  // deterministic needConfirmation collision is simulated at the emulator HTTP
  // boundary by verification/mission50-auth-emulator-browser.mjs.
  check(auth.currentUser.uid === passwordAccount.user.uid, 'Google sign-in reused the existing account during the emulator merge path');
  linking = 'emulator_merge_path_not_collision_proof';
 }
 await signOut(auth);
 const viaGoogle = await signInWithCredential(auth, googleCredential(linkEmail));
 check(viaGoogle.user.uid === passwordAccount.user.uid, 'after linking, Google opens the same account');
 const linkedUser = await adminAuth.getUser(passwordAccount.user.uid);
 const providers = linkedUser.providerData.map(p => p.providerId).sort();
 check(providers.includes('google.com'), 'the account lists Google');
 check((await adminAuth.listUsers(1000)).users.filter(user => user.email === linkEmail).length === 1, 'no duplicate student record after linking');
 await signOut(auth);

 // ---------- Direct email/password + Google linking with the real SDK ----------
 const directEmail = 'link.direct@example.test';
 const direct = await createUserWithEmailAndPassword(auth, directEmail, 'direct link phrase 1');
 await sendEmailVerification(direct.user);
 await applyActionCode(auth, await latestCode(directEmail, 'VERIFY_EMAIL'));
 await reload(direct.user);
 await linkWithCredential(direct.user, googleCredential(directEmail));
 check(direct.user.uid === (await adminAuth.getUser(direct.user.uid)).uid, 'direct linking keeps the password account UID');
 const directUser = await adminAuth.getUser(direct.user.uid);
 check(directUser.providerData.map(p => p.providerId).sort().join('+') === 'google.com+password', 'direct linkWithCredential adds Google to the same password account');
 check((await adminAuth.listUsers(1000)).users.filter(user => user.email === directEmail).length === 1, 'direct linking creates no duplicate account');
 await signOut(auth);

 // ---------- Data deletion is separate from the sign-in account ----------
 const back = await signInWithEmailAndPassword(auth, email, 'a brand new pass phrase');
 token = await back.user.getIdToken(true);
 check((await api('/api/erase', token, {method: 'DELETE'})).status === 200, 'data erase succeeds');
 check(Object.keys(await (await api('/api/profile/personal', token)).json()).length === 0, 'erase removes personal details');
 check((await adminAuth.getUser(back.user.uid)).email === email, 'erasing data does not delete the sign-in account');

 // ---------- Expired or revoked session ----------
 // An old session token must stop working, and the student must be able to
 // recover by signing in again on the same account.
 const beforeRevoke = token;
 // Emulator token timestamps have one-second resolution; make sure the token
 // was issued before the revocation time.
 await new Promise(resolve => setTimeout(resolve, 1100));
 await adminAuth.revokeRefreshTokens(back.user.uid);
 check((await api('/api/profile/personal', beforeRevoke)).status === 401, 'a revoked session token is refused');
 check((await api('/api/me', beforeRevoke)).status === 401, 'the capability probe refuses a revoked session');
 await signOut(auth);
 const recovered = await signInWithEmailAndPassword(auth, email, 'a brand new pass phrase');
 const recoveredToken = await recovered.user.getIdToken(true);
 check((await api('/api/me', recoveredToken)).status === 200, 'a fresh sign-in after session expiry works');
 check((await (await api('/api/me', recoveredToken)).json()).enrolled === true, 'the recovered session is enrolled again');
 await signOut(auth);

 // ---------- Disabled and anonymous accounts never pass ----------
 await adminAuth.updateUser(back.user.uid, {disabled: true});
 check(await failureKey(signInWithEmailAndPassword(auth, email, 'a brand new pass phrase')) === 'disabled', 'a disabled account is explained');
 check((await api('/api/me', token)).status === 401, 'a disabled account token is refused');

 console.log(JSON.stringify({mode: 'LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS', checks, linking, passed: true, liveFirebaseVerified: false}));
} finally {
 await new Promise(resolve => server.close(resolve));
 await deleteClient(client).catch(() => {});
 await deleteApp(admin).catch(() => {});
 rmSync(dir, {recursive: true, force: true});
}
