import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DragPreviewCard } from "./DragPreviewCard";

describe("DragPreviewCard", () => {
  it.each([
    ["text", "Text"],
    ["heading", "Heading"],
    ["image", "Image"],
    ["list", "List"],
    ["divider", "Divider"],
    ["jsonnet", "Jsonnet"],
    ["column", "Column layout"],
  ])("shows the %s block's sidebar name on a raised card", (type, label) => {
    const { container } = render(<DragPreviewCard type={type} />);

    expect(screen.getByText(label)).toBeInTheDocument();
    const card = container.firstChild as HTMLElement;
    expect(card).toHaveClass("courier-bg-white", "courier-shadow-lg");
    // Grip and the block's icon.
    expect(card.querySelectorAll("svg").length).toBeGreaterThanOrEqual(2);
  });

  it("draws on its own layer, so the drag image keeps the rounded corners", () => {
    const { container } = render(<DragPreviewCard type="heading" />);
    expect((container.firstChild as HTMLElement).style.transform).toBe("translateZ(0)");
  });

  it("falls back to Text for a type it doesn't know", () => {
    render(<DragPreviewCard type="mystery" />);
    expect(screen.getByText("Text")).toBeInTheDocument();
  });
});
