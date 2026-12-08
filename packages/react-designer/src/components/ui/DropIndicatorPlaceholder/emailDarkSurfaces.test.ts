import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(path.resolve(__dirname, "../../../styles.css"), "utf8");

const rule = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start === -1 ? "" : css.slice(start, css.indexOf("}", start));
};

/**
 * The email body stays white in dark mode. Surfaces drawn inside it from theme
 * tokens took the dark values: the drop slot became a navy bar and the empty
 * image panel a dark box on the white email.
 */
describe("surfaces on the email body in dark mode", () => {
  it("keeps the drop slot's light accent tint", () => {
    const slot = rule(".dark .courier-email-editor .courier-drop-slot");
    expect(slot).toContain('background-color: theme("colors.blue.50")');
    expect(slot).toContain('color: theme("colors.blue.600")');
  });

  // A host's `theme={darkTheme}` sets the dark tokens without the `.dark` class,
  // so a `.dark`-scoped override left the panel dark on the white body.
  it("keeps the empty image panel on the light tokens, whatever the host theme", () => {
    const start = css.search(/^\.courier-email-editor \.courier-empty-image \{/m);
    expect(start, "an unscoped rule").toBeGreaterThan(-1);
    const panel = css.slice(start, css.indexOf("}", start));
    for (const token of ["--secondary", "--foreground", "--muted-foreground", "--background"]) {
      expect(panel, token).toContain(`${token}: theme("colors.`);
    }
  });
});
