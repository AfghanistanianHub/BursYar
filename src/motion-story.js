import { animate, frame, inView } from 'motion';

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
    try { entry.animation.cancel(); } catch { /* optional enhancement */ } finally { restore(item, entry.original); entry.cleanup?.(); }
  };
  const cancel = () => { for (const item of running.keys()) stop(item); };
  const play = (item, frames, options, cleanup) => {
    if (!item || blocked() || !item.isConnected) { cleanup?.(); return; }
    stop(item);
    const original = Object.keys(frames).map(property => [
      property, item.style.getPropertyValue(property), item.style.getPropertyPriority(property)
    ]);
    let animation;
    try {
      animation = animate(item, frames, options);
    } catch {
      restore(item, original);
      cleanup?.();
      return;
    }
    const entry = {animation, original, cleanup};
    running.set(item, entry);
    const finish = () => {
      if (running.get(item) !== entry) return;
      running.delete(item);
      restore(item, original);
      cleanup?.();
    };
    // Motion writes the final keyframes during its render phase.
    const restoreAfterRender = () => frame.postRender(finish);
    animation.finished.then(restoreAfterRender, restoreAfterRender);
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
  let sourceRect;
  // Capture before the normal click handler renders and focuses the new panel.
  const captureSource = event => {
    const source = event.target.closest?.('#sample-results .detail-button');
    if (!source) return;
    const card = source.closest('.scholarship');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    sourceRect = {rect, card, scrollX:window.scrollX, scrollY:window.scrollY};
  };
  root.addEventListener('click',captureSource,true);
  // Animate an inert outline rather than duplicating or scaling readable text.
  // The real panel and keyboard focus are available throughout the transition.
  let morphLayer, morphStarted=0;
  const removeMorph = () => {
    if (morphLayer) stop(morphLayer);
    morphLayer?.remove();
    morphLayer = undefined;
  };
  // The focus scroll that follows a detail click is part of opening the panel.
  // Cancel only a later reader scroll or a resize, so the outline is never left
  // floating over content that has moved underneath it.
  const cancelMorphOnScroll = () => {
    if (morphLayer && performance.now()-morphStarted>140) removeMorph();
  };
  const cancelMorphOnResize = () => removeMorph();
  window.addEventListener('scroll', cancelMorphOnScroll, {passive:true});
  window.addEventListener('resize', cancelMorphOnResize);
  const morph = (from,to) => {
    if (blocked() || !from.width || !from.height || !to.width || !to.height) return;
    removeMorph();
    morphStarted=performance.now();
    const layer = document.createElement('span');
    morphLayer=layer;
    layer.setAttribute('aria-hidden','true');
    layer.className='by-detail-morph';
    layer.style.cssText='position:fixed;pointer-events:none;z-index:40;box-sizing:border-box;border:1px solid rgba(30,58,95,.35);border-radius:5px;transform-origin:top left;';
    Object.assign(layer.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
    document.body.append(layer);
    play(layer,{opacity:[0.65,0],transform:[`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`,'translate(0px,0px) scale(1,1)']},{duration:0.38,ease:[0.22,1,0.36,1]},()=>{
      layer.remove();
      if(morphLayer===layer)morphLayer=undefined;
    });
  };
  const detailObserver = detail && 'MutationObserver' in window ? new MutationObserver(() => {
    const panel = detail.querySelector('.detail');
    if (panel === currentPanel) return;
    if (currentPanel) stop(currentPanel);
    removeMorph();
    currentPanel = panel;
    const source = sourceRect;
    sourceRect = undefined;
    if (!panel || blocked()) return;
    const end = panel.getBoundingClientRect();
    const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
    if (source && end.width > 0 && end.height > 0) {
      // Use the rect captured at click time. On compact layouts focus scrolls
      // the panel into view, so the card's live rect is already offscreen; the
      // captured rect preserves the geometric link the reader just saw.
      morph(source.rect,end);
      const dx = source.rect.left + source.scrollX - window.scrollX - end.left;
      const dy = source.rect.top + source.scrollY - window.scrollY - end.top;
      // Use only a bounded geometric cue; avoid moving readable text across
      // the entire viewport when the selected card is far above the panel.
      if (Math.abs(dx)<end.width && Math.abs(dy)<innerHeight) {
        const x=clamp(dx,-12,12), y=clamp(dy,-18,18);
        play(panel,{opacity:[0.94,1],transform:[`translate(${x}px,${y}px) scale(.985)`,'translate(0px,0px) scale(1)']},
          {duration:0.38,ease:[0.22,1,0.36,1]});
        return;
      }
    }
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
      ['.pathfinder-timeline','.pathfinder-index',0.9,0,0.36],
      // Section progression: each operational group arrives in reading order.
      // Movement only (opacity stays 1), so text never passes through a lower
      // contrast while it settles, nothing is hidden from a fast scroller, and
      // only transforms change, so no layout shift is added.
      ['.guided-entry','.guided-option',1,6,0.4],
      ['.bx-desk-stack','.bx-desk-sheet',1,10,0.5],
      ['.pf-outcomes','.pf-outcome',1,8,0.44],
      ['.bx-cta-inner','.bx-cta-art',1,8,0.5],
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
    root.removeEventListener('click',captureSource,true);
    window.removeEventListener('scroll',cancelMorphOnScroll);
    window.removeEventListener('resize',cancelMorphOnResize);
    sourceRect=undefined;
    removeMorph();
    workspaceObserver?.disconnect();
    stops.forEach(unsubscribe => unsubscribe());
    cancel();
    backgrounds.forEach(layer => layer.remove());
    reduced.removeEventListener('change',onPreference);
    document.removeEventListener('visibilitychange',onPreference);
    button?.removeEventListener('click',onPreference);
  };
}
