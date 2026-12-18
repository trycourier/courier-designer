import { describe, expect, it } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { PreviewCanvas } from "../readOnlyPreview";
import { convertElementalToTiptap } from "@/lib/utils";
import { ExtensionKit } from "@/components/extensions/extension-kit";
import { SMSEditor } from "./SMSEditor";
import { SMSPreview } from "./SMSPreview";

// Strips what differs between two mounts of the same document: node ids and the clock.
const normalise = (html: string) =>
  html.replace(/node-[0-9a-f-]{36}/g, "node-id").replace(/\d{1,2}:\d{2}(\s?[AP]M)?/g, "time");

const bubble = (container: HTMLElement) =>
  container.querySelector(".courier-sms-editor") as HTMLElement | null;

describe("SMSPreview", () => {
  // Rendered with no TemplateProvider or store: hosts only have the sent text.
  it("draws the text in the editor's bubble inside the phone", async () => {
    const { container } = render(<SMSPreview text="Your code is 1234" />);

    await waitFor(() => expect(bubble(container)).toHaveTextContent("Your code is 1234"));
    expect(container.querySelector("[data-issue-gutter-edge]")).not.toBeNull();
    expect(bubble(container)?.querySelector(".ProseMirror")).toHaveAttribute(
      "contenteditable",
      "false"
    );
  });

  it("keeps line breaks and reads no markdown or variables", async () => {
    const { container } = render(
      <SMSPreview text={"Line one\nhttps://x.com/a_b_c *not bold* {{name}}"} />
    );

    await waitFor(() => expect(bubble(container)?.querySelector("br")).not.toBeNull());
    expect(bubble(container)).toHaveTextContent("https://x.com/a_b_c *not bold* {{name}}");
    expect(bubble(container)?.querySelector("em, strong")).toBeNull();
  });

  it("draws the large phone exactly as the read-only editor on the designer canvas does", async () => {
    const text = "Hi Ada\nYour order shipped";
    const editor = render(
      <PreviewCanvas>
        <SMSEditor
          content={convertElementalToTiptap({
            version: "2022-01-01",
            elements: [
              {
                type: "channel",
                channel: "sms",
                elements: [{ type: "text", elements: [{ type: "string", content: text }] }],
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
    const preview = render(<SMSPreview text={text} size="large" />);

    await waitFor(() => expect(bubble(preview.container)).toHaveTextContent("Hi Ada"));
    await waitFor(() => expect(bubble(editor.container)).toHaveTextContent("Hi Ada"));
    expect(preview.container.querySelector(".courier-iphone-large")).not.toBeNull();
    expect(normalise(preview.container.innerHTML)).toBe(normalise(editor.container.innerHTML));
  });

  it("takes the host's colour scheme and class", () => {
    const { container } = render(<SMSPreview text="Hi" colorScheme="dark" className="host" />);

    expect(container.querySelector(".theme-container")).toHaveClass("dark", "host");
  });
});
