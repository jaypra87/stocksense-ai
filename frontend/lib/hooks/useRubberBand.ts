"use client";

import { useCallback } from "react";

import { SPRING, prefersReducedMotion, rubber } from "@/lib/motion";

// A sideways scroller that stretches when pulled past either end and springs
// back. Works for trackpads and touch, and lets a mouse drag the strip too.
// Put `overscroll-x-none` on the element, so the browser's own bounce (and its
// swipe-to-go-back) does not run on top of this one.
export function useRubberBand<T extends HTMLElement>() {
  // A callback ref, so it also works on an element that appears after loading.
  return useCallback((el: T | null) => {
    if (!el || prefersReducedMotion()) return;

    let pull = 0;
    let idle = 0;
    let lastX: number | null = null;
    let dragged = 0;

    // Whether moving the content by `dx` would take it past an end.
    const pastEdge = (dx: number) => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return false;
      return dx > 0 ? el.scrollLeft <= 0 : el.scrollLeft >= max - 1;
    };
    const stretch = (next: number) => {
      pull = next !== 0 && pastEdge(next) ? next : 0;
      el.style.transition = "none";
      el.style.translate = pull ? `${rubber(pull)}px` : "";
    };
    const release = () => {
      if (!pull) return;
      pull = 0;
      el.style.transition = `translate 0.5s ${SPRING}`;
      el.style.translate = "";
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      if (!pull && !pastEdge(-e.deltaX)) return;
      // The decay lets the stretch ease off as a flick runs out of momentum.
      stretch(pull * 0.88 - e.deltaX * 0.6);
      window.clearTimeout(idle);
      idle = window.setTimeout(release, 90);
    };

    const onTouchStart = (e: TouchEvent) => {
      lastX = e.touches[0].clientX;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (lastX == null) return;
      const x = e.touches[0].clientX;
      const dx = x - lastX;
      lastX = x;
      if (pull || pastEdge(dx)) stretch(pull + dx);
    };
    const onTouchEnd = () => {
      lastX = null;
      release();
    };

    const onMouseMove = (e: MouseEvent) => {
      if (lastX == null) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragged += Math.abs(dx);
      if (pull || pastEdge(dx)) stretch(pull + dx);
      else el.scrollLeft -= dx;
    };
    const onMouseUp = () => {
      lastX = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      release();
    };
    const onMouseDown = (e: MouseEvent) => {
      dragged = 0;
      if (e.button !== 0 || el.scrollWidth <= el.clientWidth + 1) return;
      lastX = e.clientX;
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    };
    // Letting go of a drag is not a click on whatever was under the cursor.
    const onClick = (e: MouseEvent) => {
      if (dragged <= 5) return;
      dragged = 0;
      e.preventDefault();
      e.stopPropagation();
    };
    const onDragStart = (e: DragEvent) => {
      if (el.scrollWidth > el.clientWidth + 1) e.preventDefault();
    };

    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("click", onClick, true);
    el.addEventListener("dragstart", onDragStart);
    return () => {
      window.clearTimeout(idle);
      onMouseUp();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("click", onClick, true);
      el.removeEventListener("dragstart", onDragStart);
    };
  }, []);
}
