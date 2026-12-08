import { Editor } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { Text } from "@tiptap/extension-text";
import { TextSelection } from "prosemirror-state";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Paragraph } from "./Paragraph";

vi.mock("@tiptap/react", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("@tiptap/react");
  return { ...actual, ReactNodeViewRenderer: vi.fn(() => () => null) };
});

vi.mock("../TextBlock", () => ({
  defaultTextBlockProps: {
    paddingVertical: 6,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderRadius: 0,
    borderColor: "transparent",
    textAlign: "left",
  },
  TextBlockComponentNode: () => null,
}));

const emptyParagraphs = (count: number) => ({
  type: "doc",
  content: Array.from({ length: count }, () => ({ type: "paragraph" })),
});

const paragraphIds = (editor: Editor): unknown[] => {
  const ids: unknown[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === "paragraph") ids.push(node.attrs.id);
  });
  return ids;
};

const selectWholeDocument = (editor: Editor) => {
  const { state } = editor;
  editor.view.dispatch(
    state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1))
  );
};

/** Drop one paragraph's id, as any change that leaves a paragraph without one does. */
const clearFirstParagraphId = (editor: Editor) => {
  const { state } = editor;
  const first = state.doc.firstChild!;
  editor.view.dispatch(state.tr.setNodeMarkup(0, undefined, { ...first.attrs, id: undefined }));
};

describe("Paragraph id assignment", () => {
  let editor: Editor;

  afterEach(() => {
    editor?.destroy();
  });

  it("settles when the selection covers a document of empty paragraphs", () => {
    editor = new Editor({ extensions: [Document, Text, Paragraph], content: emptyParagraphs(2) });

    expect(() => {
      selectWholeDocument(editor);
      clearFirstParagraphId(editor);
    }).not.toThrow();

    const ids = paragraphIds(editor);
    expect(ids).toHaveLength(2);
    expect(ids.every((id) => typeof id === "string" && id.startsWith("node-"))).toBe(true);
    expect(new Set(ids).size).toBe(2);
  });

  it("keeps id assignment out of the undo history", () => {
    editor = new Editor({ extensions: [Document, Text, Paragraph], content: emptyParagraphs(1) });
    const outOfHistory: boolean[] = [];
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) outOfHistory.push(transaction.getMeta("addToHistory") === false);
    });

    clearFirstParagraphId(editor);

    // Two document changes: the one made here, and the id assignment it triggers.
    expect(outOfHistory).toHaveLength(2);
    expect(outOfHistory.filter(Boolean)).toHaveLength(1);
    expect(paragraphIds(editor)[0]).toMatch(/^node-/);
  });
});
