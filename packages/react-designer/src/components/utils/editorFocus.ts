import type { Editor } from "@tiptap/core";

/**
 * The text menu of each editor: the elements focus can be in while it is
 * being used (the toolbar, and a popover it portals elsewhere), and whether
 * it is being driven from the keyboard. Keyed by the editor object.
 */
interface TextMenuState {
  elements: Set<HTMLElement>;
  keyboard: boolean;
}

const textMenus = new WeakMap<object, TextMenuState>();

const stateFor = (editor: object): TextMenuState => {
  let state = textMenus.get(editor);
  if (!state) {
    state = { elements: new Set(), keyboard: false };
    textMenus.set(editor, state);
  }
  return state;
};

/** Register an element of the editor's text menu. Returns the unregister call. */
export function registerTextMenuElement(editor: object, element: HTMLElement) {
  const state = stateFor(editor);
  state.elements.add(element);
  return () => {
    state.elements.delete(element);
  };
}

/**
 * Record how the text menu is being used. Keyboard mode starts with Alt+F10 or
 * a key pressed on a toolbar control, and ends with any pointer press in it.
 */
export function setTextMenuKeyboardMode(editor: object, keyboard: boolean) {
  stateFor(editor).keyboard = keyboard;
}

/** The focused element, looking inside open shadow roots (the editor can be embedded in one). */
export function deepActiveElement(): Element | null {
  if (typeof document === "undefined") return null;
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/**
 * Whether focus is in the editor's text menu or a popover it opened. Read from
 * the page at the time of asking, so a menu that disappears with focus inside
 * it (an element removed from the page fires no blur) leaves nothing behind.
 */
export function textMenuHasFocus(editor: object) {
  return textMenuContains(editor, deepActiveElement());
}

/** Whether a node is in the editor's text menu or a popover it opened. */
export function textMenuContains(editor: object, node: Node | null) {
  const state = textMenus.get(editor);
  if (!state || !node) return false;
  for (const element of state.elements) {
    if (element.isConnected && element.contains(node)) return true;
  }
  return false;
}

/**
 * Whether the editor, or anything inside it, has focus.
 *
 * `editor.isFocused` is false while a chip is being edited: the caret is in a
 * contenteditable span inside a node view, which ProseMirror does not own. A
 * content sync that trusted the flag alone replaced the document mid-edit and
 * lost what was being typed.
 *
 * The same holds while the editor's text menu has focus: the selection being
 * formatted is still the editor's, so a sync must not replace the document
 * under it.
 */
export function editorHoldsFocus(editor: Pick<Editor, "isFocused"> & { view?: { dom?: Node } }) {
  if (editor.isFocused) return true;
  if (textMenuHasFocus(editor)) return true;
  const active = deepActiveElement();
  return !!active && !!editor.view?.dom?.contains(active);
}

/**
 * A command chain for a text-menu action. It focuses the editor, as a click
 * always did, unless a keyboard user is working in the text menu: they stay
 * where they are, and the command still applies to the editor's selection.
 *
 * "In the text menu" includes the moment between a field's blur and the next
 * focus (focus is on the body then), so a value committed on blur, such as a
 * hex code followed by Tab, does not pull focus into the editor either.
 */
export function textMenuChain(editor: Editor) {
  const chain = editor.chain();
  const state = textMenus.get(editor);
  if (!state?.keyboard) return chain.focus();
  const active = deepActiveElement();
  const inTransit = !active || (typeof document !== "undefined" && active === document.body);
  return inTransit || textMenuHasFocus(editor) ? chain : chain.focus();
}
