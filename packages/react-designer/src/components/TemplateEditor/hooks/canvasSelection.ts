import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

/** Blocks whose sidebar is the canvas text itself, so they get the caret. */
export const CANVAS_TEXT_BLOCKS = ["paragraph", "heading"];

type SetSelectedNode = (node: ProseMirrorNode | null) => void;
type Caret = "end" | "start" | number;

/** Document position of the top-level block at `index` (before its opening token). */
export const blockPosition = (editor: Editor, index: number): number => {
  let pos = 0;
  for (let i = 0; i < index; i++) pos += editor.state.doc.child(i).nodeSize;
  return pos;
};

/**
 * Select the block that starts at `pos`, at any depth, which opens its sidebar.
 * A text block also gets the caret (`end` by default, or a document position
 * clamped into the block); any other block blurs the editor so the sidebar can
 * take the focus.
 */
export const selectCanvasNode = (
  editor: Editor,
  pos: number,
  setSelectedNode: SetSelectedNode,
  { caret = "end" }: { caret?: Caret } = {}
): boolean => {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return false;
  selectNode(editor, node, pos, setSelectedNode, caret);
  return true;
};

function selectNode(
  editor: Editor,
  node: ProseMirrorNode,
  pos: number,
  setSelectedNode: SetSelectedNode,
  caret: Caret
): void {
  setSelectedNode(node);
  if (CANVAS_TEXT_BLOCKS.includes(node.type.name)) {
    const start = pos + 1;
    const end = pos + node.nodeSize - 1;
    const at =
      caret === "start" ? start : caret === "end" ? end : Math.min(Math.max(caret, start), end);
    editor.chain().setTextSelection(at).focus().run();
  } else {
    editor.commands.blur();
  }
}

/**
 * Select the top-level block at `blockIndex`. Shared by Tab navigation, issue
 * click-through and click-outside deselection, so they agree on what
 * "selected" means.
 */
export const selectCanvasBlock = (
  editor: Editor,
  blockIndex: number,
  setSelectedNode: SetSelectedNode,
  options: { caret?: Caret } = {}
): boolean => {
  const { doc } = editor.state;
  if (blockIndex < 0 || blockIndex >= doc.childCount) return false;
  const node = doc.child(blockIndex);
  selectNode(
    editor,
    node,
    blockPosition(editor, blockIndex),
    setSelectedNode,
    options.caret ?? "end"
  );
  return true;
};

/** Drop the canvas selection: no block selected, no sidebar form, editor blurred. */
export const clearCanvasSelection = (editor: Editor, setSelectedNode: SetSelectedNode): void => {
  setSelectedNode(null);
  if (!editor.isDestroyed) {
    editor.commands.updateSelectionState(null);
    editor.commands.blur();
  }
};
