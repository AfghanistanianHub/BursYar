import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {ReactFlow} from '@xyflow/react';
import {useReducedMotion} from 'motion/react';
import {InView} from '../components/motion-primitives/in-view.tsx';
import '@xyflow/react/dist/style.css';
import './pathfinder-map.css';

function StepMap({nodes, edges, language}) {
  const reducedMotion = useReducedMotion();
  const flow = createElement(ReactFlow, {
    nodes,
    edges,
    dir: language === 'en' ? 'ltr' : 'rtl',
    fitView: true,
    fitViewOptions: {padding: 0.12},
    nodesConnectable: false,
    nodesFocusable: false,
    edgesFocusable: false,
    elementsSelectable: false,
    panOnDrag: false,
    zoomOnScroll: false,
    zoomOnPinch: false,
    zoomOnDoubleClick: false,
    preventScrolling: false,
  });
  const frame = createElement('div', {className: 'pathfinder-map-frame'}, flow);
  if (reducedMotion) return frame;
  return createElement(InView, {
    once: true,
    variants: {hidden: {opacity: 0.85}, visible: {opacity: 1}},
    transition: {duration: 0.2},
  }, frame);
}

export function mountPathfinderMap(element, links, language) {
  const root = createRoot(element);
  const nodes = links.map((link, index) => ({
    id: String(index),
    position: {x: 0, y: index * 64},
    data: {label: createElement('a', {
      href: link.getAttribute('href'),
      onClick(event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        link.click();
      },
    }, link.querySelector('strong').textContent)},
    draggable: false,
  }));
  const edges = nodes.slice(1).map((node, index) => ({
    id: 'step-' + node.id,
    source: nodes[index].id,
    target: node.id,
  }));
  root.render(createElement(StepMap, {nodes, edges, language}));
  return () => root.unmount();
}
