import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(path.resolve(__dirname, "../../../styles.css"), "utf8");

const rule = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start === -1 ? "" : css.slice(start, css.indexOf("}", start));
};

const FRAME =
  ".courier-main-layout[data-dragging] .ProseMirror .draggable-item > div > .draggable-content-wrapper";

/**
 * Consecutive text blocks read as one body of text, so a drag frames every block and the
 * slot lines up with those frames.
 */
describe("block frames while dragging", () => {
  it("frames blocks only while the layout is marked as dragging", () => {
    expect(rule(FRAME)).toContain("position: relative");
    expect(css).toMatch(
      /draggable-content-wrapper \{\s*position: relative;\s*&::after \{[^}]*outline: 1px dashed var\(--courier-drop-frame-color\)/
    );
    // Painted, not laid out: no border that would change a block's size.
    expect(css).not.toMatch(/\[data-dragging\][^{]*\{[^}]*\bborder:/);
  });

  it("draws the drop target, the block whose slot is open, solid", () => {
    expect(css).toMatch(
      /\.draggable-item:has\(\s*> \.courier-drop-slot-motion:not\(\[data-closing\]\),\s*> \.courier-inline-drop-ghost:not\(\[data-closing\]\)\s*\)\s*> div\s*> \.draggable-content-wrapper::after \{\s*outline-style: solid;/
    );
  });

  it("leaves the dragged block, columns and list internals unframed", () => {
    for (const excluded of [
      ".draggable-item[data-drag-source]",
      ".react-renderer.node-column > .draggable-item",
      '[data-type="list"] .draggable-item',
    ]) {
      expect(css).toContain(excluded);
    }
  });

  it("fades the frames in only when motion is allowed", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.courier-main-layout\[data-dragging\][^{]*\{\s*animation: courier-drop-frame-in 120ms/
    );
  });

  it("stretches the slot to the frames' edges and corners", () => {
    const slot = rule(".courier-main-layout .courier-drop-slot-motion .courier-drop-slot");
    expect(slot).toContain("left: calc(-1 * var(--courier-drop-frame-x))");
    expect(slot).toContain("margin-right: calc(-2 * var(--courier-drop-frame-x))");
    expect(slot).toContain("border-radius: var(--courier-drop-frame-radius)");
  });
});
