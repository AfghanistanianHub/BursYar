// Which Firebase persistence matches the student's "Keep me signed in" choice.
// Kept apart from auth.js so it can be tested without mocking the SDK loader.
export function persistenceFor(sdk, keep) {
 return keep ? sdk.browserLocalPersistence : sdk.browserSessionPersistence;
}
