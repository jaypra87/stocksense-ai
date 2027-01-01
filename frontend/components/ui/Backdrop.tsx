"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

// Blurs and dims everything below it while something in front has the floor.
// For popovers that live in the page (search, the phone menu, Stock-man);
// Modal brings its own. Rendered on the body, because the header's blur would
// otherwise confine a fixed element to the header.
export function Backdrop({
  show,
  onClick,
  className,
}: {
  show: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div
      aria-hidden
      onClick={onClick}
      data-show={show || undefined}
      className={cn("stage-veil fixed inset-0 z-20", className)}
    />,
    document.body,
  );
}
