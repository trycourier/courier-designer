/**
 * Where a page-level keydown came from, for the channel canvases' own
 * shortcuts (Escape to deselect, Tab between blocks). They listen on the
 * document, so without these checks they also act on keys meant for something
 * else.
 */

/** The text menu and the popovers its controls (and the sidebar's) open. */
const CHROME_SELECTOR = "[data-text-menu], [data-radix-popper-content-wrapper]";

/**
 * The element the key was pressed in. Inside a shadow root the event reaches
 * the document retargeted to the shadow host, so read the composed path.
 */
const originOf = (event: Pick<KeyboardEvent, "target"> & { composedPath?: () => EventTarget[] }) =>
  event.composedPath?.()[0] ?? event.target;

/** Keys pressed in the text menu or a popover belong to it. */
export function isKeyFromTextMenuOrPopover(event: Pick<KeyboardEvent, "target">) {
  const target = originOf(event);
  return target instanceof Element && !!target.closest(CHROME_SELECTOR);
}

/**
 * Keys pressed in the host page, outside every designer. Focus on the body
 * still counts as the designer's: the canvas blurs the editor when a non-text
 * block is selected, and Tab must then move on to the next block.
 */
export function isKeyFromOutsideDesigner(event: Pick<KeyboardEvent, "target">) {
  const target = originOf(event);
  if (!(target instanceof Element)) return false;
  if (target === document.body || target === document.documentElement) return false;
  return !target.closest(".theme-container");
}

/** Whether a canvas-level shortcut should ignore this key. */
export function shouldCanvasIgnoreKey(event: Pick<KeyboardEvent, "target">) {
  return isKeyFromTextMenuOrPopover(event) || isKeyFromOutsideDesigner(event);
}
