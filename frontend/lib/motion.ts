// Shared pieces of the app's motion that CSS alone cannot express.

export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Overshoots a little before settling; used when something is let go. */
export const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Pulse to confirm: a small dip and a ring spreading out of the control. */
export function pulse(el: Element | null | undefined, tone: "accent" | "bullish" = "accent") {
  if (!el || prefersReducedMotion()) return;
  const ring = (spread: number, alpha: number) =>
    `0 0 0 ${spread}px hsl(var(--${tone}) / ${alpha})`;
  el.animate(
    [
      { scale: 1, boxShadow: ring(0, 0.55) },
      { scale: 0.94, boxShadow: ring(3, 0.45), offset: 0.2 },
      { scale: 1.04, boxShadow: ring(10, 0.2), offset: 0.55 },
      { scale: 1, boxShadow: ring(18, 0) },
    ],
    { duration: 650, easing: "ease-out" },
  );
}

/** Rubber band: the further past the edge, the less it gives, up to `limit`. */
export function rubber(distance: number, limit = 48): number {
  const pulled = Math.abs(distance) * 0.55;
  return Math.sign(distance) * limit * (1 - 1 / (pulled / limit + 1));
}
