"use client";

import { useEffect, useRef, useState } from "react";

import { useScrollFrame } from "@/lib/hooks/useScrollFrame";
import { cn } from "@/lib/utils";

// A section counts as current once its top passes this far down the window,
// just below the header and this bar.
const READING_LINE_PX = 200;

// Sticky bar that follows the reader down the report. The underline glides to
// the section on screen; clicking a name scrolls there.
export function SectionNav({
  sections,
  label,
}: {
  sections: { id: string; label: string }[];
  label: string;
}) {
  const [active, setActive] = useState(sections[0]?.id);
  const bar = useRef<HTMLElement>(null);
  const underline = useRef<HTMLSpanElement>(null);

  useScrollFrame(() => {
    const atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
    const passed = sections.filter(({ id }) => {
      const el = document.getElementById(id);
      return el && el.getBoundingClientRect().top <= READING_LINE_PX;
    });
    const current = atEnd
      ? sections[sections.length - 1]
      : (passed[passed.length - 1] ?? sections[0]);
    if (current) setActive(current.id);
  });

  useEffect(() => {
    const place = () => {
      const link = bar.current?.querySelector<HTMLElement>("[aria-current]");
      if (!link || !bar.current || !underline.current) return;
      underline.current.style.width = `${link.offsetWidth}px`;
      underline.current.style.transform = `translateX(${link.offsetLeft}px)`;
      // Narrow screens scroll the bar sideways; keep the current name visible.
      bar.current.scrollTo({ left: link.offsetLeft - 24, behavior: "smooth" });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active]);

  function go(event: React.MouseEvent, id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    section.focus({ preventScroll: true });
  }

  return (
    <nav
      ref={bar}
      aria-label={label}
      className="sticky top-[63px] z-[15] -mx-4 overflow-x-auto border-b border-border bg-background/90 px-4 backdrop-blur [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex w-max gap-6">
        {sections.map(({ id, label }) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={(e) => go(e, id)}
            aria-current={active === id ? "true" : undefined}
            className={cn(
              "whitespace-nowrap py-3.5 text-sm font-medium transition-colors",
              active === id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </a>
        ))}
      </div>
      <span
        ref={underline}
        className="absolute bottom-0 left-0 h-0.5 rounded-full bg-accent transition-[transform,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        aria-hidden
      />
    </nav>
  );
}
