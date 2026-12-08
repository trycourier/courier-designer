import { Editor } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { History } from "@tiptap/extension-history";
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

/** A text selection from the first paragraph to the last, as a drag across them gives. */
const selectAcrossDocument = (editor: Editor) => {
  const { state } = editor;
  editor.view.dispatch(
    state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1))
  );
};

/** Change an attribute on every paragraph, as the alignment buttons do. */
const alignAll = (editor: Editor, textAlign: string) => {
  const { tr } = editor.state;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "paragraph")
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, textAlign });
  });
  editor.view.dispatch(tr);
};

describe("Paragraph id assignment", () => {
  let editor: Editor;

  afterEach(() => {
    editor?.destroy();
  });

  it("settles when the selection covers a document of empty paragraphs", () => {
    editor = new Editor({ extensions: [Document, Text, Paragraph], content: emptyParagraphs(3) });

    expect(() => {
      selectAcrossDocument(editor);
      alignAll(editor, "center");
    }).not.toThrow();

    const ids = paragraphIds(editor);
    expect(ids).toHaveLength(3);
    expect(ids.every((id) => typeof id === "string" && id.startsWith("node-"))).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });

  it("marks only the id assignment as outside the undo history", () => {
    editor = new Editor({ extensions: [Document, Text, Paragraph], content: emptyParagraphs(1) });
    const seen: Array<{ assignsId: boolean; addToHistory: unknown }> = [];
    editor.on("transaction", ({ transaction }) => {
      if (!transaction.docChanged) return;
      seen.push({
        assignsId: transaction.getMeta("preventClearDocument") === true,
        addToHistory: transaction.getMeta("addToHistory"),
      });
    });

    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph" });

    expect(seen.filter((t) => t.assignsId)).toEqual([{ assignsId: true, addToHistory: false }]);
    expect(seen.filter((t) => !t.assignsId).every((t) => t.addToHistory !== false)).toBe(true);
  });

  it("undoes and redoes an inserted paragraph in one step each, keeping its id", () => {
    editor = new Editor({
      extensions: [Document, Text, Paragraph, History],
      content: emptyParagraphs(1),
    });
    // Give the starting paragraph its id before the edit under test.
    selectAcrossDocument(editor);
    const [firstId] = paragraphIds(editor);
    expect(firstId).toMatch(/^node-/);

    editor.commands.insertContentAt(editor.state.doc.content.size, {
      type: "paragraph",
      content: [{ type: "text", text: "added" }],
    });
    const inserted = paragraphIds(editor);
    expect(inserted).toHaveLength(2);
    expect(inserted[1]).toMatch(/^node-/);

    editor.commands.undo();
    expect(paragraphIds(editor)).toEqual([firstId]);

    editor.commands.redo();
    expect(editor.state.doc.textContent).toBe("added");
    expect(paragraphIds(editor)).toEqual(inserted);
  });
});
