import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EDGE_PX,
  MAX_SPEED,
  scrollContainerOf,
  scrollSpeed,
  startDragAutoScroll,
  stopDragAutoScroll,
} from "./dragAutoScroll";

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

describe("startDragAutoScroll", () => {
  let frames: FrameRequestCallback[];
  const runFrame = () => frames.splice(0).forEach((frame) => frame(performance.now() + 16));

  /** A scrolling canvas with an editor in it, the pointer at its bottom edge. */
  const canvas = () => {
    const container = document.createElement("div");
    const editor = document.createElement("div");
    container.style.overflowY = "auto";
    Object.defineProperty(container, "scrollHeight", { value: 1400 });
    Object.defineProperty(container, "clientHeight", { value: 500 });
    const box: Partial<DOMRect> = { top: 0, bottom: 500, left: 0, right: 500 };
    container.getBoundingClientRect = () => box as DOMRect;
    Object.assign(container, { scrollBy: vi.fn() });
    editor.getClientRects = () => [{}] as unknown as DOMRectList;
    container.appendChild(editor);
    document.body.appendChild(container);
    return { container, editor };
  };
  const atBottom = { clientX: 100, clientY: 499 };

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal("cancelAnimationFrame", () => {});
  });

  afterEach(() => {
    stopDragAutoScroll();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("stops its loop once the canvas is gone", () => {
    const { container, editor } = canvas();
    startDragAutoScroll(editor, atBottom);
    runFrame();
    expect(container.scrollBy).toHaveBeenCalled();

    container.remove();
    runFrame();

    expect(frames).toHaveLength(0);
  });

  // A canvas unmounted mid-drag gets no drop, so the next drag's start must not find it.
  it("takes over from a scroll left by a canvas unmounted mid-drag", () => {
    const old = canvas();
    startDragAutoScroll(old.editor, atBottom);
    old.editor.remove();

    const next = canvas();
    startDragAutoScroll(next.editor, atBottom);
    runFrame();

    expect(next.container.scrollBy).toHaveBeenCalled();
  });

  it("keeps the first editor's scroll when another on screen starts the same drag", () => {
    const first = canvas();
    const second = canvas();
    startDragAutoScroll(first.editor, atBottom);
    startDragAutoScroll(second.editor, atBottom);
    runFrame();

    expect(first.container.scrollBy).toHaveBeenCalled();
    expect(second.container.scrollBy).not.toHaveBeenCalled();
  });
});
