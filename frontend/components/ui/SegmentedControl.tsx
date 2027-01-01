"use client";

import { useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export interface SegmentedControlProps<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible group label, e.g. "Chart range". */
  label: string;
  labels?: Partial<Record<T, string>>;
}

// Shared tab-style toggle group (chart ranges, forecast horizons, themes…).
// One highlight sits behind the options and slides to the selected one. It is
// placed straight onto the DOM node, and only gains its transition after the
// first placement so it does not fly in from the corner on load.
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  labels,
}: SegmentedControlProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = group.current;
    const highlight = pill.current;
    if (!el || !highlight) return;
    const place = () => {
      const selected = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!selected) return;
      highlight.style.width = `${selected.offsetWidth}px`;
      highlight.style.height = `${selected.offsetHeight}px`;
      highlight.style.transform = `translate(${selected.offsetLeft}px, ${selected.offsetTop}px)`;
    };
    place();
    const frame = requestAnimationFrame(() => highlight.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value]);

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className="relative flex flex-wrap gap-1 rounded-lg bg-muted p-1"
    >
      <span
        ref={pill}
        aria-hidden
        className="absolute left-0 top-0 rounded-md bg-card shadow-sm data-[ready]:transition-[transform,width] data-[ready]:duration-300 data-[ready]:ease-[cubic-bezier(0.22,1,0.36,1)]"
      />
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          aria-pressed={opt === value}
          className={cn(
            "relative rounded-md px-2.5 py-1 text-xs font-semibold uppercase tracking-wide transition-colors",
            opt === value ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {labels?.[opt] ?? opt}
        </button>
      ))}
    </div>
  );
}
