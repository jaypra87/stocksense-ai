"use client";

import { RiskGauge } from "@/components/risk/RiskGauge";
import { Reveal } from "@/components/shared/Reveal";
import { SplitSection } from "@/components/shared/SplitSection";
import { Skeleton } from "@/components/ui/Skeleton";
import { useRisk } from "@/lib/hooks/useStocks";

export function RiskPanel({ ticker }: { ticker: string }) {
  const { data, isLoading } = useRisk(ticker);

  return (
    <SplitSection
      id="risk"
      large
      title="Risk"
      note="How rough the ride has been lately, and what is driving it."
    >
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Couldn&apos;t compute risk right now.</p>
      ) : (
        <Reveal
          key={ticker}
          className="grid items-center gap-x-14 gap-y-10 md:grid-cols-[15rem_1fr]"
        >
          <RiskGauge score={data.risk_score} level={data.risk_level} />
          <dl className="space-y-5">
            {data.factors.map((f, i) => (
              <div key={f.name}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <dt>{f.description}</dt>
                  <dd className="font-semibold tabular-nums">{Math.round(f.score)}</dd>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="grow-bar h-full rounded-full bg-accent"
                    style={
                      {
                        width: `${Math.min(100, Math.max(0, f.score))}%`,
                        "--i": i,
                      } as React.CSSProperties
                    }
                  />
                </div>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground md:col-span-2">{data.note}</p>
        </Reveal>
      )}
    </SplitSection>
  );
}
