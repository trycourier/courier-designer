import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import type { ReactNode } from "react";
import { DropIndicatorPlaceholder } from "./DropIndicatorPlaceholder";
import { blockPresetsAtom } from "@/components/TemplateEditor/store";

describe("DropIndicatorPlaceholder", () => {
  let store: ReturnType<typeof createStore>;

  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

  beforeEach(() => {
    store = createStore();
    store.set(blockPresetsAtom, []);
  });

  it.each([
    ["a block", undefined],
    ["a Teams button", "after" as const],
  ])("reads 'Release here' for %s", (_, inline) => {
    render(<DropIndicatorPlaceholder type="text" inline={inline} />, { wrapper });

    expect(screen.getByText("Release here")).toBeInTheDocument();
  });

  describe("Built-in block types", () => {
    it("should name 'Drop here' when type is null", () => {
      render(<DropIndicatorPlaceholder type={null} />, { wrapper });

      expect(screen.getByLabelText("Drop here")).toBeInTheDocument();
    });

    it("should name 'Drop here' when type is undefined", () => {
      render(<DropIndicatorPlaceholder type={undefined} />, { wrapper });

      expect(screen.getByLabelText("Drop here")).toBeInTheDocument();
    });

    it("should name 'Text' for text type", () => {
      render(<DropIndicatorPlaceholder type="text" />, { wrapper });

      expect(screen.getByLabelText("Text")).toBeInTheDocument();
    });

    it("should name 'Heading' for heading type", () => {
      render(<DropIndicatorPlaceholder type="heading" />, { wrapper });

      expect(screen.getByLabelText("Heading")).toBeInTheDocument();
    });

    it("should name 'Spacer' for spacer type", () => {
      render(<DropIndicatorPlaceholder type="spacer" />, { wrapper });

      expect(screen.getByLabelText("Spacer")).toBeInTheDocument();
    });

    it("should name 'Divider' for divider type", () => {
      render(<DropIndicatorPlaceholder type="divider" />, { wrapper });

      expect(screen.getByLabelText("Divider")).toBeInTheDocument();
    });

    it("should name 'Button' for button type", () => {
      render(<DropIndicatorPlaceholder type="button" />, { wrapper });

      expect(screen.getByLabelText("Button")).toBeInTheDocument();
    });

    it("should name 'Image' for image type", () => {
      render(<DropIndicatorPlaceholder type="image" />, { wrapper });

      expect(screen.getByLabelText("Image")).toBeInTheDocument();
    });

    it("should name 'HTML' for customCode type", () => {
      render(<DropIndicatorPlaceholder type="customCode" />, { wrapper });

      expect(screen.getByLabelText("HTML")).toBeInTheDocument();
    });

    it("should name 'Column layout' for column type", () => {
      render(<DropIndicatorPlaceholder type="column" />, { wrapper });

      expect(screen.getByLabelText("Column layout")).toBeInTheDocument();
    });

    it("should name 'Blockquote' for blockquote type", () => {
      render(<DropIndicatorPlaceholder type="blockquote" />, { wrapper });

      expect(screen.getByLabelText("Blockquote")).toBeInTheDocument();
    });

    it("should name 'Drop here' for unknown type", () => {
      render(<DropIndicatorPlaceholder type="unknown" />, { wrapper });

      expect(screen.getByLabelText("Drop here")).toBeInTheDocument();
    });
  });

  describe("Preset references", () => {
    it("should display preset label when preset exists", () => {
      store.set(blockPresetsAtom, [
        {
          type: "button",
          key: "portal",
          label: "Go to Portal",
          attributes: { href: "https://portal.example.com" },
        },
      ]);

      render(<DropIndicatorPlaceholder type="button:portal" />, { wrapper });

      expect(screen.getByLabelText("Go to Portal")).toBeInTheDocument();
    });

    it("should display preset label for different presets", () => {
      store.set(blockPresetsAtom, [
        {
          type: "button",
          key: "survey",
          label: "Take Survey",
          attributes: { href: "https://survey.example.com" },
        },
      ]);

      render(<DropIndicatorPlaceholder type="button:survey" />, { wrapper });

      expect(screen.getByLabelText("Take Survey")).toBeInTheDocument();
    });

    it("should display correct preset when multiple presets exist", () => {
      store.set(blockPresetsAtom, [
        {
          type: "button",
          key: "portal",
          label: "Go to Portal",
          attributes: { href: "https://portal.example.com" },
        },
        {
          type: "button",
          key: "survey",
          label: "Take Survey",
          attributes: { href: "https://survey.example.com" },
        },
        {
          type: "image",
          key: "logo",
          label: "Company Logo",
          attributes: { src: "https://example.com/logo.png" },
        },
      ]);

      const { rerender } = render(<DropIndicatorPlaceholder type="button:portal" />, { wrapper });
      expect(screen.getByLabelText("Go to Portal")).toBeInTheDocument();

      rerender(
        <Provider store={store}>
          <DropIndicatorPlaceholder type="button:survey" />
        </Provider>
      );
      expect(screen.getByLabelText("Take Survey")).toBeInTheDocument();

      rerender(
        <Provider store={store}>
          <DropIndicatorPlaceholder type="image:logo" />
        </Provider>
      );
      expect(screen.getByLabelText("Company Logo")).toBeInTheDocument();
    });

    it("should fallback to block type label when preset not found", () => {
      store.set(blockPresetsAtom, []);

      render(<DropIndicatorPlaceholder type="button:nonexistent" />, { wrapper });

      // Should fallback to "Button" since button is a known block type
      expect(screen.getByLabelText("Button")).toBeInTheDocument();
    });

    it("should fallback to 'Drop here' when preset not found and block type unknown", () => {
      store.set(blockPresetsAtom, []);

      render(<DropIndicatorPlaceholder type="unknown:preset" />, { wrapper });

      expect(screen.getByLabelText("Drop here")).toBeInTheDocument();
    });

    it("should handle preset type string with extra colons", () => {
      // If there are more than 2 parts, parsePresetType returns null
      store.set(blockPresetsAtom, []);

      render(<DropIndicatorPlaceholder type="button:preset:extra" />, { wrapper });

      // This should not find a valid preset (parsePresetType returns null for >2 parts)
      // It will try to use the block type label as fallback
      expect(screen.getByLabelText("Button")).toBeInTheDocument();
    });
  });

  describe("Styling", () => {
    it("opens in a motion wrapper that lets the pointer through", () => {
      const { container } = render(<DropIndicatorPlaceholder type="text" />, { wrapper });

      const outerDiv = container.firstChild as HTMLElement;
      expect(outerDiv).toHaveClass("courier-drop-slot-motion");
      expect(outerDiv).toHaveClass("courier-pointer-events-none");
      expect(outerDiv).not.toHaveAttribute("data-closing");
    });

    it("renders the shared drop slot, clipped vertically while it opens", () => {
      const { container } = render(<DropIndicatorPlaceholder type="text" />, { wrapper });

      const clip = (container.firstChild as HTMLElement).firstChild as HTMLElement;
      expect(clip).toHaveClass("courier-overflow-y-clip");
      // The slot overhangs the block's sides to the block frames, so the sides stay open.
      expect(clip).toHaveClass("courier-overflow-x-visible");
      expect(clip).not.toHaveClass("courier-overflow-hidden");
      expect(clip.firstChild).toHaveClass("courier-drop-slot");
    });

    it.each([
      ["a block", undefined, ".courier-drop-slot-motion"],
      ["a Teams button", "after" as const, ".courier-inline-drop-ghost"],
    ])("marks %s's closing slot so it collapses", (_, inline, selector) => {
      const { container } = render(
        <DropIndicatorPlaceholder type="text" inline={inline} closing />,
        {
          wrapper,
        }
      );

      const slot = container.querySelector(selector);
      expect(slot).toHaveAttribute("data-closing");
      expect(slot).toHaveAttribute("aria-hidden", "true");
    });
  });
});
