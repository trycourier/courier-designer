import { describe, expect, it } from "vitest";
import type { ElementalContent } from "../../../../types";
import { ISSUE_FIELD, issueTarget } from "../issueTarget";
import { collectTemplateIssues, type TemplateIssue } from "../templateIssues";

const UNCLOSED = "{{#if data.vip}}open";

const content = (channel: string, elements: unknown[], extra: object = {}): ElementalContent =>
  ({
    version: "2022-01-01",
    elements: [{ type: "channel", channel, elements, ...extra }],
  }) as unknown as ElementalContent;

/** The targets of every issue the detectors find in `doc`, by code and field. */
function targets(doc: ElementalContent) {
  return collectTemplateIssues(doc).map((issue) => ({
    code: issue.code,
    field: issue.field,
    target: issueTarget(issue, doc),
  }));
}

const only = (doc: ElementalContent, code: string) => {
  const found = targets(doc).filter((entry) => entry.code === code);
  expect(found, code).toHaveLength(1);
  return found[0].target;
};

describe("issueTarget: email", () => {
  it("sends a button's link to the sidebar Link input", () => {
    const doc = content("email", [
      { type: "text", content: "Hi" },
      { type: "action", content: "Go", href: `https://x.com/${UNCLOSED}` },
    ]);
    expect(only(doc, "unclosed-block")).toEqual({
      channel: "email",
      blockIndex: 1,
      field: ISSUE_FIELD.href,
    });
  });

  it("sends a button's label to the Label input", () => {
    const doc = content("email", [{ type: "action", content: UNCLOSED, href: "https://x.com" }]);
    expect(only(doc, "unclosed-block").field).toBe(ISSUE_FIELD.label);
  });

  it("sends an image's source and link to their own inputs", () => {
    const doc = content("email", [
      {
        type: "image",
        src: `https://x.com/{{frobnicate a}}.png`,
        href: `https://x.com/${UNCLOSED}`,
      },
    ]);
    const found = targets(doc);
    expect(found.find((entry) => entry.field === "src")?.target.field).toBe(ISSUE_FIELD.src);
    expect(found.find((entry) => entry.field === "href")?.target.field).toBe(ISSUE_FIELD.href);
  });

  it("leaves text to the canvas: the block, no sidebar input", () => {
    const doc = content("email", [
      { type: "text", content: "fine" },
      { type: "text", content: UNCLOSED },
    ]);
    expect(only(doc, "unclosed-block")).toEqual({ channel: "email", blockIndex: 1 });
  });

  it("sends the title to the host's subject field", () => {
    const doc = content("email", [
      { type: "meta", title: UNCLOSED },
      { type: "text", content: "x" },
    ]);
    expect(only(doc, "unclosed-block")).toEqual({ channel: "email", field: ISSUE_FIELD.subject });
  });

  it("sends a list's loop to the Data path input", () => {
    const doc = content("email", [
      {
        type: "list",
        list_type: "unordered",
        loop: "items",
        elements: [{ type: "list-item", elements: [{ type: "string", content: "x" }] }],
      },
    ]);
    expect(only(doc, "loop-unknown-root")).toEqual({
      channel: "email",
      blockIndex: 0,
      field: ISSUE_FIELD.loop,
    });
  });

  it("sends a broken condition to the block's conditions", () => {
    const doc = content("email", [{ type: "text", content: "x", if: "data.a ==" }]);
    expect(only(doc, "bad-condition-expression").field).toBe(ISSUE_FIELD.conditions);
  });

  it("sends an HTML block's Outlook warning to its code", () => {
    const doc = content("email", [{ type: "html", content: "<!--[if mso]>x<![endif]-->" }]);
    expect(only(doc, "outlook-conditional-stripped")).toEqual({
      channel: "email",
      blockIndex: 0,
      field: ISSUE_FIELD.code,
    });
  });

  it("sends the code-mode HTML to the host's code editor", () => {
    const doc = content("email", [], { raw: { html: `<p>${UNCLOSED}</p>` } });
    expect(only(doc, "unclosed-block")).toEqual({ channel: "email", field: ISSUE_FIELD.html });
  });

  it("reaches a button inside a column, as the nth block in it", () => {
    const doc = content("email", [
      { type: "text", content: "intro" },
      {
        type: "columns",
        elements: [
          { type: "column", elements: [{ type: "text", content: "left" }] },
          {
            type: "column",
            elements: [
              { type: "text", content: "right" },
              { type: "action", content: "Go", href: `https://x.com/${UNCLOSED}` },
            ],
          },
        ],
      },
    ]);
    expect(only(doc, "unclosed-block")).toEqual({
      channel: "email",
      blockIndex: 1,
      leaf: 2,
      field: ISSUE_FIELD.href,
    });
  });
});

describe("issueTarget: Slack and Teams", () => {
  it("sends a Slack button's link to the Link input", () => {
    const doc = content("slack", [
      { type: "text", content: "x" },
      { type: "action", content: "Go", href: UNCLOSED },
    ]);
    expect(only(doc, "unclosed-block")).toEqual({
      channel: "slack",
      blockIndex: 1,
      field: ISSUE_FIELD.href,
    });
  });

  it("sends a Teams card button without a link to the Link input", () => {
    const doc = content(
      "msteams",
      [
        { type: "text", content: "x" },
        { type: "action", content: "Go", href: "" },
      ],
      { message_format: "adaptive_card" }
    );
    expect(only(doc, "msteams-button-no-link")).toEqual({
      channel: "msteams",
      blockIndex: 1,
      field: ISSUE_FIELD.href,
    });
  });
});

