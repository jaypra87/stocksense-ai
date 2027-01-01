"use client";

import { X } from "lucide-react";
import { useState } from "react";

import { pnlColor } from "@/components/charts/Change";
import { CompareChart, type ReturnRow, type Series } from "@/components/compare/CompareChart";
import { CompareTable } from "@/components/compare/CompareTable";
import { StarterPicks } from "@/components/portfolio/StarterPicks";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SearchBar } from "@/components/shared/SearchBar";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { Words } from "@/components/shared/Words";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { fmtNumber, fmtPercent } from "@/lib/format";
import { useHistories, useQuotes } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import { RANGE_LABELS, type Candle, type Range } from "@/types/stock";

// Steps checked for colour-blind separation in this order, light and dark;
// see --series-* in globals.css. One per slot, and a stock keeps its slot.
const MAX = 6;
const RANGES = ["1m", "6m", "ytd", "1y", "5y"] as const satisfies readonly Range[];

interface Entry {
  ticker: string;
  slot: number;
}

export default function ComparePage() {
  const [entries, setEntries] = useState<Entry[]>(
    ["AAPL", "NVDA", "MSFT"].map((ticker, slot) => ({ ticker, slot })),
  );
  const [range, setRange] = useState<(typeof RANGES)[number]>("6m");
  const [focus, setFocus] = useState<string | null>(null);
  const [scrubbed, setScrubbed] = useState<ReturnRow | null>(null);
  const { toast } = useToast();

  const tickers = entries.map((e) => e.ticker);
  const series: Series[] = entries.map((e) => ({
    ticker: e.ticker,
    color: `var(--series-${e.slot + 1})`,
  }));
  const quotes = useQuotes(tickers);
  const histories = useHistories(tickers, range);
  const loading = tickers.some((t) => histories[t].isLoading);
  const missing = tickers.filter((t) => histories[t].isError);
  const rows = loading ? [] : toReturns(tickers, (t) => histories[t].data?.candles ?? []);

  const last = rows[rows.length - 1];
  const at = scrubbed ?? last;
  const valueIn = (row: ReturnRow | undefined, t: string) =>
    typeof row?.[t] === "number" ? (row[t] as number) : undefined;
  const returns = Object.fromEntries(tickers.map((t) => [t, valueIn(last, t)]));

  const ranked = tickers
    .filter((t) => returns[t] != null)
    .sort((a, b) => returns[b]! - returns[a]!);
  const headline =
    ranked.length > 1 ? `${ranked[0]} leads` : tickers.length > 0 ? "Side by side" : "Pick a few";

  function add(ticker: string) {
    if (tickers.includes(ticker)) {
      toast(`${ticker} is already here`);
      return;
    }
    if (entries.length >= MAX) return;
    const taken = new Set(entries.map((e) => e.slot));
    const slot = Array.from({ length: MAX }, (_, i) => i).find((i) => !taken.has(i)) ?? 0;
    setEntries([...entries, { ticker, slot }]);
  }
  function remove(ticker: string) {
    setEntries(entries.filter((e) => e.ticker !== ticker));
    setFocus(null);
    setScrubbed(null);
  }

  return (
    <div className="space-y-8">
      <BackToDashboard />

      {/* Above the sections after it, so the suggestions are not covered. */}
      <Reveal
        group
        className="relative z-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5"
      >
        <div>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text="Compare" />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine key={headline} i={2}>
              {headline}
            </MaskLine>
          </p>
          <p
            className="reveal-item mt-3 min-h-5 text-sm tabular-nums text-muted-foreground"
            style={{ "--i": 4 } as React.CSSProperties}
          >
            {ranked.length > 1 &&
              `${fmtPercent(returns[ranked[0]])} ${RANGE_LABELS[range]}, ${fmtNumber(
                returns[ranked[0]]! - returns[ranked[1]]!,
                1,
              )} points ahead of ${ranked[1]}`}
          </p>
        </div>
        <div className="reveal-item w-full sm:w-80" style={{ "--i": 5 } as React.CSSProperties}>
          <SearchBar
            onPick={add}
            disabled={entries.length >= MAX}
            label="Add a stock to compare"
            placeholder={entries.length >= MAX ? `${MAX} is the most at once` : "Add a stock"}
          />
        </div>
      </Reveal>

      {entries.length === 0 ? (
        <StarterPicks
          title="Start with one of these"
          note="Add two or more to see them side by side. Search above for any other."
          verb="Add"
          onPick={add}
        />
      ) : (
        <>
          <section aria-label="Returns">
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {series.map((s, i) => (
                <Reveal as="li" key={s.ticker} delay={i * 60}>
                  <Lane
                    series={s}
                    value={valueIn(at, s.ticker)}
                    loading={loading}
                    dimmed={focus !== null && focus !== s.ticker}
                    onFocus={setFocus}
                    onRemove={() => remove(s.ticker)}
                  />
                </Reveal>
              ))}
            </ul>

            <div className="mt-6 min-h-[380px]">
              {loading ? (
                <Skeleton className="h-[380px] w-full" />
              ) : rows.length < 2 ? (
                <p className="flex h-[380px] items-center justify-center text-sm text-muted-foreground">
                  No price history these stocks have in common right now.
                </p>
              ) : (
                <CompareChart
                  key={`${tickers.join()}-${range}`}
                  series={series}
                  rows={rows}
                  focus={focus}
                  onScrub={setScrubbed}
                />
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                options={RANGES}
                value={range}
                onChange={setRange}
                label="Chart range"
              />
              <p className="text-sm tabular-nums text-muted-foreground">
                {missing.length > 0 && `No history for ${missing.join(", ")}. `}
                {last && `Change from ${day(rows[0].date)} to ${day(at.date)}`}
              </p>
            </div>
          </section>

          <section aria-labelledby="figures-heading">
            <h2 id="figures-heading" className="text-lg font-semibold">
              The figures
            </h2>
            <CompareTable
              series={series}
              quotes={quotes}
              returns={returns}
              range={range}
              focus={focus}
              onFocus={setFocus}
            />
          </section>
        </>
      )}
    </div>
  );
}

function Lane({
  series: { ticker, color },
  value,
  loading,
  dimmed,
  onFocus,
  onRemove,
}: {
  series: Series;
  value: number | undefined;
  loading: boolean;
  dimmed: boolean;
  onFocus: (ticker: string | null) => void;
  onRemove: () => void;
}) {
  return (
    <div
      onMouseEnter={() => onFocus(ticker)}
      onMouseLeave={() => onFocus(null)}
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card p-3 pl-4 transition-opacity duration-300",
        dimmed && "opacity-40",
      )}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} aria-hidden />
      <div className="flex items-center gap-2">
        <TickerLogo ticker={ticker} size="sm" />
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{ticker}</span>
        <button
          onClick={onRemove}
          aria-label={`Remove ${ticker} from comparison`}
          className="-mr-1 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <p
        className={cn(
          "mt-2 text-xl font-bold tabular-nums tracking-tight",
          value == null ? "text-muted-foreground" : pnlColor(value),
        )}
      >
        {value == null ? (loading ? "…" : "n/a") : fmtPercent(value)}
      </p>
    </div>
  );
}

// Each stock's change since the first day all of them have a price, so a
// recent listing is not credited with a shorter race. Merged by date.
function toReturns(tickers: string[], candlesOf: (ticker: string) => Candle[]): ReturnRow[] {
  const known = tickers.filter((t) => candlesOf(t).length > 0);
  const start = known
    .map((t) => candlesOf(t)[0].timestamp.slice(0, 10))
    .sort()
    .pop();
  if (!start) return [];

  const byDate = new Map<string, ReturnRow>();
  for (const ticker of known) {
    const candles = candlesOf(ticker).filter((c) => c.timestamp.slice(0, 10) >= start);
    const base = candles[0]?.close;
    if (!base) continue;
    for (const c of candles) {
      const date = c.timestamp.slice(0, 10);
      const row = byDate.get(date) ?? ({ date } as ReturnRow);
      row[ticker] = (c.close / base - 1) * 100;
      byDate.set(date, row);
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function day(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
