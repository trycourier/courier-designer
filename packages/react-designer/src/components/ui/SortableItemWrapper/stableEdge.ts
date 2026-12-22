import type { Edge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge";

const OPPOSITE: Record<Edge, Edge> = { top: "bottom", bottom: "top", left: "right", right: "left" };

/** Half-width of the band around a block's middle that keeps the shown edge. */
export const edgeBand = (size: number) => Math.max(6, Math.min(24, size * 0.2));

/**
 * The edge to show for a pointer over a block. A flip to the opposite edge waits until the
 * pointer is clearly past the middle, so a pointer resting near it doesn't flicker the slot.
 */
export const stableEdge = ({
  shown,
  next,
  pointer,
  rect,
}: {
  shown: Edge | null;
  next: Edge | null;
  pointer: { x: number; y: number };
  rect: { top: number; left: number; width: number; height: number };
}): Edge | null => {
  if (!shown || !next || next !== OPPOSITE[shown]) return next;
  const vertical = shown === "top" || shown === "bottom";
  const start = vertical ? rect.top : rect.left;
  const size = vertical ? rect.height : rect.width;
  const offset = (vertical ? pointer.y : pointer.x) - (start + size / 2);
  const band = edgeBand(size);
  const pastMiddle = shown === "top" || shown === "left" ? offset > band : offset < -band;
  return pastMiddle ? next : shown;
};
