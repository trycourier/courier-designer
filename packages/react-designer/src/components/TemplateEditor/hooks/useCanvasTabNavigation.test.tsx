import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { Provider, createStore, useAtom } from "jotai";
import { Editor } from "@tiptap/core";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { selectedNodeAtom } from "@/components/ui/TextMenu/store";
import { blockPosition } from "./canvasSelection";
import { useCanvasTabNavigation } from "./useCanvasTabNavigation";

// Title, body, a list and a divider: the shapes push, in-app, email, Slack and Teams use.
const content = {
  type: "doc",
  content: [
    { type: "heading", attrs: { id: "title", level: 2 }, content: [{ type: "text", text: "T" }] },
    { type: "paragraph", attrs: { id: "body" }, content: [{ type: "text", text: "Body" }] },
    {
      type: "list",
      attrs: { id: "list", listType: "unordered" },
      content: [
        {
          type: "listItem",
          attrs: { id: "item" },
          content: [{ type: "paragraph", content: [{ type: "text", text: "One" }] }],
        },
        {
          type: "listItem",
          attrs: { id: "item2" },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Two" }] }],
        },
      ],
    },
    { type: "divider", attrs: { id: "divider" } },
  ],
};

let editor: Editor;
let store: ReturnType<typeof createStore>;
let host: HTMLDivElement;

