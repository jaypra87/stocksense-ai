"use client";

import { useEffect, useRef } from "react";

// Runs `onFrame` once on mount and then at most once per animation frame
// while the page scrolls or resizes. Callers write styles directly to refs,
// so scroll-linked motion never re-renders React.
export function useScrollFrame(onFrame: () => void) {
  const latest = useRef(onFrame);
  useEffect(() => {
    latest.current = onFrame;
  });

  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        latest.current();
      });
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
}

/** Position of `value` between `from` and `to`, clamped to 0..1. */
export function progressBetween(value: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}
