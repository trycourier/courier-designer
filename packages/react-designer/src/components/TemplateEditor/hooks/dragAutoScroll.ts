/** How close to the canvas's top or bottom a drag starts scrolling it. */
export const EDGE_PX = 64;
/** Scroll speed with the pointer at the edge, in px per ms (about 600px a second). */
export const MAX_SPEED = 0.6;

/** Speed for a pointer this far inside the edge zone: none at its inner side, easing up to the max. */
export const scrollSpeed = (distance: number, edge = EDGE_PX, max = MAX_SPEED) =>
  distance >= edge ? 0 : max * ((edge - Math.max(0, distance)) / edge) ** 2;

const scrollsVertically = (element: Element) => {
  const { overflowY } = getComputedStyle(element);
  return (
    (overflowY === "auto" || overflowY === "scroll") &&
    element.scrollHeight > element.clientHeight + 1
  );
};

/** The canvas's scroll container: the editor's nearest vertically scrolling ancestor. */
export const scrollContainerOf = (from: Element): Element | null => {
  for (let element = from.parentElement; element; element = element.parentElement) {
    if (element === document.body || element === document.documentElement) break;
    if (scrollsVertically(element)) return element;
  }
  return document.scrollingElement;
};

interface Pointer {
  clientX: number;
  clientY: number;
}

let state: {
  editor: Element;
  container: Element;
  input: Pointer;
  last: number;
  frame: number;
} | null = null;

const step = (now: number) => {
  if (!state) return;
  const { container, input } = state;
  // Its canvas unmounted mid-drag, so no drop will come to stop it.
  if (!container.isConnected) {
    stopDragAutoScroll();
    return;
  }
  const elapsed = Math.min(now - state.last, 50);
  state.last = now;

  const page = container === document.scrollingElement;
  const box = page
    ? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth }
    : container.getBoundingClientRect();
  const top = Math.max(box.top, 0);
  const bottom = Math.min(box.bottom, window.innerHeight);
  const edge = Math.min(EDGE_PX, (bottom - top) * 0.2);
  const { clientX: x, clientY: y } = input;

  // Past the edge (over a header above the canvas) still scrolls, at full speed.
  if (x >= box.left && x <= box.right && y >= top - edge && y <= bottom + edge) {
    const up = scrollSpeed(y - top, edge);
    const down = scrollSpeed(bottom - y, edge);
    const delta = (down - up) * elapsed;
    if (delta) container.scrollBy(0, delta);
  }
  state.frame = requestAnimationFrame(step);
};

/** Scrolls the editor's canvas while a drag holds the pointer near its top or bottom edge. */
export const startDragAutoScroll = (editorElement: Element | null | undefined, input: Pointer) => {
  if (!editorElement?.isConnected || !editorElement.getClientRects().length) return;
  // One scroll per drag, by the editor on screen (several can be mounted). One whose
  // editor is gone was left by a canvas unmounted mid-drag.
  if (state?.editor.isConnected) return;
  stopDragAutoScroll();
  const container = scrollContainerOf(editorElement);
  if (!container) return;
  state = {
    editor: editorElement,
    container,
    input,
    last: performance.now(),
    frame: requestAnimationFrame(step),
  };
};

export const updateDragAutoScroll = (input: Pointer) => {
  if (state) state.input = input;
};

export const stopDragAutoScroll = () => {
  if (state) cancelAnimationFrame(state.frame);
  state = null;
};
