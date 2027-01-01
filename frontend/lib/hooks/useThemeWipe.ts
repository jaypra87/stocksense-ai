"use client";

import { useTheme } from "next-themes";
import { flushSync } from "react-dom";

import { EASE_OUT, prefersReducedMotion } from "@/lib/motion";

/** Changes the theme from behind a circle that opens out of `from`. Browsers
 *  without view transitions just switch. */
export function useThemeWipe() {
  const { theme, setTheme } = useTheme();

  function wipeTo(next: string, from: Element) {
    if (next === theme) return;
    if (!document.startViewTransition || prefersReducedMotion()) {
      setTheme(next);
      return;
    }
    const box = from.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    const transition = document.startViewTransition(() => flushSync(() => setTheme(next)));
    transition.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
          { duration: 650, easing: EASE_OUT, pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {
        // Skipped, for instance by a second click; the theme has changed anyway.
      });
  }

  return { theme, wipeTo };
}
