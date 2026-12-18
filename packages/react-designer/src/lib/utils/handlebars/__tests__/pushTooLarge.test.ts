import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { canvasBlockIndexByElement, canvasIssuesByBlock, hasCanvasHome } from "../canvasIssues";
import { collectTemplateIssues, PUSH_MAX_BYTES } from "../templateIssues";

const push = (elements: unknown[]): ElementalContent =>
  JSON.parse(
    JSON.stringify({
      version: "2022-01-01",
      elements: [{ type: "channel", channel: "push", elements }],
    })
  );

const meta = (title: string, locales?: Record<string, { title?: string }>) => ({
  type: "meta",
  title,
  ...(locales ? { locales } : {}),
});

const text = (content: string, locales?: Record<string, { content: string }>) => ({
  type: "text",
  content,
  ...(locales ? { locales } : {}),
});

const tooLarge = (content: ElementalContent) =>
  collectTemplateIssues(content).filter((issue) => issue.code === "push-too-large");

const chars = (n: number) => "a".repeat(n);

describe("push over the 4 KB APNs limit", () => {
  it("is 4 KB, as the push docs state", () => {
    expect(PUSH_MAX_BYTES).toBe(4096);
  });

  it.each([
    ["meta example", [meta("Order Confirmed!"), text("Your order is on its way.")]],
    ["channel example", [meta("Order Confirmed"), text("Order #{{data.order_id}} confirmed")]],
    [
      "conditional title example",
      [
        meta(
          '{{#if (condition data.use_case "==" "limit_increase")}}Your limit increase is ready{{else}}Your offer is ready{{/if}}'
        ),
        text("Track it in the app."),
      ],
    ],
  ])("says nothing for the docs' %s", (_label, elements) => {
    expect(tooLarge(push(elements))).toEqual([]);
  });

  it("allows a push at exactly 4,096 bytes", () => {
    expect(tooLarge(push([meta(chars(96)), text(chars(4000))]))).toEqual([]);
  });

  it("warns one byte over, on the body", () => {
    const content = push([meta(chars(96)), text(chars(4001))]);
    const issues = tooLarge(content);

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: "warning",
      channel: "push",
      field: "content",
      elementIndex: 1,
    });
    expect(issues[0].locale).toBeUndefined();
    expect(issues[0].message).toBe(
      "Shorten the body. The title and body come to 4,097 bytes, and APNs rejects a push over 4 KB (4,096 bytes), so it won't be delivered."
    );
    expect(hasCanvasHome(issues[0], "push")).toBe(true);
    const blocks = canvasIssuesByBlock(issues, "push", canvasBlockIndexByElement(content, "push"));
    expect(blocks[0].blockIndex).toBe(1);
  });

  it("counts bytes, not characters", () => {
    // 2,049 two-byte characters are 4,098 bytes.
    expect(tooLarge(push([meta("Hi"), text("é".repeat(2049))]))).toHaveLength(1);
    expect(tooLarge(push([meta("Hi"), text("é".repeat(2047))]))).toEqual([]);
  });

  it("leaves variables out of the count", () => {
    const body = `${chars(4000)}{{data.a_very_long_variable_name_that_is_not_text}}`;
    expect(tooLarge(push([meta("Hi"), text(body)]))).toEqual([]);
  });

  it("counts the longest if/else branch, not both", () => {
    const body = `{{#if data.vip}}${chars(3000)}{{else}}${chars(3000)}{{/if}}`;
    expect(tooLarge(push([meta("Hi"), text(body)]))).toEqual([]);
    const longer = `{{#if data.vip}}${chars(10)}{{else}}${chars(4100)}{{/if}}`;
    expect(tooLarge(push([meta("Hi"), text(longer)]))).toHaveLength(1);
  });

  it("ignores comments, including ones that hold }}", () => {
    const body = `{{!-- ${chars(5000)} }} --}}Track it in the app.`;
    expect(tooLarge(push([meta("Hi"), text(body)]))).toEqual([]);
  });

  it("joins a rich text body's string parts before measuring", () => {
    const rich = {
      type: "text",
      content: "",
      elements: [
        { type: "string", content: `{{#if data.vip}}${chars(3000)}` },
        { type: "string", content: `{{else}}${chars(3000)}{{/if}}` },
      ],
    };
    expect(tooLarge(push([meta("Hi"), rich]))).toEqual([]);
  });

  it("adds every body block and points at the biggest", () => {
    const issues = tooLarge(push([meta("Hi"), text(chars(1500)), text(chars(2600))]));
    expect(issues).toHaveLength(1);
    expect(issues[0].elementIndex).toBe(2);
  });

  it("points at the title when there is no body to cut", () => {
    const issues = tooLarge(push([meta(chars(4097))]));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ field: "title", elementIndex: 0 });
    expect(issues[0].message).toMatch(/^Shorten the title\./);
  });

  it("warns for a translation that goes over when the base does not", () => {
    const issues = tooLarge(
      push([
        meta("Shipped", { fr: { title: "Expédiée" } }),
        text("Short.", { fr: { content: chars(4100) } }),
      ])
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ locale: "fr", field: "content", elementIndex: 1 });
  });

  it("says nothing for a push written as raw", () => {
    const content = JSON.parse(
      JSON.stringify({
        version: "2022-01-01",
        elements: [{ type: "channel", channel: "push", raw: { title: "Hi", text: chars(5000) } }],
      })
    );
    expect(tooLarge(content)).toEqual([]);
  });
});
