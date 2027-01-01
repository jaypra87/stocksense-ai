"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Change, pnlColor } from "@/components/charts/Change";
import { Sparkline } from "@/components/charts/Sparkline";
import { TrendChart, type TrendPoint } from "@/components/charts/TrendChart";
import { PaperTradeButton } from "@/components/portfolio/PaperTradeButton";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { fmtCurrency, fmtPercent, isUp } from "@/lib/format";
import { useCountUp } from "@/lib/hooks/useCountUp";
import { useDefaultRange } from "@/lib/hooks/useDefaultRange";
import { usePortfolio } from "@/lib/hooks/usePortfolio";
import { useRubberBand } from "@/lib/hooks/useRubberBand";
import { type PerTicker, useHistories, useHistory, useQuote } from "@/lib/hooks/useStocks";
import { useWatchlist } from "@/lib/hooks/useWatchlist";
import { POPULAR } from "@/lib/popular";
import { baselineOf, emptyRangeMessage, moveFrom, scrubLabel, thin } from "@/lib/trend";
import { cn } from "@/lib/utils";
import { type History, RANGES, RANGE_LABELS, type Range } from "@/types/stock";

const MAX_TICKERS = 7;
const CHART_HEIGHT = 300;
const SPARK_POINTS = 40;

type Source = "Holding" | "Watchlist" | "Popular";
interface Entry {
  ticker: string;
  name: string | null;
  source: Source;
}

