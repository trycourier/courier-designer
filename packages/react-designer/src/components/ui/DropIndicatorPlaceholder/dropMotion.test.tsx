import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SLOT_MOTION_MS, setDropping, useLeavingSlot } from "./dropMotion";

describe("useLeavingSlot", () => {
  afterEach(() => {
    setDropping(false);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the slot the drag left until it has collapsed", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ edge }) => useLeavingSlot(edge), {
      initialProps: { edge: "top" as "top" | "bottom" | null },
    });
    expect(result.current).toBeNull();

    rerender({ edge: null });
    expect(result.current).toBe("top");

    act(() => vi.advanceTimersByTime(SLOT_MOTION_MS));
    expect(result.current).toBeNull();
  });

  it("collapses the old edge while the new one opens", () => {
    const { result, rerender } = renderHook(({ edge }) => useLeavingSlot(edge), {
      initialProps: { edge: "top" as "top" | "bottom" | null },
    });

    rerender({ edge: "bottom" });
    expect(result.current).toBe("top");
  });

  it("reopens a closing slot instead of drawing a second one", () => {
    const { result, rerender } = renderHook(({ edge }) => useLeavingSlot(edge), {
      initialProps: { edge: "top" as "top" | "bottom" | null },
    });

    rerender({ edge: null });
    rerender({ edge: "top" });
    expect(result.current).toBeNull();
  });

  it("removes the slot at once on a drop", () => {
    const { result, rerender } = renderHook(({ edge }) => useLeavingSlot(edge), {
      initialProps: { edge: "top" as "top" | "bottom" | null },
    });

    setDropping(true);
    rerender({ edge: null });
    expect(result.current).toBeNull();
  });

  it("removes the slot at once under reduced motion", () => {
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    const { result, rerender } = renderHook(({ edge }) => useLeavingSlot(edge), {
      initialProps: { edge: "top" as "top" | "bottom" | null },
    });

    rerender({ edge: null });
    expect(result.current).toBeNull();
  });
});
