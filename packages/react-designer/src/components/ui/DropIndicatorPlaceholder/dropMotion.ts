import { useEffect, useState } from "react";

/** How long a drop slot takes to open or close (styles.css uses the same). */
export const SLOT_MOTION_MS = 180;

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Set from the drop until the next drag starts: a slot closed by the drop goes at once,
// since the dropped block takes its place.
let dropping = false;
export const setDropping = (value: boolean) => {
  dropping = value;
};

/**
 * The slot that is closing after the shown one moved on, so it can collapse instead of
 * vanishing. Null when it closed on a drop, under reduced motion, or once it has collapsed.
 */
export const useLeavingSlot = <T extends string>(shown: T | null): T | null => {
  const [previous, setPrevious] = useState(shown);
  const [leaving, setLeaving] = useState<T | null>(null);

  if (shown !== previous) {
    setPrevious(shown);
    setLeaving(previous && !dropping && !prefersReducedMotion() ? previous : null);
  }

  useEffect(() => {
    if (!leaving) return;
    const timeout = setTimeout(() => setLeaving(null), SLOT_MOTION_MS);
    return () => clearTimeout(timeout);
  }, [leaving]);

  return leaving === shown ? null : leaving;
};