// The dashboard's centrepiece: one large chart, and a list beside it that
// decides what the chart shows. The user's own tickers come first, and
// popular ones fill whatever room is left.
export function MarketStage() {
  const portfolio = usePortfolio();
  const watchlist = useWatchlist();
  const [picked, setPicked] = useState<string | null>(null);
  const [defaultRange] = useDefaultRange();
  const [pickedRange, setRange] = useState<Range | null>(null);
  const range = pickedRange ?? defaultRange ?? "1m";
  const strip = useRubberBand<HTMLUListElement>();

  // Wait for both lists, so the first chart is not swapped out mid-load.
  const ready = !portfolio.isLoading && !watchlist.isLoading;
  const entries = ready
    ? merge([
        ...(portfolio.data?.positions ?? []).map((p): Entry => ({
          ticker: p.ticker,
          name: p.company_name,
          source: "Holding",
        })),
        ...(watchlist.data ?? []).map((w): Entry => ({
          ticker: w.ticker,
          name: w.company_name,
          source: "Watchlist",
        })),
        ...POPULAR.map((p): Entry => ({ ticker: p.symbol, name: p.name, source: "Popular" })),
      ])
    : [];
  // The list covers the same period as the chart, so the two always agree.
  const histories = useHistories(
    entries.map((e) => e.ticker),
    range,
  );
  const selected = entries.find((e) => e.ticker === picked) ?? entries[0];

  if (!selected) return <Skeleton className="h-[28rem] w-full" />;

  return (
    <section
      aria-label="Markets"
      className="grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <Reveal className="min-w-0 lg:col-start-1 lg:row-start-1">
        <Chart entry={selected} range={range} onRange={setRange} />
      </Reveal>

      {/* Sideways strip above the chart on small screens, a column beside it
          on large ones, so a tap never changes something out of view. */}
      <Reveal
        group
        className="order-first min-w-0 lg:order-none lg:border-l lg:border-border lg:pl-5"
      >
        <p className="mb-2 text-xs text-muted-foreground lg:px-3">
          Change <span className="font-semibold text-foreground">{RANGE_LABELS[range]}</span>
        </p>
        <ul
          ref={strip}
          className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-none px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {entries.map((entry, i) => (
            <li
              key={entry.ticker}
              className="reveal-item shrink-0"
              style={{ "--i": i } as React.CSSProperties}
            >
              <StockButton
                entry={entry}
                history={histories[entry.ticker]}
                range={range}
                selected={entry.ticker === selected.ticker}
                onSelect={() => setPicked(entry.ticker)}
              />
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

function merge(entries: Entry[]): Entry[] {
  const seen = new Set<string>();
  return entries.filter((e) => !seen.has(e.ticker) && seen.add(e.ticker)).slice(0, MAX_TICKERS);
}

function StockButton({
  entry,
  history,
  range,
  selected,
  onSelect,
}: {
  entry: Entry;
  history: PerTicker<History>;
  range: Range;
  selected: boolean;
  onSelect: () => void;
}) {
  const { data: quote } = useQuote(entry.ticker);
  const candles = history.data?.candles;
  const move = history.isLoading
    ? null
    : moveFrom(baselineOf(candles, quote, range), quote?.price ?? candles?.at(-1)?.close);
  const values =
    candles &&
    thin(
      candles.map((c) => c.close),
      SPARK_POINTS,
    );

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-44 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-[background-color,border-color] duration-300 lg:w-full",
        selected
          ? "border-accent/40 bg-accent/10"
          : "border-border hover:bg-muted/60 lg:border-transparent",
      )}
    >
      <TickerLogo ticker={entry.ticker} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{entry.ticker}</span>
        <span className="hidden truncate text-xs text-muted-foreground lg:block">
          {entry.source === "Popular" ? entry.name : entry.source}
        </span>
      </span>
      <Sparkline
        key={range}
        values={values}
        up={move ? isUp(move.amount) : undefined}
        className="hidden h-8 w-16 shrink-0 lg:block"
      />
      <span className="shrink-0 text-right text-xs tabular-nums lg:w-[4.25rem]">
        <span className="block font-semibold">
          {quote ? fmtCurrency(quote.price, quote.currency ?? "USD") : "…"}
        </span>
        <span className={cn("block", move ? pnlColor(move.amount) : "text-muted-foreground")}>
          {move ? fmtPercent(move.percent) : history.isLoading ? "…" : "n/a"}
        </span>
      </span>
    </button>
  );
}

function Chart({
  entry,
  range,
  onRange,
}: {
  entry: Entry;
  range: Range;
  onRange: (range: Range) => void;
}) {
  const { ticker, name } = entry;
  const quote = useQuote(ticker).data;
  const history = useHistory(ticker, range);
  const [scrubbed, setScrubbed] = useState<TrendPoint | null>(null);

  const points: TrendPoint[] = (history.data?.candles ?? []).map((c) => ({
    at: c.timestamp,
    value: c.close,
  }));
  const latest = quote?.price ?? points[points.length - 1]?.value;
  const counted = useCountUp(latest, 0);
  const currency = quote?.currency ?? "USD";

  const baseline = baselineOf(history.data?.candles, quote, range);
  const move = moveFrom(baseline, scrubbed?.value ?? latest);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/stocks/${encodeURIComponent(ticker)}`}
            className="group inline-flex items-center gap-2 text-sm font-semibold"
          >
            <TickerLogo ticker={ticker} size="sm" />
            {name ?? ticker}
            <ArrowRight
              className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">
            {latest == null ? "n/a" : fmtCurrency(scrubbed?.value ?? counted, currency)}
          </p>
          <div className="mt-1 min-h-5">
            {move && (
              <Change
                amount={move.amount}
                percent={move.percent}
                currency={currency}
                period={scrubbed ? scrubLabel(scrubbed.at, range) : RANGE_LABELS[range]}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PaperTradeButton ticker={ticker} />
        </div>
      </div>

      <div className="mt-4" style={{ minHeight: CHART_HEIGHT }}>
        {history.isLoading ? (
          <Skeleton className="w-full" style={{ height: CHART_HEIGHT }} />
        ) : points.length < 2 || baseline == null ? (
          <p
            className="flex items-center justify-center text-sm text-muted-foreground"
            style={{ height: CHART_HEIGHT }}
          >
            {emptyRangeMessage(range)}
          </p>
        ) : (
          <TrendChart
            key={`${ticker}-${range}`}
            points={points}
            baseline={baseline}
            height={CHART_HEIGHT}
            label={`${ticker} price, ${RANGE_LABELS[range]}`}
            onScrub={setScrubbed}
          />
        )}
      </div>

      <div className="mt-4 flex">
        <SegmentedControl options={RANGES} value={range} onChange={onRange} label="Chart range" />
      </div>
    </div>
  );
}
