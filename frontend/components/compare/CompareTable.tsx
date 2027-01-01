"use client";

import Link from "next/link";

import { pnlColor } from "@/components/charts/Change";
import type { Series } from "@/components/compare/CompareChart";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { fmtCompact, fmtCurrency, fmtPercent } from "@/lib/format";
import { useRubberBand } from "@/lib/hooks/useRubberBand";
import { type PerTicker, useRisks, useSentiments } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import { RANGE_LABELS, type Quote, type Range } from "@/types/stock";

// The same stocks side by side: one column each, one row per measure. Pointing
// at a column picks out its line in the chart above.
export function CompareTable({
  series,
  quotes,
  returns,
  range,
  focus,
  onFocus,
}: {
  series: Series[];
  quotes: Record<string, PerTicker<Quote>>;
  returns: Record<string, number | undefined>;
  range: Range;
  focus: string | null;
  onFocus: (ticker: string | null) => void;
}) {
  const scroller = useRubberBand<HTMLDivElement>();
  const tickers = series.map((s) => s.ticker);
  const risks = useRisks(tickers);
  const sentiments = useSentiments(tickers);

  const today = (t: string) => quotes[t]?.data?.change_percent ?? undefined;
  const risk = (t: string) => risks[t]?.data?.risk_score;
  const bestToday = pick(tickers, today, Math.max);
  const bestReturn = pick(tickers, (t) => returns[t], Math.max);
  const calmest = pick(tickers, risk, Math.min);

  // What stands in for a figure that is not there (yet).
  const gap = (q?: PerTicker<unknown>) => (
    <span className="text-muted-foreground">{q?.isLoading ? "…" : "n/a"}</span>
  );

  const rows: { label: string; cell: (s: Series) => React.ReactNode }[] = [
    {
      label: "Price",
      cell: ({ ticker }) => {
        const q = quotes[ticker]?.data;
        return q ? (
          <span className="text-lg font-semibold">{fmtCurrency(q.price, q.currency ?? "USD")}</span>
        ) : (
          gap(quotes[ticker])
        );
      },
    },
    {
      label: "Today",
      cell: ({ ticker }) => {
        const change = today(ticker);
        if (change == null) return gap(quotes[ticker]);
        return (
          <>
            <span className={cn("font-semibold", pnlColor(change))}>{fmtPercent(change)}</span>
            {ticker === bestToday && <Best>Best</Best>}
          </>
        );
      },
    },
    {
      label: capitalize(RANGE_LABELS[range]),
      cell: ({ ticker }) => {
        const value = returns[ticker];
        if (value == null) return gap();
        return (
          <>
            <span className={cn("font-semibold", pnlColor(value))}>{fmtPercent(value)}</span>
            {ticker === bestReturn && <Best>Best</Best>}
          </>
        );
      },
    },
    {
      label: "52-week range",
      cell: ({ ticker }) => {
        const q = quotes[ticker]?.data;
        const low = q?.fifty_two_week_low;
        const high = q?.fifty_two_week_high;
        if (!q || low == null || high == null || high <= low) return gap(quotes[ticker]);
        const at = Math.min(100, Math.max(0, ((q.price - low) / (high - low)) * 100));
        return (
          <span className="block max-w-40">
            <span className="relative block h-1.5 rounded-full bg-muted" aria-hidden>
              <span
                className="track-marker absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground"
                style={{ left: `${at}%` }}
              />
            </span>
            <span className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{fmtCurrency(low, q.currency ?? "USD")}</span>
              <span>{fmtCurrency(high, q.currency ?? "USD")}</span>
            </span>
          </span>
        );
      },
    },
    {
      label: "Risk score",
      cell: ({ ticker }) => {
        const r = risks[ticker]?.data;
        if (!r) return gap(risks[ticker]);
        return (
          <span className="block max-w-40">
            <span className="flex items-center">
              <span className="font-semibold">{Math.round(r.risk_score)}</span>
              <span className="ml-1.5 text-xs text-muted-foreground">
                {r.risk_level.replace("_", " ")}
              </span>
              {ticker === calmest && <Best>Lowest</Best>}
            </span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span
                className="grow-bar block h-full rounded-full bg-accent"
                style={{ width: `${Math.min(100, r.risk_score)}%` }}
              />
            </span>
          </span>
        );
      },
    },
    {
      label: "News sentiment",
      cell: ({ ticker }) => {
        const s = sentiments[ticker]?.data;
        if (!s) return gap(sentiments[ticker]);
        return <span className="font-medium capitalize">{s.overall_label}</span>;
      },
    },
    {
      label: "Market value",
      cell: ({ ticker }) => {
        const cap = quotes[ticker]?.data?.market_cap;
        return cap == null ? gap(quotes[ticker]) : <span>{fmtCompact(cap)}</span>;
      },
    },
  ];

  return (
    <div className="overflow-x-clip">
      <div ref={scroller} className="overflow-x-auto overscroll-x-none pb-2">
        <Reveal>
          <table className="w-full table-fixed text-sm tabular-nums">
            <caption className="sr-only">Side-by-side comparison</caption>
            <colgroup>
              <col className="w-28 sm:w-36" />
              {series.map((s) => (
                <col key={s.ticker} className="w-40" />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-background">
                  <span className="sr-only">Measure</span>
                </th>
                {series.map((s) => (
                  <th
                    key={s.ticker}
                    scope="col"
                    onMouseEnter={() => onFocus(s.ticker)}
                    onMouseLeave={() => onFocus(null)}
                    className={cell(focus, s.ticker, "rounded-t-xl pb-3 pt-4 text-left")}
                  >
                    <Link
                      href={`/stocks/${s.ticker}`}
                      className="inline-flex items-center gap-2 text-base font-bold transition-colors hover:text-accent"
                    >
                      <TickerLogo ticker={s.ticker} size="sm" />
                      {s.ticker}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-border">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-background py-4 pr-3 text-left text-xs font-medium text-muted-foreground sm:text-sm"
                  >
                    {row.label}
                  </th>
                  {series.map((s) => (
                    <td
                      key={s.ticker}
                      onMouseEnter={() => onFocus(s.ticker)}
                      onMouseLeave={() => onFocus(null)}
                      className={cell(focus, s.ticker, "py-4")}
                    >
                      {row.cell(s)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </div>
  );
}

const cell = (focus: string | null, ticker: string, className: string) =>
  cn(
    "px-3 transition-[background-color,opacity] duration-300",
    focus === ticker && "bg-muted/50",
    focus && focus !== ticker && "opacity-50",
    className,
  );

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The ticker with the best value, or none when there is nothing to beat. */
function pick(
  tickers: string[],
  valueOf: (ticker: string) => number | undefined,
  best: (...values: number[]) => number,
): string | null {
  const known = tickers.filter((t) => valueOf(t) != null);
  if (known.length < 2) return null;
  const winner = best(...known.map((t) => valueOf(t)!));
  return known.find((t) => valueOf(t) === winner) ?? null;
}

function Best({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-2 rounded-full bg-accent/10 px-2 py-px text-[11px] font-semibold leading-4 text-accent">
      {children}
    </span>
  );
}
