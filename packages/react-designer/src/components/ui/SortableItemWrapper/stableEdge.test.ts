import { describe, expect, it } from "vitest";
import { edgeBand, stableEdge } from "./stableEdge";

const rect = { top: 100, left: 0, width: 400, height: 100 }; // middle y = 150, band 20
const at = (y: number, x = 200) => ({ x, y });

describe("stableEdge", () => {
  it("takes the hitbox edge when nothing is shown yet", () => {
    expect(stableEdge({ shown: null, next: "bottom", pointer: at(151), rect })).toBe("bottom");
    expect(stableEdge({ shown: null, next: "top", pointer: at(149), rect })).toBe("top");
  });

  it("keeps the shown edge while the pointer is inside the band around the middle", () => {
    expect(stableEdge({ shown: "top", next: "bottom", pointer: at(165), rect })).toBe("top");
    expect(stableEdge({ shown: "bottom", next: "top", pointer: at(135), rect })).toBe("bottom");
  });

  it("flips once the pointer is clearly past the middle", () => {
    expect(stableEdge({ shown: "top", next: "bottom", pointer: at(171), rect })).toBe("bottom");
    expect(stableEdge({ shown: "bottom", next: "top", pointer: at(129), rect })).toBe("top");
  });

  it("does not hold an edge that is no longer offered", () => {
    expect(stableEdge({ shown: "top", next: null, pointer: at(150), rect })).toBeNull();
  });

  it("uses the horizontal middle for left and right", () => {
    // middle x = 200, band 24 (capped)
    expect(stableEdge({ shown: "left", next: "right", pointer: at(150, 220), rect })).toBe("left");
    expect(stableEdge({ shown: "left", next: "right", pointer: at(150, 225), rect })).toBe("right");
    expect(stableEdge({ shown: "right", next: "left", pointer: at(150, 180), rect })).toBe("right");
    expect(stableEdge({ shown: "right", next: "left", pointer: at(150, 175), rect })).toBe("left");
  });

  it("scales the band with the block, within 6–24px", () => {
    expect(edgeBand(10)).toBe(6);
    expect(edgeBand(100)).toBe(20);
    expect(edgeBand(1000)).toBe(24);
  });
});
