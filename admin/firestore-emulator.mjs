// Firestore rules verification for Research Studio isolation.
// Runs only against the local disposable emulator (project demo-bursyar).
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing'
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore'

const projectId = 'demo-bursyar'
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8088')
const env = await initializeTestEnvironment({
  projectId,
  firestore: {
    host: '127.0.0.1',
    port: 8088,
    rules: readFileSync('firestore.rules', 'utf8'),
  },
})
const privateDocs = [
  'users/alice',
  'profiles/alice',
  'documents/alice',
  'student_documents/alice',
  'assessments/alice',
  'eligibility/alice',
  'research_drafts/r1',
  'research_draft_versions/r1',
  'research_sources/s1',
  'research_events/e1',
  'research_messages/m1',
  'research_tasks/t1',
  'research_notes/n1',
  'research_links/l1',
  'scholarship_drafts/private',
  'roles/alice',
  'audit/a1',
  'review_logs/l1',
  'quota/alice',
  'services/policy',
  'daily/2026-01-01',
]
let checks = 0
try {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'scholarships/public'), {
      status: 'published',
      title: 'Reviewed test scholarship',
    })
    await setDoc(doc(db, 'scholarships/draft'), {
      status: 'draft',
      title: 'Private draft',
    })
    for (const path of privateDocs)
      await setDoc(doc(db, path), {
        owner: 'alice',
        status: 'published',
        role: 'super',
        title: 'Synthetic private record',
        secret: 'private',
      })
  })
  const contexts = [
    ['anonymous', env.unauthenticatedContext()],
    ['student', env.authenticatedContext('student-1')],
    [
      'researcher',
      env.authenticatedContext('researcher-1', {
        studioRole: 'researcher',
      }),
    ],
    [
      'lead',
      env.authenticatedContext('lead-1', { studioRole: 'lead' }),
    ],
    [
      'owner',
      env.authenticatedContext('owner-1', { studioRole: 'super' }),
    ],
    [
      'forged-claims',
      env.authenticatedContext('attacker-1', {
        studioRole: 'super',
        admin: true,
        role: 'owner',
      }),
    ],
  ]
  for (const [name, context] of contexts) {
    const db = context.firestore()
    // The public catalog stays readable only for published rows.
    await assertSucceeds(getDoc(doc(db, 'scholarships/public')))
    await assertSucceeds(
      getDocs(
        query(collection(db, 'scholarships'), where('status', '==', 'published')),
      ),
    )
    checks += 2
    const denied = [
      () => getDoc(doc(db, 'scholarships/draft')),
      () => getDocs(collection(db, 'scholarships')),
      () => setDoc(doc(db, 'scholarships/new'), { status: 'published' }),
      () => updateDoc(doc(db, 'scholarships/public'), { status: 'draft' }),
      () => deleteDoc(doc(db, 'scholarships/public')),
      () => setDoc(doc(db, 'research_drafts/new'), { owner: 'attacker' }),
      () => updateDoc(doc(db, 'research_drafts/r1'), { status: 'approved' }),
      () => deleteDoc(doc(db, 'research_drafts/r1')),
      () => setDoc(doc(db, 'research_draft_versions/r2'), { data: '{}' }),
      () => setDoc(doc(db, 'research_events/fake'), { action: 'approve' }),
      () => updateDoc(doc(db, 'research_events/e1'), { action: 'publish' }),
      () => deleteDoc(doc(db, 'research_events/e1')),
      () => setDoc(doc(db, 'audit/fake'), { action: 'publish' }),
      () => setDoc(doc(db, 'roles/attacker'), { studioRole: 'super' }),
      () => updateDoc(doc(db, 'users/alice'), { role: 'super' }),
      () => updateDoc(doc(db, 'documents/alice'), { secret: 'changed' }),
      () => deleteDoc(doc(db, 'documents/alice')),
      () => getDocs(collection(db, 'research_drafts')),
      () => getDocs(collection(db, 'documents')),
      ...privateDocs.map((path) => () => getDoc(doc(db, path))),
    ]
    for (const call of denied) {
      await assertFails(call())
      checks++
    }
    console.log(name, 'firestore rules checks passed')
  }
  console.log(
    JSON.stringify({
      mode: 'LOCAL_FIRESTORE_EMULATOR',
      checks,
      passed: true,
      liveFirebaseVerified: false,
    }),
  )
} finally {
  await env.cleanup()
}
