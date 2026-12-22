import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useCallback, useRef, useEffect } from "react";

describe("ImageBlockForm debounce behavior", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  /**
   * This test simulates the debounce pattern used in ImageBlockForm
   * to verify it works correctly and prevents excessive calls
   */
  it("should debounce function calls by 500ms", () => {
    const mockValidate = vi.fn();

    const { result } = renderHook(() => {
      const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

      const validateAndLoadImage = useCallback((value: string) => {
        mockValidate(value);
      }, []);

      const handleSourcePathChange = useCallback(
        (value: string) => {
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
          }

          debounceTimerRef.current = setTimeout(() => {
            validateAndLoadImage(value);
          }, 500);
        },
        [validateAndLoadImage]
      );

      useEffect(() => {
        return () => {
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
          }
        };
      }, []);

      return { handleSourcePathChange };
    });

    // Call the handler multiple times (simulating typing)
    act(() => {
      result.current.handleSourcePathChange("h");
    });
    vi.advanceTimersByTime(100);

    act(() => {
      result.current.handleSourcePathChange("ht");
    });
    vi.advanceTimersByTime(100);

    act(() => {
      result.current.handleSourcePathChange("htt");
    });
    vi.advanceTimersByTime(100);

    // Should not have called validate yet
    expect(mockValidate).not.toHaveBeenCalled();

    // Advance past the debounce time
    vi.advanceTimersByTime(500);

    // Should have called validate exactly once with the last value
    expect(mockValidate).toHaveBeenCalledTimes(1);
    expect(mockValidate).toHaveBeenCalledWith("htt");
  });

  it("should clear debounce timer on unmount", () => {
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    const { result, unmount } = renderHook(() => {
      const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

      const handleSourcePathChange = useCallback((_value: string) => {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = setTimeout(() => {
          // Do nothing
        }, 500);
      }, []);

      useEffect(() => {
        return () => {
          if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
          }
        };
      }, []);

      return { handleSourcePathChange };
    });

    // Trigger a debounced call to set the timer
    act(() => {
      result.current.handleSourcePathChange("test");
    });

    // Now unmount - should clear the timer
    unmount();

    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  it("should validate after 500ms of inactivity", () => {
    const mockValidate = vi.fn();

    const { result } = renderHook(() => {
      const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

      const handleSourcePathChange = useCallback((value: string) => {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = setTimeout(() => {
          mockValidate(value);
        }, 500);
      }, []);

      return { handleSourcePathChange };
    });

    // Type URL
    act(() => {
      result.current.handleSourcePathChange("https://example.com/image.jpg");
    });

    // Immediately - should not validate
    expect(mockValidate).not.toHaveBeenCalled();

    // After 400ms - still should not validate
    vi.advanceTimersByTime(400);
    expect(mockValidate).not.toHaveBeenCalled();

    // After 500ms total - should validate
    vi.advanceTimersByTime(100);
    expect(mockValidate).toHaveBeenCalledTimes(1);
    expect(mockValidate).toHaveBeenCalledWith("https://example.com/image.jpg");
  });
});
