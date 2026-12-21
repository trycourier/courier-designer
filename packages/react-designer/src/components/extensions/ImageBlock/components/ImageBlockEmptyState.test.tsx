import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_IMAGE_UPLOAD_HINT, ImageBlockComponent } from "./ImageBlockView";

vi.mock("@/lib/utils/brandColors", () => ({
  useBrandColorResolver: () => (color?: string) => color,
}));

const props = {
  alt: "",
  alignment: "center" as const,
  borderWidth: 0,
  borderColor: "#000000",
  isUploading: false,
  width: 100,
  imageNaturalWidth: 0,
  sourcePath: "",
};

const panel = (container: HTMLElement) => container.querySelector(".courier-empty-image")!;

describe("an empty image block", () => {
  it("shows the drop title, the upload limits and a browse button", () => {
    render(<ImageBlockComponent {...props} />);

    expect(screen.getByText("Drag & drop image here")).toBeTruthy();
    expect(screen.getByText(DEFAULT_IMAGE_UPLOAD_HINT)).toBeTruthy();
    expect(DEFAULT_IMAGE_UPLOAD_HINT).toBe("PNG, JPG or GIF up to 5MB");
    const browse = screen.getByRole("button", { name: "Browse images" });
    expect(browse.getAttribute("type")).toBe("button");
  });

  it("draws a rounded panel in theme tokens, with an outlined button", () => {
    const { container } = render(<ImageBlockComponent {...props} />);

    const cls = panel(container).className;
    expect(cls).toContain("courier-bg-secondary");
    expect(cls).toContain("courier-rounded-xl");
    expect(cls).not.toMatch(/courier-bg-gray-/);
    expect(screen.getByText(DEFAULT_IMAGE_UPLOAD_HINT).className).toContain(
      "courier-text-muted-foreground"
    );
    expect(screen.getByRole("button", { name: "Browse images" }).className).toContain(
      "courier-bg-background"
    );
  });

  it("shows the hint it is given", () => {
    render(<ImageBlockComponent {...props} uploadHint="JPG or PNG up to 5MB" />);
    expect(screen.getByText("JPG or PNG up to 5MB")).toBeTruthy();
  });

  it("opens the file picker from the browse button", () => {
    const { container } = render(<ImageBlockComponent {...props} onFileSelect={vi.fn()} />);
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    const click = vi.spyOn(input, "click");

    fireEvent.click(screen.getByRole("button", { name: "Browse images" }));

    expect(click).toHaveBeenCalledTimes(1);
  });

  it("hands a picked file to onFileSelect", () => {
    const onFileSelect = vi.fn();
    const { container } = render(<ImageBlockComponent {...props} onFileSelect={onFileSelect} />);
    const file = new File(["x"], "hero.png", { type: "image/png" });

    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [file] } });

    expect(onFileSelect).toHaveBeenCalledWith(file);
  });

  it("marks the panel while an image file is held over it, and clears it on leave", () => {
    const { container } = render(<ImageBlockComponent {...props} onFileSelect={vi.fn()} />);
    const dataTransfer = { types: ["Files"], items: [{ type: "image/png" }], dropEffect: "" };

    fireEvent.dragEnter(panel(container), { dataTransfer });
    expect(panel(container).className).toContain("courier-empty-image-dragging");

    fireEvent.dragLeave(panel(container), { dataTransfer });
    expect(panel(container).className).not.toContain("courier-empty-image-dragging");
  });

  it("swaps the copy for a spinner while uploading", () => {
    render(<ImageBlockComponent {...props} isUploading />);
    expect(screen.queryByText("Drag & drop image here")).toBeNull();
    expect(screen.queryByRole("button", { name: "Browse images" })).toBeNull();
  });
});
