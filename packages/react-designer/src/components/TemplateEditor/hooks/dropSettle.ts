import { prefersReducedMotion } from "@/components/ui/DropIndicatorPlaceholder/dropMotion";

export const SETTLE_MS = 180;
export const RING_MS = 600;

interface Box {
  left: number;
  top: number;
}

export interface FlipMove {
  id: string;
  dx: number;
  dy: number;
}

/**
 * The offsets that play each moved block from where it was back to where it is. A block
 * inside a moved one (a column's cells) only takes its own part of the move.
 */
export const computeFlipMoves = ({
  before,
  after,
  parents,
  reducedMotion = false,
  minDistance = 0.5,
}: {
  before: Map<string, Box>;
  /** In document order, parents before their children. */
  after: Map<string, Box>;
  parents?: Map<string, string | null>;
  reducedMotion?: boolean;
  minDistance?: number;
}): FlipMove[] => {
  if (reducedMotion) return [];
  const deltas = new Map<string, { dx: number; dy: number }>();
  const moves: FlipMove[] = [];
  after.forEach((next, id) => {
    const previous = before.get(id);
    if (!previous) return;
    let dx = previous.left - next.left;
    let dy = previous.top - next.top;
    deltas.set(id, { dx, dy });
    for (let parent = parents?.get(id); parent; parent = parents?.get(parent)) {
      const carried = deltas.get(parent);
      if (carried) {
        dx -= carried.dx;
        dy -= carried.dy;
        break;
      }
    }
    if (Math.abs(dx) < minDistance && Math.abs(dy) < minDistance) return;
    moves.push({ id, dx, dy });
  });
  return moves;
};

const BLOCK = ".draggable-item[data-id]";
const OPEN_SLOT =
  ".courier-drop-slot-motion:not([data-closing]), .courier-inline-drop-ghost:not([data-closing])";

const measure = (root: HTMLElement) => {
  const boxes = new Map<string, Box>();
  const parents = new Map<string, string | null>();
  const elements = new Map<string, HTMLElement>();
  const ids = new Set<string>();
  root.querySelectorAll<HTMLElement>(BLOCK).forEach((element) => {
    const id = element.getAttribute("data-id");
    if (id) ids.add(id);
    // Hidden, or laid out by its children (a Teams button hosting the ghost): no box of its own.
    if (!id || boxes.has(id) || !element.getClientRects().length) return;
    const { left, top } = element.getBoundingClientRect();
    boxes.set(id, { left, top });
    elements.set(id, element);
    const parent = element.parentElement?.closest<HTMLElement>(BLOCK);
    parents.set(id, parent && root.contains(parent) ? parent.getAttribute("data-id") : null);
  });
  return { boxes, parents, elements, ids };
};

let running: Animation[] = [];

/** Stops a settle still playing, so the next drag measures blocks where they are. */
export const cancelDropSettle = () => {
  running.forEach((animation) => animation.cancel());
  running = [];
};

const play = (element: HTMLElement, keyframes: Keyframe[], duration: number) => {
  const animation = element.animate(keyframes, { duration, easing: "ease-out" });
  running.push(animation);
  animation.onfinish = () => {
    running = running.filter((other) => other !== animation);
  };
};

/**
 * Measures the canvas before a drop changes it. The returned function, called once the drop
 * changed the document, slides the blocks that moved from their old places (the dropped one
 * from its slot) and rings the dropped one. Transforms and shadows only: the document, the
 * selection and undo are untouched. Null under reduced motion.
 */
export const prepareDropSettle = (root: HTMLElement | null | undefined) => {
  if (!root || typeof root.animate !== "function" || prefersReducedMotion()) return null;
  cancelDropSettle();
  const before = measure(root);
  const slot = root.querySelector<HTMLElement>(OPEN_SLOT)?.getBoundingClientRect();

  return (sourceId?: string | null) => {
    requestAnimationFrame(() => {
      if (!root.isConnected) return;
      const after = measure(root);
      const dropped =
        sourceId && after.boxes.has(sourceId)
          ? sourceId
          : [...after.boxes.keys()].find((id) => !before.ids.has(id));
      const from = new Map(before.boxes);
      if (dropped && slot) from.set(dropped, { left: slot.left, top: slot.top });

      computeFlipMoves({ before: from, after: after.boxes, parents: after.parents }).forEach(
        ({ id, dx, dy }) => {
          const element = after.elements.get(id);
          if (!element) return;
          play(
            element,
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
            SETTLE_MS
          );
        }
      );

      const element = dropped ? after.elements.get(dropped) : undefined;
      if (!element) return;
      if (!before.ids.has(dropped!)) {
        play(element, [{ opacity: 0.4 }, { opacity: 1 }], SETTLE_MS);
      }
      const content = element.querySelector<HTMLElement>(".draggable-content-wrapper") ?? element;
      const color =
        getComputedStyle(content).getPropertyValue("--courier-selection-color").trim() ||
        "currentColor";
      play(
        content,
        [
          { boxShadow: `0 0 0 2px ${color}`, borderRadius: "4px" },
          { boxShadow: "0 0 0 2px transparent", borderRadius: "4px" },
        ],
        RING_MS
      );
    });
  };
};
