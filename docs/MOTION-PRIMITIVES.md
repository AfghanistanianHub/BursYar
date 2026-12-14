# Motion Primitives integration

This repository uses two deliberately separate motion layers.

## Upstream component

- Source: `components/motion-primitives/in-view.tsx`
- Upstream: <https://github.com/ibelick/motion-primitives/blob/main/components/core/in-view.tsx>
- Upstream blob: `dd8911453cac4457672b5b9781eee2e8843dcd1f`
- Licence: MIT, copyright (c) 2024 ibelick. The full MIT notice is retained in
  the vendored file.
- Use: `src/pathfinder-map.js` wraps the optional React Flow step map in
  `InView` for a one-time opacity reveal. The map is a small React island, not
  a React application. Reduced-motion users receive the map without `InView`,
  so no opacity animation is requested.

## DOM-native adaptation

- Source: `src/motion-story.js`
- Use: the vanilla homepage storytelling uses `animate`, `frame` and `inView`
  from the `motion` package directly. It is a faithful DOM-native adaptation of
  the same in-view pattern, not the upstream React component.
- The adaptation is progressive enhancement. Content, focus, eligibility and
  navigation remain available when the optional module is not loaded, when
  animation is unsupported, or when the reader prefers reduced motion.

The two layers are kept distinct so a reviewer can tell which code is upstream
and which is BursYar's adaptation. Both are covered by browser verification:
`verification/pathfinder-map-browser.mjs` proves the upstream `InView` actually
animates (and is bypassed under reduced motion), while
`verification/motion-story-smoke.mjs` proves the DOM-native adaptation executes
and cleans up.
