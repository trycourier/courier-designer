import { describe, expect, it } from "vitest";
import type { ElementalContent } from "../../../../types";
import { canvasBlockIndexByElement, canvasIssuesByBlock, hasCanvasHome } from "../canvasIssues";
import { lowContrastIssues, MIN_TEXT_CONTRAST } from "../contrastIssues";
import { issueTarget } from "../issueTarget";
import { collectTemplateIssues } from "../templateIssues";

type Channel = Record<string, unknown>;

const email = (elements: unknown[], extra: Record<string, unknown> = {}): Channel => ({
  type: "channel",
  channel: "email",
  elements,
  ...extra,
});

const text = (runs: unknown[], extra: Record<string, unknown> = {}) => ({
  type: "text",
  elements: runs,
  ...extra,
});

const run = (content: string, color?: string, extra: Record<string, unknown> = {}) => ({
  type: "string",
  content,
  ...(color ? { color } : {}),
  ...extra,
});

const judge = (channel: Channel, brandColors?: Record<string, string>) =>
  lowContrastIssues(channel, "email", { brandColors });

const raws = (channel: Channel, brandColors?: Record<string, string>) =>
  judge(channel, brandColors).map((issue) => issue.raw);

describe("low-contrast text in email", () => {
  it("uses WCAG's 3:1 minimum", () => {
    expect(MIN_TEXT_CONTRAST).toBe(3);
  });

  it("flags a light grey run on the default white body", () => {
    const [issue] = judge(email([text([run("Faint", "#a3a3a3")])]));
    expect(issue).toMatchObject({
      severity: "warning",
      code: "low-contrast-text",
      channel: "email",
      field: "color",
      elementIndex: 0,
      raw: "#a3a3a3",
      occurrence: 0,
      message: "Low contrast (2.5:1): this text may be hard to read on its background.",
    });
  });

  it("never rounds a failing ratio up to the threshold", () => {
    // #959595 on white is 2.99:1.
    const [issue] = judge(email([text([run("x", "#959595")])]));
    expect(issue.message).toContain("(2.9:1)");
  });

  it("does not judge text with no colour of its own", () => {
    expect(judge(email([text([run("Default")]), { type: "text", content: "Plain" }]))).toEqual([]);
    // Even on a dark body: its colour is the renderer's, not the author's.
    expect(judge(email([text([run("Default")])], { content_body_color: "#000000" }))).toEqual([]);
  });

  it("keeps quiet on readable colours", () => {
    expect(judge(email([text([run("Black", "#000000"), run("Grey", "#767676")])]))).toEqual([]);
  });

  describe("per run", () => {
    it("judges each colour in one paragraph on its own", () => {
      const channel = email([
        text([
          run("Hello ", "#000000"),
          run("faint", "#d4d4d4"),
          run(" fine ", "#1d4ed8"),
          run("yellow", "#eab308"),
        ]),
      ]);
      const issues = judge(channel);
      expect(issues.map((issue) => [issue.raw, issue.occurrence])).toEqual([
        ["#d4d4d4", 0],
        ["#eab308", 1],
      ]);
    });

    it("counts neighbouring parts with the same colours as one run", () => {
      const channel = email([
        text([run("Bold ", "#cccccc", { bold: true }), run("plain", "#cccccc")]),
      ]);
      expect(raws(channel)).toEqual(["#cccccc"]);
    });

    it("judges different blocks separately", () => {
      const channel = email([
        text([run("ok", "#111111")]),
        text([run("bad", "#eeeeee")], { text_style: "h1" }),
      ]);
      expect(judge(channel).map((issue) => issue.elementIndex)).toEqual([1]);
    });

    it("judges link colours", () => {
      const channel = email([
        text([{ type: "link", content: "here", href: "https://x.test", color: "#f0f0f0" }]),
      ]);
      expect(raws(channel)).toEqual(["#f0f0f0"]);
    });

    it("skips whitespace-only runs", () => {
      expect(judge(email([text([run("   ", "#ffffff")])]))).toEqual([]);
    });
  });

  describe("background", () => {
    it("uses the run's own background first", () => {
      const channel = email([
        text([run("on yellow", "#ffffff", { background_color: "#FFF59D" })]),
        text([run("on black", "#ffffff", { background_color: "#000000" })]),
      ]);
      expect(judge(channel).map((issue) => issue.elementIndex)).toEqual([0]);
    });

    it("then the block's", () => {
      const channel = email(
        [
          text([run("white on black", "#ffffff")], { background_color: "#000000" }),
          text([run("light on white", "#eeeeee")], { background_color: "#ffffff" }),
        ],
        { content_body_color: "#000000" }
      );
      expect(judge(channel).map((issue) => issue.elementIndex)).toEqual([1]);
    });

    it("then a column's and the columns'", () => {
      const columns = (columnBg: string | undefined, color: string) => ({
        type: "columns",
        background_color: "#222222",
        elements: [
          { type: "column", elements: [] },
          {
            type: "column",
            ...(columnBg ? { background_color: columnBg } : {}),
            elements: [{ type: "text", content: "x" }, text([run("cell", color)])],
          },
        ],
      });
      expect(judge(email([columns(undefined, "#ffffff")]))).toEqual([]);
      expect(judge(email([columns("#ffffff", "#ffffff")]))[0]).toMatchObject({
        elementIndex: 0,
        path: [1, 1],
      });
    });

    it("then the content body, then the email background", () => {
      const dark = { content_body_color: "#111111" };
      expect(judge(email([text([run("light", "#f5f5f5")])], dark))).toEqual([]);
      expect(raws(email([text([run("dark", "#333333")])], dark))).toEqual(["#333333"]);

      const seeThrough = { content_body_color: "transparent", background_color: "#000000" };
      expect(judge(email([text([run("light", "#ffffff")])], seeThrough))).toEqual([]);
      expect(raws(email([text([run("dark", "#222222")])], seeThrough))).toEqual(["#222222"]);
    });

    it("blends a translucent background over the one under it", () => {
      // 50% black over white is #808080, which #777777 barely differs from.
      const channel = email([
        text([run("x", "#777777")], { background_color: "rgba(0, 0, 0, 0.5)" }),
      ]);
      expect(raws(channel)).toEqual(["#777777"]);
    });

    it("blends a translucent text colour over its background", () => {
      expect(raws(email([text([run("x", "rgba(0, 0, 0, 0.15)")])]))).toEqual([
        "rgba(0, 0, 0, 0.15)",
      ]);
    });
  });

  describe("brand colours", () => {
    const brand = {
      "{brand.colors.primary}": "#fafafa",
      "{brand.colors.secondary}": "#0b1f44",
      "{brand.email.blocksBackgroundColor}": "#000000",
    };

    it("resolves a brand text colour against the brand", () => {
      const channel = email([
        text([run("primary", "{brand.colors.primary}")]),
        text([run("secondary", "{brand.colors.secondary}")]),
      ]);
      expect(raws(channel, brand)).toEqual(["{brand.colors.primary}"]);
    });

    it("resolves a brand body colour", () => {
      const body = { content_body_color: "{brand.email.blocksBackgroundColor}" };
      expect(judge(email([text([run("light", "#ffffff")])], body), brand)).toEqual([]);
      expect(raws(email([text([run("dark", "#111111")])], body), brand)).toEqual(["#111111"]);
    });

    it("skips a brand colour it can't resolve", () => {
      expect(judge(email([text([run("x", "{brand.colors.primary}")])]))).toEqual([]);
      expect(judge(email([text([run("x", "{brand.colors.tertiary}")])]), brand)).toEqual([]);
    });
  });

  describe("unreadable colours are skipped, never guessed", () => {
    it("skips a variable text colour", () => {
      expect(judge(email([text([run("x", "{{data.color}}")])]))).toEqual([]);
    });

    it("skips text over a background it can't read", () => {
      const channel = email([text([run("x", "#eeeeee")], { background_color: "{{data.bg}}" })]);
      expect(judge(channel)).toEqual([]);
    });

    it("still judges a run whose own background hides the unreadable one", () => {
      const channel = email([
        text([run("x", "#eeeeee", { background_color: "#ffffff" })], {
          background_color: "{{data.bg}}",
        }),
      ]);
      expect(raws(channel)).toEqual(["#eeeeee"]);
    });

    it("skips a colour that isn't one", () => {
      expect(judge(email([text([run("x", "currentColor")])]))).toEqual([]);
    });
  });

  it("judges runs in list items", () => {
    const channel = email([
      { type: "text", content: "intro" },
      {
        type: "list",
        list_type: "unordered",
        elements: [
          { type: "list-item", elements: [run("fine", "#000000")] },
          {
            type: "list-item",
            elements: [
              run("faint", "#e5e5e5"),
              {
                type: "list",
                list_type: "ordered",
                elements: [{ type: "list-item", elements: [run("nested", "#dddddd")] }],
              },
            ],
          },
        ],
      },
    ]);
    expect(judge(channel).map((issue) => [issue.elementIndex, issue.raw])).toEqual([
      [1, "#e5e5e5"],
      [1, "#dddddd"],
    ]);
  });

  it("skips hidden blocks", () => {
    expect(judge(email([text([run("x", "#eeeeee")], { visible: false })]))).toEqual([]);
  });

  it("skips code mode, whose body is raw HTML", () => {
    expect(judge(email([text([run("x", "#eeeeee")])], { raw: { html: "<p>hi</p>" } }))).toEqual([]);
  });

  describe("button labels", () => {
    const button = (background: string, color = "#ffffff", style?: string) => ({
      type: "action",
      content: "Go",
      href: "https://x.test",
      background_color: background,
      color,
      ...(style ? { style } : {}),
    });

    it("are not judged by default", () => {
      expect(judge(email([button("#ffeb3b")]))).toEqual([]);
    });

    it("judge a filled button's label on its colour when enabled", () => {
      const channel = email([
        button("#ffeb3b"),
        button("#0085FF"),
        button("#ffeb3b", "#ffffff", "tertiary"),
      ]);
      const issues = lowContrastIssues(channel, "email", { judgeButtonLabels: true });
      expect(issues.map((issue) => issue.elementIndex)).toEqual([0]);
      expect(issues[0].message).toContain("button's label");
      expect(issueTarget(issues[0], doc(channel))).toEqual({
        channel: "email",
        blockIndex: 0,
        field: "color",
      });
    });
  });
});

