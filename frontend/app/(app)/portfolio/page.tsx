"use client";

import { useState } from "react";

import { EquityHero } from "@/components/portfolio/EquityHero";
import { Holdings } from "@/components/portfolio/Holdings";
import { ResetPortfolio } from "@/components/portfolio/ResetPortfolio";
import { StarterPicks } from "@/components/portfolio/StarterPicks";
import { TradeHistory } from "@/components/portfolio/TradeHistory";
import { TradeTicket } from "@/components/portfolio/TradeTicket";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePortfolio } from "@/lib/hooks/usePortfolio";

export default function PortfolioPage() {
  const { data, isLoading } = usePortfolio();
  const [trading, setTrading] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <BackToDashboard />

      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-24 w-80 max-w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !data ? (
        <Card className="text-sm text-muted-foreground">Couldn&apos;t load your portfolio.</Card>
      ) : (
        <>
          <EquityHero portfolio={data} />

          {/* Activity renders nothing before the first trade, and the other
              column then takes the full width. */}
          <div className="grid gap-x-14 gap-y-12 pt-2 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0 lg:only:col-span-2">
              {data.positions.length > 0 ? (
                <Holdings portfolio={data} onTrade={setTrading} />
              ) : (
                <StarterPicks
                  title="Make your first trade"
                  note="Well-known companies to practice with, not recommendations. Search above for any other."
                  verb="Buy"
                  onPick={setTrading}
                />
              )}
            </div>
            <TradeHistory />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-border pt-5">
            <p className="max-w-2xl text-xs text-muted-foreground">{data.disclaimer}</p>
            <ResetPortfolio />
          </div>
        </>
      )}

      {trading && <TradeTicket ticker={trading} open onClose={() => setTrading(null)} />}
    </div>
  );
}
