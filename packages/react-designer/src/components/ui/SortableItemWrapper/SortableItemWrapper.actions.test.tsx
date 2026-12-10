import { Editor, Node } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { NodeSelection } from "@tiptap/pm/state";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Selection } from "../../extensions/Selection/Selection";
import { selectedNodeAtom } from "../TextMenu/store";
import { getShownBlockActions, runBlockAction } from "./blockActions";
import { SortableItemWrapper } from "./SortableItemWrapper";

vi.mock("@atlaskit/pragmatic-drag-and-drop/combine", () => ({ combine: () => () => {} }));
vi.mock("@atlaskit/pragmatic-drag-and-drop/element/adapter", () => ({
  draggable: () => () => {},
  dropTargetForElements: () => () => {},
  monitorForElements: () => () => {},
}));
vi.mock("@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge", () => ({
  attachClosestEdge: (data: object) => data,
  extractClosestEdge: () => null,
}));
vi.mock("@tiptap/react", () => ({
  NodeViewWrapper: React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ children, ...props }, ref) => (
      <div ref={ref} {...props}>
        {children}
      </div>
    )
  ),
}));

const withId = { addAttributes: () => ({ id: { default: null } }) };
const Picture = Node.create({
  name: "imageBlock",
  group: "block",
  atom: true,
  ...withId,
  renderHTML: () => ["div"],
});
const IdParagraph = Paragraph.extend(withId);

// jsdom has no layout: ProseMirror's scroll-into-view reads text ranges' boxes,
// and the panel's buttons only count while they have a layout box.
const zeroRect: DOMRect = {
  x: 0,
  y: 0,
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
  width: 0,
  height: 0,
  toJSON: () => ({}),
};
beforeAll(() => {
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => zeroRect;
  HTMLButtonElement.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
});

let editor: Editor | null = null;

afterEach(() => {
  cleanup();
  editor?.destroy();
  editor = null;
  document.body.innerHTML = "";
});

function setup(id: "image" | "first") {
  const element = document.createElement("div");
  document.body.appendChild(element);
  editor = new Editor({
    element,
    extensions: [Document, IdParagraph, Text, Picture, Selection],
    content: {
      type: "doc",
      content: [
        { type: "paragraph", attrs: { id: "first" }, content: [{ type: "text", text: "First" }] },
        { type: "imageBlock", attrs: { id: "image" } },
        { type: "paragraph", attrs: { id: "last" }, content: [{ type: "text", text: "Last" }] },
      ],
    },
  });
  const store = createStore();
  render(
    <Provider store={store}>
      <SortableItemWrapper id={id} editor={editor as never}>
        <span>block</span>
      </SortableItemWrapper>
    </Provider>
  );
  return { editor, store };
}

const blockTypes = (e: Editor) => {
  const types: string[] = [];
  e.state.doc.forEach((node) => types.push(node.type.name));
  return types;
};

