import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { canvasBlockIndexByElement, canvasIssuesByBlock, hasCanvasHome } from "../canvasIssues";
import { collectTemplateIssues } from "../templateIssues";

const push = (elements: unknown[], extra: Record<string, unknown> = {}): ElementalContent =>
  JSON.parse(
    JSON.stringify({
      version: "2022-01-01",
      elements: [{ type: "channel", channel: "push", elements, ...extra }],
    })
  );

const title = (text: string, locales?: Record<string, { title: string }>) => ({
  type: "meta",
  title: text,
  ...(locales ? { locales } : {}),
});

const text = (content: string, locales?: Record<string, { content: string }>) => ({
  type: "text",
  content,
  ...(locales ? { locales } : {}),
});

const emptyBody = (content: ElementalContent) =>
  collectTemplateIssues(content).filter((issue) => issue.code === "push-empty-body");

describe("push with no body text", () => {
  it("warns when the push has only a title", () => {
    const issues = emptyBody(push([title("Your order shipped and is on its way to you")]));

    expect(issues).toHaveLength(1);
    // Past the meta: the body block the editor adds under the title, not the title.
    expect(issues[0]).toMatchObject({ severity: "warning", channel: "push", elementIndex: 1 });
    expect(issues[0].locale).toBeUndefined();
    expect(hasCanvasHome(issues[0], "push")).toBe(true);
  });

  it("points at the empty body block when there is one", () => {
    const issues = emptyBody(push([title("Shipped"), text("")]));
    expect(issues).toHaveLength(1);
    expect(issues[0].elementIndex).toBe(1);
  });

  it.each([
    ["empty", ""],
    ["whitespace", "  \n "],
    ["a lone newline", "\n"],
  ])("treats a body that is %s as empty", (_label, content) => {
    expect(emptyBody(push([title("Shipped"), text(content)]))).toHaveLength(1);
  });

  it("says nothing when the body has text", () => {
    expect(emptyBody(push([title("Shipped"), text("Track it in the app.")]))).toEqual([]);
  });

  it("counts text nested in a rich text body", () => {
    const rich = {
      type: "text",
      content: "",
      elements: [{ type: "string", content: "Track it in the app." }],
    };
    expect(emptyBody(push([title("Shipped"), rich]))).toEqual([]);
  });

  it("warns for a locale whose translated body is empty", () => {
    const issues = emptyBody(
      push([
        title("Shipped", { fr_CA: { title: "Expédiée" } }),
        text("Track it in the app.", { fr_CA: { content: " " } }),
      ])
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ locale: "fr_CA", severity: "warning" });
  });

  it("says nothing for a locale that only translates the title", () => {
    const issues = emptyBody(
      push([title("Shipped", { fr_CA: { title: "Expédiée" } }), text("Track it in the app.")])
    );
    expect(issues).toEqual([]);
  });

  it("reports an empty base body once, not again for each locale", () => {
    const issues = emptyBody(push([title("Shipped", { fr_CA: { title: "Expédiée" } }), text("")]));
    expect(issues).toHaveLength(1);
    expect(issues[0].locale).toBeUndefined();
  });

  // The send's plain renderer writes a button as "label: url", an image as its
  // URL and a divider as "---", so none of these leaves the body empty.
  it.each([
    ["a button", { type: "action", content: "Open app", href: "https://example.com" }],
    ["an image", { type: "image", src: "https://example.com/a.png" }],
    ["a divider", { type: "divider" }],
  ])("says nothing when the body is %s", (_label, element) => {
    expect(emptyBody(push([title("Shipped"), element]))).toEqual([]);
  });

  // HTML is dropped outside email, so it sends nothing in a push.
  it("warns when the body is only an HTML block", () => {
    const html = { type: "html", content: "<p>Track it in the app.</p>" };
    expect(emptyBody(push([title("Shipped"), html]))).toHaveLength(1);
  });

  it("counts text inside a list", () => {
    const list = {
      type: "list",
      list_type: "unordered",
      elements: [{ type: "list-item", elements: [{ type: "string", content: "Track it" }] }],
    };
    expect(emptyBody(push([title("Shipped"), list]))).toEqual([]);
  });

  it("leaves a push written as raw alone", () => {
    const content = JSON.parse(
      JSON.stringify({
        version: "2022-01-01",
        elements: [{ type: "channel", channel: "push", raw: { title: "Shipped" } }],
      })
    ) as ElementalContent;
    expect(emptyBody(content)).toEqual([]);
  });

  it("does not check other channels", () => {
    const content = JSON.parse(
      JSON.stringify({
        version: "2022-01-01",
        elements: [{ type: "channel", channel: "inbox", elements: [title("Shipped")] }],
      })
    ) as ElementalContent;
    expect(emptyBody(content)).toEqual([]);
  });
});

describe("push empty body on the canvas", () => {
  it("pins a title-only push's issue to the body block under the title", () => {
    const content = push([title("Shipped")]);
    const blocks = canvasIssuesByBlock(
      emptyBody(content),
      "push",
      canvasBlockIndexByElement(content, "push")
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0].blockIndex).toBe(1);
  });

  it("keeps a long-title issue on the title block", () => {
    const content = push([title("a".repeat(61))]);
    const issues = collectTemplateIssues(content).filter((i) => i.code === "push-long-title");
    const blocks = canvasIssuesByBlock(issues, "push", canvasBlockIndexByElement(content, "push"));
    expect(blocks[0].blockIndex).toBe(0);
  });
});

describe("push empty body wording", () => {
  it("says the push shows only the title, and names OneSignal", () => {
    const [issue] = emptyBody(push([title("Shipped")]));
    expect(issue.message).toBe(
      "Add body text. Without it, the push shows only the title, and some providers, like OneSignal, reject it."
    );
  });
});
