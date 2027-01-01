"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

import { IconSwap } from "@/components/ui/IconSwap";
import { useThemeWipe } from "@/lib/hooks/useThemeWipe";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match device" },
];

export function ThemePicker() {
  const { theme, wipeTo } = useThemeWipe();
  // The saved theme is only known in the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div role="group" aria-label="Color theme" className="grid grid-cols-3 gap-3 sm:gap-4">
      {THEMES.map(({ value, label }) => {
        const selected = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={(e) => {
              pulse(e.currentTarget);
              wipeTo(value, e.currentTarget);
            }}
            className={cn(
              "rounded-xl border p-2 text-left transition-[background-color,border-color] duration-300",
              selected ? "border-accent bg-accent/10" : "border-border hover:border-accent/40",
            )}
          >
            <span className="relative block aspect-[4/3] overflow-hidden rounded-lg border border-border">
              {value !== "dark" && <MiniPage className="theme-light" />}
              {value !== "light" && (
                <MiniPage className={cn("dark", value === "system" && "theme-half")} />
              )}
            </span>
            <span className="flex min-h-9 items-center justify-between gap-1 px-1 pt-2 text-xs font-semibold sm:text-sm">
              {label}
              <IconSwap
                active={selected}
                off={<span className="block h-4 w-4 rounded-full border border-border" />}
                on={<Check className="h-4 w-4 text-accent" />}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}

// The app in miniature, painted in one theme's own colours.
function MiniPage({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("absolute inset-0 flex flex-col bg-background p-[9%]", className)}
    >
      <span className="h-1 w-1/4 rounded-full bg-muted-foreground/60" />
      <span className="mt-[5%] h-2 w-3/5 rounded-full bg-foreground" />
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        fill="none"
        className="mt-auto h-2/5 w-full text-accent"
      >
        <path
          d="M0 34 L16 28 L30 31 L46 17 L60 21 L78 8 L100 4"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
