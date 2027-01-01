import { cn } from "@/lib/utils";

// A line of text that rises into view from behind its own lower edge. Must sit
// inside <Reveal group>, which starts it; `i` is its place in the stagger.
export function MaskLine({
  children,
  i = 0,
  className,
}: {
  children: React.ReactNode;
  i?: number;
  className?: string;
}) {
  return (
    <span className={cn("mask-line", className)} style={{ "--i": i } as React.CSSProperties}>
      <span>{children}</span>
    </span>
  );
}
