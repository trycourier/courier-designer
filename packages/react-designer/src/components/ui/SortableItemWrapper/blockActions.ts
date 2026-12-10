import type { Node } from "@tiptap/pm/model";
import { NodeSelection, type Selection, TextSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { deepActiveElement } from "../../utils/editorFocus";

/**
 * The actions a block's actions panel offers, in panel order. The text toolbar
 * offers the same actions for the selected text block (WAI-ARIA toolbar
 * pattern), running the panel's own implementation.
 */
export type BlockActionKey = "removeFormatting" | "duplicate" | "delete";

export const BLOCK_ACTION_KEYS: BlockActionKey[] = ["removeFormatting", "duplicate", "delete"];

/** Accessible names, shared by the panel and the toolbar. */
export const BLOCK_ACTION_LABELS: Record<BlockActionKey, string> = {
  removeFormatting: "Remove formatting",
  duplicate: "Duplicate block",
  delete: "Delete block",
};

export const MOVE_BLOCK_LABEL = "Move block";

/** Selector for the panel's action buttons. */
export const BLOCK_ACTION_ATTRIBUTE = "data-block-action";

export interface BlockActionOptions {
  /** Pressed from the keyboard: focus goes back to the editor afterwards. */
  keyboard: boolean;
}

interface BlockActionsEntry {
  run: (action: BlockActionKey, options: BlockActionOptions) => void;
  /** The block's actions panel, read for which of its buttons are showing. */
  getPanel: () => HTMLElement | null;
}

const registries = new WeakMap<object, Map<string, BlockActionsEntry>>();

/** Register a block's actions for the editor's toolbar. Returns the unregister call. */
export function registerBlockActions(editor: object, id: string, entry: BlockActionsEntry) {
  let registry = registries.get(editor);
  if (!registry) {
    registry = new Map();
    registries.set(editor, registry);
  }
  registry.set(id, entry);
  return () => {
    if (registry?.get(id) === entry) registry.delete(id);
  };
}

const isShowing = (element: Element) => element.isConnected && element.getClientRects().length > 0;

/** The panel's action buttons that are showing, in order. */
export function getPanelButtons(panel: HTMLElement | null): HTMLButtonElement[] {
  if (!panel) return [];
  return Array.from(
    panel.querySelectorAll<HTMLButtonElement>(`button[${BLOCK_ACTION_ATTRIBUTE}]`)
  ).filter((button) => !button.disabled && isShowing(button));
}

/** The actions panel of a block, found by the block's id. */
export function findBlockPanel(editor: Editor, id: string | undefined): HTMLElement | null {
  if (!id) return null;
  const entry = registries.get(editor)?.get(id);
  return entry?.getPanel() ?? null;
}

/**
 * The actions whose button the block's panel is showing. The toolbar offers
 * these and no others, so an action appears only where the panel offers it.
 */
export function getShownBlockActions(editor: Editor, id: string | undefined): BlockActionKey[] {
  const shown = new Set(
    getPanelButtons(findBlockPanel(editor, id)).map(
      (button) => button.getAttribute(BLOCK_ACTION_ATTRIBUTE) as BlockActionKey
    )
  );
  return BLOCK_ACTION_KEYS.filter((key) => shown.has(key));
}

/** Run a block's action through its panel's implementation. */
export function runBlockAction(
  editor: Editor,
  id: string | undefined,
  action: BlockActionKey,
  options: BlockActionOptions
) {
  if (!id) return;
  registries.get(editor)?.get(id)?.run(action, options);
}

/**
 * A block selected as a whole (image, divider, spacer): an atom that
 * ProseMirror can hold as a node selection, so Backspace, Delete and undo
 * work on it.
 */
export function isWholeBlock(node: Node | null | undefined): boolean {
  return !!node && node.isBlock && node.isAtom && NodeSelection.isSelectable(node);
}

/** Blocks a caret goes into: text, and the blocks made of text (quote, list). */
const holdsCaret = (node: Node) =>
  node.isTextblock || node.type.name === "blockquote" || node.type.name === "list";

/**
 * Put the editor's focus on the block at `pos`, so the keys and undo work on
 * it: a node selection for a block selected as a whole, a caret for a text
 * block (at its start or end). Any other block (a column, custom code) can hold
 * neither, so focus leaves the editor, as Tab to such a block does: focusing
 * the editor would leave its old selection, in another block, under the keys.
 * Returns the block, or null if there is none.
 */
export function focusBlockAt(editor: Editor, pos: number, caret: "start" | "end" = "start") {
  const { doc } = editor.state;
  if (pos < 0 || pos > doc.content.size) return null;
  const node = doc.nodeAt(pos);
  if (!node) return null;

  let selection: Selection;
  if (isWholeBlock(node)) {
    selection = NodeSelection.create(doc, pos);
  } else if (holdsCaret(node)) {
    const inside = caret === "start" ? pos + 1 : pos + node.nodeSize - 1;
    const $inside = doc.resolve(Math.min(Math.max(inside, 0), doc.content.size));
    selection = TextSelection.between($inside, $inside, caret === "start" ? 1 : -1);
  } else {
    const active = deepActiveElement();
    if (active instanceof HTMLElement) active.blur();
    (editor.view.dom as HTMLElement).blur();
    return node;
  }
  editor.view.dispatch(
    editor.state.tr.setSelection(selection).setMeta("addToHistory", false).scrollIntoView()
  );
  editor.view.focus();
  return node;
}

/**
 * Run `follow` once an action's own timers (`ms`) are done, and after the frame
 * TipTap defers its focus and blur to, so a blur the action queued can't take
 * focus away again after `follow` has put it back.
 */
export function afterBlockAction(ms: number, follow: () => void) {
  setTimeout(() => requestAnimationFrame(follow), ms);
}

/** Whether the editor holds the block at `pos` as a whole (a node selection of it). */
export function holdsWholeBlock(editor: Editor, pos: number) {
  const { selection } = editor.state;
  return selection instanceof NodeSelection && selection.from === pos;
}

/** Find a block's position by its id. */
export function findBlockPos(editor: Editor, id: string): number | null {
  let found: number | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false;
    if (node.attrs?.id === id) {
      found = pos;
      return false;
    }
    return true;
  });
  return found;
}

/**
 * Select a block that is selected as a whole (image, divider, spacer) the way
 * ProseMirror does when the arrow keys reach it: as the editor's node
 * selection, with focus. Clicking such a block used to blur the editor, which
 * left focus on the page body, where Backspace and Delete do nothing. Falls
 * back to a blur for any other block, as before.
 */
export function selectWholeBlock(
  editor: Editor,
  pos: number | null,
  { scrollIntoView = false }: { scrollIntoView?: boolean } = {}
) {
  const node = pos === null ? null : editor.state.doc.nodeAt(pos);
  if (pos === null || !isWholeBlock(node)) {
    editor.commands.blur();
    return;
  }
  // A click leaves the canvas where it is; moving to the block by keyboard scrolls to it.
  editor.chain().focus(undefined, { scrollIntoView }).setNodeSelection(pos).run();
}
