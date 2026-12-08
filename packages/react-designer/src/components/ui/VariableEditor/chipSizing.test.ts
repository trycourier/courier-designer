import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";
import nested from "postcss-nested";
import { describe, expect, it } from "vitest";

// jsdom has no layout, so the sizing contract is asserted on the stylesheet;
// the rendered geometry is checked in a browser.
const source = fs.readFileSync(path.resolve(__dirname, "../../../styles.css"), "utf8");
const root = postcss([nested]).process(source, { from: undefined }).root;

/** Declarations of every rule whose selector list contains `selector` exactly. */
function decls(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  root.walkRules((rule) => {
    const selectors = rule.selectors.map((s) => s.replace(/\s+/g, " ").trim());
    if (!selectors.includes(selector)) return;
    rule.each((node) => {
      if (node.type === "decl") out[node.prop] = node.value;
    });
  });
  return out;
}

describe("variable chip sizing", () => {
  const chip = decls(".courier-variable-chip");

  it("takes the surrounding text's size and face, so heading, body and subject chips scale", () => {
    expect(chip["font-size"]).toBe("1em");
    expect(chip["font-family"]).toBe("inherit");
    // A unitless 1 keeps the chip at 1em + 4px at every size, which fits a
    // 14/18 body line without growing it.
    expect(chip["line-height"]).toBe("1");
    expect(chip.padding).toBe("1px 6px 1px 4px");
  });

  it("keeps a heading's own weight", () => {
    expect(decls(":is(h1, h2, h3, h4, h5, h6) .courier-variable-chip")["font-weight"]).toBe(
      "inherit"
    );
  });

  it("sizes the icon in em, so it grows with the text", () => {
    const icon = decls(".courier-variable-chip > span:first-child > svg");
    expect(icon.width).toMatch(/em$/);
    expect(icon.height).toMatch(/em$/);
    expect(icon.width).toBe(icon.height);
  });

  it("caps the chip at 200px with a plain length", () => {
    // A percentage is cyclic inside the node view's inline-block: the wrapper
    // sized to the uncapped chip and left a gap after the truncated one.
    expect(chip["max-width"]).toBe("var(--courier-variable-chip-max-width, 200px)");
  });

  it("truncates the label on one line instead of wrapping it", () => {
    const label = decls(".courier-variable-chip > span:last-child");
    expect(label["white-space"]).toBe("nowrap");
    expect(label["text-overflow"]).toBe("ellipsis");
    expect(label.overflow).toBe("hidden");
    // Without it a flex item will not shrink below its text, and nothing ellipses.
    expect(label["min-width"]).toBe("0");
  });

  it("uncaps a chip being typed in, so the caret is never behind an ellipsis", () => {
    const editing = decls(".courier-variable-chip.courier-variable-chip-editing");
    expect(editing["max-width"]).toBe("100%");
    expect(
      decls(".courier-variable-chip.courier-variable-chip-editing > span:last-child")[
        "text-overflow"
      ]
    ).toBe("clip");
  });
});

describe("variable chip layering", () => {
  it("sits at 0 at rest, so it cannot paint over a floating toolbar or popover", () => {
    expect(decls(".courier-variable-chip")["z-index"]).toBe("0");
  });

  it("steps one above the email's elements while it is being typed in", () => {
    expect(decls(".courier-variable-chip.courier-variable-chip-editing")["z-index"]).toBe("1");
  });

  it("does the same for the expression chip", () => {
    expect(decls(".courier-handlebars-chip")["z-index"]).toBe("0");
    expect(decls(".courier-handlebars-chip:focus-within")["z-index"]).toBe("1");
  });
});

describe("variable chip states", () => {
  it("draws the warning triangle after the label", () => {
    const icon = decls(".courier-variable-chip.courier-variable-chip-warning::before");
    expect(icon.order).toBe("3");
    expect(icon.mask).toContain("--courier-chip-warning-icon");
    expect(icon["background-color"]).toBe("currentColor");
  });
});

describe("expression chip matches the variable chip's frame", () => {
  it("shares size, padding, radius and line height, so the two sit level", () => {
    const variable = decls(".courier-variable-chip");
    const expression = decls(".courier-handlebars-chip");
    for (const prop of [
      "font-size",
      "line-height",
      "padding",
      "border-radius",
      "border",
      "vertical-align",
      "top",
    ]) {
      expect(expression[prop], prop).toBe(variable[prop]);
    }
  });
});

describe("variable chip baseline", () => {
  it("lifts the middle-aligned chip so its label sits on the text's baseline", () => {
    const chip = decls(".courier-variable-chip");
    expect(chip["vertical-align"]).toBe("middle");
    // Relative to the chip's own size, so heading and body chips both land.
    expect(chip.top).toBe("-0.09em");
  });

  it("does not shift the variable input's wrapper a second time", () => {
    // A middle-aligned wrapper nudged by -1px left subject chips ~1.4px low.
    const wrapper = decls(".variable-input-placeholder .ProseMirror .node-variable");
    expect(wrapper["vertical-align"]).toBe("baseline");
    expect(wrapper.top).toBeUndefined();
  });
});
