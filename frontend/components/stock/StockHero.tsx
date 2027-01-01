"use client";

import { Scale } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Change } from "@/components/charts/Change";
import type { TrendPoint } from "@/components/charts/TrendChart";
import { PaperTradeButton } from "@/components/portfolio/PaperTradeButton";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { Words } from "@/components/shared/Words";
import { PriceChart } from "@/components/stock/PriceChart";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";
import { fmtCurrency } from "@/lib/format";
import { useCountUp } from "@/lib/hooks/useCountUp";
import { useHistory, useQuote, useStock } from "@/lib/hooks/useStocks";
import { baselineOf, emptyRangeMessage, moveFrom, scrubLabel } from "@/lib/trend";
import { RANGES, RANGE_LABELS, type Range } from "@/types/stock";

const CHART_HEIGHT = 380;

// The top of a stock's page: its price as the headline, and the chart that
// headline follows. Moving along the chart reads past prices into it.
export function StockHero({
  ticker,
  range,
  onRange,
}: {
  ticker: string;
  range: Range;
  onRange: (range: Range) => void;
}) {
  const quoteQuery = useQuote(ticker);
  const history = useHistory(ticker, range);
  const stock = useStock(ticker).data;
  const [scrubbed, setScrubbed] = useState<TrendPoint | null>(null);

  const quote = quoteQuery.data;
  const candles = history.data?.candles;
  const currency = quote?.currency ?? stock?.currency ?? "USD";
  const latest = quote?.price ?? candles?.at(-1)?.close;
  const counted = useCountUp(latest);
  const price = scrubbed?.value ?? counted ?? latest;

  const baseline = baselineOf(candles, quote, range);
  const move = moveFrom(baseline, scrubbed?.value ?? latest);
  const today = range !== "1d" && !scrubbed ? quote : undefined;
  const facts = [stock?.sector, stock?.exchange ?? quote?.exchange].filter(Boolean).join(" · ");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <Reveal group className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="reveal-item">
              <TickerLogo ticker={ticker} size="lg" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight">
                <Words text={ticker} start={1} />
              </h1>
              {stock?.company_name && (
                <p className="swap-in truncate text-sm text-muted-foreground">
                  {stock.company_name}
                  {facts && <span className="hidden sm:inline"> · {facts}</span>}
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 text-5xl font-bold tabular-nums tracking-tight sm:text-7xl">
            {price == null ? (
              quoteQuery.isLoading || history.isLoading ? (
                <Skeleton className="h-12 w-56 sm:h-[4.5rem] sm:w-80" />
              ) : (
                "n/a"
              )
            ) : (
              <MaskLine i={2}>{fmtCurrency(price, currency)}</MaskLine>
            )}
          </div>
          <div className="mt-3 flex min-h-5 flex-wrap gap-x-5 gap-y-1">
            {move && (
              <Change
                amount={move.amount}
                percent={move.percent}
                currency={currency}
                period={scrubbed ? scrubLabel(scrubbed.at, range) : RANGE_LABELS[range]}
              />
            )}
            {today?.change != null && today.change_percent != null && (
              <Change
                amount={today.change}
                percent={today.change_percent}
                currency={currency}
                period="today"
              />
            )}
          </div>
          {quoteQuery.isError && (
            <p role="status" className="mask-drop mt-3 text-sm text-warning">
              The live price feed didn&apos;t respond, so this is the last close.
            </p>
          )}
        </Reveal>

        <div className="animate-fade-up flex flex-wrap items-center gap-2">
          <Link
            href={`/stocks/${encodeURIComponent(ticker)}/ratios`}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-foreground transition-[background-color,transform] hover:bg-accent-hover active:scale-[0.98]"
          >
            <Scale className="h-4 w-4" aria-hidden />
            Ratio analysis
          </Link>
          <PaperTradeButton ticker={ticker} />
          <WatchlistButton ticker={ticker} />
        </div>
      </div>

      <Reveal>
        <div style={{ minHeight: CHART_HEIGHT }}>
          {history.isLoading ? (
            <Skeleton className="w-full" style={{ height: CHART_HEIGHT }} />
          ) : !candles?.length || baseline == null ? (
            <p
              className="flex items-center justify-center text-center text-sm text-muted-foreground"
              style={{ height: CHART_HEIGHT }}
            >
              {emptyRangeMessage(range)}
            </p>
          ) : (
            <PriceChart
              key={range}
              candles={candles}
              range={range}
              baseline={baseline}
              currency={currency}
              height={CHART_HEIGHT}
              onScrub={setScrubbed}
            />
          )}
        </div>
        <div className="mt-4 flex">
          <SegmentedControl options={RANGES} value={range} onChange={onRange} label="Chart range" />
        </div>
      </Reveal>
    </div>
  );
}
