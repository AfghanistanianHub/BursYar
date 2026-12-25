// Firebase Storage rules verification for Research Studio media isolation.
// Runs only against the local disposable emulators (project demo-bursyar).
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
} from 'firebase/auth'
import {
  getStorage,
  connectStorageEmulator,
  ref,
  getBytes,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage'
import { randomUUID } from 'node:crypto'

const projectId = 'demo-bursyar'
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1:9199')
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')

let checks = 0
async function verifyDenied(label) {
  const app = initializeApp(
    {
      projectId,
      apiKey: 'demo',
      storageBucket: projectId + '.appspot.com',
    },
    'bursyar-storage-rules-' + randomUUID(),
  )
  try {
    const auth = getAuth(app)
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    const storage = getStorage(app)
    connectStorageEmulator(storage, '127.0.0.1', 9199)
    const target = ref(storage, 'research_drafts/private/evidence.txt')
    const attempts = [
      () => getBytes(target),
      () => getDownloadURL(target),
      () => uploadBytes(ref(storage, 'research_drafts/new/upload.txt'), 'private'),
      () => uploadBytes(ref(storage, 'student_documents/alice.pdf'), 'private'),
      () => deleteObject(target),
    ]
    if (label === 'authenticated') {
      const email = 'test-storage-' + randomUUID() + '@example.invalid'
      await createUserWithEmailAndPassword(auth, email, 'Aa1!' + randomUUID())
      assert.ok(auth.currentUser)
      assert.ok(await auth.currentUser.getIdToken())
    }
    for (const attempt of attempts) {
      let error
      try {
        await attempt()
      } catch (caught) {
        error = caught
      }
      assert.ok(error, `${label}: storage operation unexpectedly succeeded`)
      assert.equal(
        error.code,
        'storage/unauthorized',
        `${label}: expected rules denial, got ${error.code}: ${error.message}`,
      )
      checks++
    }
  } finally {
    await deleteApp(app)
  }
}

try {
  await verifyDenied('anonymous')
  await verifyDenied('authenticated')
  console.log(
    JSON.stringify({
      mode: 'LOCAL_STORAGE_EMULATOR',
      contexts: ['anonymous', 'authenticated'],
      checks,
      passed: true,
      liveFirebaseVerified: false,
    }),
  )
} catch (error) {
  console.error('STORAGE_RULES_FAILED', error)
  process.exitCode = 1
}
