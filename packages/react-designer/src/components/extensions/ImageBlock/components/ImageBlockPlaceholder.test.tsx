import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageBlockComponent } from "./ImageBlockView";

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
};

/**
 * An image whose src is a handlebars expression cannot load in the editor — the
 * value only exists at send. The broken `<img>` collapsed to zero height, so
 * the block was invisible and unclickable: the author could neither see it nor
 * select it to fix or delete it.
 */
describe("an image whose source cannot load here", () => {
  it("keeps a visible block for a handlebars source and shows the source", () => {
    render(<ImageBlockComponent {...props} sourcePath="{{data.hero_image}}" />);

    const placeholder = screen.getByTestId("image-unresolved");
    expect(placeholder).toBeTruthy();
    expect(placeholder.textContent).toContain("{{data.hero_image}}");
    expect(placeholder.className).toContain("courier-h-[160px]");
  });

  it("does the same once a real URL fails to load", () => {
    const { container } = render(
      <ImageBlockComponent {...props} sourcePath="https://example.com/gone.png" />
    );

    // Before the failure it is an ordinary image.
    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://example.com/gone.png");

    fireEvent.error(img);

    const placeholder = screen.getByTestId("image-unresolved");
    expect(placeholder.textContent).toContain("https://example.com/gone.png");
  });

  it("leaves the stored source untouched, so the send still gets it", () => {
    const { container } = render(<ImageBlockComponent {...props} sourcePath="{{data.hero}}" />);
    expect(container.textContent).toContain("{{data.hero}}");
  });

  it("still shows the drop target for a blank source", () => {
    render(<ImageBlockComponent {...props} sourcePath="" />);
    expect(screen.queryByTestId("image-unresolved")).toBeNull();
    expect(screen.getByRole("button", { name: "Browse images" })).toBeTruthy();
  });
});

/**
 * The placeholder drew full width whatever the block's width, so an image set
 * to 50% looked full width on the canvas while the sidebar and the stored value
 * both said 50%.
 */
describe("the placeholder's width", () => {
  it("follows the width the block carries", () => {
    render(<ImageBlockComponent {...props} width={50} sourcePath="{{data.hero}}" />);
    expect(screen.getByTestId("image-unresolved").style.maxWidth).toBe("50%");
  });

  it("is full width when the block is", () => {
    render(<ImageBlockComponent {...props} width={100} sourcePath="{{data.hero}}" />);
    expect(screen.getByTestId("image-unresolved").style.maxWidth).toBe("100%");
  });
});

describe("an image the browser already holds", () => {
  const stubCached = (cached: boolean) => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(cached);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(cached ? 1288 : 0);
  };
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Opening the preview remounted every image block, and each flashed the grey
  // loading box for a frame or more before its (cached) load event arrived.
  it("shows at once, with no loading box", () => {
    stubCached(true);
    const { container } = render(
      <ImageBlockComponent {...props} sourcePath="https://example.com/hero.png" />
    );
    expect(container.querySelector(".courier-aspect-\\[4\\/3\\]")).toBeNull();
    expect(container.querySelector("img")?.className).not.toContain("courier-invisible");
  });

  it("keeps the loading box while an uncached image loads", () => {
    stubCached(false);
    const { container } = render(
      <ImageBlockComponent {...props} sourcePath="https://example.com/hero.png" />
    );
    expect(container.querySelector(".courier-aspect-\\[4\\/3\\]")).not.toBeNull();
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    expect(container.querySelector(".courier-aspect-\\[4\\/3\\]")).toBeNull();
  });
});
