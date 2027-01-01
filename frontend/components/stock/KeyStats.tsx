"use client";

import { RangeTrack } from "@/components/stock/RangeTrack";
import { Reveal } from "@/components/shared/Reveal";
import { Skeleton } from "@/components/ui/Skeleton";
import { fmtCompact, fmtCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Quote } from "@/types/stock";

// The day in figures, and where the price sits in its day and its year.
export function KeyStats({ quote, isLoading }: { quote?: Quote; isLoading: boolean }) {
  if (isLoading) return <Skeleton className="h-44 w-full" />;
  if (!quote) return null;

  const ccy = quote.currency ?? "USD";
  const stats: [string, string][] = [
    ["Open", fmtCurrency(quote.open, ccy)],
    ["Previous close", fmtCurrency(quote.previous_close, ccy)],
    ["Volume", fmtCompact(quote.volume)],
    ["Market cap", fmtCompact(quote.market_cap)],
  ];

  return (
    <div className="space-y-8">
      <Reveal group>
        <dl className="grid grid-cols-2 gap-y-6 border-y border-border py-6 sm:grid-cols-4">
          {stats.map(([label, value], i) => (
            <div
              key={label}
              className={cn("reveal-item", i > 0 && "sm:border-l sm:border-border sm:pl-6")}
              style={{ "--i": i } as React.CSSProperties}
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-xl font-bold tabular-nums tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
      <Reveal className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
        <RangeTrack
          label="Today"
          low={quote.day_low}
          high={quote.day_high}
          price={quote.price}
          currency={ccy}
        />
        <RangeTrack
          label="Past 52 weeks"
          low={quote.fifty_two_week_low}
          high={quote.fifty_two_week_high}
          price={quote.price}
          currency={ccy}
        />
      </Reveal>
    </div>
  );
}
