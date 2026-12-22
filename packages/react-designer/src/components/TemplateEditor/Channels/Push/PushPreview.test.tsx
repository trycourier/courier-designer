import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { PreviewCanvas } from "../readOnlyPreview";
import { convertElementalToTiptap } from "@/lib/utils";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { PushEditor } from "./PushEditor";
import { PushPreview } from "./PushPreview";

// Strips what differs between two mounts of the same document: node ids and the clock.
const normalise = (html: string) =>
  html
    .replace(/node-[0-9a-f-]{36}/g, "node-id")
    .replace(/\d{1,2}:\d{2}(\s?[AP]M)?/g, "time")
    .replace(/[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}/g, "date");

const card = (container: HTMLElement) =>
  container.querySelector(".courier-push-editor") as HTMLElement | null;

describe("PushPreview", () => {
  // Rendered with no TemplateProvider or store: hosts only have the sent title and body.
  it("draws the title as the card's heading and the body under it", async () => {
    const { container } = render(<PushPreview title="Order shipped" body="Arriving Tuesday" />);

    await waitFor(() =>
      expect(card(container)?.querySelector("h2")).toHaveTextContent("Order shipped")
    );
    expect(card(container)?.querySelector("p")).toHaveTextContent("Arriving Tuesday");
    expect(card(container)?.querySelector(".ProseMirror")).toHaveAttribute(
      "contenteditable",
      "false"
    );
  });

  it("draws a body-only notification without a title line", async () => {
    const { container } = render(<PushPreview body="Just a body" />);

    await waitFor(() => expect(card(container)).toHaveTextContent("Just a body"));
    expect(card(container)?.querySelector("h2")).toBeNull();
  });

  it("draws the large phone exactly as the read-only editor on the designer canvas does", async () => {
    const editor = render(
      <PreviewCanvas>
        <PushEditor
          content={convertElementalToTiptap({
            version: "2022-01-01",
            elements: [
              {
                type: "channel",
                channel: "push",
                elements: [
                  { type: "text", text_style: "h2", elements: [{ type: "string", content: "Hi" }] },
                  { type: "text", elements: [{ type: "string", content: "Body" }] },
                ],
              },
            ],
          })}
          extensions={ExtensionKit({ shouldHandleClick: () => false, textMarks: "plain-text" })}
          editable={false}
          autofocus={false}
          onUpdate={() => undefined}
          size="large"
          readOnly
        />
      </PreviewCanvas>
    );
    const preview = render(<PushPreview title="Hi" body="Body" size="large" />);

    await waitFor(() => expect(card(preview.container)).toHaveTextContent("Body"));
    await waitFor(() => expect(card(editor.container)).toHaveTextContent("Body"));
    expect(preview.container.querySelector(".courier-iphone-large")).not.toBeNull();
    expect(normalise(preview.container.innerHTML)).toBe(normalise(editor.container.innerHTML));
  });

  it("takes the host's colour scheme and class", () => {
    const { container } = render(<PushPreview title="Hi" colorScheme="dark" className="host" />);

    expect(container.querySelector(".theme-container")).toHaveClass("dark", "host");
  });
});
