"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { IconSwap } from "@/components/ui/IconSwap";
import { useThemeWipe } from "@/lib/hooks/useThemeWipe";

export function ThemeToggle() {
  const { theme, wipeTo } = useThemeWipe();
  const [mounted, setMounted] = useState(false);

  // next-themes only knows the real theme after mount; avoid a hydration mismatch.
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="h-9 w-9" />;

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={(e) => wipeTo(isDark ? "light" : "dark", e.currentTarget)}
      className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label="Toggle theme"
    >
      <IconSwap
        active={isDark}
        off={<Moon className="h-4 w-4" />}
        on={<Sun className="h-4 w-4" />}
      />
    </button>
  );
}
