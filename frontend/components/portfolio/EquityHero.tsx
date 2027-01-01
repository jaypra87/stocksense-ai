"use client";

import { useState } from "react";

import { Change, pnlColor } from "@/components/charts/Change";
import { TrendChart, type TrendPoint } from "@/components/charts/TrendChart";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { fmtCurrency, fmtPercent, fmtSignedCurrency } from "@/lib/format";
import { useCountUp } from "@/lib/hooks/useCountUp";
import { usePortfolioHistory } from "@/lib/hooks/usePortfolio";
import { cn } from "@/lib/utils";
import type { Portfolio } from "@/types/portfolio";

const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

// Account value, its line since the first trade, and the figures behind it.
export function EquityHero({ portfolio }: { portfolio: Portfolio }) {
  const { data: history } = usePortfolioHistory();
  const [scrubbed, setScrubbed] = useState<TrendPoint | null>(null);
  const counted = useCountUp(portfolio.equity, 0);

  const start = portfolio.starting_cash;
  const points = (history?.points ?? []).map((p) => ({ at: p.at, value: p.equity }));
  const change = (scrubbed?.value ?? portfolio.equity) - start;

  return (
    <div>
      <Reveal group>
        <h1 className="text-lg font-medium text-muted-foreground">
          <Words text="Paper portfolio" />
        </h1>
        <p className="mt-1 text-5xl font-bold tabular-nums tracking-tight sm:text-7xl">
          <MaskLine i={2}>{fmtCurrency(scrubbed?.value ?? counted)}</MaskLine>
        </p>
        <div className="reveal-item mt-3" style={stagger(4)}>
          <Change
            amount={change}
            percent={(change / start) * 100}
            period={
              scrubbed
                ? `by ${new Date(scrubbed.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                : `since you started with ${fmtCurrency(start)}`
            }
          />
        </div>
      </Reveal>

      {points.length > 1 && (
        <div className="mt-6">
          <TrendChart
            points={points}
            baseline={start}
            height={260}
            label="Account value since your first trade"
            onScrub={setScrubbed}
          />
        </div>
      )}

      <Reveal group>
        <dl className="mt-8 grid grid-cols-2 gap-y-6 border-y border-border py-6 lg:grid-cols-4 lg:divide-x lg:divide-border">
          <Figure
            i={0}
            label="Today"
            value={fmtSignedCurrency(portfolio.day_change)}
            note={fmtPercent(portfolio.day_change_pct)}
            className={pnlColor(portfolio.day_change)}
          />
          <Figure
            i={1}
            label="Open positions"
            value={fmtSignedCurrency(portfolio.unrealized_pnl)}
            note="not sold yet"
            className={pnlColor(portfolio.unrealized_pnl)}
          />
          <Figure
            i={2}
            label="Realized"
            value={fmtSignedCurrency(portfolio.realized_pnl)}
            note="from sales"
            className={pnlColor(portfolio.realized_pnl)}
          />
          <Figure
            i={3}
            label="Cash"
            value={fmtCurrency(portfolio.cash)}
            note={`${fmtCurrency(portfolio.market_value)} invested`}
          />
        </dl>
      </Reveal>
    </div>
  );
}

function Figure({
  i,
  label,
  value,
  note,
  className,
}: {
  i: number;
  label: string;
  value: string;
  note: string;
  className?: string;
}) {
  return (
    <div className="reveal-item lg:px-6 lg:first:pl-0" style={stagger(i)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-xl font-semibold tabular-nums", className)}>{value}</dd>
      <dd className="mt-0.5 text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}
