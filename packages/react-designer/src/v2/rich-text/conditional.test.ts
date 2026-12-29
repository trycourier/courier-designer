import { Editor, type JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { applyCondition, getConditionTarget, type ConditionData } from "./conditional";
import { buildRichTextExtensions } from "./extensions";

const PRO: ConditionData = {
  filters: [{ source: "profile", property: "plan", operator: "EQUALS", value: "pro" }],
};
const BETA: ConditionData = {
  behavior: "show",
  filters: [{ source: "data", property: "beta", operator: "NOT_EMPTY" }],
  unknown: { kept: true },
};
const mark = (data: ConditionData) => ({ type: "conditional", attrs: { data } });
const text = (value: string, ...marks: NonNullable<JSONContent["marks"]>): JSONContent => ({
  type: "text",
  text: value,
  ...(marks.length && { marks }),
});
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });

let editor: Editor;
const open = (...content: JSONContent[]) => {
  editor = new Editor({
    extensions: buildRichTextExtensions({ variables: {} }),
    content: { type: "doc", content },
  });
  return editor;
};
/** `[text, conditions]` for every inline node, in order. */
const runs = () => {
  const out: [string, unknown[]][] = [];
  editor.state.doc.descendants((node) => {
    if (!node.isInline) return;
    out.push([
      node.isText ? (node.text as string) : `<${node.type.name}>`,
      node.marks.filter((m) => m.type.name === "conditional").map((m) => m.attrs.data),
    ]);
  });
  return out;
};

afterEach(() => editor?.destroy());

describe("conditional mark", () => {
  it("keeps the stored data as is, on text, links and variables", () => {
    const link = { type: "link", attrs: { href: "https://example.com" } };
    open(
      paragraph(
        text("a", mark(BETA)),
        { type: "variable", attrs: { id: "x" }, marks: [mark(BETA)] },
        text("b", mark(BETA), link)
      )
    );
    expect(runs()).toEqual([
      ["a", [BETA]],
      ["<variable>", [BETA]],
      ["b", [BETA]],
    ]);
  });

  it("holds a condition inside another, outer first", () => {
    open(paragraph(text("out ", mark(PRO)), text("in", mark(PRO), mark(BETA))));
    expect(runs()).toEqual([
      ["out ", [PRO]],
      ["in", [PRO, BETA]],
    ]);
  });

  it("survives copy and paste, and ignores a value it can't read", () => {
    open(paragraph(text("a", mark(BETA))));
    const html = editor.getHTML();
    editor.commands.setContent(html);
    expect(runs()).toEqual([["a", [BETA]]]);

    editor.commands.setContent('<p><span data-ct-conditional="{oops">a</span></p>');
    expect(runs()).toEqual([["a", []]]);
  });
});

describe("getConditionTarget", () => {
  it("is null for a caret in unconditional text", () => {
    open(paragraph(text("abc")));
    editor.commands.setTextSelection(2);
    expect(getConditionTarget(editor.state)).toBeNull();
  });

  it("is the selection when it has no condition yet", () => {
    open(paragraph(text("abc")));
    editor.commands.setTextSelection({ from: 2, to: 3 });
    expect(getConditionTarget(editor.state)).toEqual({ from: 2, to: 3, data: undefined });
  });

  it.each([1, 2, 4])("is the whole conditional text for a caret at %i", (pos) => {
    open(paragraph(text("a", mark(PRO)), text("bc", mark(PRO), { type: "bold" }), text(" d")));
    editor.commands.setTextSelection(pos);
    expect(getConditionTarget(editor.state)).toMatchObject({ from: 1, to: 4, data: PRO });
  });

  it("is the innermost condition", () => {
    open(paragraph(text("out ", mark(PRO)), text("in", mark(PRO), mark(BETA))));
    editor.commands.setTextSelection(6);
    expect(getConditionTarget(editor.state)).toMatchObject({ from: 5, to: 7, data: BETA });
  });

  it("offers a new condition when only part of the selection has one", () => {
    open(paragraph(text("ab", mark(PRO)), text("cd")));
    editor.commands.setTextSelection({ from: 2, to: 4 });
    expect(getConditionTarget(editor.state)).toMatchObject({ from: 2, to: 4, data: undefined });
  });
});

