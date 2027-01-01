"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Change } from "@/components/charts/Change";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { Skeleton } from "@/components/ui/Skeleton";
import { fmtCurrency } from "@/lib/format";
import { useCountUp } from "@/lib/hooks/useCountUp";
import { usePortfolio } from "@/lib/hooks/usePortfolio";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

// Top of the dashboard: what the paper account is worth right now.
export function AccountHeader() {
  const { data, isError } = usePortfolio();
  const equity = useCountUp(data?.equity, 0);
  // AuthGuard only renders pages in the browser, so the local clock is safe.
  const [hello] = useState(greeting);
  const invested = (data?.positions.length ?? 0) > 0;

  return (
    <Reveal group className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div>
        <h1 className="text-lg font-medium text-muted-foreground">
          <Words text={hello} />
        </h1>
        {data ? (
          <>
            <p className="mt-1 text-5xl font-bold tabular-nums tracking-tight sm:text-6xl">
              <MaskLine i={2}>{fmtCurrency(equity)}</MaskLine>
            </p>
            <div className="reveal-item mt-3" style={stagger(4)}>
              {invested ? (
                <Change amount={data.day_change} percent={data.day_change_pct} period="today" />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Paper money, ready to invest. Pick a stock below to start.
                </p>
              )}
            </div>
          </>
        ) : isError ? (
          <p className="mt-2 text-sm text-muted-foreground">Couldn&apos;t load your portfolio.</p>
        ) : (
          <Skeleton className="mt-2 h-20 w-72" />
        )}
      </div>

      {data && (
        <div className="reveal-item flex items-end gap-8" style={stagger(5)}>
          {invested && (
            <dl className="hidden gap-8 text-sm sm:flex">
              <Figure label="Invested" value={fmtCurrency(data.market_value)} />
              <Figure label="Cash" value={fmtCurrency(data.cash)} />
            </dl>
          )}
          <Link
            href="/portfolio"
            className="group inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-card-hover"
          >
            Open portfolio
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </div>
      )}
    </Reveal>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