describe("issueTarget: In-App", () => {
  const doc = content("inbox", [
    { type: "meta", title: "T {{frobnicate a}}" },
    { type: "text", content: "Body" },
    { type: "action", content: "One", href: "https://x.com" },
    { type: "action", content: "Two", href: `https://x.com/${UNCLOSED}` },
  ]);

  it("sends the title to the header block on the canvas", () => {
    expect(only(doc, "unknown-helper")).toEqual({ channel: "inbox", blockIndex: 0 });
  });

  it("sends the second button's link to the second Action URL input", () => {
    expect(only(doc, "unclosed-block").field).toBe(ISSUE_FIELD.secondHref);
  });

  it("sends the first button's link to the first Action URL input", () => {
    const first = content("inbox", [{ type: "action", content: "One", href: UNCLOSED }]);
    expect(only(first, "unclosed-block").field).toBe(ISSUE_FIELD.href);
  });
});

describe("issueTarget: Push and SMS", () => {
  it("sends a long title to the title block", () => {
    const doc = content("push", [
      { type: "meta", title: "x".repeat(70) },
      { type: "text", content: "Body" },
    ]);
    expect(only(doc, "push-long-title")).toEqual({ channel: "push", blockIndex: 0 });
  });

  it("sends a missing body to the body block the editor adds under a title-only push", () => {
    const doc = content("push", [{ type: "meta", title: "Hello" }]);
    expect(only(doc, "push-empty-body")).toEqual({ channel: "push", blockIndex: 1 });
  });

  it("sends an oversized push to its biggest body block", () => {
    const doc = content("push", [
      { type: "meta", title: "Hi" },
      { type: "text", content: "short" },
      { type: "text", content: "y".repeat(5000) },
    ]);
    expect(only(doc, "push-too-large")).toEqual({ channel: "push", blockIndex: 2 });
  });

  it("sends an SMS issue to its one text box", () => {
    const doc = content("sms", [{ type: "text", content: UNCLOSED }]);
    expect(only(doc, "unclosed-block")).toEqual({ channel: "sms", blockIndex: 0 });
  });
});

describe("issueTarget: WhatsApp", () => {
  const doc = content("whatsapp", [
    { type: "meta", title: "Header {{frobnicate a}}" },
    { type: "text", content: UNCLOSED },
    { type: "action", content: "One", href: "https://x.com" },
    { type: "action", content: "Two", href: "https://x.com/{{round}}" },
  ]);

  it("counts the title line the editor always draws first", () => {
    expect(only(doc, "unknown-helper")).toEqual({ channel: "whatsapp", blockIndex: 0 });
    expect(only(doc, "unclosed-block")).toEqual({ channel: "whatsapp", blockIndex: 1 });
  });

  it("sends a button to the button under the bubble, by position", () => {
    const target = targets(doc).find((entry) => entry.field === "href")?.target;
    expect(target).toEqual({ channel: "whatsapp", whatsappButton: 1, field: ISSUE_FIELD.href });
  });
});

describe("issueTarget: hosts and translations", () => {
  it("keeps a translation's locale, for the host to open its editor", () => {
    const doc = content("sms", [
      { type: "text", content: "ok", locales: { fr: { content: UNCLOSED } } },
    ]);
    expect(only(doc, "unclosed-block").locale).toBe("fr");
  });

  it("sends an email header field the host lists to that field", () => {
    const issue: TemplateIssue = {
      channel: "email",
      field: "cc",
      code: "unclosed-block",
      severity: "blocking",
      message: "",
      raw: "",
      occurrence: 0,
    };
    expect(issueTarget(issue, null)).toEqual({ channel: "email", field: ISSUE_FIELD.cc });
  });
});

/**
 * Every issue the detectors raise has somewhere to go: a block, an input, or a
 * WhatsApp button. One with none would be a click that does nothing.
 */
describe("every issue has a target", () => {
  const everything = {
    version: "2022-01-01",
    elements: ["email", "sms", "push", "inbox", "slack", "msteams", "whatsapp"].map((channel) => ({
      type: "channel",
      channel,
      ...(channel === "msteams" ? { message_format: "adaptive_card" } : {}),
      elements: [
        { type: "meta", title: `T ${UNCLOSED}` },
        { type: "text", content: "X {{frobnicate a}}" },
        { type: "text", content: "Y {{round}}", if: "a ==" },
        { type: "action", content: "Go", href: "" },
        { type: "action", content: "{{#if a}}x", href: "https://x.com/{{data.}}" },
        { type: "image", src: "https://x.com/{{#each}}" },
        {
          type: "list",
          list_type: "unordered",
          loop: "items",
          elements: [{ type: "list-item", elements: [{ type: "string", content: "x" }] }],
        },
      ],
    })),
  } as unknown as ElementalContent;

  it("maps every issue to a block, an input or a button", () => {
    const found = targets(everything);
    expect(found.length).toBeGreaterThan(20);
    for (const { code, field, target } of found) {
      const reachable =
        target.blockIndex !== undefined ||
        target.field !== undefined ||
        target.whatsappButton !== undefined;
      expect(reachable, `${target.channel} ${code} ${field}`).toBe(true);
    }
  });
});