describe("block actions panel", () => {
  it("names every button, and the drag handle", () => {
    setup("image");
    const panel = screen.getByRole("group", { name: "Block actions" });
    expect(within(panel).getByRole("button", { name: "Duplicate block" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Delete block" })).toBeTruthy();
    // An image has nothing to remove formatting from.
    expect(within(panel).queryByRole("button", { name: "Remove formatting" })).toBeNull();
    const handle = screen.getByRole("button", { name: "Move block" });
    expect(handle.hasAttribute("data-drag-handle")).toBe(true);
    // There is no keyboard drag, so the handle stays out of the tab order.
    expect(handle.tabIndex).toBe(-1);
  });

  it("offers Remove formatting for a text block", () => {
    setup("first");
    expect(screen.getByRole("button", { name: "Remove formatting" })).toBeTruthy();
  });

  it("moves between its buttons with Tab, and goes back to the block with Escape", () => {
    const { editor } = setup("image");
    const duplicate = screen.getByRole("button", { name: "Duplicate block" });
    const remove = screen.getByRole("button", { name: "Delete block" });

    duplicate.focus();
    fireEvent.keyDown(duplicate, { key: "Tab" });
    expect(document.activeElement).toBe(remove);

    // Tab past the last button is left to the editor's Tab handler.
    const past = fireEvent.keyDown(remove, { key: "Tab" });
    expect(past).toBe(true);
    expect(document.activeElement).toBe(remove);

    fireEvent.keyDown(remove, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(duplicate);

    fireEvent.keyDown(duplicate, { key: "Escape" });
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(editor.state.selection.from).toBe(7);
    expect(document.activeElement).toBe(editor.view.dom);
  });

  it("Shift+Tab from the first button goes back to the block", () => {
    const { editor } = setup("image");
    const duplicate = screen.getByRole("button", { name: "Duplicate block" });
    duplicate.focus();
    fireEvent.keyDown(duplicate, { key: "Tab", shiftKey: true });
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(document.activeElement).toBe(editor.view.dom);
  });

  it("Delete block from the keyboard selects the block that takes its place", () => {
    const { editor, store } = setup("image");
    // A click from Enter or Space has no pointer behind it: detail 0.
    fireEvent.click(screen.getByRole("button", { name: "Delete block" }), { detail: 0 });

    expect(blockTypes(editor)).toEqual(["paragraph", "paragraph"]);
    expect(editor.state.selection.$head.parent.textContent).toBe("Last");
    expect(document.activeElement).toBe(editor.view.dom);
    expect(store.get(selectedNodeAtom)?.attrs.id).toBe("last");
  });

  it("Delete block from the keyboard selects the one before when it was the last", () => {
    const element = document.createElement("div");
    document.body.appendChild(element);
    editor = new Editor({
      element,
      extensions: [Document, IdParagraph, Text, Picture, Selection],
      content: {
        type: "doc",
        content: [
          { type: "imageBlock", attrs: { id: "before" } },
          { type: "imageBlock", attrs: { id: "image" } },
        ],
      },
    });
    const store = createStore();
    render(
      <Provider store={store}>
        <SortableItemWrapper id="image" editor={editor as never}>
          <span>block</span>
        </SortableItemWrapper>
      </Provider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete block" }), { detail: 0 });
    expect(blockTypes(editor)).toEqual(["imageBlock"]);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    expect(editor.state.selection.from).toBe(0);
    expect(store.get(selectedNodeAtom)?.attrs.id).toBe("before");
  });

  it("Delete block from a pointer leaves focus and selection alone, as before", () => {
    const { editor, store } = setup("image");
    const before = editor.state.selection.toJSON();
    fireEvent.click(screen.getByRole("button", { name: "Delete block" }), { detail: 1 });

    expect(blockTypes(editor)).toEqual(["paragraph", "paragraph"]);
    expect(editor.state.selection.toJSON()).toEqual(before);
    expect(store.get(selectedNodeAtom)).toBeNull();
  });

  it("registers its actions for the text toolbar", () => {
    const { editor } = setup("first");
    expect(getShownBlockActions(editor as never, "first")).toEqual([
      "removeFormatting",
      "duplicate",
      "delete",
    ]);
    act(() => runBlockAction(editor as never, "first", "delete", { keyboard: true }));
    expect(blockTypes(editor)).toEqual(["imageBlock", "paragraph"]);
    expect(editor.state.selection).toBeInstanceOf(NodeSelection);
  });

  it("stops offering its actions once unmounted", () => {
    const { editor } = setup("first");
    cleanup();
    expect(getShownBlockActions(editor as never, "first")).toEqual([]);
  });

  it("Duplicate block from the keyboard selects the copy", async () => {
    vi.useFakeTimers();
    try {
      const { editor } = setup("image");
      fireEvent.click(screen.getByRole("button", { name: "Duplicate block" }), { detail: 0 });
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      expect(blockTypes(editor)).toEqual(["paragraph", "imageBlock", "imageBlock", "paragraph"]);
      expect(editor.state.selection).toBeInstanceOf(NodeSelection);
      // The copy, right after the original.
      expect(editor.state.selection.from).toBe(8);
      expect(document.activeElement).toBe(editor.view.dom);
    } finally {
      vi.useRealTimers();
    }
  });
});
