import { Editor, Node } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { NodeSelection } from "@tiptap/pm/state";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BLOCK_ACTION_LABELS,
  afterBlockAction,
  findBlockPos,
  focusBlockAt,
  getShownBlockActions,
  holdsWholeBlock,
  isWholeBlock,
  registerBlockActions,
  runBlockAction,
  selectWholeBlock,
} from "./blockActions";

const withId = { addAttributes: () => ({ id: { default: null } }) };
const renderLeaf = { renderHTML: () => ["div"] as never };

/** Stands in for the image block: an atom the editor can select as a whole. */
const Picture = Node.create({
  name: "imageBlock",
  group: "block",
  atom: true,
  ...withId,
  ...renderLeaf,
});
/** Stands in for custom code: an atom the editor cannot select. */
const Code = Node.create({
  name: "customCode",
  group: "block",
  atom: true,
  selectable: false,
  ...withId,
  ...renderLeaf,
});
const IdParagraph = Paragraph.extend(withId);

let editor: Editor | null = null;

function makeEditor() {
  const element = document.createElement("div");
  document.body.appendChild(element);
  editor = new Editor({
    element,
    extensions: [Document, IdParagraph, Text, Picture, Code],
    content: {
      type: "doc",
      content: [
        { type: "paragraph", attrs: { id: "first" }, content: [{ type: "text", text: "First" }] },
        { type: "imageBlock", attrs: { id: "image" } },
        { type: "customCode", attrs: { id: "code" } },
        { type: "paragraph", attrs: { id: "last" }, content: [{ type: "text", text: "Last" }] },
      ],
    },
  });
  return editor;
}

/** Positions: first 0 (size 7), image 7, code 8, last 9 (size 6). */
const POS = { first: 0, image: 7, code: 8, last: 9 };

// jsdom has no layout: ProseMirror's scroll-into-view reads text ranges' boxes.
const emptyRects = () => [] as unknown as DOMRectList;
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
const emptyRect = () => zeroRect;
beforeAll(() => {
  Range.prototype.getClientRects ??= emptyRects;
  Range.prototype.getBoundingClientRect ??= emptyRect;
});

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

