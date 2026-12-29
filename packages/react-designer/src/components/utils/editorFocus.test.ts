import {
  editorHoldsFocus,
  registerTextMenuElement,
  setTextMenuKeyboardMode,
  textMenuChain,
  textMenuHasFocus,
} from "./editorFocus";

function editorWith({ isFocused, dom }: { isFocused: boolean; dom?: HTMLElement }) {
  return { isFocused, view: dom ? { dom } : undefined } as never;
}

/**
 * A chip is edited in its own contenteditable span inside a node view, and
 * ProseMirror does not count that as the editor being focused. The delayed
 * content sync only skipped `setContent` for a focused editor, so a save that
 * landed mid-edit replaced the whole document, destroyed the chip being typed
 * in and threw away the keys that followed.
 */
describe("editorHoldsFocus", () => {
  it("is true for a focused editor", () => {
    expect(editorHoldsFocus(editorWith({ isFocused: true }))).toBe(true);
  });

  it("is true while a chip's span inside the editor has focus", () => {
    const dom = document.createElement("div");
    const span = document.createElement("span");
    span.setAttribute("contenteditable", "true");
    span.tabIndex = 0;
    dom.appendChild(span);
    document.body.appendChild(dom);
    span.focus();

    expect(document.activeElement).toBe(span);
    expect(editorHoldsFocus(editorWith({ isFocused: false, dom }))).toBe(true);
  });

  it("is false when the focus is somewhere else entirely", () => {
    const dom = document.createElement("div");
    document.body.appendChild(dom);
    const outside = document.createElement("input");
    document.body.appendChild(outside);
    outside.focus();

    expect(editorHoldsFocus(editorWith({ isFocused: false, dom }))).toBe(false);
  });

  it("falls back to the editor's own flag when it has no view", () => {
    expect(editorHoldsFocus(editorWith({ isFocused: false }))).toBe(false);
  });
});

/**
 * Focus in the editor's text menu (#259). Read live from the page, so nothing
 * goes stale when the menu disappears with focus inside it.
 */
describe("text menu focus", () => {
  const makeMenu = () => {
    const menu = document.createElement("div");
    const button = document.createElement("button");
    menu.appendChild(button);
    document.body.appendChild(menu);
    return { menu, button };
  };

  it("counts focus in a registered text menu element as the editor holding focus", () => {
    const editor = { isFocused: false, view: { dom: document.createElement("div") } };
    const { menu, button } = makeMenu();
    const unregister = registerTextMenuElement(editor, menu);

    expect(editorHoldsFocus(editor as never)).toBe(false);
    button.focus();
    expect(textMenuHasFocus(editor)).toBe(true);
    expect(editorHoldsFocus(editor as never)).toBe(true);

    unregister();
    expect(textMenuHasFocus(editor)).toBe(false);
    menu.remove();
  });

  it("is tracked per editor", () => {
    const one = {};
    const other = {};
    const { menu, button } = makeMenu();
    const unregister = registerTextMenuElement(one, menu);
    button.focus();
    expect(textMenuHasFocus(one)).toBe(true);
    expect(textMenuHasFocus(other)).toBe(false);
    unregister();
    menu.remove();
  });

  it("lets go once the menu is removed with focus inside it (no blur fires)", () => {
    const editor = { isFocused: false };
    const { menu, button } = makeMenu();
    registerTextMenuElement(editor, menu);
    button.focus();
    menu.remove();
    expect(textMenuHasFocus(editor)).toBe(false);
    expect(editorHoldsFocus(editor as never)).toBe(false);
  });

  describe("textMenuChain", () => {
    const makeEditor = () => {
      const focus = vi.fn();
      const chain: { focus: () => unknown } = { focus: vi.fn(() => (focus(), chain)) };
      return { editor: { chain: () => chain }, chain, focus };
    };

    it("focuses the editor for a pointer user, even with focus in the menu", () => {
      const { editor, focus } = makeEditor();
      const { menu, button } = makeMenu();
      registerTextMenuElement(editor, menu);
      button.focus();
      textMenuChain(editor as never);
      expect(focus).toHaveBeenCalledTimes(1);
      menu.remove();
    });

    it("leaves focus in the menu for a keyboard user", () => {
      const { editor, chain, focus } = makeEditor();
      const { menu, button } = makeMenu();
      registerTextMenuElement(editor, menu);
      setTextMenuKeyboardMode(editor, true);
      button.focus();
      expect(textMenuChain(editor as never)).toBe(chain);
      expect(focus).not.toHaveBeenCalled();
      menu.remove();
    });

    it("leaves focus alone while it is between fields (a commit on blur)", () => {
      const { editor, focus } = makeEditor();
      setTextMenuKeyboardMode(editor, true);
      (document.activeElement as HTMLElement | null)?.blur();
      textMenuChain(editor as never);
      expect(focus).not.toHaveBeenCalled();
    });

    it("focuses the editor for a keyboard user whose focus is elsewhere", () => {
      const { editor, focus } = makeEditor();
      setTextMenuKeyboardMode(editor, true);
      const outside = document.createElement("input");
      document.body.appendChild(outside);
      outside.focus();
      textMenuChain(editor as never);
      expect(focus).toHaveBeenCalledTimes(1);
      outside.remove();
    });
  });
});
