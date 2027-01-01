"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { pnlColor } from "@/components/charts/Change";
import { MonthLine } from "@/components/charts/Sparkline";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { IconSwap } from "@/components/ui/IconSwap";
import { useToast } from "@/components/ui/Toast";
import { fmtCurrency, fmtPercent, fmtSignedCurrency } from "@/lib/format";
import type { PerTicker } from "@/lib/hooks/useStocks";
import { useToggleWatchlist } from "@/lib/hooks/useWatchlist";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Quote } from "@/types/stock";

const EXIT_MS = 380; // the star empties, then the row leaves (.row-exit)

export function WatchRow({
  ticker,
  name,
  quote,
  values,
  onTrade,
}: {
  ticker: string;
  name: string | null;
  quote: PerTicker<Quote>;
  values?: number[];
  onTrade: (ticker: string) => void;
}) {
  const { remove } = useToggleWatchlist();
  const { toast } = useToast();
  const [leaving, setLeaving] = useState(false);
  const q = quote.data;
  const ccy = q?.currency ?? "USD";

  function onRemove(button: HTMLElement) {
    pulse(button);
    setLeaving(true);
    window.setTimeout(async () => {
      try {
        await remove.mutateAsync(ticker);
        toast(`${ticker} removed from watchlist`);
      } catch {
        setLeaving(false);
        toast(`Couldn't remove ${ticker}`, "error");
      }
    }, EXIT_MS);
  }

  return (
    <div
      data-leaving={leaving || undefined}
      className="row-exit flex items-center gap-4 py-4 delay-100"
    >
      <Link href={`/stocks/${ticker}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <TickerLogo ticker={ticker} size="lg" />
        <span className="min-w-0">
          <span className="block font-bold transition-colors group-hover:text-accent">
            {ticker}
          </span>
          {name && <span className="block truncate text-xs text-muted-foreground">{name}</span>}
        </span>
      </Link>
      <MonthLine values={values} className="mb-3 hidden h-8 w-40 shrink-0 sm:block lg:w-64" />
      <div className="shrink-0 text-right tabular-nums sm:w-36">
        <p className="font-semibold">
          {q ? fmtCurrency(q.price, ccy) : quote.isError ? "n/a" : "…"}
        </p>
        {q?.change != null && q.change_percent != null && (
          <p className={cn("text-xs", pnlColor(q.change))}>
            <span className="hidden sm:inline">{fmtSignedCurrency(q.change, ccy)} </span>
            {fmtPercent(q.change_percent)} today
          </p>
        )}
      </div>
      <button
        onClick={() => onTrade(ticker)}
        aria-label={`Trade ${ticker}`}
        className="hidden shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-accent/50 hover:bg-accent/10 hover:text-accent sm:block"
      >
        Trade
      </button>
      <button
        onClick={(e) => onRemove(e.currentTarget)}
        disabled={leaving}
        aria-label={`Remove ${ticker} from watchlist`}
        className="shrink-0 rounded-full p-2 text-accent transition-colors hover:bg-accent/10"
      >
        <IconSwap
          active={leaving}
          off={<Star className="h-4 w-4 fill-current" />}
          on={<Star className="h-4 w-4" />}
        />
      </button>
    </div>
  );
}
