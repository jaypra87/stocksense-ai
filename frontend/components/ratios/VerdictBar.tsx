import type { Verdict } from "@/types/ratios";

const PARTS: { key: Verdict; bar: string; text: string }[] = [
  { key: "bullish", bar: "bg-bullish", text: "text-bullish" },
  { key: "neutral", bar: "bg-muted-foreground/40", text: "text-muted-foreground" },
  { key: "bearish", bar: "bg-bearish", text: "text-bearish" },
];

// How the rated ratios split, as one bar with the counts spelled out below.
export function VerdictBar({ counts }: { counts: Record<Verdict, number> }) {
  return (
    <div>
      <div className="grow-bar flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {PARTS.map(
          ({ key, bar }) =>
            counts[key] > 0 && <span key={key} className={bar} style={{ flexGrow: counts[key] }} />,
        )}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-4 text-xs font-medium tabular-nums">
        {PARTS.map(({ key, text }) => (
          <span key={key} className={text}>
            {counts[key]} {key}
          </span>
        ))}
      </p>
    </div>
  );
}
