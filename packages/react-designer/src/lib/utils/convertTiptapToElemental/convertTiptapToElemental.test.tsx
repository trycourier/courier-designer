import { describe, it, expect } from "vitest";
import { convertTiptapToElemental } from "./convertTiptapToElemental";
import type { TiptapDoc, TiptapNode } from "./convertTiptapToElemental";

describe("convertTiptapToElemental", () => {
  const createTiptapDoc = (content: TiptapNode[]): TiptapDoc => ({
    type: "doc",
    content,
  });

  it("should handle empty document", () => {
    const tiptap = createTiptapDoc([]);
    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([]);
  });

  it("should convert simple paragraph", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Hello world",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Hello world" }],
      },
    ]);
  });

  it("should convert paragraph with text alignment", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        attrs: {
          textAlign: "center",
        },
        content: [
          {
            type: "text",
            text: "Centered text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "center",
        elements: [{ type: "string", content: "Centered text" }],
      },
    ]);
  });

  it("should convert paragraph with justify alignment to full", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        attrs: {
          textAlign: "justify",
        },
        content: [
          {
            type: "text",
            text: "Justified text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "full",
        elements: [{ type: "string", content: "Justified text" }],
      },
    ]);
  });

  it("should convert paragraph with styling attributes", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        attrs: {
          backgroundColor: "#00ff00",
          paddingVertical: 10,
          paddingHorizontal: 20,
        },
        content: [
          {
            type: "text",
            text: "Styled text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Styled text" }],
        background_color: "#00ff00",
        padding: "10px 20px",
      },
    ]);
  });

  it("should convert paragraph with border attributes", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        attrs: {
          borderColor: "#ff0000",
          borderWidth: 2,
        },
        content: [
          {
            type: "text",
            text: "Bordered text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Bordered text" }],
        border_size: "2px",
        border_color: "#ff0000",
      },
    ]);
  });

  it("should convert heading level 1", () => {
    const tiptap = createTiptapDoc([
      {
        type: "heading",
        attrs: {
          level: 1,
        },
        content: [
          {
            type: "text",
            text: "Main heading",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Main heading" }],
        text_style: "h1",
      },
    ]);
  });

  it("should convert heading level 2", () => {
    const tiptap = createTiptapDoc([
      {
        type: "heading",
        attrs: {
          level: 2,
        },
        content: [
          {
            type: "text",
            text: "Sub heading",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Sub heading" }],
        text_style: "h2",
      },
    ]);
  });

  it("should convert heading with styling", () => {
    const tiptap = createTiptapDoc([
      {
        type: "heading",
        attrs: {
          level: 1,
          textAlign: "center",
          paddingVertical: 15,
          paddingHorizontal: 0,
        },
        content: [
          {
            type: "text",
            text: "Styled heading",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "center",
        elements: [{ type: "string", content: "Styled heading" }],
        text_style: "h1",
        padding: "15px 0px",
      },
    ]);
  });

  it("should convert blockquote", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "This is a quote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "This is a quote",
      },
    ]);
  });

  it("should convert blockquote with styling", () => {
    // Note: textAlign is stored on the child paragraph/heading, not on the blockquote itself.
    // The TextAlign extension only applies to paragraph and heading types.
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        attrs: {
          borderColor: "#cccccc",
        },
        content: [
          {
            type: "paragraph",
            attrs: {
              textAlign: "center",
            },
            content: [
              {
                type: "text",
                text: "Styled quote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "Styled quote",
        align: "center",
        border_color: "#cccccc",
      },
    ]);
  });

  it("should convert blockquote with heading to quote with text_style", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "heading",
            attrs: {
              level: 1,
            },
            content: [
              {
                type: "text",
                text: "Heading in blockquote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "Heading in blockquote",
        text_style: "h1",
      },
    ]);
  });

  it("should convert blockquote with h2 heading to quote with text_style h2", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "heading",
            attrs: {
              level: 2,
            },
            content: [
              {
                type: "text",
                text: "H2 in blockquote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "H2 in blockquote",
        text_style: "h2",
      },
    ]);
  });

  it("should convert blockquote with h3 heading to quote with text_style subtext", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "heading",
            attrs: {
              level: 3,
            },
            content: [
              {
                type: "text",
                text: "H3 in blockquote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "H3 in blockquote",
        text_style: "h3",
      },
    ]);
  });

  it("should convert image block", () => {
    const tiptap = createTiptapDoc([
      {
        type: "imageBlock",
        attrs: {
          sourcePath: "https://example.com/image.jpg",
          alt: "Example image",
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "image",
        src: "https://example.com/image.jpg",
        alt_text: "Example image",
      },
    ]);
  });

  it("should convert image block with all attributes", () => {
    const tiptap = createTiptapDoc([
      {
        type: "imageBlock",
        attrs: {
          sourcePath: "https://example.com/image.jpg",
          alt: "Example image",
          link: "https://example.com",
          textAlign: "center",
          width: "300px",
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "image",
        src: "https://example.com/image.jpg",
        alt_text: "Example image",
        href: "https://example.com",
        width: "300px%", // Implementation adds % suffix to the original value
      },
    ]);
  });

  it("should convert button node", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Click me",
          link: "https://example.com",
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Click me",
        href: "https://example.com",
        align: "center", // Implementation always adds default alignment
      },
    ]);
  });

  it("should convert button node with all attributes", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Styled button",
          link: "https://example.com",
          actionId: "btn1",
          style: "button",
          textAlign: "center",
          backgroundColor: "#0066cc",
          textColor: "#ffffff",
          paddingVertical: 12,
          paddingHorizontal: 24,
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Styled button",
        href: "https://example.com",
        style: "button",
        align: "center",
        background_color: "#0066cc",
        color: "#ffffff",
        padding: "12px 24px",
      },
    ]);
  });

  it("should serialize disable_tracking on an action when disableTracking is set", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Click me",
          link: "https://example.com",
          disableTracking: true,
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Click me",
        href: "https://example.com",
        disable_tracking: true,
        align: "center",
      },
    ]);
  });

  it("should NOT emit disable_tracking on an action when disableTracking is false/unset", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Click me",
          link: "https://example.com",
          disableTracking: false,
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);
    expect(result[0]).not.toHaveProperty("disable_tracking");
  });

  it("should serialize button content from nested text nodes when present", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Fallback label",
          link: "https://example.com",
        },
        content: [
          { type: "text", text: "Primary" },
          { type: "text", text: " CTA" },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Primary CTA",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should serialize button content with variables correctly", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Register dfg {{test}} fgx {{hey}}",
          link: "https://example.com",
        },
        content: [
          { type: "text", text: "Register dfg " },
          { type: "variable", attrs: { id: "test" } },
          { type: "text", text: " fgx " },
          { type: "variable", attrs: { id: "hey" } },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Register dfg {{test}} fgx {{hey}}",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should serialize button with variable-only content: {{variable}}", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "{{variable}}",
          link: "https://example.com",
        },
        content: [{ type: "variable", attrs: { id: "variable" } }],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "{{variable}}",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should serialize button with text and variable: Test {{variable}}", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Test {{variable}}",
          link: "https://example.com",
        },
        content: [
          { type: "text", text: "Test " },
          { type: "variable", attrs: { id: "variable" } },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Test {{variable}}",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should serialize button with plain text only: Test only", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Test only",
          link: "https://example.com",
        },
        content: [{ type: "text", text: "Test only" }],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Test only",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should serialize button with multiple variables: {{multiple}} {{variables}} on template", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "{{multiple}} {{variables}} on template",
          link: "https://example.com",
        },
        content: [
          { type: "variable", attrs: { id: "multiple" } },
          { type: "text", text: " " },
          { type: "variable", attrs: { id: "variables" } },
          { type: "text", text: " on template" },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "{{multiple}} {{variables}} on template",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should fall back to label attribute when button node content array is empty", () => {
    const tiptap = createTiptapDoc([
      {
        type: "button",
        attrs: {
          label: "Attribute only label",
          link: "https://example.com",
        },
        content: [],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "action",
        content: "Attribute only label",
        href: "https://example.com",
        align: "center",
      },
    ]);
  });

  it("should convert divider node", () => {
    const tiptap = createTiptapDoc([
      {
        type: "divider",
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "divider",
      },
    ]);
  });

  it("should convert divider node with styling", () => {
    const tiptap = createTiptapDoc([
      {
        type: "divider",
        attrs: {
          color: "#cccccc",
          size: 2,
          padding: 20,
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "divider",
        color: "#cccccc",
        border_width: "2px",
        padding: "20px 0px",
      },
    ]);
  });

  it("should convert text with bold marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "This is ",
          },
          {
            type: "text",
            text: "bold",
            marks: [{ type: "bold" }],
          },
          {
            type: "text",
            text: " text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "This is " },
          { type: "string", content: "bold", bold: true },
          { type: "string", content: " text" },
        ],
      },
    ]);
  });

  it("should convert text with italic marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "This is ",
          },
          {
            type: "text",
            text: "italic",
            marks: [{ type: "italic" }],
          },
          {
            type: "text",
            text: " text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "This is " },
          { type: "string", content: "italic", italic: true },
          { type: "string", content: " text" },
        ],
      },
    ]);
  });

  it("should convert text with underline marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "This is ",
          },
          {
            type: "text",
            text: "underlined",
            marks: [{ type: "underline" }],
          },
          {
            type: "text",
            text: " text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "This is " },
          { type: "string", content: "underlined", underline: true },
          { type: "string", content: " text" },
        ],
      },
    ]);
  });

  it("should convert text with strikethrough marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "This is ",
          },
          {
            type: "text",
            text: "strikethrough",
            marks: [{ type: "strike" }],
          },
          {
            type: "text",
            text: " text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "This is " },
          { type: "string", content: "strikethrough", strikethrough: true },
          { type: "string", content: " text" },
        ],
      },
    ]);
  });

  it("should convert text with link marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Visit ",
          },
          {
            type: "text",
            text: "Google",
            marks: [{ type: "link", attrs: { href: "https://google.com" } }],
          },
          {
            type: "text",
            text: " for search",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "Visit " },
          { type: "link", content: "Google", href: "https://google.com" },
          { type: "string", content: " for search" },
        ],
      },
    ]);
  });

  it("should serialize disable_tracking on a link mark when disableTracking is set", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Google",
            marks: [{ type: "link", attrs: { href: "https://google.com", disableTracking: true } }],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          {
            type: "link",
            content: "Google",
            href: "https://google.com",
            disable_tracking: true,
          },
        ],
      },
    ]);
  });

  it("should NOT emit disable_tracking on a link when disableTracking is false/unset", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Google",
            marks: [
              { type: "link", attrs: { href: "https://google.com", disableTracking: false } },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);
    const linkEl = (result[0] as unknown as { elements: Array<Record<string, unknown>> })
      .elements[0];
    expect(linkEl).not.toHaveProperty("disable_tracking");
  });

  it("should convert text with multiple marks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "This is ",
          },
          {
            type: "text",
            text: "bold and italic",
            marks: [{ type: "bold" }, { type: "italic" }],
          },
          {
            type: "text",
            text: " text",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "This is " },
          { type: "string", content: "bold and italic", bold: true, italic: true },
          { type: "string", content: " text" },
        ],
      },
    ]);
  });

  it("should convert variable nodes", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Hello ",
          },
          {
            type: "variable",
            attrs: {
              id: "name",
            },
          },
          {
            type: "text",
            text: ", welcome!",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "Hello " },
          { type: "string", content: "{{name}}" },
          { type: "string", content: ", welcome!" },
        ],
      },
    ]);
  });

  it("should convert hard breaks", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Line 1",
          },
          {
            type: "hardBreak",
          },
          {
            type: "text",
            text: "Line 2",
          },
          {
            type: "hardBreak",
          },
          {
            type: "text",
            text: "Line 3",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Line 1\nLine 2\nLine 3" }],
      },
    ]);
  });

  it("should handle multiple paragraphs", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "First paragraph",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Second paragraph",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "First paragraph" }],
      },
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Second paragraph" }],
      },
    ]);
  });

  it("should handle mixed content types", () => {
    const tiptap = createTiptapDoc([
      {
        type: "heading",
        attrs: { level: 1 },
        content: [
          {
            type: "text",
            text: "Title",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Some text with ",
          },
          {
            type: "text",
            text: "formatting",
            marks: [{ type: "bold" }],
          },
        ],
      },
      {
        type: "divider",
      },
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "A quote",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Title" }],
        text_style: "h1",
      },
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "Some text with " },
          { type: "string", content: "formatting", bold: true },
        ],
      },
      {
        type: "divider",
      },
      {
        type: "quote",
        content: "A quote",
      },
    ]);
  });

  it("should handle complex nested content in blockquote", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "First line of quote",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Second line with ",
              },
              {
                type: "text",
                text: "emphasis",
                marks: [{ type: "italic" }],
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "First line of quote\nSecond line with *emphasis*",
      },
    ]);
  });

  it("should preserve hardBreaks in blockquote content", () => {
    const tiptap = createTiptapDoc([
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "AAA",
              },
              {
                type: "hardBreak",
              },
              {
                type: "text",
                text: "BBB",
              },
            ],
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "quote",
        content: "AAA\nBBB",
      },
    ]);
  });

  it("should handle unknown node types gracefully", () => {
    const tiptap = createTiptapDoc([
      {
        type: "unknown-node-type" as any,
        content: [
          {
            type: "text",
            text: "Unknown content",
          },
        ],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([]);
  });

  it("should handle empty content arrays gracefully", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
        content: [],
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [],
      },
    ]);
  });

  it("should handle nodes without content property", () => {
    const tiptap = createTiptapDoc([
      {
        type: "paragraph",
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "left",
        elements: [],
      },
    ]);
  });

  it("should convert complex document with all features", () => {
    const tiptap = createTiptapDoc([
      {
        type: "heading",
        attrs: {
          level: 1,
          textAlign: "center",
        },
        content: [
          {
            type: "text",
            text: "Welcome to ",
          },
          {
            type: "variable",
            attrs: { id: "company_name" },
          },
        ],
      },
      {
        type: "paragraph",
        attrs: {
          backgroundColor: "#f0f0f0",
          paddingVertical: 10,
          paddingHorizontal: 15,
        },
        content: [
          {
            type: "text",
            text: "Visit our ",
          },
          {
            type: "text",
            text: "website",
            marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://example.com" } }],
          },
          {
            type: "text",
            text: " for **special** offers!",
          },
        ],
      },
      {
        type: "imageBlock",
        attrs: {
          sourcePath: "https://example.com/promo.jpg",
          alt: "Promotion",
          // No alignment attribute since implementation uses 'alignment', not 'textAlign'
        },
      },
      {
        type: "button",
        attrs: {
          label: "Shop Now",
          link: "https://example.com/shop",
          style: "button",
          backgroundColor: "#007bff",
          textColor: "#ffffff",
        },
      },
    ]);

    const result = convertTiptapToElemental(tiptap);

    expect(result).toEqual([
      {
        type: "text",
        align: "center",
        elements: [
          { type: "string", content: "Welcome to " },
          { type: "string", content: "{{company_name}}" },
        ],
        text_style: "h1",
      },
      {
        type: "text",
        align: "left",
        elements: [
          { type: "string", content: "Visit our " },
          { type: "link", content: "website", href: "https://example.com", bold: true },
          { type: "string", content: " for **special** offers!" },
        ],
        background_color: "#f0f0f0",
        padding: "10px 15px",
      },
      {
        type: "image",
        src: "https://example.com/promo.jpg",
        alt_text: "Promotion",
        // No align since no alignment attribute was provided
      },
      {
        type: "action",
        content: "Shop Now",
        href: "https://example.com/shop",
        style: "button",
        background_color: "#007bff",
        color: "#ffffff",
        align: "center",
      },
    ]);
  });

  describe("Column conversion", () => {
    it("should convert column node to columns element", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            paddingHorizontal: 0,
            paddingVertical: 0,
            backgroundColor: "transparent",
            borderWidth: 0,
            borderRadius: 0,
            borderColor: "transparent",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: {
                    index: 0,
                    columnId: "test-col",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: "Cell 1",
                        },
                      ],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: {
                    index: 1,
                    columnId: "test-col",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: "Cell 2",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
        elements: expect.any(Array),
      });
      expect((result[0] as any).elements).toHaveLength(2);
      // Each cell becomes a column element
      expect((result[0] as any).elements[0].type).toBe("column");
      expect((result[0] as any).elements[1].type).toBe("column");
    });

    it("should convert column with styling to columns element", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 3,
            paddingHorizontal: 20,
            paddingVertical: 10,
            backgroundColor: "#f5f5f5",
            borderWidth: 2,
            borderRadius: 8,
            borderColor: "#cccccc",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Col 1" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Col 2" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 2 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Col 3" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
      });
      // Each cell becomes a column element
      expect((result[0] as any).elements).toHaveLength(3);
      // Each column element should have type "column"
      expect((result[0] as any).elements[0].type).toBe("column");
    });

    it("should convert single column layout", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 1,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Single column" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe("columns");
      expect((result[0] as any).elements).toHaveLength(1);
      expect((result[0] as any).elements[0].type).toBe("column");
    });

    it("should convert four column layout", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 4,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [{ type: "paragraph", content: [{ type: "text", text: "1" }] }],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [{ type: "paragraph", content: [{ type: "text", text: "2" }] }],
                },
                {
                  type: "columnCell",
                  attrs: { index: 2 },
                  content: [{ type: "paragraph", content: [{ type: "text", text: "3" }] }],
                },
                {
                  type: "columnCell",
                  attrs: { index: 3 },
                  content: [{ type: "paragraph", content: [{ type: "text", text: "4" }] }],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe("columns");
      expect((result[0] as any).elements).toHaveLength(4);
      // Each column element should have type "column"
      expect((result[0] as any).elements[0].type).toBe("column");
      expect((result[0] as any).elements[1].type).toBe("column");
      expect((result[0] as any).elements[2].type).toBe("column");
      expect((result[0] as any).elements[3].type).toBe("column");
    });

    it("should handle empty column cells", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Content" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe("columns");
      expect((result[0] as any).elements).toHaveLength(2);
      expect((result[0] as any).elements[0].type).toBe("column");
      expect((result[0] as any).elements[1].type).toBe("column");
    });

    it("should handle complex nested content in cells", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Paragraph 1" }],
                    },
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Paragraph 2" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "heading",
                      attrs: { level: 2 },
                      content: [{ type: "text", text: "Heading" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe("columns");
      expect((result[0] as any).elements).toHaveLength(2);

      // Each column element should have type "column" with nested elements
      const firstColumn = (result[0] as any).elements[0];
      expect(firstColumn.type).toBe("column");
      expect(firstColumn.elements.length).toBeGreaterThan(0);
    });

    it("should not add border when borderWidth is 0", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            borderWidth: 0,
            borderColor: "transparent",
            borderRadius: 0,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty("border");
    });

    it("should not add padding when padding is 0", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            paddingHorizontal: 0,
            paddingVertical: 0,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty("padding");
    });

    it("should not add background_color when transparent", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            backgroundColor: "transparent",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty("background_color");
    });

    it("should convert column with all Frame and Border attributes to Elemental format", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            paddingHorizontal: 20,
            paddingVertical: 15,
            backgroundColor: "#f5f5f5",
            borderWidth: 2,
            borderRadius: 8,
            borderColor: "#cccccc",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell 1" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell 2" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
        padding: "15px 20px",
        background_color: "#f5f5f5",
        border_width: "2px",
        border_radius: "8px",
        border_color: "#cccccc",
      });
    });

    it("should convert column with only padding to Elemental format", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            paddingHorizontal: 10,
            paddingVertical: 5,
            backgroundColor: "transparent",
            borderWidth: 0,
            borderRadius: 0,
            borderColor: "transparent",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
        padding: "5px 10px",
      });
      expect(result[0]).not.toHaveProperty("background_color");
      expect(result[0]).not.toHaveProperty("border_width");
      expect(result[0]).not.toHaveProperty("border_radius");
      expect(result[0]).not.toHaveProperty("border_color");
    });

    it("should convert column with only border to Elemental format", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            paddingHorizontal: 0,
            paddingVertical: 0,
            backgroundColor: "transparent",
            borderWidth: 3,
            borderRadius: 12,
            borderColor: "#ff0000",
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
        border_width: "3px",
        border_radius: "12px",
        border_color: "#ff0000",
      });
      expect(result[0]).not.toHaveProperty("padding");
      expect(result[0]).not.toHaveProperty("background_color");
    });

    it("should not add border_color when transparent", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
            borderWidth: 2,
            borderColor: "transparent",
            borderRadius: 5,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: { index: 0 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        type: "columns",
        border_width: "2px",
        border_radius: "5px",
      });
      expect(result[0]).not.toHaveProperty("border_color");
    });

    it("should convert columnCell with Frame and Border attributes to column element", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: {
                    index: 0,
                    paddingHorizontal: 15,
                    paddingVertical: 10,
                    backgroundColor: "#e0e0e0",
                    borderWidth: 2,
                    borderRadius: 8,
                    borderColor: "#ff0000",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell 1" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: {
                    index: 1,
                    paddingHorizontal: 0,
                    paddingVertical: 0,
                    backgroundColor: "transparent",
                    borderWidth: 0,
                    borderRadius: 0,
                    borderColor: "transparent",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell 2" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe("columns");

      const columns = (result[0] as any).elements;
      expect(columns).toHaveLength(2);

      // First column should have Frame and Border attributes
      expect(columns[0]).toMatchObject({
        type: "column",
        padding: "10px 15px",
        background_color: "#e0e0e0",
        border_width: "2px",
        border_radius: "8px",
        border_color: "#ff0000",
      });

      // Second column should not have Frame or Border attributes (defaults)
      expect(columns[1]).toMatchObject({
        type: "column",
      });
      expect(columns[1]).not.toHaveProperty("padding");
      expect(columns[1]).not.toHaveProperty("background_color");
      expect(columns[1]).not.toHaveProperty("border_width");
    });

    it("should convert columnCell with only Frame attributes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: {
                    index: 0,
                    paddingHorizontal: 20,
                    paddingVertical: 5,
                    backgroundColor: "#fafafa",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      const columns = (result[0] as any).elements;

      expect(columns[0]).toMatchObject({
        type: "column",
        padding: "5px 20px",
        background_color: "#fafafa",
      });
      expect(columns[0]).not.toHaveProperty("border_width");
    });

    it("should convert columnCell with only Border attributes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "column",
          attrs: {
            columnsCount: 2,
          },
          content: [
            {
              type: "columnRow",
              content: [
                {
                  type: "columnCell",
                  attrs: {
                    index: 0,
                    borderWidth: 3,
                    borderRadius: 12,
                    borderColor: "#0000ff",
                  },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
                {
                  type: "columnCell",
                  attrs: { index: 1 },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      const columns = (result[0] as any).elements;

      expect(columns[0]).toMatchObject({
        type: "column",
        border_width: "3px",
        border_radius: "12px",
        border_color: "#0000ff",
      });
      expect(columns[0]).not.toHaveProperty("padding");
      expect(columns[0]).toHaveProperty("background_color", "#FFFFFF");
    });
  });

  describe("locales restoration", () => {
    it("should convert locale markdown from paragraph attrs to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              "eu-fr": { content: "Bonjour" },
              "es-es": { content: "Hola" },
            },
          },
          content: [
            {
              type: "text",
              text: "Hello",
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { elements: [{ type: "string", content: "Bonjour" }] },
        "es-es": { elements: [{ type: "string", content: "Hola" }] },
      });
    });

    it("should convert locale markdown from heading attrs to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "heading",
          attrs: {
            level: 1,
            locales: {
              "eu-fr": { content: "Bienvenue" },
            },
          },
          content: [
            {
              type: "text",
              text: "Welcome",
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { elements: [{ type: "string", content: "Bienvenue" }] },
      });
    });

    it("should restore locales from blockquote attrs to quote node", () => {
      const tiptap = createTiptapDoc([
        {
          type: "blockquote",
          attrs: {
            locales: {
              "eu-fr": { content: "Être ou ne pas être" },
            },
          },
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "To be or not to be",
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { content: "Être ou ne pas être" },
      });
    });

    it("should restore locales from imageBlock attrs to image node", () => {
      const tiptap = createTiptapDoc([
        {
          type: "imageBlock",
          attrs: {
            sourcePath: "https://example.com/image.jpg",
            locales: {
              "eu-fr": { src: "https://example.fr/image.jpg" },
            },
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { src: "https://example.fr/image.jpg" },
      });
    });

    it("should restore locales from button attrs to action node", () => {
      const tiptap = createTiptapDoc([
        {
          type: "button",
          attrs: {
            label: "Click here",
            link: "https://example.com",
            locales: {
              "eu-fr": { content: "Cliquez ici", href: "https://example.fr" },
            },
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { content: "Cliquez ici", href: "https://example.fr" },
      });
    });

    it("should restore locales from HTML block attrs to html node", () => {
      const tiptap = createTiptapDoc([
        {
          type: "customCode",
          attrs: {
            code: "<div>Hello</div>",
            locales: {
              "eu-fr": { content: "<div>Bonjour</div>" },
            },
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).toHaveProperty("locales");
      expect((result[0] as any).locales).toEqual({
        "eu-fr": { content: "<div>Bonjour</div>" },
      });
    });

    it("should not add locales property when not present in attrs", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello",
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).not.toHaveProperty("locales");
    });

    it("should convert locale markdown content to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              "eu-fr": { content: "Bonjour le monde" },
            },
          },
          content: [
            {
              type: "text",
              text: "Hello world",
            },
          ],
        },
      ]);

      const elemental = convertTiptapToElemental(tiptap);

      expect(elemental[0]).toEqual({
        type: "text",
        align: "left",
        elements: [{ type: "string", content: "Hello world" }],
        locales: {
          "eu-fr": {
            elements: [{ type: "string", content: "Bonjour le monde" }],
          },
        },
      });
    });

    it("should convert locale markdown with bold formatting to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              fr: { content: "**Bienvenue** sur notre plateforme!" },
              es: { content: "**Bienvenido** a nuestra plataforma!" },
            },
          },
          content: [
            {
              type: "text",
              text: "Welcome",
              marks: [{ type: "bold" }],
            },
            { type: "text", text: " to our platform!" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        fr: {
          elements: [
            { type: "string", content: "Bienvenue", bold: true },
            { type: "string", content: " sur notre plateforme!" },
          ],
        },
        es: {
          elements: [
            { type: "string", content: "Bienvenido", bold: true },
            { type: "string", content: " a nuestra plataforma!" },
          ],
        },
      });
    });

    it("should convert locale markdown with variables to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              fr: { content: "Bonjour, {{user.name}}!" },
            },
          },
          content: [
            { type: "text", text: "Hello, " },
            {
              type: "variable",
              attrs: { id: "user.name" },
            },
            { type: "text", text: "!" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        fr: {
          elements: [
            { type: "string", content: "Bonjour, " },
            { type: "string", content: "{{user.name}}" },
            { type: "string", content: "!" },
          ],
        },
      });
    });

    it("should convert heading locale markdown to structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "heading",
          attrs: {
            level: 1,
            locales: {
              fr: { content: "**Bienvenue** sur notre plateforme, {{user.name}}!" },
            },
          },
          content: [
            {
              type: "text",
              text: "Welcome",
              marks: [{ type: "bold" }],
            },
            { type: "text", text: " to our platform, " },
            { type: "variable", attrs: { id: "user.name" } },
            { type: "text", text: "!" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        fr: {
          elements: [
            { type: "string", content: "Bienvenue", bold: true },
            { type: "string", content: " sur notre plateforme, " },
            { type: "string", content: "{{user.name}}" },
            { type: "string", content: "!" },
          ],
        },
      });
    });

    it("should pass through locales that already have elements without modification", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              fr: {
                elements: [
                  { type: "string", content: "Bonjour", bold: true },
                  { type: "string", content: " le monde" },
                ],
              },
            },
          },
          content: [{ type: "text", text: "Hello world" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        fr: {
          elements: [
            { type: "string", content: "Bonjour", bold: true },
            { type: "string", content: " le monde" },
          ],
        },
      });
    });

    it("should handle mixed locales where some have content and some have elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              fr: { content: "**Bonjour** le monde" },
              es: {
                elements: [
                  { type: "string", content: "Hola", bold: true },
                  { type: "string", content: " mundo" },
                ],
              },
            },
          },
          content: [{ type: "text", text: "Hello world" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        fr: {
          elements: [
            { type: "string", content: "Bonjour", bold: true },
            { type: "string", content: " le monde" },
          ],
        },
        es: {
          elements: [
            { type: "string", content: "Hola", bold: true },
            { type: "string", content: " mundo" },
          ],
        },
      });
    });

    it("should preserve locales with structured elements in locale values", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              es: {
                elements: [
                  { type: "string", content: "Bienvenido, ", bold: true },
                  { type: "string", content: "a esta prueba!" },
                ],
              },
            },
          },
          content: [
            { type: "text", text: "Welcome, ", marks: [{ type: "bold" }] },
            { type: "text", text: "to this test!" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        es: {
          elements: [
            { type: "string", content: "Bienvenido, ", bold: true },
            { type: "string", content: "a esta prueba!" },
          ],
        },
      });
    });

    it("should preserve heading locales with structured elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "heading",
          attrs: {
            level: 2,
            locales: {
              de: {
                elements: [{ type: "string", content: "Willkommen", bold: true }],
              },
            },
          },
          content: [{ type: "text", text: "Welcome", marks: [{ type: "bold" }] }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).locales).toEqual({
        de: {
          elements: [{ type: "string", content: "Willkommen", bold: true }],
        },
      });
    });

    it("should restore locales from buttonRow to both action nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#000000",
            button1TextColor: "#ffffff",
            button1Locales: {
              fr: { content: "Principal", href: "https://primary.fr" },
            },
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#ffffff",
            button2TextColor: "#000000",
            button2Locales: {
              fr: { content: "Secondaire", href: "https://secondary.fr" },
            },
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect((result[0] as any).locales).toEqual({
        fr: { content: "Principal", href: "https://primary.fr" },
      });
      expect((result[1] as any).locales).toEqual({
        fr: { content: "Secondaire", href: "https://secondary.fr" },
      });
    });

    it("should not add locales to buttonRow action nodes when not present", () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect(result[0]).not.toHaveProperty("locales");
      expect(result[1]).not.toHaveProperty("locales");
    });

    it("should restore if conditions from buttonRow to both action nodes", () => {
      const ifExpr = [
        {
          conditions: [{ property: "data.plan", operator: "equals", value: "pro" }],
          logical_operator: "and",
        },
      ] as const;
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1If: ifExpr,
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2If: ifExpr,
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect((result[0] as any).if).toEqual(ifExpr);
      expect((result[1] as any).if).toEqual(ifExpr);
    });
  });

  describe("button textColor serialization", () => {
    it("serializes textColor as color on single button nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "button",
          attrs: {
            label: "Click me",
            link: "https://example.com",
            backgroundColor: "#ffffff",
            textColor: "#000000",
          },
          content: [{ type: "text", text: "Click me" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect((result[0] as any).background_color).toBe("#ffffff");
      expect((result[0] as any).color).toBe("#000000");
    });

    it("omits color when textColor is not set", () => {
      const tiptap = createTiptapDoc([
        {
          type: "button",
          attrs: {
            label: "Click me",
            link: "https://example.com",
            backgroundColor: "#0085FF",
          },
          content: [{ type: "text", text: "Click me" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty("color");
    });
  });

  describe("buttonRow inbox style derivation", () => {
    // The Inbox sidebar renders buttons as either "filled" or "outlined"; on
    // the wire that distinction is carried by ElementalActionNode.style
    // ("button" vs "link"). The converter derives that style from the
    // FULL color pair so a stray #ffffff background outside the Inbox
    // contract does not get tagged as a link in the backend payload.
    // Only the matched sentinel pairs emit `style`; everything else omits
    // it. (Originally driven by a single-color check; tightened in response
    // to PR review feedback to avoid leaking the Inbox style marker into
    // other channels' buttonRows.)

    it('emits style: "button" for a filled primary button', () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#000000",
            button1TextColor: "#ffffff",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#000000",
            button2TextColor: "#ffffff",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect((result[0] as any).style).toBe("button");
      expect((result[1] as any).style).toBe("button");
    });

    it('emits style: "secondary" for an outlined secondary button', () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#000000",
            button1TextColor: "#ffffff",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#ffffff",
            button2TextColor: "#000000",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect((result[0] as any).style).toBe("button");
      expect((result[1] as any).style).toBe("secondary");
    });

    it("detects the outlined sentinel in a case-insensitive way", () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#FFFFFF",
            button1TextColor: "#000000",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#FfFfFf",
            button2TextColor: "#000000",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect((result[0] as any).style).toBe("secondary");
      expect((result[1] as any).style).toBe("secondary");
    });

    it("omits the style property entirely when a button has no background color", () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect(result[0]).not.toHaveProperty("style");
      expect(result[1]).not.toHaveProperty("style");
    });

    it("does NOT emit style when a buttonRow's colors don't form an Inbox sentinel pair", () => {
      // Regression for PR review Comment 1: a non-Inbox buttonRow with a
      // stray #ffffff background must NOT ship `style: "secondary"` to the
      // backend just because the bg matches half of the outlined sentinel.
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#ffffff",
            button1TextColor: "#ff0000", // not the outlined text-color sentinel
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#000000",
            button2TextColor: "#abcdef", // not the filled text-color sentinel
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toHaveLength(2);
      expect(result[0]).not.toHaveProperty("style");
      expect(result[1]).not.toHaveProperty("style");
      // The colors are read to recover a style and are then dropped. A row is Inbox-only, and
      // an Inbox action leaves carrying nothing but its style (C-19961) — so a pair that names
      // no style yields an action with no style and no color rather than one wearing colors
      // the author never chose.
      expect(result[0]).not.toHaveProperty("background_color");
      expect(result[0]).not.toHaveProperty("color");
      expect(result[1]).not.toHaveProperty("background_color");
      expect(result[1]).not.toHaveProperty("color");
    });

    it("drops bg/color attributes on the action even when style is omitted", () => {
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Primary",
            button1Link: "https://primary.com",
            button1BackgroundColor: "#123456",
            button1TextColor: "#fedcba",
            button2Label: "Secondary",
            button2Link: "https://secondary.com",
            button2BackgroundColor: "#654321",
            button2TextColor: "#abcdef",
          },
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result[0]).not.toHaveProperty("background_color");
      expect(result[0]).not.toHaveProperty("color");
      expect(result[1]).not.toHaveProperty("background_color");
      expect(result[1]).not.toHaveProperty("color");
      expect(result[0]).not.toHaveProperty("style");
      expect(result[1]).not.toHaveProperty("style");
    });
  });

  describe("elements array format - new tests", () => {
    it("should convert text with all four formatting marks combined", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "fff",
              marks: [
                { type: "bold" },
                { type: "italic" },
                { type: "strike" },
                { type: "underline" },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "string",
              content: "fff",
              bold: true,
              italic: true,
              strikethrough: true,
              underline: true,
            },
          ],
        },
      ]);
    });

    it("should convert bold text with trailing space before variable", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello: ",
              marks: [{ type: "bold" }],
            },
            {
              type: "variable",
              attrs: { id: "user" },
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "Hello: ", bold: true },
            { type: "string", content: "{{user}}" },
          ],
        },
      ]);
    });

    it("should preserve formatting marks on variable nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello " },
            {
              type: "variable",
              attrs: { id: "userName" },
              marks: [{ type: "bold" }],
            },
            { type: "text", text: " and welcome!" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "Hello " },
            { type: "string", content: "{{userName}}", bold: true },
            { type: "string", content: " and welcome!" },
          ],
        },
      ]);
    });

    it("should preserve all formatting marks on variable nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "variable",
              attrs: { id: "name" },
              marks: [
                { type: "bold" },
                { type: "italic" },
                { type: "underline" },
                { type: "strike" },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "string",
              content: "{{name}}",
              bold: true,
              italic: true,
              underline: true,
              strikethrough: true,
            },
          ],
        },
      ]);
    });

    it("should preserve text color on variable nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "variable",
              attrs: { id: "status" },
              marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "string",
              content: "{{status}}",
              color: "#ff0000",
            },
          ],
        },
      ]);
    });

    it("should merge consecutive text nodes with same marks", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            { type: "text", text: "aaa", marks: [{ type: "bold" }] },
            { type: "text", text: "bbb", marks: [{ type: "bold" }] },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "aaabbb", bold: true }],
        },
      ]);
    });

    it("should handle hard breaks between differently formatted text", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            { type: "text", text: "normal" },
            { type: "hardBreak" },
            { type: "text", text: "bold", marks: [{ type: "bold" }] },
            { type: "hardBreak" },
            { type: "text", text: "italic", marks: [{ type: "italic" }] },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "normal\n" },
            { type: "string", content: "bold\n", bold: true },
            { type: "string", content: "italic", italic: true },
          ],
        },
      ]);
    });

    it("should convert link with bold formatting", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Click here",
              marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://example.com" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "link",
              content: "Click here",
              href: "https://example.com",
              bold: true,
            },
          ],
        },
      ]);
    });

    it("should convert textStyle mark to color flag", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "red text",
              marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "red text", color: "#ff0000" }],
        },
      ]);
    });

    it("should convert textStyle with other formatting marks", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "bold red",
              marks: [{ type: "bold" }, { type: "textStyle", attrs: { color: "#ff0000" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "bold red", bold: true, color: "#ff0000" }],
        },
      ]);
    });

    it("should not merge text nodes with different color flags", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "red",
              marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
            },
            {
              type: "text",
              text: "blue",
              marks: [{ type: "textStyle", attrs: { color: "#0000ff" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "red", color: "#ff0000" },
            { type: "string", content: "blue", color: "#0000ff" },
          ],
        },
      ]);
    });

    it("should handle multiple consecutive hard breaks", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            { type: "text", text: "before" },
            { type: "hardBreak" },
            { type: "hardBreak" },
            { type: "hardBreak" },
            { type: "text", text: "after" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      // All same marks (none), so they merge into a single element
      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "before\n\n\nafter" }],
        },
      ]);
    });

    it("should apply color flag to link elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "colored link",
              marks: [
                { type: "textStyle", attrs: { color: "#ff0000" } },
                { type: "link", attrs: { href: "https://example.com" } },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "link",
              content: "colored link",
              href: "https://example.com",
              color: "#ff0000",
            },
          ],
        },
      ]);
    });

    it("should not produce color flag for text without textStyle mark", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [{ type: "text", text: "plain text" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "plain text" }],
        },
      ]);
      expect(result[0]).not.toHaveProperty("color");
      const el = (result[0] as any).elements[0];
      expect(el).not.toHaveProperty("color");
    });

    it("should handle mixed colored and uncolored text in same paragraph", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            { type: "text", text: "hello " },
            {
              type: "text",
              text: "world",
              marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
            },
            { type: "text", text: " bye" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "hello " },
            { type: "string", content: "world", color: "#ff0000" },
            { type: "string", content: " bye" },
          ],
        },
      ]);
    });

    it("should convert color in heading nodes", () => {
      const tiptap = createTiptapDoc([
        {
          type: "heading",
          attrs: { level: 1, textAlign: "left" },
          content: [
            {
              type: "text",
              text: "colored heading",
              marks: [{ type: "textStyle", attrs: { color: "#0000ff" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          text_style: "h1",
          align: "left",
          elements: [{ type: "string", content: "colored heading", color: "#0000ff" }],
        },
      ]);
    });

    it("should convert color in list item elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "list",
          attrs: { listType: "unordered" },
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    {
                      type: "text",
                      text: "red item",
                      marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      const listNode = result[0] as any;
      expect(listNode.type).toBe("list");
      const firstItemElements = listNode.elements[0].elements;
      expect(firstItemElements).toEqual([
        { type: "string", content: "red item", color: "#ff0000" },
      ]);
    });

    it("should restore locales from list item attrs", () => {
      const tiptap = createTiptapDoc([
        {
          type: "list",
          attrs: { listType: "unordered" },
          content: [
            {
              type: "listItem",
              attrs: {
                locales: {
                  de: {
                    _sourceHash: "abc123",
                    content: "Tabellen-Politur: details",
                  },
                },
              },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Table polish: details" }],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);
      const listNode = result[0] as any;
      expect(listNode.elements[0].locales).toEqual({
        de: {
          _sourceHash: "abc123",
          content: "Tabellen-Politur: details",
        },
      });
    });

    it("should preserve brand color ref in elements output", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "brand colored",
              marks: [{ type: "textStyle", attrs: { color: "{brand.colors.primary}" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "brand colored", color: "{brand.colors.primary}" }],
        },
      ]);
    });

    it("should not merge text nodes with different brand color refs", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "primary",
              marks: [{ type: "textStyle", attrs: { color: "{brand.colors.primary}" } }],
            },
            {
              type: "text",
              text: "secondary",
              marks: [{ type: "textStyle", attrs: { color: "{brand.colors.secondary}" } }],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "primary", color: "{brand.colors.primary}" },
            { type: "string", content: "secondary", color: "{brand.colors.secondary}" },
          ],
        },
      ]);
    });

    it("should handle mixed brand ref and hex colors in same paragraph", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "brand",
              marks: [{ type: "textStyle", attrs: { color: "{brand.colors.primary}" } }],
            },
            {
              type: "text",
              text: " hex",
              marks: [{ type: "textStyle", attrs: { color: "#ff0000" } }],
            },
            { type: "text", text: " plain" },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            { type: "string", content: "brand", color: "{brand.colors.primary}" },
            { type: "string", content: " hex", color: "#ff0000" },
            { type: "string", content: " plain" },
          ],
        },
      ]);
    });

    it("should preserve brand color ref on link elements", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "branded link",
              marks: [
                { type: "textStyle", attrs: { color: "{brand.colors.tertiary}" } },
                { type: "link", attrs: { href: "https://example.com" } },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [
            {
              type: "link",
              content: "branded link",
              href: "https://example.com",
              color: "{brand.colors.tertiary}",
            },
          ],
        },
      ]);
    });

    it("should include loop property on list node when present", () => {
      const tiptap = createTiptapDoc([
        {
          type: "list",
          attrs: { listType: "unordered", loop: "data.products" },
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "{{$.item.name}}" }],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);
      const listNode = result[0] as any;
      expect(listNode.type).toBe("list");
      expect(listNode.loop).toBe("data.products");
    });

    it("should not include loop property on list node when empty", () => {
      const tiptap = createTiptapDoc([
        {
          type: "list",
          attrs: { listType: "ordered", loop: "" },
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "item" }],
                },
              ],
            },
          ],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);
      const listNode = result[0] as any;
      expect(listNode.type).toBe("list");
      expect(listNode.loop).toBeUndefined();
    });

    it("should handle hard break at start of paragraph", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          content: [{ type: "hardBreak" }, { type: "text", text: "after break" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      // Hard break creates "\n", then plain text merges (same empty marks)
      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "\nafter break" }],
        },
      ]);
    });

    it("should handle heading with formatting in elements array", () => {
      const tiptap = createTiptapDoc([
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Bold heading", marks: [{ type: "bold" }] }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);

      expect(result).toEqual([
        {
          type: "text",
          align: "left",
          elements: [{ type: "string", content: "Bold heading", bold: true }],
          text_style: "h1",
        },
      ]);
    });
  });

  describe("locale round-trip", () => {
    it("should preserve _sourceHash on locale entries through conversion", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              de: {
                content: "Hallo Welt",
                _sourceHash: "abc123",
              },
              fr: {
                elements: [{ type: "string", content: "Bonjour" }],
                _sourceHash: "xyz789",
              },
            },
          },
          content: [{ type: "text", text: "Hello world" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);
      const textNode = result[0] as any;

      expect(textNode.locales).toBeDefined();
      expect(textNode.locales.de._sourceHash).toBe("abc123");
      expect(textNode.locales.de.elements).toBeDefined();
      expect(textNode.locales.fr._sourceHash).toBe("xyz789");
      expect(textNode.locales.fr.elements).toEqual([{ type: "string", content: "Bonjour" }]);
    });

    it("should preserve extra properties alongside elements on locale entries", () => {
      const tiptap = createTiptapDoc([
        {
          type: "paragraph",
          attrs: {
            locales: {
              de: {
                elements: [{ type: "string", content: "Hallo" }],
                _sourceHash: "hash1",
                _customMeta: "preserved",
              },
            },
          },
          content: [{ type: "text", text: "Hello" }],
        },
      ]);

      const result = convertTiptapToElemental(tiptap);
      const textNode = result[0] as any;

      expect(textNode.locales.de._sourceHash).toBe("hash1");
      expect(textNode.locales.de._customMeta).toBe("preserved");
      expect(textNode.locales.de.elements).toEqual([{ type: "string", content: "Hallo" }]);
    });
  });

  describe("quote frame serialization (C-19960)", () => {
    // The quote branch used to emit border_left_width / padding_horizontal /
    // padding_vertical on every quote, straight from the Blockquote attr
    // defaults. No render path reads them and the designer exposes no control
    // for them, so they are no longer serialized at all.
    const quoteWithFrame = (attrs: Record<string, unknown>) =>
      createTiptapDoc([
        {
          type: "blockquote",
          attrs,
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Framed quote" }],
            },
          ],
        },
      ]);

    it("does not emit the frame fields for a non-default frame", () => {
      const result = convertTiptapToElemental(
        quoteWithFrame({ borderLeftWidth: 4, paddingVertical: 6, paddingHorizontal: 8 })
      );

      expect(result[0]).toEqual({ type: "quote", content: "Framed quote" });
    });

    it("does not emit the frame fields for the Blockquote defaults", () => {
      const result = convertTiptapToElemental(
        quoteWithFrame({ borderLeftWidth: 2, paddingVertical: 4, paddingHorizontal: 20 })
      );

      expect(result[0]).not.toHaveProperty("border_left_width");
      expect(result[0]).not.toHaveProperty("padding_horizontal");
      expect(result[0]).not.toHaveProperty("padding_vertical");
    });

    it("does not substitute border_size or padding for them", () => {
      // The quote frame is not an authorable property, so it is dropped rather
      // than rewritten into the canonical spelling the renderer would read.
      const result = convertTiptapToElemental(
        quoteWithFrame({ borderLeftWidth: 4, paddingVertical: 6, paddingHorizontal: 8 })
      );

      expect(result[0]).not.toHaveProperty("border_size");
      expect(result[0]).not.toHaveProperty("padding");
    });

    it("still emits the properties the quote form does expose", () => {
      const result = convertTiptapToElemental(
        quoteWithFrame({
          borderColor: "#cccccc",
          backgroundColor: "#f5f5f5",
          borderLeftWidth: 2,
          paddingVertical: 4,
          paddingHorizontal: 20,
        })
      );

      expect(result[0]).toEqual({
        type: "quote",
        content: "Framed quote",
        border_color: "#cccccc",
        background_color: "#f5f5f5",
      });
    });
  });
  describe("inboxAction carries nothing but its style (C-19961)", () => {
    // The Inbox draws its own actions — per style, per light/dark mode — and an integrator can
    // theme every one of those looks. A value written here would outrank that theme, so a fill
    // the author never picked would quietly beat a fill the integrator did. These tests pin the
    // emitted shape rather than spot-checking fields, so a look added to the node in future has
    // to be added here deliberately instead of leaking into every template on the next save.
    const EXPECTED_KEYS = ["type", "content", "href", "align", "style"];

    it.each(["button", "secondary", "tertiary", "link"] as const)(
      "emits only style for %s",
      (actionStyle) => {
        const tiptap = createTiptapDoc([
          {
            type: "inboxAction",
            attrs: { label: "Track package", link: "https://example.com", actionStyle },
          },
        ]);

        expect(convertTiptapToElemental(tiptap)[0]).toEqual({
          type: "action",
          content: "Track package",
          href: "https://example.com",
          align: "left",
          style: actionStyle,
        });
      }
    );

    it("drops looks left on the node by an older schema", () => {
      // Nothing sets these today. They stand in for a node built before the Inbox had a node of
      // its own, back when it borrowed the email button's schema and its `#0085FF` default fill.
      const tiptap = createTiptapDoc([
        {
          type: "inboxAction",
          attrs: {
            label: "Track package",
            link: "https://example.com",
            actionStyle: "button",
            backgroundColor: "#0085FF",
            textColor: "#ffffff",
            borderRadius: 8,
            borderColor: "#000000",
            borderWidth: 2,
            padding: 12,
          },
        },
      ]);

      expect(Object.keys(convertTiptapToElemental(tiptap)[0]).sort()).toEqual(
        [...EXPECTED_KEYS].sort()
      );
    });

    it("keeps both actions style-only when a second button is enabled", () => {
      // Enabling the second button is what used to recolor the pair: the row's own schema
      // defaulted both buttons to #000000 on #000000, and every canvas edit wrote that pair
      // out. The colors are set here to prove the row drops them rather than to model
      // anything a user can still produce.
      const tiptap = createTiptapDoc([
        {
          type: "buttonRow",
          attrs: {
            button1Label: "Track package",
            button1Link: "https://example.com/track",
            button1ActionStyle: "button",
            button1BackgroundColor: "#000000",
            button1TextColor: "#000000",
            button2Label: "Manage delivery",
            button2Link: "https://example.com/manage",
            button2ActionStyle: "secondary",
            button2BackgroundColor: "#ffffff",
            button2TextColor: "#000000",
          },
        },
      ]);

      expect(convertTiptapToElemental(tiptap)).toEqual([
        {
          type: "action",
          content: "Track package",
          href: "https://example.com/track",
          align: "left",
          style: "button",
        },
        {
          type: "action",
          content: "Manage delivery",
          href: "https://example.com/manage",
          align: "left",
          style: "secondary",
        },
      ]);
    });
  });
});
