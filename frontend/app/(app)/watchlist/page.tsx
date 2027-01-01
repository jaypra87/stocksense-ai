"use client";

import { useState } from "react";

import { StarterPicks } from "@/components/portfolio/StarterPicks";
import { TradeTicket } from "@/components/portfolio/TradeTicket";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SearchBar } from "@/components/shared/SearchBar";
import { Words } from "@/components/shared/Words";
import { Card } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { DaySpread } from "@/components/watchlist/DaySpread";
import { WatchRow } from "@/components/watchlist/WatchRow";
import { useFlip } from "@/lib/hooks/useFlip";
import { useQuotes, useSparklines } from "@/lib/hooks/useStocks";
import { useToggleWatchlist, useWatchlist } from "@/lib/hooks/useWatchlist";
import type { WatchlistItem } from "@/types/watchlist";

const MAX_SPARKLINES = 24; // the endpoint's limit per request

const SORTS = ["move", "name", "added"] as const;
type Sort = (typeof SORTS)[number];
const SORT_LABELS = { move: "Top movers", name: "A to Z", added: "As added" } as const;

export default function WatchlistPage() {
  const { data, isLoading } = useWatchlist();
  const { add } = useToggleWatchlist();
  const { toast } = useToast();
  const [trading, setTrading] = useState<string | null>(null);

  function onAdd(ticker: string) {
    if (data?.some((w) => w.ticker === ticker)) {
      toast(`${ticker} is already on your watchlist`);
      return;
    }
    add.mutate(ticker, {
      onSuccess: () => toast(`${ticker} added to watchlist`),
      onError: () => toast(`Couldn't add ${ticker}. Check the ticker and try again.`, "error"),
    });
  }

  return (
    <div className="space-y-8">
      <BackToDashboard />
      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-24 w-80 max-w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !data ? (
        <Card className="text-sm text-muted-foreground">Couldn&apos;t load your watchlist.</Card>
      ) : (
        <Watchlist items={data} onAdd={onAdd} onTrade={setTrading} />
      )}
      {trading && <TradeTicket ticker={trading} open onClose={() => setTrading(null)} />}
    </div>
  );
}

function Watchlist({
  items,
  onAdd,
  onTrade,
}: {
  items: WatchlistItem[];
  onAdd: (ticker: string) => void;
  onTrade: (ticker: string) => void;
}) {
  const [sort, setSort] = useState<Sort>("move");
  const tickers = items.map((w) => w.ticker);
  const quotes = useQuotes(tickers);
  const sparklines = useSparklines(tickers.slice(0, MAX_SPARKLINES));

  const changeOf = (ticker: string) => quotes[ticker]?.data?.change_percent ?? null;
  const moves = tickers.flatMap((ticker) => {
    const change = changeOf(ticker);
    return change == null ? [] : [{ ticker, change }];
  });
  const settled = tickers.every((t) => !quotes[t].isLoading);

  const sorted = [...items];
  if (sort === "name") sorted.sort((a, b) => a.ticker.localeCompare(b.ticker));
  // Held back until every price is in, so rows do not shuffle while loading.
  if (sort === "move" && settled) {
    sorted.sort((a, b) => (changeOf(b.ticker) ?? -Infinity) - (changeOf(a.ticker) ?? -Infinity));
  }
  const list = useFlip<HTMLUListElement>(sorted.map((w) => w.ticker).join());

  const rising = moves.filter((m) => m.change > 0).length;
  const headline =
    items.length === 0
      ? "Nothing saved yet"
      : settled && moves.length > 0
        ? `${rising} of ${moves.length} up today`
        : `${items.length} ${items.length === 1 ? "stock" : "stocks"}`;

  return (
    <>
      {/* Above the sections after it, so the suggestions are not covered. */}
      <Reveal
        group
        className="relative z-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5"
      >
        <div>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text="Watchlist" />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine key={headline} i={2}>
              {headline}
            </MaskLine>
          </p>
        </div>
        <div className="reveal-item w-full sm:w-80" style={{ "--i": 5 } as React.CSSProperties}>
          <SearchBar onPick={onAdd} label="Add a stock" placeholder="Add a ticker or company" />
        </div>
      </Reveal>

      {items.length === 0 ? (
        <StarterPicks
          title="Start with one of these"
          note="Well-known companies, not recommendations. Search above for any other."
          verb="Watch"
          onPick={onAdd}
        />
      ) : (
        <>
          {settled && moves.length > 1 && (
            <section aria-label="Today's moves">
              <DaySpread moves={moves} />
            </section>
          )}

          <section aria-labelledby="stocks-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="stocks-heading" className="text-lg font-semibold">
                Your stocks
              </h2>
              <SegmentedControl
                options={SORTS}
                value={sort}
                onChange={setSort}
                label="Sort by"
                labels={SORT_LABELS}
              />
            </div>
            <ul ref={list} className="relative mt-3 divide-y divide-border border-t border-border">
              {sorted.map((item, i) => (
                <li key={item.ticker} data-flip={item.ticker}>
                  <Reveal delay={Math.min(i, 6) * 60}>
                    <WatchRow
                      ticker={item.ticker}
                      name={item.company_name}
                      quote={quotes[item.ticker]}
                      values={sparklines.data?.[item.ticker]}
                      onTrade={onTrade}
                    />
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
