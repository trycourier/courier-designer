import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { TEXT_MENU_SHORTCUTS } from "./shortcuts";

const isMac = /Mac|iP(hone|[oa]d)/.test(navigator.platform);

const makeEditor = () =>
  new Editor({
    element: document.createElement("div"),
    extensions: ExtensionKit(),
    content: "<p>hello</p>",
  });

const press = (editor: Editor, keys: string[]) => {
  const key = keys[keys.length - 1].toLowerCase();
  const event = new KeyboardEvent("keydown", {
    key: keys.includes("Shift") ? key.toUpperCase() : key,
    // Browsers report the unshifted key here, which the keymap falls back to.
    keyCode: key.toUpperCase().charCodeAt(0),
    metaKey: keys.includes("Mod") && isMac,
    ctrlKey: keys.includes("Mod") && !isMac,
    shiftKey: keys.includes("Shift"),
    bubbles: true,
  });
  const { view } = editor;
  return view.someProp("handleKeyDown", (f) => f(view, event)) ?? false;
};

const type = (editor: Editor, text: string) => {
  for (const char of text) {
    const { view } = editor;
    const { from, to } = view.state.selection;
    const handled = view.someProp("handleTextInput", (f) => f(view, from, to, char));
    if (!handled) view.dispatch(view.state.tr.insertText(char, from, to));
  }
};

describe("text toolbar shortcut hints", () => {
  it.each([
    ["bold", "bold"],
    ["italic", "italic"],
    ["underline", "underline"],
    ["strike", "strike"],
  ] as const)("%s's hint applies the mark", (control, mark) => {
    const editor = makeEditor();
    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 6))
    );

    expect(press(editor, TEXT_MENU_SHORTCUTS[control])).toBe(true);
    expect(editor.isActive(mark)).toBe(true);
    editor.destroy();
  });

  it("variable's hint, typing {{, inserts a variable chip", () => {
    const editor = makeEditor();
    editor.commands.setTextSelection(6);

    type(editor, TEXT_MENU_SHORTCUTS.variable[0]);

    const types: string[] = [];
    editor.state.doc.descendants((node) => {
      types.push(node.type.name);
    });
    expect(types).toContain("variable");
    expect(editor.getText()).not.toContain("{{");
    editor.destroy();
  });

  it("only hints shortcuts it checks", () => {
    expect(Object.keys(TEXT_MENU_SHORTCUTS).sort()).toEqual(
      ["bold", "italic", "strike", "underline", "variable"].sort()
    );
  });
});
