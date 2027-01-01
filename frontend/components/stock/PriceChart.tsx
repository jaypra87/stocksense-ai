"use client";

import { useMemo } from "react";
import {
  Area,
  Bar,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { TrendPoint } from "@/components/charts/TrendChart";
import { chartAxisStroke, chartAxisTick, chartTooltipStyle } from "@/lib/chartTheme";
import { fmtCompact, fmtCurrency } from "@/lib/format";
import { scrubLabel } from "@/lib/trend";
import type { Candle, Range } from "@/types/stock";

// Range-aware tick labels: intraday shows time, short ranges show month/day,
// and long ranges show the year so labels can't be mistaken for day-of-month.
function formatAxisDate(ts: number, range: Range): string {
  const d = new Date(ts);
  switch (range) {
    case "1d":
      return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    case "5d":
    case "1m":
    case "6m":
    case "ytd":
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    case "1y":
      return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
    case "5y":
      return d.toLocaleDateString("en-US", { year: "numeric" });
    default:
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
}

// Price with its axes, and volume along the foot. Moving along it reports the
// price under the cursor, which the page shows in its headline.
export function PriceChart({
  candles,
  range,
  baseline,
  currency,
  height,
  onScrub,
}: {
  candles: Candle[];
  range: Range;
  /** What the change in the headline is measured from; drawn as a dashed line. */
  baseline: number;
  currency: string;
  height: number;
  onScrub: (point: TrendPoint | null) => void;
}) {
  // Memoized: the quote poll re-renders the page every 30s and this series
  // (potentially ~1250 candles at 5y) shouldn't be rebuilt each time.
  const { data, maxVol } = useMemo(() => {
    const points = candles.map((c) => ({
      t: new Date(c.timestamp).getTime(),
      c: c.close,
      v: c.volume ?? 0,
    }));
    let max = 0;
    for (const p of points) if (p.v > max) max = p.v;
    return {
      data: points,
      maxVol: max,
    };
  }, [candles]);

  const up = data[data.length - 1].c >= baseline;
  const color = up ? "hsl(var(--bullish))" : "hsl(var(--bearish))";

  return (
    <div className="chart-trace touch-pan-y">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart
          data={data}
          margin={{ top: 10, right: 0, bottom: 0, left: 0 }}
          onMouseMove={(e) => {
            const candle = e.isTooltipActive ? candles[e.activeTooltipIndex ?? -1] : undefined;
            onScrub(candle ? { at: candle.timestamp, value: candle.close } : null);
          }}
          onMouseLeave={() => onScrub(null)}
        >
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>

          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tickFormatter={(t) => formatAxisDate(t, range)}
            tick={chartAxisTick}
            stroke={chartAxisStroke}
            minTickGap={40}
          />
          <YAxis
            yAxisId="price"
            orientation="right"
            domain={["auto", "auto"]}
            tickFormatter={(v) => fmtCurrency(v, currency)}
            tick={chartAxisTick}
            stroke={chartAxisStroke}
            width={70}
          />
          {/* Hidden axis scales volume bars to the lower ~25% of the chart. */}
          <YAxis yAxisId="vol" hide domain={[0, maxVol * 4]} />

          <ReferenceLine
            yAxisId="price"
            y={baseline}
            stroke="hsl(var(--muted-foreground))"
            strokeOpacity={0.5}
            strokeDasharray="2 6"
            ifOverflow="extendDomain"
          />
          <Tooltip
            cursor={{ stroke: "hsl(var(--muted-foreground))", strokeOpacity: 0.5 }}
            contentStyle={chartTooltipStyle}
            labelFormatter={(t) => scrubLabel(new Date(Number(t)).toISOString(), range)}
            formatter={(value: number, name: string) =>
              name === "Price"
                ? [fmtCurrency(value, currency), "Price"]
                : [fmtCompact(value), "Volume"]
            }
          />

          <Bar
            yAxisId="vol"
            dataKey="v"
            name="Volume"
            fill="hsl(var(--muted-foreground))"
            opacity={0.25}
            isAnimationActive={false}
          />
          <Area
            yAxisId="price"
            type="monotone"
            dataKey="c"
            name="Price"
            stroke={color}
            strokeWidth={2}
            fill="url(#priceFill)"
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
