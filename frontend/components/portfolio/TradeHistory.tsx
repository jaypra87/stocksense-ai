"use client";

import { pnlColor } from "@/components/charts/Change";
import { Reveal } from "@/components/shared/Reveal";
import { Skeleton } from "@/components/ui/Skeleton";
import { fmtCurrency, fmtShares, fmtSignedCurrency } from "@/lib/format";
import { useTrades } from "@/lib/hooks/usePortfolio";
import { cn } from "@/lib/utils";

// Every fill, newest first, strung along a line.
export function TradeHistory() {
  const trades = useTrades(50);
  if (!trades.isLoading && !trades.data?.length) return null;

  return (
    <section aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="text-lg font-semibold">
        Activity
      </h2>
      {!trades.data ? (
        <Skeleton className="mt-4 h-40 w-full" />
      ) : (
        <ol className="relative mt-4 max-h-[36rem] space-y-5 overflow-y-auto pr-2">
          {trades.data.map((t, i) => (
            <Reveal
              as="li"
              key={t.id}
              delay={Math.min(i, 8) * 50}
              className="relative flex justify-between gap-4 pl-6 text-sm before:absolute before:-bottom-5 before:left-[5px] before:top-3 before:w-px before:bg-border last:before:hidden"
            >
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full border-2",
                  t.side === "buy"
                    ? "border-accent bg-accent"
                    : "border-muted-foreground bg-background",
                )}
              />
              <div className="min-w-0">
                <p className="font-semibold">
                  {t.side === "buy" ? "Bought" : "Sold"} {t.ticker}
                </p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {fmtShares(t.quantity)} at {fmtCurrency(t.price)}
                </p>
                {t.executed_at && (
                  <p className="text-xs text-muted-foreground">
                    {new Date(t.executed_at).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="font-medium">{fmtCurrency(t.total)}</p>
                {t.realized_pnl != null && (
                  <p className={cn("text-xs", pnlColor(t.realized_pnl))}>
                    {fmtSignedCurrency(t.realized_pnl)}
                  </p>
                )}
              </div>
            </Reveal>
          ))}
        </ol>
      )}
    </section>
  );
}
