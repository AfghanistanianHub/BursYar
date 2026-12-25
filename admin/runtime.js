// Intentionally empty until the owner reviews the dedicated staging project.
export const stagingProject = null
export function checkRuntime(env) {
  if (
    env.NODE_ENV === 'production' ||
    env.VERCEL ||
    env.RENDER ||
    env.FIREBASE_AUTH_EMULATOR_HOST
  )
    throw Error('Studio hosting disabled')
  if (
    env.FIREBASE_PROJECT_ID !== 'demo-bursyar' &&
    !(
      stagingProject &&
      env.FIREBASE_PROJECT_ID === stagingProject &&
      env.STUDIO_MODE === 'staging'
    )
  )
    throw Error('Project not approved')
}
