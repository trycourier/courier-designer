import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { useEffect, useRef } from "react";
import { shouldCanvasIgnoreKey } from "@/components/utils/designerKeyTarget";
import { selectCanvasBlock } from "./canvasSelection";

/** Whether the key belongs to a form field, a chip's own editable, or another editor (a host's subject). */
const isKeyForField = (event: KeyboardEvent, canvas: Element): boolean => {
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement
  ) {
    return true;
  }
  const origin = event.composedPath?.()[0] ?? event.target;
  const editable = origin instanceof Element ? origin.closest('[contenteditable="true"]') : null;
  if (!editable) return false;
  return !editable.classList.contains("ProseMirror") || !canvas.contains(editable);
};

/** Whether the caret is in a list, where Tab and Shift+Tab indent and outdent. */
const isInList = (editor: Editor): boolean => {
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d >= 0; d--) {
    const name = $from.node(d).type.name;
    if (name === "list" || name === "listItem") return true;
  }
  return false;
};

/**
 * Whether a list should take the key: the caret is in the selected block (a stale caret
 * left in another list doesn't count), and Tab can indent there. Shift+Tab always
 * outdents; a top-level item that can't indent would otherwise trap Tab in the list.
 */
const listTakesKey = (
  editor: Editor,
  selectedNode: ProseMirrorNode | null,
  backwards: boolean
): boolean => {
  if (!editor.isFocused || !isInList(editor)) return false;
  const id = selectedNode?.attrs?.id;
  const { doc, selection } = editor.state;
  if (id && doc.maybeChild(selection.$from.index(0))?.attrs.id !== id) return false;
  return backwards || editor.can().sinkListItem("listItem");
};

/** The top-level block Tab moves from: the selected one, else the one with the caret. */
const currentIndex = (editor: Editor, selectedNode: ProseMirrorNode | null): number => {
  let index = -1;
  const id = selectedNode?.attrs?.id;
  if (id) {
    editor.state.doc.content.forEach((node, _offset, i) => {
      if (node.attrs.id === id) index = i;
    });
  }
  if (index === -1 && editor.isFocused) index = editor.state.selection.$from.index(0);
  return index;
};

/**
 * Moves the canvas selection to the next (Tab) or previous (Shift+Tab) top-level block,
 * wrapping at the ends. A text block gets the caret at its end; any other block is selected
 * for its sidebar. Returns whether it handled the key.
 */
export const moveCanvasSelection = (
  editor: Editor,
  selectedNode: ProseMirrorNode | null,
  setSelectedNode: (node: ProseMirrorNode | null) => void,
  backwards: boolean
): boolean => {
  const { doc } = editor.state;
  if (doc.childCount === 0) return false;
  const from = currentIndex(editor, selectedNode);
  const target =
    from === -1
      ? backwards
        ? doc.childCount - 1
        : 0
      : (from + (backwards ? -1 : 1) + doc.childCount) % doc.childCount;
  if (target === from) return false;

  selectCanvasBlock(editor, target, setSelectedNode);
  return true;
};

/**
 * Tab and Shift+Tab move between the canvas's blocks. Escape clears the selection and hands
 * Tab back to the browser until focus has left the canvas, or the user clicks or types.
 * Lists keep Tab for indenting, and form fields, the text menu and popovers keep their
 * own Tab order.
 */
export const useCanvasTabNavigation = (
  editor: Editor | null | undefined,
  selectedNode: ProseMirrorNode | null,
  setSelectedNode: (node: ProseMirrorNode | null) => void
) => {
  // Read when the key comes, so the listener isn't re-added on every selection.
  const selection = useRef({ selectedNode, setSelectedNode });
  selection.current = { selectedNode, setSelectedNode };

  useEffect(() => {
    if (!editor) return;
    // Set by Escape. The way out can pass the canvas itself (Shift+Tab from its text) or a
    // control in it (an empty image's button), and focus there must not take Tab back.
    let leaving = false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!["Tab", "Shift", "Escape"].includes(event.key)) leaving = false;
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
      if (editor.isDestroyed || !editor.isEditable) return;
      // Under the loading cover: the canvas isn't shown yet.
      if (editor.view.dom?.closest?.("[inert]")) return;
      const { selectedNode, setSelectedNode } = selection.current;
      // Controls outside the canvas keep the browser's Tab order. Focus is on `body` while a
      // non-text block is selected; with nothing selected (after Escape) Tab leaves the editor.
      const active = document.activeElement;
      const onBody = !active || active === document.body;
      if (onBody ? !selectedNode && !editor.isFocused : !editor.view.dom.contains(active)) return;
      if (shouldCanvasIgnoreKey(event) || isKeyForField(event, editor.view.dom)) return;
      if (leaving) {
        // The browser moves focus; the editor's own keymaps must not see the key.
        event.stopPropagation();
        return;
      }
      if (listTakesKey(editor, selectedNode, event.shiftKey)) return;
      // Captured ahead of the editor: its list keymap mustn't act on a moved key, and its
      // paragraph keymap would trap one with nowhere to go (a single block).
      event.stopPropagation();
      if (moveCanvasSelection(editor, selectedNode, setSelectedNode, event.shiftKey)) {
        event.preventDefault();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const origin = event.composedPath()[0] as Node;
      if (!editor.isDestroyed && !editor.view.dom.contains(origin)) leaving = false;
    };
    const onPointerDown = () => {
      leaving = false;
    };
    // Escape drops the selection, so the next Tab leaves the editor.
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || shouldCanvasIgnoreKey(event)) return;
      leaving = true;
      selection.current.setSelectedNode(null);
      if (!editor.isDestroyed) editor.commands.blur();
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keydown", onEscape);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [editor]);
};
