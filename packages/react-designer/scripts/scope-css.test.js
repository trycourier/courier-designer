import { describe, it, expect } from "vitest";
import postcss from "postcss";
import { scopeCss, SCOPE_ROOTS } from "./scope-css.js";

const ROOTS = [".r", "[data-pop]"];
const INSIDE = ":where(.r, .r *, [data-pop], [data-pop] *)";
const ON_ROOTS = ":where(.r, [data-pop])";

const selectorsOf = (css) => {
  const out = [];
  postcss.parse(css).walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
    out.push(rule.selector);
  });
  return out;
};

describe("scopeCss", () => {
  it("confines the reset and its pseudo-elements to the designer", () => {
    const [selector] = selectorsOf(
      scopeCss("*, ::before, ::after { box-sizing: border-box; }", ROOTS)
    );
    expect(selector).toBe(`*${INSIDE}, ${INSIDE}::before, ${INSIDE}::after`);
  });

  it("moves document-level rules onto the designer's roots", () => {
    const selectors = selectorsOf(
      scopeCss("html, :host { line-height: 1.5; } body { margin: 0; } :root { --x: 1; }", ROOTS)
    );
    expect(selectors).toEqual([ON_ROOTS, ON_ROOTS, ON_ROOTS]);
  });

  it("drops document-rule declarations that would act differently on the roots", () => {
    const out = scopeCss(
      "html { line-height: 1.5; } body { margin: 0; line-height: inherit; color: var(--foreground); }",
      ROOTS
    );
    expect(out).toContain(`${ON_ROOTS} { line-height: 1.5; }`);
    expect(out).toContain(`${ON_ROOTS} { margin: 0; }`);
    expect(out).not.toContain("inherit");
    expect(out).not.toContain("var(--foreground)");
  });

  it("scopes element rules, utilities, variants and pseudo-elements on the styled element", () => {
    const css = [
      "h1 { font-size: inherit; }",
      ".courier-flex { display: flex; }",
      ".hover\\:courier-bg-accent:hover { color: red; }",
      "input::placeholder { opacity: 1; }",
      '.dark input[type="number"]::-webkit-inner-spin-button { filter: invert(1); }',
      "html.dark .theme-container { --x: 1; }",
    ].join("\n");
    expect(selectorsOf(scopeCss(css, ROOTS))).toEqual([
      `h1${INSIDE}`,
      `.courier-flex${INSIDE}`,
      `.hover\\:courier-bg-accent:hover${INSIDE}`,
      `input${INSIDE}::placeholder`,
      `.dark input[type="number"]${INSIDE}::-webkit-inner-spin-button`,
      `html.dark .theme-container${INSIDE}`,
    ]);
  });

  it("ties editor-canvas rules to the editor element with a short scope", () => {
    const css = [
      ".ProseMirror > p.is-empty::before { content: attr(data-placeholder); }",
      ".dark .ProseMirror h1 { color: white; }",
      ".tiptap:focus { outline: none; }",
    ].join("\n");
    expect(selectorsOf(scopeCss(css, ROOTS))).toEqual([
      ".ProseMirror:where(.r *) > p.is-empty::before",
      ".dark .ProseMirror:where(.r *) h1",
      ".tiptap:focus:where(.r *)",
    ]);
  });

  it("scopes rules inside media queries and leaves keyframe steps unscoped", () => {
    const out = scopeCss(
      "@media (min-width: 640px) { .sm\\:courier-flex { display: flex; } }\n@keyframes pop { 0% { opacity: 0 } 100% { opacity: 1 } }",
      ROOTS
    );
    expect(out).toContain(`.sm\\:courier-flex${INSIDE}`);
    // The frames are untouched; only the name gains the prefix.
    expect(out).toContain("@keyframes courier-pop { 0% { opacity: 0 } 100% { opacity: 1 } }");
  });

  it("prefixes keyframes and every animation that names them, so host keyframes don't clash", () => {
    const out = scopeCss(
      [
        "@keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }",
        "@keyframes enter { from { opacity: 0 } }",
        "@keyframes courier-spin { to { transform: rotate(360deg) } }",
        ".a { animation: fadeIn 500ms ease; }",
        ".b { animation-name: enter; }",
        ".c { animation: courier-spin 1s linear infinite; }",
        ".d { animation: fadeInSlow 1s; }",
      ].join("\n"),
      ROOTS
    );
    expect(out).toContain("@keyframes courier-fadeIn");
    expect(out).toContain("@keyframes courier-enter");
    expect(out).toContain("@keyframes courier-spin");
    expect(out).not.toMatch(/@keyframes (fadeIn|enter)\b/);
    expect(out).toContain("animation: courier-fadeIn 500ms ease");
    expect(out).toContain("animation-name: courier-enter");
    // Already prefixed: left alone, not doubled.
    expect(out).toContain("animation: courier-spin 1s linear infinite");
    expect(out).not.toContain("courier-courier-");
    // A name that only starts like a keyframe is not a match.
    expect(out).toContain("animation: fadeInSlow 1s");
    // Inline animations read the new name from a custom property on the roots.
    expect(out).toContain(
      `${ON_ROOTS} { --courier-animation-fadeIn: courier-fadeIn; --courier-animation-enter: courier-enter }`
    );
  });

  it("adds no specificity, so the host's own rules still win", () => {
    // Every added piece is inside :where(), which counts for nothing.
    const [selector] = selectorsOf(scopeCss("button { cursor: pointer; }", ROOTS));
    expect(selector.replace(INSIDE, "")).toBe("button");
  });

  it("matches inside the designer and its portals, and nowhere else", () => {
    const [selector] = selectorsOf(scopeCss("h1 { font-size: inherit; }", SCOPE_ROOTS));
    document.body.innerHTML = `
      <h1 id="host"></h1>
      <div class="theme-container"><h1 id="designer"></h1></div>
      <div data-tippy-root data-courier-portal><h1 id="tooltip"></h1></div>
      <div data-radix-popper-content-wrapper><div data-courier-portal><h1 id="popover"></h1></div></div>
      <div data-tippy-root><h1 id="host-tooltip"></h1></div>
      <div data-radix-popper-content-wrapper><div><h1 id="host-popover"></h1></div></div>
      <div class="ProseMirror"><h1 id="host-editor"></h1></div>
      <div class="theme-container dark"><div class="ProseMirror"><h1 id="designer-editor"></h1></div></div>`;
    const matches = (id) => document.getElementById(id).matches(selector);
    expect(matches("host")).toBe(false);
    expect(matches("designer")).toBe(true);
    expect(matches("tooltip")).toBe(true);
    expect(matches("popover")).toBe(true);
    // The host's own tooltips and popovers use the same libraries, unmarked.
    expect(matches("host-tooltip")).toBe(false);
    expect(matches("host-popover")).toBe(false);

    const [editorSelector] = selectorsOf(
      scopeCss(".dark .ProseMirror h1 { color: white; }", SCOPE_ROOTS)
    );
    const editorMatches = (id) => document.getElementById(id).matches(editorSelector);
    expect(editorMatches("host-editor")).toBe(false);
    expect(editorMatches("designer-editor")).toBe(true);
  });
});