const press = (shiftKey = false, target: EventTarget = editor.view.dom) => {
  const event = new KeyboardEvent("keydown", {
    key: "Tab",
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

// jsdom doesn't focus a contenteditable; put the caret in the canvas as a click would.
const focusAt = (pos: number) => {
  editor.isFocused = true;
  editor.commands.setTextSelection(pos);
};

const select = (index: number) =>
  act(() => store.set(selectedNodeAtom, editor.state.doc.child(index)));

const selectedId = () => store.get(selectedNodeAtom)?.attrs.id;
const caretBlock = () => editor.state.doc.child(editor.state.selection.$from.index(0)).attrs.id;

beforeEach(() => {
  host = document.createElement("div");
  host.className = "theme-container";
  document.body.appendChild(host);
  editor = new Editor({ element: host, extensions: ExtensionKit(), content });
  store = createStore();
  renderHook(
    () => {
      const [selectedNode, setSelectedNode] = useAtom(selectedNodeAtom);
      useCanvasTabNavigation(editor, selectedNode, setSelectedNode);
    },
    { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> }
  );
});

afterEach(() => {
  editor.destroy();
  host.remove();
});

describe("useCanvasTabNavigation", () => {
  it("moves from the title to the body, caret at its end", () => {
    focusAt(2);

    expect(press().defaultPrevented).toBe(true);
    expect(selectedId()).toBe("body");
    expect(caretBlock()).toBe("body");
    expect(editor.state.selection.$from.parentOffset).toBe("Body".length);
  });

  it("does nothing while the canvas is under the loading cover", () => {
    host.setAttribute("inert", "");
    focusAt(2);

    press();
    expect(selectedId()).toBeUndefined();
    expect(caretBlock()).toBe("title");
  });

  it("goes back with Shift+Tab", () => {
    select(1);
    focusAt(5);

    press(true);
    expect(selectedId()).toBe("title");
    expect(caretBlock()).toBe("title");
  });

  it("selects a block without text and takes focus off the text", () => {
    select(2);
    editor.commands.blur();

    press();
    expect(selectedId()).toBe("divider");
    expect(editor.isFocused).toBe(false);
  });

  it("wraps from the last block to the first", () => {
    select(3);

    press();
    expect(selectedId()).toBe("title");
  });

  // Caret positions inside the list's first and second items.
  const listCaret = (item: 0 | 1) => {
    let listStart = 0;
    editor.state.doc.forEach((node, pos) => {
      if (node.attrs.id === "list") listStart = pos;
    });
    return listStart + 3 + item * "One".length + item * 4;
  };
  const listItemCount = () => editor.state.doc.child(2).childCount;

  it("leaves Tab to the list where it can indent the item", () => {
    focusAt(listCaret(1));
    select(2);

    press();
    expect(selectedId()).toBe("list");
    expect(listItemCount()).toBe(1);
  });

  it("leaves Shift+Tab to the list, to outdent", () => {
    focusAt(listCaret(1));
    select(2);

    press(true);
    expect(selectedId()).toBe("list");
  });

  it("moves on from a list item that can't indent, so Tab can leave the list", () => {
    focusAt(listCaret(0));
    select(2);

    expect(press().defaultPrevented).toBe(true);
    expect(selectedId()).toBe("divider");
    expect(listItemCount()).toBe(2);
  });

  it("follows the selected block over a caret left in a list", () => {
    focusAt(listCaret(1));
    select(1);

    press(true);
    expect(selectedId()).toBe("title");
    expect(editor.state.doc.child(2).type.name).toBe("list");
    expect(listItemCount()).toBe(2);
  });

  it("leaves Tab to a sidebar field", () => {
    const input = document.createElement("input");
    host.appendChild(input);
    input.focus();
    select(1);

    expect(press(false, input).defaultPrevented).toBe(false);
    expect(selectedId()).toBe("body");
  });

  it("leaves Tab to a chip being edited in the canvas", () => {
    const chip = document.createElement("span");
    chip.setAttribute("contenteditable", "true");
    editor.view.dom.appendChild(chip);
    select(1);

    press(false, chip);
    expect(selectedId()).toBe("body");
  });

  // The host's email subject line is its own editor; Tab steps through its fields.
  it("leaves Tab to another editor outside the canvas", () => {
    const other = document.createElement("div");
    other.className = "ProseMirror";
    other.setAttribute("contenteditable", "true");
    host.appendChild(other);
    select(1);

    expect(press(false, other).defaultPrevented).toBe(false);
    expect(selectedId()).toBe("body");
  });

  it("does nothing on a read-only canvas", () => {
    editor.setEditable(false);
    select(1);

    expect(press().defaultPrevented).toBe(false);
    expect(selectedId()).toBe("body");
  });

  it("leaves Tab to a control outside the canvas, such as a channel tab", () => {
    const tab = document.createElement("button");
    host.appendChild(tab);
    tab.focus();
    select(1);

    expect(press(false, tab).defaultPrevented).toBe(false);
    expect(selectedId()).toBe("body");
  });

  // Push, In-App and WhatsApp had no Escape of their own.
  it("clears the selection on Escape, so Tab can then leave", () => {
    select(1);
    focusAt(5);
    editor.view.dom.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
    );
    expect(selectedId()).toBeUndefined();
  });

  it("lets Tab leave the editor after Escape cleared the selection", () => {
    (document.activeElement as HTMLElement | null)?.blur();
    store.set(selectedNodeAtom, null);

    expect(press(false, document.body).defaultPrevented).toBe(false);
    expect(selectedId()).toBeUndefined();
  });

  describe("after Escape", () => {
    const pressKey = (key: string) => {
      act(() => {
        editor.view.dom.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
        );
      });
    };

    // Shift+Tab from the text lands on the canvas itself, which selects a block again.
    const backOnCanvas = () => {
      pressKey("Escape");
      select(1);
      focusAt(5);
    };

    it("leaves Tab to the browser when the way out passes the canvas", () => {
      backOnCanvas();
      expect(press(true).defaultPrevented).toBe(false);
      expect(press().defaultPrevented).toBe(false);
      expect(selectedId()).toBe("body");
    });

    it("doesn't outdent a list on the way out", () => {
      pressKey("Escape");
      select(2);
      focusAt(blockPosition(editor, 2) + 3);
      expect(press(true).defaultPrevented).toBe(false);
    });

    it.each([
      ["a click", () => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }))],
      ["another key", () => pressKey("a")],
      [
        "focus leaving the canvas",
        () => document.body.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      ],
    ])("moves between blocks again after %s", (_name, resume) => {
      backOnCanvas();
      resume();
      expect(press().defaultPrevented).toBe(true);
      expect(selectedId()).toBe("list");
    });
  });

  // Caret in the text, so the event reaches the editor and its paragraph Tab keymap.
  it("lets Tab leave a canvas with a single block", () => {
    editor.commands.setContent({
      type: "doc",
      content: [
        { type: "paragraph", attrs: { id: "only" }, content: [{ type: "text", text: "A" }] },
      ],
    });
    select(0);
    focusAt(1);

    expect(press().defaultPrevented).toBe(false);
    expect(press(true).defaultPrevented).toBe(false);
    expect(selectedId()).toBe("only");
  });
});
