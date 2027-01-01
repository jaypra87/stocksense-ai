"use client";

import { createElement, useEffect, useRef } from "react";

// Scroll-reveal wrapper: content rises out of a slight blur when it enters
// the viewport. Inside a [data-replay] container (the marketing pages) it
// resets once fully off screen and plays again on re-entry; in the app, where
// people scroll back and forth to work, it plays once and stays. Pure
// IntersectionObserver, no scroll listeners. Under prefers-reduced-motion the
// content is simply shown.

// Longer than any reveal with its stagger.
const SETTLED_MS = 2500;

type RevealProps = {
  children: React.ReactNode;
  /** Stagger offset in ms, for sibling cards. */
  delay?: number;
  className?: string;
  /** Animate the .reveal-item / .reveal-word descendants instead of the box. */
  group?: boolean;
  /** Rendered element, so lists can keep their semantics. */
  as?: "div" | "li";
};

export function Reveal({ children, delay = 0, className, group = false, as = "div" }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-in");
      return;
    }
    const replay = el.closest("[data-replay]") !== null;
    let settle = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // The second test is for panels so tall that 12% never fits on screen.
        const tall = entry.intersectionRect.height > window.innerHeight * 0.25;
        if (entry.intersectionRatio >= 0.12 || tall) {
          el.classList.add("is-in");
          if (!replay) {
            observer.disconnect();
            settle = window.setTimeout(() => el.setAttribute("data-settled", ""), SETTLED_MS);
          }
        } else if (!entry.isIntersecting) {
          el.classList.remove("is-in");
        }
      },
      { threshold: [0, 0.03, 0.06, 0.12] },
    );
    observer.observe(el);
    return () => {
      window.clearTimeout(settle);
      observer.disconnect();
    };
  }, []);

  return createElement(
    as,
    {
      ref,
      className: `${group ? "reveal-group" : "reveal"} ${className ?? ""}`,
      style: delay ? { animationDelay: `${delay}ms` } : undefined,
    },
    children,
  );
}
