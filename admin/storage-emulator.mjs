// Firebase Storage rules verification for Research Studio media isolation.
// Runs only against the local disposable emulator (project demo-bursyar).
import assert from 'node:assert/strict'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getStorage,
  connectStorageEmulator,
  ref,
  getBytes,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage'

const projectId = 'demo-bursyar'
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1:9199')
const app = initializeApp(
  {
    projectId,
    apiKey: 'demo',
    storageBucket: projectId + '.appspot.com',
  },
  'bursyar-storage-rules',
)
const storage = getStorage(app)
connectStorageEmulator(storage, '127.0.0.1', 9199)
let checks = 0
try {
  const target = ref(storage, 'research_drafts/private/evidence.txt')
  const attempts = [
    () => getBytes(target),
    () => getDownloadURL(target),
    () => uploadBytes(ref(storage, 'research_drafts/new/upload.txt'), 'private'),
    () => uploadBytes(ref(storage, 'student_documents/alice.pdf'), 'private'),
    () => deleteObject(target),
  ]
  for (const attempt of attempts) {
    await assert.rejects(attempt)
    checks++
  }
  console.log(
    JSON.stringify({
      mode: 'LOCAL_STORAGE_EMULATOR',
      checks,
      passed: true,
      liveFirebaseVerified: false,
    }),
  )
} finally {
  await deleteApp(app)
}
