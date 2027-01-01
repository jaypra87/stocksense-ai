"use client";

import Link from "next/link";
import { useState } from "react";

import { pnlColor } from "@/components/charts/Change";
import { MonthLine } from "@/components/charts/Sparkline";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { fmtCurrency, fmtNumber, fmtPercent, fmtShares, fmtSignedCurrency } from "@/lib/format";
import { useSparklines } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import type { Portfolio, Position } from "@/types/portfolio";

const MAX_SPARKLINES = 24; // the endpoint's limit per request

// One hue, lighter for each smaller holding, so size and shade agree.
const shade = (i: number, count: number) => 1 - (i / Math.max(count, 1)) * 0.7;

// Where the money is: a single bar for the whole account, and a row per
// holding. Pointing at either one picks out its partner in the other.
export function Holdings({
  portfolio,
  onTrade,
}: {
  portfolio: Portfolio;
  onTrade: (ticker: string) => void;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const positions = [...portfolio.positions].sort((a, b) => b.market_value - a.market_value);
  const tickers = positions.map((p) => p.ticker).slice(0, MAX_SPARKLINES);
  const sparklines = useSparklines(tickers);
  const cashWeight = portfolio.equity > 0 ? (portfolio.cash / portfolio.equity) * 100 : 0;

  return (
    <section aria-labelledby="holdings-heading">
      <h2 id="holdings-heading" className="text-lg font-semibold">
        Holdings
      </h2>

      <Reveal className="mt-4">
        {/* The rows below state every weight, so the bar itself is decorative. */}
        <div className="flex h-10 gap-0.5 overflow-hidden rounded-lg" aria-hidden>
          {positions.map((p, i) => (
            <div
              key={p.ticker}
              onMouseEnter={() => setFocus(p.ticker)}
              onMouseLeave={() => setFocus(null)}
              className={cn(
                "min-w-1 transition-opacity duration-300",
                focus && focus !== p.ticker && "opacity-30",
              )}
              style={{ flexGrow: p.weight, flexBasis: 0 }}
            >
              <div
                className="grow-bar h-full bg-accent"
                style={{ "--i": i * 2, opacity: shade(i, positions.length) } as React.CSSProperties}
              />
            </div>
          ))}
          {cashWeight > 0 && (
            <div
              className={cn("transition-opacity duration-300", focus && "opacity-30")}
              style={{ flexGrow: cashWeight, flexBasis: 0 }}
            >
              <div
                className="grow-bar h-full bg-muted"
                style={{ "--i": positions.length * 2 } as React.CSSProperties}
              />
            </div>
          )}
        </div>
        <p className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
          <span>{fmtNumber(100 - cashWeight, 1)}% invested</span>
          <span>{fmtNumber(cashWeight, 1)}% cash</span>
        </p>
      </Reveal>

      <ul className="mt-3 divide-y divide-border">
        {positions.map((p, i) => (
          <Reveal as="li" key={p.ticker} delay={Math.min(i, 6) * 60}>
            <Row
              position={p}
              values={sparklines.data?.[p.ticker]}
              opacity={shade(i, positions.length)}
              dimmed={focus !== null && focus !== p.ticker}
              onFocus={setFocus}
              onTrade={onTrade}
            />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function Row({
  position: p,
  values,
  opacity,
  dimmed,
  onFocus,
  onTrade,
}: {
  position: Position;
  values?: number[];
  opacity: number;
  dimmed: boolean;
  onFocus: (ticker: string | null) => void;
  onTrade: (ticker: string) => void;
}) {
  const ccy = p.currency ?? "USD";

  return (
    <div
      onMouseEnter={() => onFocus(p.ticker)}
      onMouseLeave={() => onFocus(null)}
      className={cn(
        "flex items-center gap-4 py-4 transition-opacity duration-300",
        dimmed && "opacity-40",
      )}
    >
      <Link href={`/stocks/${p.ticker}`} className="flex min-w-0 flex-1 items-center gap-3">
        <TickerLogo ticker={p.ticker} size="lg" />
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-bold">
            {p.ticker}
            <span className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
              <span className="h-2 w-2 rounded-sm bg-accent" style={{ opacity }} aria-hidden />
              {fmtNumber(p.weight, 1)}%
            </span>
          </span>
          <span className="block truncate text-xs tabular-nums text-muted-foreground">
            {fmtShares(p.quantity)} shares
            <span className="hidden sm:inline">, bought at {fmtCurrency(p.avg_cost, ccy)}</span>
          </span>
        </span>
      </Link>
      <MonthLine values={values} className="mb-3 hidden h-8 w-24 shrink-0 sm:block" />
      <div className="shrink-0 text-right tabular-nums sm:w-32">
        <p className="font-semibold">
          {fmtCurrency(p.market_value, ccy)}
          {p.price_stale && (
            <span className="ml-1 text-xs text-warning" title="Quote unavailable, marked at cost">
              *
            </span>
          )}
        </p>
        <p className={cn("text-xs", pnlColor(p.unrealized_pnl))}>
          {fmtSignedCurrency(p.unrealized_pnl, ccy)} ({fmtPercent(p.unrealized_pnl_pct)})
        </p>
      </div>
      <button
        onClick={() => onTrade(p.ticker)}
        aria-label={`Trade ${p.ticker}`}
        className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-accent/50 hover:bg-accent/10 hover:text-accent"
      >
        Trade
      </button>
    </div>
  );
}
