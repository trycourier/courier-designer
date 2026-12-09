import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { applyLocaleToContent } from "./applyLocaleToContent";

const channel = (extra: Record<string, unknown>): ElementalContent => {
  const content: unknown = {
    version: "2022-01-01",
    elements: [{ type: "channel", channel: "email", elements: [], ...extra }],
  };
  return content as ElementalContent;
};

const emailOf = (content: unknown) =>
  (content as { elements: Record<string, unknown>[] }).elements[0];

// F-009: the send swaps a localized `raw` in whole (backend
// interpolate-locales.ts), so a translation without `transformers` sends its
// braces verbatim. Merging kept the base transformers and hid that.
describe("applyLocaleToContent — raw", () => {
  it("replaces raw wholesale, as the send does", () => {
    const localized = applyLocaleToContent(
      channel({
        raw: { html: "<p>Hello {{data.name}}</p>", transformers: ["handlebars"] },
        locales: { fr: { raw: { html: "<p>Bonjour {{data.name}}</p>" } } },
      }),
      "fr"
    );
    expect(emailOf(localized).raw).toEqual({ html: "<p>Bonjour {{data.name}}</p>" });
  });

  it("only swaps raw in where the node already has one", () => {
    const localized = applyLocaleToContent(
      channel({ locales: { fr: { raw: { html: "<p>Bonjour</p>" } } } }),
      "fr"
    );
    expect(emailOf(localized).raw).toBeUndefined();
  });
});

// The send replaces a rich text node's `elements` with a translated `content`
// string (interpolate-locales.ts), so the base-language runs must not linger.
describe("applyLocaleToContent — text translated as plain content", () => {
  const richText = (locales: Record<string, unknown>) =>
    channel({
      elements: [
        {
          type: "text",
          content: "",
          elements: [{ type: "string", content: "Track it in the app." }],
          locales,
        },
      ],
    });
  const firstText = (content: unknown) =>
    (emailOf(content).elements as Record<string, unknown>[])[0];

  it("drops the base elements when a translation gives plain content", () => {
    const text = firstText(applyLocaleToContent(richText({ fr: { content: "Suivez-la." } }), "fr"));
    expect(text.content).toBe("Suivez-la.");
    expect(text.elements).toBeUndefined();
  });

  it("drops them for an empty translation too", () => {
    const text = firstText(applyLocaleToContent(richText({ fr: { content: "" } }), "fr"));
    expect(text.content).toBe("");
    expect(text.elements).toBeUndefined();
  });

  it("keeps translated elements when the translation gives both", () => {
    const elements = [{ type: "string", content: "Suivez-la." }];
    const text = firstText(
      applyLocaleToContent(richText({ fr: { content: "x", elements } }), "fr")
    );
    expect(text.elements).toEqual(elements);
  });
});
