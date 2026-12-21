import { afterEach, describe, expect, it, vi } from "vitest";
import { computeFlipMoves, prepareDropSettle } from "./dropSettle";

const boxes = (entries: [string, number, number][]) =>
  new Map(entries.map(([id, left, top]) => [id, { left, top }]));

describe("computeFlipMoves", () => {
  it("plays each moved block from its old place", () => {
    const before = boxes([
      ["a", 0, 0],
      ["b", 0, 40],
      ["c", 0, 80],
    ]);
    const after = boxes([
      ["b", 0, 0],
      ["a", 0, 40],
      ["c", 0, 80],
    ]);

    expect(computeFlipMoves({ before, after })).toEqual([
      { id: "b", dx: 0, dy: 40 },
      { id: "a", dx: 0, dy: -40 },
    ]);
  });

  it("skips blocks that did not move, and new ones", () => {
    const before = boxes([["a", 0, 0]]);
    const after = boxes([
      ["a", 0, 0.2],
      ["new", 0, 40],
    ]);

    expect(computeFlipMoves({ before, after })).toEqual([]);
  });

  it("moves horizontally too (a row of buttons)", () => {
    const before = boxes([
      ["one", 24, 0],
      ["two", 120, 0],
    ]);
    const after = boxes([
      ["two", 24, 0],
      ["one", 112, 0],
    ]);

    expect(computeFlipMoves({ before, after })).toEqual([
      { id: "two", dx: 96, dy: 0 },
      { id: "one", dx: -88, dy: 0 },
    ]);
  });

  it("leaves a block inside a moved one to its parent's move", () => {
    const before = boxes([
      ["column", 0, 100],
      ["cell-text", 10, 110],
    ]);
    const after = boxes([
      ["column", 0, 40],
      ["cell-text", 10, 50],
    ]);
    const parents = new Map([
      ["column", null],
      ["cell-text", "column"],
    ]);

    expect(computeFlipMoves({ before, after, parents })).toEqual([{ id: "column", dx: 0, dy: 60 }]);
  });

  it("plays nothing under reduced motion", () => {
    const before = boxes([["a", 0, 0]]);
    const after = boxes([["a", 0, 80]]);

    expect(computeFlipMoves({ before, after, reducedMotion: true })).toEqual([]);
  });
});

describe("prepareDropSettle", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does nothing under reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: true } as unknown as MediaQueryList)
    );
    const root = document.createElement("div");
    root.animate = vi.fn();

    expect(prepareDropSettle(root)).toBeNull();
  });

  it("does nothing where the browser can't animate", () => {
    const root = document.createElement("div");
    Object.defineProperty(root, "animate", { value: undefined });

    expect(prepareDropSettle(root)).toBeNull();
  });
});