afterEach(() => {
  editor?.destroy();
  editor = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("isWholeBlock", () => {
  it("is true only for a block atom the editor can select", () => {
    const e = makeEditor();
    expect(isWholeBlock(e.state.doc.nodeAt(POS.image))).toBe(true);
    expect(isWholeBlock(e.state.doc.nodeAt(POS.first))).toBe(false);
    expect(isWholeBlock(e.state.doc.nodeAt(POS.code))).toBe(false);
    expect(isWholeBlock(null)).toBe(false);
  });
});

describe("findBlockPos", () => {
  it("finds a block by id", () => {
    const e = makeEditor();
    expect(findBlockPos(e as never, "image")).toBe(POS.image);
    expect(findBlockPos(e as never, "last")).toBe(POS.last);
    expect(findBlockPos(e as never, "missing")).toBeNull();
  });
});

describe("focusBlockAt", () => {
  it("holds a whole block as a node selection, with focus", () => {
    const e = makeEditor();
    const node = focusBlockAt(e as never, POS.image);
    expect(node?.type.name).toBe("imageBlock");
    expect(e.state.selection).toBeInstanceOf(NodeSelection);
    expect(e.state.selection.from).toBe(POS.image);
    expect(holdsWholeBlock(e as never, POS.image)).toBe(true);
    expect(document.activeElement).toBe(e.view.dom);
  });

  it("puts a caret at the start or end of a text block", () => {
    const e = makeEditor();
    focusBlockAt(e as never, POS.last, "start");
    expect(e.state.selection.empty).toBe(true);
    expect(e.state.selection.from).toBe(POS.last + 1);
    focusBlockAt(e as never, POS.last, "end");
    expect(e.state.selection.from).toBe(POS.last + 5);
    expect(holdsWholeBlock(e as never, POS.last)).toBe(false);
  });

  it("takes focus off the editor for a block it cannot hold, so keys can't edit the old caret", () => {
    const e = makeEditor();
    focusBlockAt(e as never, POS.first, "end");
    const button = document.createElement("button");
    document.body.appendChild(button);
    button.focus();
    expect(focusBlockAt(e as never, POS.code)?.type.name).toBe("customCode");
    expect(document.activeElement).not.toBe(e.view.dom);
    expect(document.activeElement).not.toBe(button);
    button.remove();
  });

  it("stays out of the undo history", () => {
    const e = makeEditor();
    const tr = vi.spyOn(e.view, "dispatch");
    focusBlockAt(e as never, POS.image);
    expect(tr.mock.calls[0][0].getMeta("addToHistory")).toBe(false);
  });

  it("returns null where there is no block", () => {
    const e = makeEditor();
    expect(focusBlockAt(e as never, e.state.doc.content.size)).toBeNull();
    expect(focusBlockAt(e as never, -1)).toBeNull();
  });
});

describe("selectWholeBlock", () => {
  it("selects an image as a node selection, keeping focus in the editor", async () => {
    const e = makeEditor();
    selectWholeBlock(e as never, POS.image);
    await nextFrame();
    expect(holdsWholeBlock(e as never, POS.image)).toBe(true);
    expect(document.activeElement).toBe(e.view.dom);
  });

  it("blurs, as before, for a block the editor cannot select", async () => {
    const e = makeEditor();
    focusBlockAt(e as never, POS.first);
    expect(document.activeElement).toBe(e.view.dom);
    selectWholeBlock(e as never, POS.code);
    await nextFrame();
    expect(document.activeElement).not.toBe(e.view.dom);
    expect(holdsWholeBlock(e as never, POS.code)).toBe(false);
  });
});

describe("afterBlockAction", () => {
  it("runs after a focus change the action queued for the next frame", async () => {
    vi.useFakeTimers();
    try {
      const order: string[] = [];
      setTimeout(() => requestAnimationFrame(() => order.push("action's blur")), 100);
      afterBlockAction(110, () => order.push("follow-up"));
      await vi.advanceTimersByTimeAsync(200);
      expect(order).toEqual(["action's blur", "follow-up"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("block actions registry", () => {
  /** A panel with the given buttons; `hidden` ones report no layout box. */
  function panelWith(actions: string[], hidden: string[] = []) {
    const panel = document.createElement("div");
    for (const action of actions) {
      const button = document.createElement("button");
      button.setAttribute("data-block-action", action);
      button.getClientRects = () => (hidden.includes(action) ? [] : [{}]) as unknown as DOMRectList;
      panel.appendChild(button);
    }
    document.body.appendChild(panel);
    return panel;
  }

  it("offers the actions the block's panel shows, in panel order", () => {
    const e = makeEditor();
    const panel = panelWith(["delete", "removeFormatting", "duplicate"], ["removeFormatting"]);
    registerBlockActions(e, "first", { run: vi.fn(), getPanel: () => panel });
    expect(getShownBlockActions(e as never, "first")).toEqual(["duplicate", "delete"]);
    expect(getShownBlockActions(e as never, "image")).toEqual([]);
    expect(getShownBlockActions(e as never, undefined)).toEqual([]);
  });

  it("runs the panel's own action, and forgets a block once unregistered", () => {
    const e = makeEditor();
    const run = vi.fn();
    const unregister = registerBlockActions(e, "first", { run, getPanel: () => null });
    runBlockAction(e as never, "first", "delete", { keyboard: true });
    expect(run).toHaveBeenCalledWith("delete", { keyboard: true });

    unregister();
    runBlockAction(e as never, "first", "delete", { keyboard: true });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("keeps a newer registration when an older one unregisters", () => {
    const e = makeEditor();
    const older = vi.fn();
    const newer = vi.fn();
    const unregisterOlder = registerBlockActions(e, "first", { run: older, getPanel: () => null });
    registerBlockActions(e, "first", { run: newer, getPanel: () => null });
    unregisterOlder();
    runBlockAction(e as never, "first", "duplicate", { keyboard: false });
    expect(newer).toHaveBeenCalled();
    expect(older).not.toHaveBeenCalled();
  });

  it("names every action", () => {
    expect(BLOCK_ACTION_LABELS).toEqual({
      removeFormatting: "Remove formatting",
      duplicate: "Duplicate block",
      delete: "Delete block",
    });
  });
});
