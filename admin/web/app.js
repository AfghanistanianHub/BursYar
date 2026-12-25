import { stagingProject } from '../runtime.js'
import './style.css'
import { initializeApp } from 'firebase/app'
import {
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  getMultiFactorResolver,
  TotpMultiFactorGenerator,
  signOut,
} from 'firebase/auth'
import { mount } from './ui.js'

const env = {
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
}
const projectId = env.VITE_FIREBASE_PROJECT_ID
const auth =
  (projectId === 'demo-bursyar' ||
    (stagingProject && projectId === stagingProject)) &&
  env.VITE_FIREBASE_API_KEY
    ? initializeAuth(
        initializeApp({ projectId, apiKey: env.VITE_FIREBASE_API_KEY }),
        { persistence: inMemoryPersistence },
      )
    : null
async function login(email, password) {
  if (!auth) throw Error('Firebase unavailable')
  try {
    await signInWithEmailAndPassword(auth, email, password)
  } catch (e) {
    if (e.code !== 'auth/multi-factor-auth-required') throw e
    const resolver = getMultiFactorResolver(auth, e)
    const factor = resolver.hints.find((h) => h.factorId === 'totp')
    if (!factor) throw Error('TOTP factor required')
    await resolver.resolveSignIn(
      TotpMultiFactorGenerator.assertionForSignIn(factor.uid, prompt('TOTP')),
    )
  }
}
mount(
  login,
  () => auth.currentUser.getIdToken(),
  () => signOut(auth),
)
