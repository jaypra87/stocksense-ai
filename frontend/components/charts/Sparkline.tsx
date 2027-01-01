import { cn } from "@/lib/utils";

const W = 100;
const H = 32;

// A bare trend line. Decorative: the price and change next to it say the same
// in numbers. Inside a Reveal it draws itself from the left.
export function Sparkline({
  values,
  up,
  className,
}: {
  values?: number[];
  /** Whether the number beside it is a gain. Left out, the line stays grey. */
  up?: boolean;
  className?: string;
}) {
  if (!values || values.length < 2) return <span className={cn("block", className)} aria-hidden />;

  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * W},${H - 2 - ((v - low) / span) * (H - 4)}`)
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      fill="none"
      aria-hidden
      className={cn(
        "spark",
        up === undefined ? "text-muted-foreground" : up ? "text-bullish" : "text-bearish",
        className,
      )}
    >
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// The past month beside a number that covers some other period. It says so, and
// stays grey, so a rising line never seems to contradict a red number.
export function MonthLine({ values, className }: { values?: number[]; className?: string }) {
  return (
    <div className={className}>
      <Sparkline values={values} className="h-full w-full" />
      {values && values.length > 1 && (
        <p className="mt-0.5 text-center text-[11px] leading-none text-muted-foreground">
          Past month
        </p>
      )}
    </div>
  );
}
