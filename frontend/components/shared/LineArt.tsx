import { cn } from "@/lib/utils";

// A decorative price line that draws itself. Must sit inside a Reveal.
export function LineArt({
  d,
  fan,
  className,
}: {
  /** The line, in a 600 by 200 box. */
  d: string;
  /** A second, closed shape that follows it, such as a forecast's spread. */
  fan?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 600 200"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden
      className={cn("line-art text-accent", className)}
    >
      {fan && <path d={fan} fill="currentColor" fillOpacity={0.14} />}
      <path
        d={d}
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
