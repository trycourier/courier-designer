import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { ElementalNode } from "@/types/elemental.types";
import { SlackPreview } from "./SlackPreview";

const body = (container: HTMLElement) =>
  container.querySelector(".courier-slack-editor") as HTMLElement | null;

const draw = async (elements: ElementalNode[], expected: string) => {
  const view = render(<SlackPreview elements={elements} />);
  await waitFor(() => expect(body(view.container)).toHaveTextContent(expected));
  return body(view.container)!;
};

describe("SlackPreview", () => {
  // Rendered with no TemplateProvider or store: the host has only the sent message.
  it("draws the message read-only in the editor's Slack card on its canvas", async () => {
    const { container } = render(
      <SlackPreview elements={[{ type: "text", content: "Deploy finished" }]} />
    );

    await waitFor(() => expect(body(container)).toHaveTextContent("Deploy finished"));
    expect(container.querySelector(".courier-editor-readonly")).not.toBeNull();
    // The built-in layouts' container would force dark text over the channel's own colour.
    expect(container.querySelector(".courier-editor-container")).toBeNull();
    expect(body(container)?.closest(".courier-slack-message-body")).not.toBeNull();
    expect(body(container)?.querySelector(".ProseMirror")).toHaveAttribute(
      "contenteditable",
      "false"
    );
  });

  it("reads markdown in a text string: bold, italic, strike and links", async () => {
    const el = await draw(
      [{ type: "text", content: "**B** _I_ ~S~ [Docs](https://x.com/docs)" }],
      "B I S Docs"
    );

    expect(el.querySelector("strong")).toHaveTextContent("B");
    expect(el.querySelector("em")).toHaveTextContent("I");
    expect(el.querySelector("s")).toHaveTextContent("S");
    expect(el.querySelector("a")).toHaveAttribute("href", "https://x.com/docs");
  });

  it("drops underline, which Slack can't show, without losing the text", async () => {
    const underlined: ElementalNode = {
      type: "text",
      elements: [
        { type: "string", content: "Under", underline: true },
        { type: "string", content: " plain" },
      ],
    };
    const el = await draw([underlined], "Under plain");

    expect(el.querySelector("u")).toBeNull();
  });

  it("draws {{…}} in a final value as text, not a variable", async () => {
    const el = await draw([{ type: "text", content: "Use {{name}} here" }], "Use {{name}} here");

    expect(el.querySelector(".courier-variable-chip")).toBeNull();
  });

  it("draws headings, dividers, images and buttons", async () => {
    const el = await draw(
      [
        { type: "text", content: "Title", text_style: "h1" },
        { type: "divider" },
        { type: "image", src: "https://x.com/p.png" },
        { type: "action", content: "Open", href: "https://x.com/o" },
      ],
      "Open"
    );

    expect(el.querySelector("h1")).toHaveTextContent("Title");
    expect(el.querySelector("hr, .node-divider")).not.toBeNull();
    expect(el.querySelector("img")).toHaveAttribute("src", "https://x.com/p.png");
    expect(el.querySelector(".node-button")).toHaveTextContent("Open");
  });

  it("takes the host's colour scheme and class", () => {
    const { container } = render(
      <SlackPreview elements={[]} colorScheme="dark" className="host" />
    );

    expect(container.querySelector(".theme-container")).toHaveClass("dark", "host");
  });
});
