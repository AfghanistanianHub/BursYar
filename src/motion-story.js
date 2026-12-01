import { animate, inView } from 'motion';

// DOM-native adaptation of Motion Primitives' InView pattern.
// Existing scroll transforms and semantic content remain untouched.
export function mountMotionStory(root, isPaused) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stops = [];
  const backgrounds = [];
  const running = new Map();
  let disposed = false;
  const cancel = () => {
    for (const [item, animation] of running) {
      animation.cancel();
      if (item.classList.contains('by-motion-background')) item.style.opacity = '0';
      else item.style.removeProperty('opacity');
      item.style.removeProperty('transform');
    }
    running.clear();
  };
  const blocked = () => disposed || reduced.matches || isPaused() || document.hidden;
  const onPreference = () => { if (blocked()) cancel(); };
  reduced.addEventListener('change', onPreference);
  document.addEventListener('visibilitychange', onPreference);
  const button = root.querySelector('.by-motion');
  button?.addEventListener('click', onPreference);
  // Progressive detail reveal: the panel is already rendered and focused by
  // the application. Never delay content, focus, or close actions for motion.
  const detail = root.querySelector('#detail');
  let currentPanel;
  const detailObserver = detail && 'MutationObserver' in window ? new MutationObserver(() => {
    const panel = detail.querySelector('.detail');
    if (panel === currentPanel) return;
    if (currentPanel && running.has(currentPanel)) {
      running.get(currentPanel).cancel();
      running.delete(currentPanel);
      currentPanel.style.removeProperty('opacity');
      currentPanel.style.removeProperty('transform');
    }
    currentPanel = panel;
    if (!panel || blocked()) return;
    const animation = animate(panel, {
      opacity: [0.92, 1],
      transform: ['translateY(6px)', 'translateY(0px)']
    }, {duration: 0.32, ease: [0.22, 1, 0.36, 1]});
    running.set(panel, animation);
    const finish = () => {
      if (running.get(panel) !== animation) return;
      running.delete(panel);
      panel.style.removeProperty('opacity');
      panel.style.removeProperty('transform');
    };
    Promise.resolve(animation).then(finish, finish);
  }) : null;
  detailObserver?.observe(detail, {childList: true});
  // The guided analysis demo replaces its shell when the selected requirement
  // changes. Animate only the matching reason, never the verdict or its input.
  const workspace = root.querySelector('#analysis-workspace');
  let previousFlow;
  const workspaceObserver = workspace && 'MutationObserver' in window ? new MutationObserver(() => {
    const flow = workspace.querySelector('.aw-flow');
    if (!flow || flow === previousFlow) return;
    const initial = !previousFlow;
    previousFlow = flow;
    for (const [item, animation] of running) {
      if (!item.isConnected) {
        running.delete(item);
        animation.cancel();
      }
    }
    if (initial || blocked() || !workspace.getClientRects().length) return;
    const reason = Array.from(flow.querySelectorAll('.aw-reason')).find(item => item.dataset.req === flow.dataset.selected);
    const target = reason?.querySelector('.aw-reason-text');
    if (!target) return;
    const animation = animate(target, {
      opacity: [0.94, 1],
      transform: ['translateY(4px)', 'translateY(0px)']
    }, {duration: 0.28, ease: [0.22, 1, 0.36, 1]});
    running.set(target, animation);
    const finish = () => {
      if (running.get(target) !== animation) return;
      running.delete(target);
      target.style.removeProperty('opacity');
      target.style.removeProperty('transform');
    };
    Promise.resolve(animation).then(finish, finish);
  }) : null;
  previousFlow = workspace?.querySelector('.aw-flow');
  workspaceObserver?.observe(workspace, {childList: true});
  if ('IntersectionObserver' in window) {
    // A quiet, finite background emphasis on the discovery illustration.
    // The decorative layer is separate from layout, text and SVG transforms.
    for (const scene of root.querySelectorAll('.by-discovery-art')) {
      const layer = document.createElement('span');
      layer.className = 'by-motion-background';
      layer.setAttribute('aria-hidden', 'true');
      layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;border-radius:inherit;z-index:0;opacity:0;background:radial-gradient(ellipse at center,rgba(30,58,95,.07),transparent 72%)';
      scene.prepend(layer);
      backgrounds.push(layer);
      stops.push(inView(scene, () => {
        if (blocked()) return () => {};
        const animation = animate(layer, {opacity: [0, 1, 0]}, {
          duration: 1.2, ease: 'easeInOut'
        });
        running.set(layer, animation);
        const finish = () => {
          if (running.get(layer) !== animation) return;
          running.delete(layer);
          layer.style.opacity = '0';
        };
        Promise.resolve(animation).then(finish, finish);
        return () => {
          if (running.get(layer) !== animation) return;
          running.delete(layer);
          animation.cancel();
          layer.style.opacity = '0';
        };
      }, {amount: 0.3}));
    }
    const groups = [
      ['.by-story-visual', '.by-story-outcome'],
      ['.by-discovery-art', '.by-discovery-marker-copy'],
      ['.editorial-opportunity', '.editorial-opportunity-num'],
      ['.pathfinder-timeline > li', '.pathfinder-index'],
      ['.by-story-scene-copy', 'h2'],
      ['.by-discovery-heading', 'h2'],
      ['.editorial-selected-heading', 'h2'],
      ['.pathfinder-intro', 'h2']
    ];
    for (const [sceneSelector, itemSelector] of groups) {
      for (const scene of root.querySelectorAll(sceneSelector)) {
      const items = Array.from(scene.querySelectorAll(itemSelector));
      if (!items.length) continue;
      const decorative = scene.matches('.by-story-visual, .by-discovery-art');
      // Whole-heading text reveal preserves Arabic shaping, bidi and screen-reader text.
      const heading = itemSelector === 'h2';
      const fromOpacity = decorative ? 0.8 : heading ? 0.96 : 0.9;
      stops.push(inView(scene, () => {
        if (blocked()) return () => {};
        items.forEach((item, index) => {
          running.get(item)?.cancel();
          const keyframes = decorative || heading ? {opacity: [fromOpacity, 1], transform: [heading ? 'translateY(5px)' : 'translateY(8px)', 'translateY(0px)']} : {opacity: [fromOpacity, 1]};
          const animation = animate(item, keyframes, {
            duration: decorative ? 0.58 : heading ? 0.42 : 0.36, delay: index * 0.11, ease: [0.22, 1, 0.36, 1]
          });
          running.set(item, animation);
          const finish = () => {
            if (running.get(item) !== animation) return;
            running.delete(item);
            item.style.removeProperty('opacity');
      item.style.removeProperty('transform');
          };
          Promise.resolve(animation).then(finish, finish);
        });
        return () => {
          for (const item of items) {
            const animation = running.get(item);
            if (!animation) continue;
            running.delete(item);
            animation.cancel();
            item.style.removeProperty('opacity');
      item.style.removeProperty('transform');
          }
        };
      }, {amount: 0.25}));
      }
    }
  }
  return () => {
    disposed = true;
    detailObserver?.disconnect();
    workspaceObserver?.disconnect();
    stops.forEach(stop => stop());
    cancel();
    backgrounds.forEach(layer => layer.remove());
    reduced.removeEventListener('change', onPreference);
    document.removeEventListener('visibilitychange', onPreference);
    button?.removeEventListener('click', onPreference);
  };
}
