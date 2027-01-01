"use client";

import Link from "next/link";

import { pnlColor } from "@/components/charts/Change";
import { MonthLine } from "@/components/charts/Sparkline";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { fmtCurrency, fmtPercent } from "@/lib/format";
import { useQuote, useSparklines } from "@/lib/hooks/useStocks";
import { pulse } from "@/lib/motion";
import { POPULAR } from "@/lib/popular";
import { cn } from "@/lib/utils";

const TICKERS = POPULAR.map((p) => p.symbol);

// What an empty portfolio or watchlist shows in place of its rows: a few
// well-known stocks, each one tap from being in it.
export function StarterPicks({
  title,
  note,
  verb,
  onPick,
}: {
  title: string;
  note: string;
  /** Goes before the ticker on each button: "Buy", "Watch". */
  verb: string;
  onPick: (ticker: string) => void;
}) {
  const sparklines = useSparklines(TICKERS);

  return (
    <section aria-labelledby="starter-heading">
      <h2 id="starter-heading" className="text-2xl font-bold tracking-tight">
        {title}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {POPULAR.map((p, i) => (
          <Reveal as="li" key={p.symbol} delay={i * 70}>
            <Pick {...p} values={sparklines.data?.[p.symbol]} verb={verb} onPick={onPick} />
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function Pick({
  symbol,
  name,
  values,
  verb,
  onPick,
}: {
  symbol: string;
  name: string;
  values?: number[];
  verb: string;
  onPick: (ticker: string) => void;
}) {
  const { data: quote } = useQuote(symbol);

  return (
    <div className="hover-lift rounded-xl border border-border bg-card p-4 hover:border-accent/40">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/stocks/${symbol}`} className="flex items-center gap-3">
          <TickerLogo ticker={symbol} size="lg" />
          <span>
            <span className="block font-bold">{symbol}</span>
            <span className="block text-xs text-muted-foreground">{name}</span>
          </span>
        </Link>
        <div className="text-right tabular-nums">
          <p className="font-semibold">
            {quote ? fmtCurrency(quote.price, quote.currency ?? "USD") : "…"}
          </p>
          {quote?.change_percent != null && (
            <p className={cn("text-xs", pnlColor(quote.change_percent))}>
              {fmtPercent(quote.change_percent)} today
            </p>
          )}
        </div>
      </div>
      <MonthLine values={values} className="mb-7 mt-4 h-14 w-full" />
      <button
        onClick={(e) => {
          pulse(e.currentTarget);
          onPick(symbol);
        }}
        className="mt-4 w-full rounded-lg bg-accent/10 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        {verb} {symbol}
      </button>
    </div>
  );
}
