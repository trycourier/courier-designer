import { describe, it, expect, afterEach } from "vitest";
import { Editor } from "@tiptap/core";
import { Document } from "@tiptap/extension-document";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "../Color/Color";
import { FontSize } from "../FontSize";
import { TextBackgroundColor } from "./TextBackgroundColor";

function createEditor(enabled = true): Editor {
  return new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      TextStyle,
      Color,
      FontSize,
      TextBackgroundColor.configure({ enabled }),
    ],
    content: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
    },
  });
}

const firstMarks = (editor: Editor) => editor.state.doc.firstChild!.firstChild!.marks;

describe("TextBackgroundColor extension", () => {
  let editor: Editor;

  afterEach(() => {
    editor?.destroy();
  });

  describe("commands", () => {
    it("sets a background color via setTextBackgroundColor", () => {
      editor = createEditor();
      editor.commands.selectAll();
      editor.commands.setTextBackgroundColor("#FFF59D");

      const mark = firstMarks(editor)[0];
      expect(mark.type.name).toBe("textStyle");
      expect(mark.attrs.backgroundColor).toBe("#FFF59D");
    });

    it.each(["yellow", "rgb(255, 245, 157)", "rgba(255,245,157,0.5)", "hsl(54, 100%, 81%)"])(
      "accepts %s",
      (color) => {
        editor = createEditor();
        editor.commands.selectAll();
        expect(editor.commands.setTextBackgroundColor(color)).toBe(true);
        expect(firstMarks(editor)[0].attrs.backgroundColor).toBe(color);
      }
    );

    it.each([
      "red;background-image:url(https://evil.example/x.png)",
      "url(x)",
      'red" onclick="x',
      "{brand.colors.primary}",
      "",
    ])("refuses %p, which the renderer would drop", (color) => {
      editor = createEditor();
      editor.commands.selectAll();

      expect(editor.commands.setTextBackgroundColor(color)).toBe(false);
      expect(firstMarks(editor)).toHaveLength(0);
    });

    it("removes the background color via unsetTextBackgroundColor", () => {
      editor = createEditor();
      editor.commands.selectAll();
      editor.commands.setTextBackgroundColor("#FFF59D");
      editor.commands.unsetTextBackgroundColor();

      expect(firstMarks(editor)).toHaveLength(0);
    });

    it("shares the textStyle mark with color and size, and keeps them when cleared", () => {
      editor = createEditor();
      editor.commands.selectAll();
      editor.commands.setColor("#d32f2f");
      editor.commands.setFontSize("18px");
      editor.commands.setTextBackgroundColor("#FFF59D");

      expect(firstMarks(editor)).toHaveLength(1);
      expect(firstMarks(editor)[0].attrs).toMatchObject({
        color: "#d32f2f",
        fontSize: "18px",
        backgroundColor: "#FFF59D",
      });

      editor.commands.unsetTextBackgroundColor();
      expect(firstMarks(editor)[0].attrs).toMatchObject({
        color: "#d32f2f",
        fontSize: "18px",
        backgroundColor: null,
      });
    });
  });

  describe("renderHTML / parseHTML", () => {
    it("paints the background color in the canvas", () => {
      editor = createEditor();
      editor.commands.selectAll();
      editor.commands.setTextBackgroundColor("#FFF59D");

      expect(editor.getHTML()).toContain("background-color: #FFF59D");
    });

    it("parses a pasted background-color into the mark", () => {
      editor = createEditor();
      editor.commands.setContent('<p><span style="background-color: #fff59d">Hello</span></p>');

      // jsdom normalizes the hex to rgb(); either is a literal color the renderer keeps.
      expect(firstMarks(editor)[0].attrs.backgroundColor).toMatch(
        /^(#fff59d|rgb\(255, 245, 157\))$/i
      );
    });

    it.each(["transparent", "rgba(0, 0, 0, 0)"])(
      "treats a pasted %s background as no background color",
      (bg) => {
        editor = createEditor();
        editor.commands.setContent(`<p><span style="background-color: ${bg}">Hello</span></p>`);

        expect(firstMarks(editor).every((m) => m.attrs.backgroundColor === null)).toBe(true);
      }
    );

    it("does not paint a stored value that isn't a single color", () => {
      editor = createEditor();
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Hello",
                marks: [{ type: "textStyle", attrs: { backgroundColor: "red;position:fixed" } }],
              },
            ],
          },
        ],
      });

      expect(editor.getHTML()).not.toContain("background-color");
      expect(editor.getHTML()).not.toContain("position");
    });
  });

  describe("enabled: false", () => {
    it("discards a pasted background-color", () => {
      editor = createEditor(false);
      editor.commands.setContent('<p><span style="background-color: #fff59d">Hello</span></p>');

      expect(firstMarks(editor).every((m) => m.attrs.backgroundColor === null)).toBe(true);
    });

    it("refuses setTextBackgroundColor", () => {
      editor = createEditor(false);
      editor.commands.selectAll();

      expect(editor.commands.setTextBackgroundColor("#FFF59D")).toBe(false);
      expect(editor.getHTML()).not.toContain("background-color");
    });

    it("still loads a stored background color, so it round-trips", () => {
      editor = createEditor(false);
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Hello",
                marks: [{ type: "textStyle", attrs: { backgroundColor: "#FFF59D" } }],
              },
            ],
          },
        ],
      });

      expect(firstMarks(editor)[0].attrs.backgroundColor).toBe("#FFF59D");
      expect(editor.getHTML()).toContain("background-color: #FFF59D");
    });
  });
});

describe("ExtensionKit", () => {
  it("leaves background color authoring off unless a canvas opts in", async () => {
    const { ExtensionKit } = await import("../extension-kit");
    const find = (kit: ReturnType<typeof ExtensionKit>) =>
      kit.find((e) => e?.name === "textBackgroundColor") as { options: { enabled: boolean } };

    expect(find(ExtensionKit()).options.enabled).toBe(false);
    expect(find(ExtensionKit({ backgroundColor: true })).options.enabled).toBe(true);
  });
});
