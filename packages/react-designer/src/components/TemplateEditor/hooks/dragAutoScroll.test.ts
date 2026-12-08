import { describe, expect, it } from "vitest";
import { EDGE_PX, MAX_SPEED, scrollContainerOf, scrollSpeed } from "./dragAutoScroll";

describe("scrollSpeed", () => {
  it("is still outside the edge zone", () => {
    expect(scrollSpeed(EDGE_PX)).toBe(0);
    expect(scrollSpeed(300)).toBe(0);
  });

  it("eases up towards the edge, and is full past it", () => {
    expect(scrollSpeed(EDGE_PX / 2)).toBeCloseTo(MAX_SPEED / 4);
    expect(scrollSpeed(0)).toBe(MAX_SPEED);
    expect(scrollSpeed(-20)).toBe(MAX_SPEED);
  });
});

describe("scrollContainerOf", () => {
  const scrollable = (element: HTMLElement, overflowY: string, scrollHeight: number) => {
    element.style.overflowY = overflowY;
    Object.defineProperty(element, "scrollHeight", { value: scrollHeight });
    Object.defineProperty(element, "clientHeight", { value: 500 });
  };

  it("finds the nearest ancestor that scrolls vertically", () => {
    const canvas = document.createElement("div");
    const wide = document.createElement("div");
    const editor = document.createElement("div");
    scrollable(canvas, "auto", 1400);
    scrollable(wide, "hidden", 1400);
    canvas.appendChild(wide);
    wide.appendChild(editor);
    document.body.appendChild(canvas);

    expect(scrollContainerOf(editor)).toBe(canvas);
    canvas.remove();
  });

  it("skips one with nothing to scroll and falls back to the page", () => {
    const short = document.createElement("div");
    const editor = document.createElement("div");
    scrollable(short, "auto", 500);
    short.appendChild(editor);
    document.body.appendChild(short);

    expect(scrollContainerOf(editor)).toBe(document.scrollingElement);
    short.remove();
  });
});