describe("applyCondition", () => {
  it("adds one to the selection, variables included", () => {
    open(paragraph(text("ab"), { type: "variable", attrs: { id: "x" } }, text("cd")));
    editor.commands.setTextSelection({ from: 2, to: 5 });
    applyCondition(editor, PRO);
    expect(runs()).toEqual([
      ["a", []],
      ["b", [PRO]],
      ["<variable>", [PRO]],
      ["c", [PRO]],
      ["d", []],
    ]);
  });

  it("replaces the one under the caret over its whole length only", () => {
    open(paragraph(text("abc", mark(PRO)), text(" "), text("x", mark(PRO))));
    editor.commands.setTextSelection(2);
    applyCondition(editor, BETA);
    expect(runs()).toEqual([
      ["abc", [BETA]],
      [" ", []],
      ["x", [PRO]],
    ]);
  });

  it("removes only the innermost one", () => {
    open(paragraph(text("out ", mark(PRO)), text("in", mark(PRO), mark(BETA))));
    editor.commands.setTextSelection(6);
    applyCondition(editor, null);
    expect(runs()).toEqual([["out in", [PRO]]]);
  });

  it("covers every line of a selection", () => {
    open(paragraph(text("one", mark(PRO))), paragraph(text("two", mark(PRO))));
    editor.commands.setTextSelection({ from: 2, to: 8 });
    applyCondition(editor, BETA);
    expect(runs()).toEqual([
      ["one", [BETA]],
      ["two", [BETA]],
    ]);
  });

  it("undoes in one step", () => {
    open(paragraph(text("abc", mark(PRO))));
    editor.commands.setTextSelection(2);
    applyCondition(editor, BETA);
    editor.commands.undo();
    expect(runs()).toEqual([["abc", [PRO]]]);
  });
});

