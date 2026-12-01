import { describe, it, expect } from "vitest";
import { Editor } from "@tiptap/core";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import type { ElementalContent, ElementalNode } from "@/types/elemental.types";
import { convertElementalToTiptap } from "./convertElementalToTiptap";

const MARKED = "X2 **bold** _i_ ~s~ +u+ tail";

const doc = (channel: string, elements: ElementalNode[]): ElementalContent => ({
  version: "2022-01-01",
  elements: [{ type: "channel", channel, elements }],
});

// SMS/Push/In-app editors run without formatting marks; a mark in the converted doc
// makes Tiptap discard the whole document (C-21259, C-23104).
describe("plain-text channels keep markdown markers as text", () => {
  it.each([
    [
      "sms",
      [
        { type: "text", content: "X1 plain" },
        { type: "text", content: MARKED },
      ],
    ],
    [
      "push",
      [
        { type: "meta", title: "P" },
        { type: "text", content: MARKED },
      ],
    ],
    [
      "inbox",
      [
        { type: "meta", title: "Heading **bold**" },
        { type: "text", content: MARKED },
      ],
    ],
  ] as [string, ElementalNode[]][])("%s editor loads every block", (channel, elements) => {
    const content = convertElementalToTiptap(doc(channel, elements));
    const editor = new Editor({ extensions: ExtensionKit({ textMarks: "plain-text" }), content });

    expect(editor.getText()).toContain(MARKED);
    editor.destroy();
  });

  it("sms keeps variables as chips", () => {
    const content = convertElementalToTiptap(
      doc("sms", [{ type: "text", content: "**{{name}}** hi" }])
    );
    const inline = content.content[0].content ?? [];

    expect(inline.map((n) => n.type)).toEqual(["text", "variable", "text"]);
  });

  it("email still parses markdown into marks", () => {
    const content = convertElementalToTiptap(doc("email", [{ type: "text", content: MARKED }]));
    const marks = (content.content[0].content ?? []).flatMap((n) => n.marks ?? []);

    expect(marks.map((m) => m.type)).toEqual(["bold", "italic", "strike", "underline"]);
  });
});

// Flags are written as the text each channel's backend render already delivers (C-23112).
describe("plain-text channels load formatting flags", () => {
  const FLAGGED: ElementalNode = {
    type: "text",
    elements: [
      { type: "string", content: "B", bold: true },
      { type: "string", content: " I", italic: true },
      { type: "string", content: " S", strikethrough: true },
      { type: "string", content: " U", underline: true },
      { type: "string", content: " all ", bold: true, italic: true, strikethrough: true },
      { type: "string", content: "{{name}}", italic: true },
    ],
  };

  it.each([
    ["sms", "B I S U all {{name}}"],
    ["push", "B I S U all {{name}}"],
    ["inbox", "**B** _I_ ~~S~~ U ~~_**all**_~~ _{{name}}_"],
  ])("%s", (channel, expected) => {
    const content = convertElementalToTiptap(doc(channel, [FLAGGED]));
    const editor = new Editor({ extensions: ExtensionKit({ textMarks: "plain-text" }), content });
    const inline = content.content[0].content ?? [];
    const text = inline
      .map((n) => (n.type === "variable" ? `{{${n.attrs?.id}}}` : (n.text ?? "")))
      .join("");

    expect(text).toBe(expected);
    expect(inline.flatMap((n) => n.marks ?? [])).toEqual([]);
    expect(editor.getText()).not.toBe("");
    editor.destroy();
  });

  it("inbox leaves $ patterns in content alone", () => {
    const strings = ["Earn $$$ today", " a $& b ", "x $' y"];
    const content = convertElementalToTiptap(
      doc("inbox", [
        {
          type: "text",
          elements: strings.map((c, i) => ({ type: "string", content: c, bold: i === 1 })),
        },
      ])
    );
    const text = (content.content[0].content ?? []).map((n) => n.text ?? "").join("");

    expect(text).toBe("Earn $$$ today **a $& b** x $' y");
  });

  it("email still maps flags to marks", () => {
    const content = convertElementalToTiptap(doc("email", [FLAGGED]));
    const marks = (content.content[0].content ?? []).flatMap((n) => n.marks ?? []);

    expect(marks.map((m) => m.type)).toEqual(
      expect.arrayContaining(["bold", "italic", "strike", "underline"])
    );
  });
});
