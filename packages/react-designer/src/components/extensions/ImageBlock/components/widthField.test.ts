import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The design has one Width row (a number input); a second, slider row labelled
// "Width" read as a duplicate.
describe("the image Width setting", () => {
  const source = readFileSync(join(__dirname, "ImageBlockForm.tsx"), "utf8");

  it("is a single row, with no slider", () => {
    expect(source.match(/label="Width"/g)).toHaveLength(1);
    expect(source).not.toContain("<Slider");
  });
});
