import { describe, expect, it } from "vitest";
import { convertElementalToTiptap } from "./convertElementalToTiptap/convertElementalToTiptap";
import { convertTiptapToElemental } from "./convertTiptapToElemental/convertTiptapToElemental";
import type { ElementalContent, ElementalNode } from "@/types/elemental.types";
import type { TiptapDoc } from "./convertTiptapToElemental/convertTiptapToElemental";
import { isCssColor, isTransparentColor } from "./cssValues";

const emailDoc = (elements: ElementalNode[]): ElementalContent => ({
  version: "2022-01-01",
  elements: [{ type: "channel", channel: "email", elements }],
});

const toTiptap = (elements: ElementalNode[]) =>
  convertElementalToTiptap(emailDoc(elements), { channel: "email" }) as TiptapDoc;

const roundTrip = (element: ElementalNode): ElementalNode =>
  convertTiptapToElemental(toTiptap([element]))[0];

/** The issue's repro (courier-designer#250). */
const repro: ElementalNode = {
  type: "text",
  elements: [
    { type: "string", content: "Due " },
    { type: "string", content: "1 December", background_color: "#FFF59D" },
  ],
};

describe("string-run background_color (courier-designer#250)", () => {
  describe("Elemental → Tiptap", () => {
    it("puts background_color on the textStyle mark as backgroundColor", () => {
      const paragraph = toTiptap([repro]).content![0];
      const run = paragraph.content!.find((n) => n.text === "1 December")!;

      expect(run.marks).toEqual([{ type: "textStyle", attrs: { backgroundColor: "#FFF59D" } }]);
      expect(paragraph.content!.find((n) => n.text === "Due ")!.marks ?? []).toEqual([]);
    });

    it("shares one textStyle mark with color and font size", () => {
      const paragraph = toTiptap([
        {
          type: "text",
          elements: [
            {
              type: "string",
              content: "Friday",
              bold: true,
              color: "#d32f2f",
              font_size: "18px",
              background_color: "#FFF59D",
            },
          ],
        },
      ]).content![0];

      expect(paragraph.content![0].marks).toEqual([
        { type: "bold" },
        {
          type: "textStyle",
          attrs: { color: "#d32f2f", fontSize: "18px", backgroundColor: "#FFF59D" },
        },
      ]);
    });
  });

  describe("Tiptap → Elemental", () => {
    it("writes background_color from the textStyle mark", () => {
      const doc: TiptapDoc = {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "Due " },
              {
                type: "text",
                text: "1 December",
                marks: [
                  {
                    type: "textStyle",
                    attrs: { color: null, fontSize: null, backgroundColor: "#FFF59D" },
                  },
                ],
              },
            ],
          },
        ],
      };

      expect(convertTiptapToElemental(doc)[0]).toMatchObject({
        type: "text",
        elements: [
          { type: "string", content: "Due " },
          { type: "string", content: "1 December", background_color: "#FFF59D" },
        ],
      });
    });

    it("writes no background_color key for a run without one", () => {
      const result = roundTrip({
        type: "text",
        elements: [{ type: "string", content: "plain" }],
      }) as unknown as {
        elements: Record<string, unknown>[];
      };
      expect(result.elements[0]).not.toHaveProperty("background_color");
    });
  });

  describe("round-trip", () => {
    it("preserves the issue's repro exactly", () => {
      expect(roundTrip(repro)).toMatchObject({
        elements: [
          { type: "string", content: "Due " },
          { type: "string", content: "1 December", background_color: "#FFF59D" },
        ],
      });
    });

    it("keeps background_color alongside bold and color", () => {
      expect(
        roundTrip({
          type: "text",
          elements: [
            {
              type: "string",
              content: "Friday",
              bold: true,
              color: "#d32f2f",
              background_color: "#FFF59D",
            },
          ],
        })
      ).toMatchObject({
        elements: [
          {
            type: "string",
            content: "Friday",
            bold: true,
            color: "#d32f2f",
            background_color: "#FFF59D",
          },
        ],
      });
    });

    it("keeps background_color on a link", () => {
      expect(
        roundTrip({
          type: "text",
          elements: [
            {
              type: "link",
              content: "pay now",
              href: "https://example.com",
              background_color: "#FFF59D",
            },
          ],
        })
      ).toMatchObject({
        elements: [{ type: "link", content: "pay now", background_color: "#FFF59D" }],
      });
    });

    it("keeps background_color on a variable inside a run that has one", () => {
      const result = roundTrip({
        type: "text",
        elements: [{ type: "string", content: "Due {{due_date}}", background_color: "#FFF59D" }],
      }) as unknown as { elements: Record<string, unknown>[] };

      expect(result.elements.every((e) => e.background_color === "#FFF59D")).toBe(true);
      expect(result.elements.map((e) => e.content).join("")).toBe("Due {{due_date}}");
    });

    it("does not merge adjacent runs that differ only in background_color", () => {
      const result = roundTrip({
        type: "text",
        elements: [
          { type: "string", content: "a" },
          { type: "string", content: "b", background_color: "#FFF59D" },
          { type: "string", content: "c", background_color: "#BBDEFB" },
        ],
      }) as { elements: unknown[] };

      expect(result.elements).toHaveLength(3);
    });

    it("loads the deprecated highlight field and saves it back as background_color", () => {
      const result = roundTrip({
        type: "text",
        elements: [
          { type: "string", content: "Due " },
          { type: "string", content: "1 December", highlight: "#FFF59D" },
        ],
      }) as unknown as { elements: Record<string, unknown>[] };

      expect(result.elements[1]).toMatchObject({
        content: "1 December",
        background_color: "#FFF59D",
      });
      expect(result.elements[1]).not.toHaveProperty("highlight");
    });

    it("prefers background_color when a run carries both", () => {
      const paragraph = toTiptap([
        {
          type: "text",
          elements: [
            { type: "string", content: "x", background_color: "#BBDEFB", highlight: "#FFF59D" },
          ],
        },
      ]).content![0];
      expect(paragraph.content![0].marks).toEqual([
        { type: "textStyle", attrs: { backgroundColor: "#BBDEFB" } },
      ]);
    });

    it("keeps an authored value as-is rather than stripping it on save", () => {
      // The renderer is the one that decides what it draws; dropping it here
      // would silently change the template on the next autosave.
      expect(
        roundTrip({
          type: "text",
          elements: [{ type: "string", content: "x", background_color: "lightyellow" }],
        })
      ).toMatchObject({
        elements: [{ type: "string", content: "x", background_color: "lightyellow" }],
      });
    });
  });
});

describe("isCssColor", () => {
  it.each([
    "#FFF59D",
    "#ff0",
    "yellow",
    "light-yellow",
    "rgb(1, 2, 3)",
    "rgba(1,2,3,0.5)",
    "hsl(54, 100%, 81%)",
    " #FFF59D ",
  ])("accepts %p", (value) => expect(isCssColor(value)).toBe(true));

  it.each([
    "red;color:blue",
    "url(x)",
    'red"',
    "red}a{",
    "{brand.colors.primary}",
    "#ggg",
    "",
    " ",
    null,
    3,
  ])("rejects %p", (value) => expect(isCssColor(value)).toBe(false));
});

describe("isTransparentColor", () => {
  it.each([
    "transparent",
    "TRANSPARENT",
    "rgba(0, 0, 0, 0)",
    "rgba(255,255,255,0.0)",
    "hsla(0, 0%, 0%, 0)",
  ])("is true for %p", (v) => expect(isTransparentColor(v)).toBe(true));
  it.each(["#FFF59D", "rgba(0, 0, 0, 0.5)", "rgb(0, 0, 0)", "white"])("is false for %p", (v) =>
    expect(isTransparentColor(v)).toBe(false)
  );
});