describe("editing conditional text", () => {
  /** Types one character at a time, as the browser does. */
  const type = (value: string) => {
    for (const char of value) {
      const { from, to } = editor.state.selection;
      const typed = editor.view.someProp("handleTextInput", (handle) =>
        handle(editor.view, from, to, char, () => editor.state.tr.insertText(char))
      );
      if (!typed) editor.view.dispatch(editor.state.tr.insertText(char));
    }
  };
  const press = (key: string) =>
    editor.view.someProp("handleKeyDown", (handle) =>
      handle(editor.view, new KeyboardEvent("keydown", { key }))
    );
  const variable = { type: "variable", attrs: { id: "plan" } };

  it("covers a variable inserted or typed inside it", () => {
    for (const insert of [() => editor.commands.insertContent(variable), () => type("{plan}")]) {
      open(paragraph(text("Your  now", mark(PRO))));
      editor.commands.setTextSelection(6);
      insert();
      expect(runs()).toEqual([
        ["Your ", [PRO]],
        ["<variable>", [PRO]],
        [" now", [PRO]],
      ]);
      editor.destroy();
    }
  });

  it("covers a line break and pasted text inside it, under every condition there", () => {
    open(paragraph(text("ab", mark(PRO), mark(BETA))));
    editor.commands.setTextSelection(2);
    editor.commands.setHardBreak();
    editor.commands.insertContent("<b>x</b>");
    expect(runs()).toEqual([
      ["a", [PRO, BETA]],
      ["<hardBreak>", [PRO, BETA]],
      ["x", [PRO, BETA]],
      ["b", [PRO, BETA]],
    ]);
  });

  it("grows with what is typed or inserted at its end, not past the next text", () => {
    open(paragraph(text("abc", mark(PRO)), text(" d")));
    editor.commands.setTextSelection(4);
    editor.commands.insertContent(variable);
    type("x");
    editor.commands.setTextSelection(7);
    type("y");
    expect(runs()).toEqual([
      ["abc", [PRO]],
      ["<variable>", [PRO]],
      ["x", [PRO]],
      [" yd", []],
    ]);
  });

  it("covers a variable typed in place of all of it", () => {
    open(paragraph(text("Only pro", mark(PRO))));
    editor.commands.setTextSelection({ from: 1, to: 9 });
    type("{plan}");
    expect(runs()).toEqual([["<variable>", [PRO]]]);
  });

  it("still lets Backspace turn a typed variable back into text", () => {
    open(paragraph(text("Your ", mark(PRO))));
    editor.commands.setTextSelection(6);
    type("{plan}");
    editor.commands.undoInputRule();
    expect(runs()).toEqual([["Your {plan}", [PRO]]]);
  });

  it.each([
    ["its last word", 6, 9, "Only see x.co for more"],
    ["all of it", 1, 9, "see x.co for more"],
  ])("covers new text typed over %s, a web address included", (_, from, to, result) => {
    open(paragraph(text("Only pro", mark(PRO)), text(" d")));
    editor.commands.setTextSelection({ from, to });
    type("see x.co for more");
    const all = runs();
    expect(all.pop()).toEqual([" d", []]);
    expect(all.map(([value]) => value).join("")).toBe(result);
    expect(all.map(([, conditions]) => conditions)).toEqual(all.map(() => [PRO]));
  });

  it("covers text typed over a selection by its start, as other marks do", () => {
    open(paragraph(text("a"), text("a", mark(PRO)), text("b")));
    editor.commands.setTextSelection({ from: 1, to: 3 });
    editor.view.dispatch(editor.state.tr.insertText("ab"));
    expect(runs()).toEqual([["abb", []]]);
  });

  it("covers text dragged into it", () => {
    open(paragraph(text("ab", mark(PRO)), text(" xyz")));
    const { tr, schema } = editor.state;
    editor.view.dispatch(tr.delete(4, 7).insert(2, schema.text("xyz")));
    expect(runs()).toEqual([
      ["axyzb", [PRO]],
      [" ", []],
    ]);
  });

  it("ends with a new line, and stays on both halves of a split one", () => {
    open(paragraph(text("abc", mark(PRO))));
    editor.commands.setTextSelection(4);
    type("d");
    editor.commands.splitBlock();
    type("new");
    editor.commands.setTextSelection(3);
    editor.commands.splitBlock();
    type("x");
    expect(runs()).toEqual([
      ["ab", [PRO]],
      ["xcd", [PRO]],
      ["new", []],
    ]);
  });

  it("ends at the end of a line when the right arrow is pressed, changing nothing itself", () => {
    open(paragraph(text("abc", mark(PRO))));
    editor.commands.setTextSelection(4);
    const before = editor.state.doc;
    expect(press("ArrowLeft")).toBeFalsy();
    expect(press("ArrowRight")).toBe(true);
    expect(editor.state.doc).toBe(before);
    expect(press("ArrowRight")).toBeFalsy();
    type("{plan}xy");
    expect(runs()).toEqual([
      ["abc", [PRO]],
      ["<variable>", []],
      ["xy", []],
    ]);
  });

  it("does not follow the caret to a new line of plain text", () => {
    open(paragraph(text("abc", mark(PRO)), text("plain")));
    editor.commands.setTextSelection(4);
    editor.commands.splitBlock();
    type("x");
    expect(runs()).toEqual([
      ["abc", [PRO]],
      ["xplain", []],
    ]);
  });

  it("covers a list pasted over all of it", () => {
    open(paragraph(text("abc", mark(PRO))), paragraph(text("d")));
    editor.commands.setTextSelection({ from: 1, to: 4 });
    // jsdom has no ClipboardEvent, the default.
    const event = new Event("paste") as ClipboardEvent;
    editor.view.pasteHTML("<ul><li>a</li><li>b</li></ul>", event);
    expect(runs()).toEqual([
      ["a", [PRO]],
      ["b", [PRO]],
      ["d", []],
    ]);
  });

  it("reaches nothing else while formatting waits for the next letter", () => {
    const chip = { type: "variable", attrs: { id: "x" } };
    open(paragraph(text("abc", mark(PRO))), paragraph(chip));
    editor.commands.setTextSelection(4);
    editor.commands.toggleBold();
    expect(editor.state.storedMarks).toHaveLength(2);
    editor.view.dispatch(editor.state.tr.setNodeMarkup(6, undefined, { id: "y" }));
    expect(runs()).toEqual([
      ["abc", [PRO]],
      ["<variable>", []],
    ]);

    editor.commands.setTextSelection(4);
    editor.commands.toggleBold();
    editor.commands.setContent({ type: "doc", content: [paragraph(text("new"))] }, false);
    expect(runs()).toEqual([["new", []]]);
  });

  it("is gone once all of it is deleted", () => {
    open(paragraph(text("a "), text("bc", mark(PRO))));
    editor.commands.setTextSelection(5);
    editor.commands.deleteRange({ from: 3, to: 5 });
    type("x");
    expect(runs()).toEqual([["a x", []]]);
  });

  it("leaves a document the host sets, and undo, alone", () => {
    open(paragraph(text("abc", mark(PRO))));
    editor.commands.setContent({ type: "doc", content: [paragraph(text("new"))] });
    expect(runs()).toEqual([["new", []]]);

    editor.destroy();
    open(paragraph(text("ab", mark(PRO)), text("x"), text("cd", mark(PRO))));
    const before = editor.getJSON();
    editor.commands.deleteRange({ from: 3, to: 4 });
    editor.commands.undo();
    expect(editor.getJSON()).toEqual(before);
  });

  it("undoes an inserted variable in one step", () => {
    open(paragraph(text("abcd", mark(PRO))));
    const before = editor.getJSON();
    editor.commands.setTextSelection(3);
    editor.commands.insertContent(variable);
    editor.commands.undo();
    expect(editor.getJSON()).toEqual(before);
  });
});
