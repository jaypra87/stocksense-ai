"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

// Eased wheel scrolling for the marketing pages, so scroll-linked motion
// glides instead of stepping with each wheel notch. Touch scrolling stays
// native, and reduced-motion visitors keep the browser default.
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, lerp: 0.11 });

    // Lenis ignores any other scroll until its own glide has settled, so a nav
    // link clicked mid-glide would do nothing. Stopping and starting drops the
    // glide before the click or history change moves the page.
    const settle = () => {
      lenis.stop();
      lenis.start();
    };
    window.addEventListener("click", settle, { capture: true });
    window.addEventListener("popstate", settle, { capture: true });
    return () => {
      window.removeEventListener("click", settle, { capture: true });
      window.removeEventListener("popstate", settle, { capture: true });
      lenis.destroy();
    };
  }, []);
  return null;
}
