"use client";

import { useEffect, useRef } from "react";

const DURATION_MS = 1100;

// Counts from zero when the number scrolls into view: every time inside a
// [data-replay] container, once elsewhere, matching Reveal. The server renders
// the final value, so it is right without JavaScript or with reduced motion.
export function CountUp({ value, digits = 0 }: { value: number; digits?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = value.toFixed(digits);

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const replay = el.closest("[data-replay]") !== null;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) {
        el.textContent = final;
        return;
      }
      if (!replay) observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
        el.textContent = (value * (1 - Math.pow(1 - t, 4))).toFixed(digits);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.textContent = final;
    };
  }, [value, digits, final]);

  return <span ref={ref}>{final}</span>;
}