const doc = (...channels: Channel[]): ElementalContent =>
  ({ version: "2022-01-01", elements: channels }) as unknown as ElementalContent;

describe("Courier docs' email examples", () => {
  // From the Elemental text, action and columns pages.
  const examples = email([
    text([run("Important Notice", "#007bff", { bold: true })], {
      text_style: "h2",
      align: "center",
    }),
    {
      type: "text",
      content: "Your trial ends in 3 days. Add a payment method to keep your projects.",
      background_color: "#FFF4E5",
      padding: "12px 16px",
    },
    text([
      run("Your invoice is due on "),
      run("1 December", undefined, { background_color: "#FFF59D" }),
      run("."),
    ]),
    text([
      run("Welcome, ", undefined, { bold: true }),
      run("{{data.first_name}}", "#007bff", { bold: true }),
      run("! Visit our "),
      { type: "link", content: "documentation", href: "https://docs.example.com", bold: true },
      run(" to get started."),
    ]),
    {
      type: "action",
      content: "Sign Up Now",
      href: "https://example.com/signup",
      style: "button",
      background_color: "#007bff",
      align: "center",
    },
    {
      type: "columns",
      padding: "25px",
      background_color: "#ffffff",
      elements: [
        {
          type: "column",
          width: "40%",
          background_color: "#f1f8f4",
          elements: [{ type: "image", src: "https://example.com/product-image.jpg" }],
        },
        {
          type: "column",
          width: "60%",
          elements: [
            { type: "text", content: "**Premium Product Name**", text_style: "h2" },
            {
              type: "action",
              content: "Add to Cart",
              href: "https://example.com/cart",
              background_color: "#4CAF50",
              style: "button",
            },
          ],
        },
      ],
    },
  ]);

  it("raise no warning", () => {
    expect(judge(examples)).toEqual([]);
  });

  it("raise none after the editor writes the default white label onto every button", () => {
    const resaved = JSON.parse(
      JSON.stringify(examples).replace(/"type":"action"/g, '"type":"action","color":"#ffffff"')
    );
    expect(judge(resaved)).toEqual([]);
  });
});

