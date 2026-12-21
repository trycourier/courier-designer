import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { Provider, createStore } from "jotai";
import type { ReactNode } from "react";
import { useFlushPendingEdits } from "./useFlushPendingEdits";
import { useDebouncedFlush } from "./useDebouncedFlush";
import { templateEditorContentAtom } from "../store";
import type { ElementalContent } from "@/types/elemental.types";

const content = (text: string): ElementalContent => ({
  version: "2022-01-01",
  elements: [
    {
      type: "channel",
      channel: "email",
      elements: [{ type: "text", content: text }],
    },
  ],
});

describe("useFlushPendingEdits", () => {
  let store: ReturnType<typeof createStore>;
  let wrapper: ({ children }: { children: ReactNode }) => ReactNode;

  beforeEach(() => {
    vi.useFakeTimers();
    store = createStore();
    store.set(templateEditorContentAtom, content("loaded"));
    wrapper = ({ children }: { children: ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const renderEditorAndFlush = () =>
    renderHook(
      () => {
        const write = useDebouncedFlush<string>(
          "test-body",
          (text) => store.set(templateEditorContentAtom, content(text)),
          200
        );
        return { write, flushPendingEdits: useFlushPendingEdits() };
      },
      { wrapper }
    );

  it("writes an edit still in its debounce and returns the new content", () => {
    const { result } = renderEditorAndFlush();
    act(() => result.current.write("typed"));
    expect(store.get(templateEditorContentAtom)).toEqual(content("loaded"));

    let flushed: ElementalContent | null = null;
    act(() => {
      flushed = result.current.flushPendingEdits();
    });

    expect(flushed).toEqual(content("typed"));
    expect(store.get(templateEditorContentAtom)).toEqual(content("typed"));
  });

  it("runs the pending write once, not again when the debounce would have fired", () => {
    const onWrite = vi.fn();
    const { result } = renderHook(
      () => ({
        write: useDebouncedFlush<string>("test-body", onWrite, 200),
        flushPendingEdits: useFlushPendingEdits(),
      }),
      { wrapper }
    );
    act(() => result.current.write("typed"));
    act(() => {
      result.current.flushPendingEdits();
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(onWrite).toHaveBeenCalledTimes(1);
  });

  it("writes nothing when no edit is pending", () => {
    const onWrite = vi.fn();
    const { result } = renderHook(
      () => ({
        write: useDebouncedFlush<string>("test-body", onWrite, 200),
        flushPendingEdits: useFlushPendingEdits(),
      }),
      { wrapper }
    );

    let flushed: ElementalContent | null = null;
    act(() => {
      flushed = result.current.flushPendingEdits();
    });

    expect(onWrite).not.toHaveBeenCalled();
    expect(flushed).toEqual(content("loaded"));
  });

  it("returns null when there is no content", () => {
    store.set(templateEditorContentAtom, null);
    const { result } = renderHook(() => useFlushPendingEdits(), { wrapper });
    expect(result.current()).toBeNull();
  });
});
