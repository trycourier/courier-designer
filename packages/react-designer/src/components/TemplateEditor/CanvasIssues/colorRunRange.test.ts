import { Schema } from "@tiptap/pm/model";
import { describe, expect, it } from "vitest";
import { colorRunRange } from "./issueReveal";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "inline*" },
    variable: { group: "inline", inline: true, atom: true, attrs: { id: { default: "" } } },
  },
  marks: {
    textStyle: { attrs: { color: { default: null } } },
    bold: {},
  },
});

const colored = (color: string) => schema.mark("textStyle", { color });
const t = (text: string, color?: string) => schema.text(text, color ? [colored(color)] : []);

describe("colorRunRange", () => {
  it("covers the run drawn in the colour, chips included", () => {
    // Block at 0: its content starts at 1. "Hi " = 1–4, "faint " 4–10, chip 10–11, "!" 11–12.
    const block = schema.node("paragraph", null, [
      t("Hi "),
      t("faint ", "#d4d4d4"),
      schema.node("variable", { id: "name" }, undefined, [colored("#d4d4d4")]),
      t("!", "#000000"),
    ]);
    expect(colorRunRange(block, 0, "#d4d4d4")).toEqual({ from: 4, to: 11 });
  });

  it("takes the first run when the colour comes back later", () => {
    const block = schema.node("paragraph", null, [t("a", "#eee"), t("b"), t("c", "#eee")]);
    expect(colorRunRange(block, 10, "#eee")).toEqual({ from: 11, to: 12 });
  });

  it("finds nothing for a colour the block doesn't use", () => {
    const block = schema.node("paragraph", null, [t("a", "#000")]);
    expect(colorRunRange(block, 0, "#eee")).toBeUndefined();
    expect(colorRunRange(block, 0, "")).toBeUndefined();
  });
});
