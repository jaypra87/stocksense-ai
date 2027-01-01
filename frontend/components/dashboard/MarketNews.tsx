"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";

import { POPULAR } from "@/lib/popular";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { Skeleton } from "@/components/ui/Skeleton";
import { getSentiment } from "@/lib/api/stocks";
import { useWatchlist } from "@/lib/hooks/useWatchlist";
import { cn } from "@/lib/utils";
import type { Sentiment } from "@/types/sentiment";

// Latest headlines across the user's most relevant tickers, their watchlist
// when it has entries, popular tickers otherwise. Reuses the per-ticker
// sentiment endpoint (and its React Query cache key) rather than adding a
// backend aggregate.

const TICKER_COUNT = 4;
const HEADLINES_PER_TICKER = 3;
const MAX_HEADLINES = 8;

const LABEL_DOT: Record<string, string> = {
  positive: "bg-bullish",
  negative: "bg-bearish",
  neutral: "bg-muted-foreground",
};

type Headline = Sentiment["items"][number] & { ticker: string };

export function MarketNews() {
  const watchlist = useWatchlist();
  const saved = (watchlist.data ?? []).map((w) => w.ticker);
  const tickers = (saved.length > 0 ? saved : POPULAR.map((p) => p.symbol)).slice(0, TICKER_COUNT);

  const results = useQueries({
    queries: tickers.map((ticker) => ({
      queryKey: ["sentiment", ticker],
      queryFn: () => getSentiment(ticker),
      staleTime: 15 * 60 * 1000, // matches backend's 15min cache
      enabled: !watchlist.isLoading,
    })),
  });

  const isLoading = watchlist.isLoading || results.some((r) => r.isLoading);
  const headlines: Headline[] = results
    .flatMap((r, i) =>
      (r.data?.items ?? [])
        .slice(0, HEADLINES_PER_TICKER)
        .map((item) => ({ ...item, ticker: tickers[i] })),
    )
    .sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""))
    // One story often names several of these tickers; list it once.
    .filter((h, i, all) => all.findIndex((o) => o.title === h.title) === i)
    .slice(0, MAX_HEADLINES);

  return (
    <section
      aria-labelledby="market-news-heading"
      className="min-w-0 lg:col-span-5 lg:only:col-span-12"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="market-news-heading" className="text-lg font-semibold">
          Market news
        </h2>
        <span className="text-xs text-muted-foreground">
          {saved.length > 0 ? "From your watchlist" : "From popular tickers"}
        </span>
      </div>

      {isLoading ? (
        <div className="mt-5 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : headlines.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">
          No recent headlines for {tickers.join(", ")}.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {headlines.map((h, i) => (
            <Reveal
              as="li"
              key={`${h.ticker}-${h.title}`}
              delay={i * 40}
              className="group flex gap-3 py-3.5"
            >
              <Link
                href={`/stocks/${h.ticker}`}
                aria-label={`Open ${h.ticker}`}
                className="mt-0.5 shrink-0"
              >
                <TickerLogo ticker={h.ticker} size="md" />
              </Link>
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-medium leading-snug">
                  {h.url ? (
                    <a
                      href={h.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="underline-offset-2 transition-colors group-hover:text-accent"
                    >
                      {h.title}
                    </a>
                  ) : (
                    h.title
                  )}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{h.ticker}</span>
                  <span className="flex items-center gap-1.5 capitalize">
                    <span
                      aria-hidden
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        LABEL_DOT[h.label] ?? "bg-muted-foreground",
                      )}
                    />
                    {h.label}
                  </span>
                  {h.publisher && <span>{h.publisher}</span>}
                  {h.published_at && <span>{new Date(h.published_at).toLocaleDateString()}</span>}
                </p>
              </div>
            </Reveal>
          ))}
        </ul>
      )}
    </section>
  );
}
