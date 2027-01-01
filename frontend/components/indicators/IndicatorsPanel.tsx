"use client";

import { RSIChart } from "@/components/indicators/RSIChart";
import { Reveal } from "@/components/shared/Reveal";
import { SplitSection } from "@/components/shared/SplitSection";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { fmtCurrency, fmtNumber, fmtPctValue } from "@/lib/format";
import { useIndicators } from "@/lib/hooks/useStocks";
import type { Indicators } from "@/types/indicator";
import type { Range } from "@/types/stock";

export function IndicatorsPanel({
  ticker,
  range,
  currency,
}: {
  ticker: string;
  range: Range;
  currency: string;
}) {
  const { data, isLoading } = useIndicators(ticker, range);

  return (
    <SplitSection
      id="indicators"
      large
      title="Indicators"
      note="Trend, momentum and volume, over the period picked on the price chart."
    >
      {isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : data ? (
        <div className="space-y-12">
          <Readings data={data} currency={currency} />
          <RSIChart data={data} range={range} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No indicators for this period right now.</p>
      )}
    </SplitSection>
  );
}

function Readings({ data, currency }: { data: Indicators; currency: string }) {
  const { latest, signals } = data;

  const rsiTone: BadgeTone =
    signals.rsi_zone === "overbought"
      ? "bear"
      : signals.rsi_zone === "oversold"
        ? "bull"
        : "neutral";

  const aboveBadge = (above: boolean | null) =>
    above == null ? undefined : (
      <Badge tone={above ? "bull" : "bear"}>{above ? "above" : "below"}</Badge>
    );

  return (
    <Reveal className="grid grid-cols-2 gap-x-8 gap-y-7 sm:grid-cols-3">
      <StatTile
        label="RSI (14)"
        value={fmtNumber(latest.rsi_14, 1)}
        badge={signals.rsi_zone ? <Badge tone={rsiTone}>{signals.rsi_zone}</Badge> : undefined}
      />
      <StatTile
        label="MACD"
        value={fmtNumber(latest.macd, 3)}
        badge={
          signals.macd_bullish == null ? undefined : (
            <Badge tone={signals.macd_bullish ? "bull" : "bear"}>
              {signals.macd_bullish ? "bullish" : "bearish"}
            </Badge>
          )
        }
        sub={`signal ${fmtNumber(latest.macd_signal, 3)}`}
      />
      <StatTile label="Volatility (30d ann.)" value={fmtPctValue(latest.volatility_30)} />
      <StatTile
        label="Drawdown"
        value={fmtPctValue(latest.drawdown)}
        sub={`max ${fmtPctValue(latest.max_drawdown)}`}
      />
      <StatTile
        label="SMA 30"
        value={fmtCurrency(latest.sma_30, currency)}
        badge={aboveBadge(signals.above_sma_30)}
      />
      <StatTile
        label="SMA 100"
        value={fmtCurrency(latest.sma_100, currency)}
        badge={aboveBadge(signals.above_sma_100)}
      />
      <StatTile label="EMA 20" value={fmtCurrency(latest.ema_20, currency)} />
      <StatTile
        label="Rel. volume"
        value={`${fmtNumber(latest.relative_volume, 2)}×`}
        badge={signals.volume_spike ? <Badge tone="warning">spike</Badge> : undefined}
      />
    </Reveal>
  );
}
