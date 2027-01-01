"use client";

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/motion";

// Keeps the end of a growing thread in view. Put the returned ref on a marker
// after the last item. Scrolling up to read stops the following; reaching the
// end again, or a new turn, resumes it.
export function useFollow(turns: number, content: unknown) {
  const end = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const seen = useRef(0);

  useEffect(() => {
    const marker = end.current;
    if (!marker) return;
    const tops = new WeakMap<EventTarget, number>();
    // Captured, so it hears both the page and a scrolling panel around it.
    const onScroll = (e: Event) => {
      const box = e.target instanceof Element ? e.target : document.documentElement;
      if (!box.contains(marker)) return;
      const before = tops.get(box);
      tops.set(box, box.scrollTop);
      // Following only ever scrolls down, so up means the reader did it, unless
      // the thread got shorter and the end simply came up to meet them.
      const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 4;
      if (before != null && box.scrollTop < before - 1 && !atEnd) following.current = false;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) following.current = true;
    });
    observer.observe(marker);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);

  useEffect(() => {
    const added = turns > seen.current;
    const opening = seen.current === 0;
    seen.current = turns;
    if (turns === 0) return;
    if (added) following.current = true;
    if (!following.current) return;
    const glide = added && !opening && !prefersReducedMotion();
    end.current?.scrollIntoView({ block: "end", behavior: glide ? "smooth" : "auto" });
  }, [turns, content]);

  return end;
}
