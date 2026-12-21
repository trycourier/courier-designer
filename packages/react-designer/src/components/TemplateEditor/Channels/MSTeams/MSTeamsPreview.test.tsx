import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { ElementalNode } from "@/types/elemental.types";
import { MSTeamsPreview } from "./MSTeamsPreview";
import type { MSTeamsFormat } from "./msteamsFormat";

const body = (container: HTMLElement) =>
  container.querySelector(".courier-msteams-editor") as HTMLElement | null;

const draw = async (elements: ElementalNode[], expected: string, format?: MSTeamsFormat) => {
  const view = render(<MSTeamsPreview elements={elements} format={format} />);
  await waitFor(() => expect(body(view.container)).toHaveTextContent(expected));
  return view.container;
};

describe("MSTeamsPreview", () => {
  // Rendered with no TemplateProvider or store: the host has only the sent post.
  it("draws the post read-only in the editor's Teams frame on its canvas", async () => {
    const container = await draw([{ type: "text", content: "Build passed" }], "Build passed");

    expect(container.querySelector(".courier-editor-readonly")).not.toBeNull();
    // The built-in layouts' container would force dark text over the channel's own colour.
    expect(container.querySelector(".courier-editor-container")).toBeNull();
    expect(container.querySelector("[data-msteams-format]")).toHaveAttribute(
      "data-msteams-format",
      "text"
    );
    expect(body(container)?.querySelector(".ProseMirror")).toHaveAttribute(
      "contenteditable",
      "false"
    );
  });

  it("reads bold, italic and links, and drops strike and underline", async () => {
    const container = await draw(
      [{ type: "text", content: "**B** *I* ~S~ +U+ [Docs](https://x.com/docs)" }],
      "Docs"
    );
    const el = body(container)!;

    expect(el.querySelector("strong")).toHaveTextContent("B");
    expect(el.querySelector("em")).toHaveTextContent("I");
    expect(el.querySelector("s, u")).toBeNull();
    expect(el).toHaveTextContent("B I S U Docs");
    expect(el.querySelector("a")).toHaveAttribute("href", "https://x.com/docs");
  });

  it("draws a text post's headings, dividers and images", async () => {
    const container = await draw(
      [
        { type: "text", content: "Title", text_style: "h2" },
        { type: "divider" },
        { type: "image", src: "https://x.com/p.png" },
        { type: "text", content: "End" },
      ],
      "End"
    );
    const el = body(container)!;

    expect(el.querySelector("h2")).toHaveTextContent("Title");
    expect(el.querySelector("hr, .node-divider")).not.toBeNull();
    expect(el.querySelector("img")).toHaveAttribute("src", "https://x.com/p.png");
  });

  it("draws an Adaptive card with its button row, as the editor does", async () => {
    const container = await draw(
      [
        { type: "text", content: "Approve the request?" },
        { type: "action", content: "Approve", href: "https://x.com/a" },
        { type: "action", content: "Reject", href: "https://x.com/r" },
      ],
      "Reject",
      "adaptive_card"
    );

    expect(container.querySelector("[data-msteams-format]")).toHaveAttribute(
      "data-msteams-format",
      "adaptive_card"
    );
    const buttons = body(container)!.querySelectorAll(".node-button");
    expect(Array.from(buttons, (b) => b.textContent)).toEqual(["Approve", "Reject"]);
  });

  it("takes the host's colour scheme and class", () => {
    const { container } = render(
      <MSTeamsPreview elements={[]} colorScheme="dark" className="host" />
    );

    expect(container.querySelector(".theme-container")).toHaveClass("dark", "host");
  });
});
