import type { Verdict } from "@/types/ratios";

const MARKER: Record<Verdict, string> = {
  bullish: "bg-bullish",
  neutral: "bg-muted-foreground",
  bearish: "bg-bearish",
};

// Where a ratio ranks among peers, further right being better. The thirds are
// the same cut-offs the backend uses for each label. Decorative: the row
// states the rank in words.
export function PeerTrack({ percentile, verdict }: { percentile: number; verdict: Verdict }) {
  return (
    <div className="relative h-2" aria-hidden>
      <div className="grow-bar grid h-full grid-cols-3 gap-0.5 overflow-hidden rounded-full">
        <span className="bg-bearish/25" />
        <span className="bg-muted-foreground/20" />
        <span className="bg-bullish/25" />
      </div>
      <span
        className={`track-marker absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-background shadow-sm ${MARKER[verdict]}`}
        style={{ left: `${Math.min(98.5, Math.max(1.5, percentile))}%` }}
      />
    </div>
  );
}
