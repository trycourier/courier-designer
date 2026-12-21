import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(path.resolve(__dirname, "../../../../styles.css"), "utf8");

// jsdom doesn't apply stylesheets, so this pins the rule itself. Being CSS `content`
// on a pseudo-element is what keeps the prompt out of the saved message.
describe("SMS empty-bubble placeholder", () => {
  it("prompts Write message... in an empty SMS paragraph", () => {
    expect(css).toMatch(
      /\.courier-sms-editor \.ProseMirror > \.react-renderer\.node-paragraph \.is-empty p::after \{\s*content: "Write message\.\.\.";/
    );
  });
});
