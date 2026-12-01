import { animate, inView } from 'motion';

// DOM-native adaptation of Motion Primitives. Motion is progressive enhancement:
// no content, focus, eligibility decision or navigation depends on animation.
export function mountMotionStory(root, isPaused) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stops = [];
  const backgrounds = [];
  const running = new Map();
  let disposed = false;
  const blocked = () => disposed || reduced.matches || isPaused() || document.hidden;
  const restore = (item, original) => {
    for (const [property, value, priority] of original) {
      if (value) item.style.setProperty(property, value, priority);
      else item.style.removeProperty(property);
    }
  };
  const stop = item => {
    const entry = running.get(item);
    if (!entry) return;
    running.delete(item);
    try { entry.animation.cancel(); } finally { restore(item, entry.original); }
  };
  const cancel = () => { for (const item of running.keys()) stop(item); };
  const play = (item, frames, options) => {
    if (!item || blocked() || !item.isConnected) return;
    stop(item);
    const original = Object.keys(frames).map(property => [
      property, item.style.getPropertyValue(property), item.style.getPropertyPriority(property)
    ]);
    let animation;
    try {
      animation = animate(item, frames, options);
    } catch {
      restore(item, original);
      return;
    }
    const entry = {animation, original};
    running.set(item, entry);
    const finish = () => {
      if (running.get(item) !== entry) return;
      running.delete(item);
      restore(item, original);
    };
    Promise.resolve(animation).then(finish, finish);
  };
  const reveal = (item, opacity, distance, duration, delay=0) => play(item,
    distance ? {opacity:[opacity,1], transform:[`translateY(${distance}px)`,'translateY(0px)']} : {opacity:[opacity,1]},
    {duration, delay, ease:[0.22,1,0.36,1]});
  const onPreference = () => { if (blocked()) cancel(); };
  reduced.addEventListener('change', onPreference);
  document.addEventListener('visibilitychange', onPreference);
  const button = root.querySelector('.by-motion');
  button?.addEventListener('click', onPreference);

  const detail = root.querySelector('#detail');
  let currentPanel = detail?.querySelector('.detail');
  const detailObserver = detail && 'MutationObserver' in window ? new MutationObserver(() => {
    const panel = detail.querySelector('.detail');
    if (panel === currentPanel) return;
    if (currentPanel) stop(currentPanel);
    currentPanel = panel;
    reveal(panel,0.92,6,0.32);
  }) : null;
  detailObserver?.observe(detail,{childList:true});

  const workspace = root.querySelector('#analysis-workspace');
  let previousFlow = workspace?.querySelector('.aw-flow');
  const workspaceObserver = workspace && 'MutationObserver' in window ? new MutationObserver(() => {
    const flow = workspace.querySelector('.aw-flow');
    if (flow === previousFlow) return;
    const initial = !previousFlow;
    previousFlow = flow;
    for (const item of running.keys()) if (!item.isConnected) stop(item);
    if (!flow || initial || blocked() || !workspace.getClientRects().length) return;
    const reason = Array.from(flow.querySelectorAll('.aw-reason')).find(item => item.dataset.req === flow.dataset.selected);
    reveal(reason?.querySelector('.aw-reason-text'),0.94,4,0.28);
  }) : null;
  workspaceObserver?.observe(workspace,{childList:true});

  if ('IntersectionObserver' in window) {
    for (const scene of root.querySelectorAll('.by-discovery-art')) {
      const layer = document.createElement('span');
      layer.className = 'by-motion-background';
      layer.setAttribute('aria-hidden','true');
      layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;border-radius:inherit;z-index:0;opacity:0;background:radial-gradient(ellipse at center,rgba(30,58,95,.07),transparent 72%)';
      scene.prepend(layer);
      backgrounds.push(layer);
      stops.push(inView(scene,() => {
        play(layer,{opacity:[0,1,0]},{duration:1.2,ease:'easeInOut'});
        return () => stop(layer);
      },{amount:0.3}));
    }
    const groups = [
      ['.by-story-visual','.by-story-outcome',0.8,8,0.58],
      ['.by-discovery-art','.by-discovery-marker-copy',0.8,8,0.58],
      ['.editorial-opportunity','.editorial-opportunity-num',0.9,0,0.36],
      ['.pathfinder-timeline > li','.pathfinder-index',0.9,0,0.36],
      ['.by-story-scene-copy','h2',0.96,5,0.42],
      ['.by-discovery-heading','h2',0.96,5,0.42],
      ['.editorial-selected-heading','h2',0.96,5,0.42],
      ['.pathfinder-intro','h2',0.96,5,0.42]
    ];
    for (const [selector,target,opacity,distance,duration] of groups) {
      for (const scene of root.querySelectorAll(selector)) {
        const items = Array.from(scene.querySelectorAll(target));
        if (!items.length) continue;
        stops.push(inView(scene,() => {
          items.forEach((item,index) => reveal(item,opacity,distance,duration,index*0.11));
          return () => items.forEach(stop);
        },{amount:0.25}));
      }
    }
  }
  return () => {
    if (disposed) return;
    disposed = true;
    detailObserver?.disconnect();
    workspaceObserver?.disconnect();
    stops.forEach(unsubscribe => unsubscribe());
    cancel();
    backgrounds.forEach(layer => layer.remove());
    reduced.removeEventListener('change',onPreference);
    document.removeEventListener('visibilitychange',onPreference);
    button?.removeEventListener('click',onPreference);
  };
}
