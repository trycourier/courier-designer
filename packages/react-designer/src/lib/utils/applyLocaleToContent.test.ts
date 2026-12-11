import { describe, expect, it } from "vitest";
import type { ElementalContent } from "@/types/elemental.types";
import { applyLocaleToContent } from "./applyLocaleToContent";
import { convertElementalToTiptap } from "./convertElementalToTiptap";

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

// C-23496: Studio saves an unformatted list-item translation as `content`, but
// the item's text lives in `elements`, which the preview reads first. The send
// was fixed in backend interpolate-locales.ts; the preview has to match.
describe("applyLocaleToContent — list-item content translation", () => {
  const listContent = (item: Record<string, unknown>) =>
    channel({ elements: [{ type: "list", list_type: "unordered", elements: [item] }] });

  const firstItem = (content: unknown) =>
    (emailOf(content).elements as { elements: Record<string, unknown>[] }[])[0].elements[0];

  it("replaces the item's text with the translation", () => {
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [
          { type: "string", content: "Review your " },
          { type: "link", content: "limit", href: "https://example.com" },
        ],
        locales: { fr_CA: { content: "Vérifiez votre limite" } },
      }),
      "fr_CA"
    );
    expect(firstItem(localized).elements).toEqual([
      { type: "string", content: "Vérifiez votre limite" },
    ]);
  });

  it("keeps a nested sub-list after the translated text", () => {
    const nested = { type: "list", list_type: "unordered", elements: [] };
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [{ type: "string", content: "Parent" }, nested],
        locales: { fr_CA: { content: "Parent FR" } },
      }),
      "fr_CA"
    );
    expect(firstItem(localized).elements).toEqual([
      { type: "string", content: "Parent FR" },
      nested,
    ]);
  });

  it("keeps an inline image in place and drops later text children", () => {
    const img = { type: "img", src: "https://example.com/i.png" };
    const nested = { type: "list", list_type: "unordered", elements: [] };
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [
          img,
          { type: "string", content: "Review your " },
          { type: "link", content: "limit", href: "https://example.com" },
          nested,
        ],
        locales: { fr_CA: { content: "Vérifiez votre limite" } },
      }),
      "fr_CA"
    );
    expect(firstItem(localized).elements).toEqual([
      img,
      { type: "string", content: "Vérifiez votre limite" },
      nested,
    ]);
  });

  it("puts the translation first when the item has no text children", () => {
    const nested = { type: "list", list_type: "unordered", elements: [] };
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [nested],
        locales: { fr_CA: { content: "Parent FR" } },
      }),
      "fr_CA"
    );
    expect(firstItem(localized).elements).toEqual([
      { type: "string", content: "Parent FR" },
      nested,
    ]);
  });

  it("lets a locale with elements take precedence", () => {
    const frElements = [{ type: "string", content: "Gras", bold: true }];
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [{ type: "string", content: "Bold" }],
        locales: { fr_CA: { content: "ignored", elements: frElements } },
      }),
      "fr_CA"
    );
    expect(firstItem(localized).elements).toEqual(frElements);
  });

  it("leaves the item alone for another locale", () => {
    const item = {
      type: "list-item",
      elements: [{ type: "string", content: "English" }],
      locales: { fr_CA: { content: "Français" } },
    };
    const localized = applyLocaleToContent(listContent(item), "es");
    expect(firstItem(localized).elements).toEqual(item.elements);
  });

  it("renders the French text in the preview document", () => {
    const localized = applyLocaleToContent(
      listContent({
        type: "list-item",
        elements: [{ type: "string", content: "English bullet" }],
        locales: { fr_CA: { content: "Puce en français" } },
      }),
      "fr_CA"
    );
    const doc = JSON.stringify(convertElementalToTiptap(localized, { channel: "email" }));
    expect(doc).toContain("Puce en français");
    expect(doc).not.toContain("English bullet");
  });
});