describe("in the template's issue list", () => {
  const content = doc(
    email([text([run("ok", "#000000"), run("faint", "#d4d4d4")])]),
    { type: "channel", channel: "inbox", elements: [text([run("faint", "#d4d4d4")])] },
    { type: "channel", channel: "slack", elements: [text([run("faint", "#d4d4d4")])] }
  );

  it("is reported for email only", () => {
    const issues = collectTemplateIssues(content).filter(
      (issue) => issue.code === "low-contrast-text"
    );
    expect(issues.map((issue) => issue.channel)).toEqual(["email"]);
    expect(issues[0].severity).toBe("warning");
  });

  it("takes brand colours from the options", () => {
    const branded = doc(email([text([run("x", "{brand.colors.primary}")])]));
    const find = (brandColors?: Record<string, string>) =>
      collectTemplateIssues(branded, { brandColors }).filter(
        (issue) => issue.code === "low-contrast-text"
      );
    expect(find()).toEqual([]);
    expect(find({ "{brand.colors.primary}": "#ffffff" })).toHaveLength(1);
  });

  it("gets a pill on its block and leads to it", () => {
    const [issue] = collectTemplateIssues(content);
    expect(hasCanvasHome(issue, "email")).toBe(true);
    const blocks = canvasIssuesByBlock(
      [issue],
      "email",
      canvasBlockIndexByElement(content, "email")
    );
    expect(blocks).toMatchObject([{ blockIndex: 0, severity: "warning" }]);
    expect(issueTarget(issue, content)).toEqual({ channel: "email", blockIndex: 0 });
  });

  it("leads into a column to the block holding the run", () => {
    const columns = doc(
      email([
        { type: "text", content: "first" },
        {
          type: "columns",
          elements: [
            { type: "column", elements: [{ type: "text", content: "a" }] },
            { type: "column", elements: [text([run("x", "#eeeeee")])] },
          ],
        },
      ])
    );
    const [issue] = collectTemplateIssues(columns);
    expect(issueTarget(issue, columns)).toEqual({ channel: "email", blockIndex: 1, leaf: 1 });
  });
});
