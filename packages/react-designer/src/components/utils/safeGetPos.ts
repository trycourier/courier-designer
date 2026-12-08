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
    // prosemirror-view walks the parent's children to find this node view and
    // throws when it is not among them, which happens while the view tree is
    // mid-update. A removed node returns undefined instead. Either way there is
    // no position to act on for this render.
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
    // A position read mid-update can lie outside the current document.
    return null;
  }
};
