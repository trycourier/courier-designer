import type { NodeViewProps } from "@tiptap/react";
import { describe, expect, it, vi } from "vitest";
import { safeGetNodeAtPos, safeGetPos } from "./safeGetPos";

const throwing = () => {
  throw new TypeError("Cannot read properties of undefined (reading 'posBeforeChild')");
};

describe("safeGetPos", () => {
  it("returns the position when getPos returns a number", () => {
    expect(safeGetPos(() => 7)).toBe(7);
    expect(safeGetPos(() => 0)).toBe(0);
  });

  it("returns null when getPos returns undefined", () => {
    expect(safeGetPos((() => undefined) as unknown as NodeViewProps["getPos"])).toBeNull();
  });

  it("returns null when getPos throws for a node that left the document", () => {
    expect(safeGetPos(throwing as NodeViewProps["getPos"])).toBeNull();
  });
});

describe("safeGetNodeAtPos", () => {
  const propsWith = (getPos: unknown, nodeAt: (pos: number) => unknown) =>
    ({ getPos, editor: { state: { doc: { nodeAt } } } }) as unknown as NodeViewProps;

  it("returns the node at the position", () => {
    const node = { type: { name: "list" } };
    const nodeAt = vi.fn(() => node);
    expect(safeGetNodeAtPos(propsWith(() => 3, nodeAt))).toBe(node);
    expect(nodeAt).toHaveBeenCalledWith(3);
  });

  it("returns null without reading the document when getPos throws", () => {
    const nodeAt = vi.fn();
    expect(safeGetNodeAtPos(propsWith(throwing, nodeAt))).toBeNull();
    expect(nodeAt).not.toHaveBeenCalled();
  });

  it("returns null when the position lies outside the current document", () => {
    const nodeAt = () => {
      throw new RangeError("Position 99 out of range");
    };
    expect(safeGetNodeAtPos(propsWith(() => 99, nodeAt))).toBeNull();
  });
});
