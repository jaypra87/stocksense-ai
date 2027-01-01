"use client";

import { useLayoutEffect, useRef } from "react";

import { EASE_OUT, prefersReducedMotion } from "@/lib/motion";

// Rows that glide to their new place when a list is re-sorted or loses an
// item. Give the list `relative`, and each direct child a `data-flip` key;
// `order` is anything that changes when the order does.
export function useFlip<T extends HTMLElement>(order: string) {
  const ref = useRef<T>(null);
  const tops = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const still = prefersReducedMotion();
    for (const child of Array.from(ref.current?.children ?? []) as HTMLElement[]) {
      const key = child.dataset.flip;
      if (!key) continue;
      const top = child.offsetTop;
      next.set(key, top);
      const before = tops.current.get(key);
      if (still || before == null || before === top) continue;
      child.animate([{ translate: `0 ${before - top}px` }, { translate: "0 0" }], {
        duration: 500,
        easing: EASE_OUT,
      });
    }
    tops.current = next;
  }, [order]);

  return ref;
}
