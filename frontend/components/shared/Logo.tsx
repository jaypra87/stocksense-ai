import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("flex shrink-0 items-center gap-2 font-bold tracking-tight", className)}
    >
      {/* The data attributes are where the landing intro docks (IntroSplash). */}
      <span
        data-logo-mark
        className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15"
      >
        <svg
          viewBox="0 0 32 32"
          className="h-4 w-4 text-accent"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M6 22 L12 15 L16 18 L26 8" />
          <path d="M20 8 H26 V14" />
        </svg>
      </span>
      <span data-logo-name>
        StockSense <span className="text-accent">AI</span>
      </span>
    </Link>
  );
}
