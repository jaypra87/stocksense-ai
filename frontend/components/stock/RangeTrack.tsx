import { fmtCurrency } from "@/lib/format";

// Where a price sits between a low and a high. Must sit inside a Reveal,
// which slides the marker out to its place.
export function RangeTrack({
  label,
  low,
  high,
  price,
  currency,
}: {
  label: string;
  low: number | null;
  high: number | null;
  price: number;
  currency: string;
}) {
  if (low == null || high == null || high <= low) return null;
  const at = Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100));

  return (
    <div>
      <p className="flex justify-between text-sm text-muted-foreground">
        {label}
        <span className="tabular-nums">{Math.round(at)}% of the way up</span>
      </p>
      <div className="relative mt-3 h-1.5 rounded-full bg-muted" aria-hidden>
        <div
          className="grow-bar absolute inset-y-0 left-0 rounded-full bg-accent/40"
          style={{ width: `${at}%` }}
        />
        <span
          className="track-marker absolute top-1/2 -ml-2 -mt-2 h-4 w-4 rounded-full border-[3px] border-background bg-accent"
          style={{ left: `${at}%` }}
        />
      </div>
      <p className="mt-2 flex justify-between text-sm font-semibold tabular-nums">
        <span>{fmtCurrency(low, currency)}</span>
        <span>{fmtCurrency(high, currency)}</span>
      </p>
    </div>
  );
}
