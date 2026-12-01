import { animate, inView } from 'motion';

// Motion Primitives' in-view pattern, adapted to the existing DOM architecture.
// Only decorative elements are animated; existing content remains accessible.
export function mountMotionStory(root, isPaused) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stops = [];
  const running = new Set();
  let disposed = false;
  const cancel = () => {
    for (const animation of running) animation.stop();
    running.clear();
  };
  const onPreference = () => { if (reduced.matches || isPaused()) cancel(); };
  reduced.addEventListener('change', onPreference);
  document.addEventListener('visibilitychange', cancel);
  const button = root.querySelector('.by-motion');
  button?.addEventListener('click', onPreference);
  if (!reduced.matches && !isPaused() && 'IntersectionObserver' in window) {
    for (const scene of root.querySelectorAll('.by-story-visual, .by-discovery-art')) {
      const items = Array.from(scene.querySelectorAll('.by-story-outcome, .by-discovery-marker-copy'));
      stops.push(inView(scene, () => {
        if (disposed || reduced.matches || isPaused() || document.hidden) return;
        items.forEach((item, index) => {
          // Opacity only: no conflicts with CSS scroll transforms or RTL geometry.
          const animation = animate(item, {opacity: [0.45, 1]}, {
            duration: 0.55, delay: index * 0.12, ease: 'easeOut'
          });
          running.add(animation);
          animation.finished?.then(() => running.delete(animation), () => running.delete(animation));
        });
      }, {amount: 0.35}));
    }
  }
  return () => {
    disposed = true;
    stops.forEach(stop => stop());
    cancel();
    reduced.removeEventListener('change', onPreference);
    document.removeEventListener('visibilitychange', cancel);
    button?.removeEventListener('click', onPreference);
  };
}
