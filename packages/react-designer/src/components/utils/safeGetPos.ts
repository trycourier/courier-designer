import type { NodeViewProps } from "@tiptap/react";

/**
 * Safely gets the position from a NodeViewProps getPos function
 * @param getPos The getPos function from NodeViewProps
 * @returns The position as a number, or null if the node has no position
 */
export const safeGetPos = (getPos: NodeViewProps["getPos"]): number | null => {
  let pos: ReturnType<NodeViewProps["getPos"]>;
  try {
    pos = getPos();
  } catch {
    // prosemirror-view throws from getPos() when the node view outlives its
    // node, which React can still render once before the view is torn down.
    return null;
  }
  return typeof pos === "number" ? pos : null;
};

/**
 * Safely gets a node at the position returned by getPos
 * @param props NodeViewProps containing editor and getPos
 * @returns The node or null if position is invalid
 */
export const safeGetNodeAtPos = (props: NodeViewProps) => {
  const pos = safeGetPos(props.getPos);
  if (pos === null) {
    return null;
  }
  try {
    return props.editor.state.doc.nodeAt(pos);
  } catch {
    // A position from a stale view can lie outside the current document.
    return null;
  }
};
