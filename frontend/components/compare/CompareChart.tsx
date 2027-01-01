"use client";

import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TickerLogo } from "@/components/shared/TickerLogo";
import { chartAxisTick } from "@/lib/chartTheme";
import { cn } from "@/lib/utils";

export interface Series {
  ticker: string;
  color: string;
}
/** One day: its date, and each ticker's return in percent since the start. */
export type ReturnRow = { date: string } & Record<string, number | string>;

const HEIGHT = 380;
const TOP = 12;
const BOTTOM = 12;
const LABEL_PX = 26;

// Round steps through zero, about four of them.
function ticksFor([low, high]: [number, number]): number[] {
  const rough = (high - low) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((s) => s >= rough) ?? rough;
  const ticks: number[] = [];
  for (let n = Math.ceil(low / step); n * step <= high; n++) ticks.push(n * step);
  return ticks;
}

// Every stock from the same starting line, each named where its line ends.
export function CompareChart({
  series,
  rows,
  focus,
  onScrub,
}: {
  series: Series[];
  rows: ReturnRow[];
  /** Ticker to pick out; the others fade back. */
  focus: string | null;
  onScrub: (row: ReturnRow | null) => void;
}) {
  const values = rows.flatMap((row) =>
    series.flatMap((s) => (typeof row[s.ticker] === "number" ? [row[s.ticker] as number] : [])),
  );
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const room = (high - low) * 0.06 || 1;
  const domain: [number, number] = [low - room, high + room];
  const last = rows[rows.length - 1];

  // Labels sit level with their line's end, nudged down where two would touch
  // and then lifted together if that ran them off the bottom.
  const toY = (v: number) =>
    TOP + ((domain[1] - v) / (domain[1] - domain[0])) * (HEIGHT - TOP - BOTTOM);
  const labels = series
    .filter((s) => typeof last[s.ticker] === "number")
    .map((s) => ({ ...s, y: toY(last[s.ticker] as number) }))
    .sort((a, b) => a.y - b.y);
  labels.forEach((l, i) => {
    if (i > 0) l.y = Math.max(l.y, labels[i - 1].y + LABEL_PX);
  });
  for (let i = labels.length - 1, floor = HEIGHT - LABEL_PX / 2; i >= 0; i--, floor -= LABEL_PX) {
    labels[i].y = Math.min(labels[i].y, floor);
  }

  return (
    <div className="chart-trace touch-pan-y">
      <div
        className="relative"
        role="img"
        aria-label={`Returns of ${series.map((s) => s.ticker).join(", ")}; the figures are in the table below`}
      >
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <LineChart
            data={rows}
            margin={{ top: TOP, right: 84, bottom: BOTTOM, left: 0 }}
            onMouseMove={(e) => {
              const i = e.activeTooltipIndex;
              onScrub(e.isTooltipActive && i != null ? (rows[i] ?? null) : null);
            }}
            onMouseLeave={() => onScrub(null)}
          >
            <XAxis dataKey="date" hide />
            <YAxis
              domain={domain}
              allowDataOverflow
              width={46}
              ticks={ticksFor(domain)}
              tickFormatter={(v: number) => `${Number(v.toFixed(1))}%`}
              tick={chartAxisTick}
              axisLine={false}
              tickLine={false}
            />
            {/* Kept for its cursor line; the cards above show the values. */}
            <Tooltip
              content={() => null}
              cursor={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 1 }}
            />
            <ReferenceLine
              y={0}
              stroke="hsl(var(--muted-foreground))"
              strokeOpacity={0.45}
              strokeDasharray="2 6"
            />
            {series.map((s) => (
              <Line
                key={s.ticker}
                type="linear"
                dataKey={s.ticker}
                stroke={s.color}
                strokeWidth={focus === s.ticker ? 3 : 2}
                strokeOpacity={focus && focus !== s.ticker ? 0.18 : 1}
                className="[&_path]:transition-[stroke-opacity,stroke-width] [&_path]:duration-300"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: s.color,
                  stroke: "hsl(var(--background))",
                  strokeWidth: 2,
                }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
        {labels.map((l) => (
          <span
            key={l.ticker}
            aria-hidden
            className={cn(
              "pointer-events-none absolute right-0 flex w-20 -translate-y-1/2 items-center gap-1.5 text-xs font-bold transition-[top,opacity] duration-300",
              focus && focus !== l.ticker && "opacity-30",
            )}
            style={{ top: l.y }}
          >
            <span className="h-3 w-1 rounded-full" style={{ background: l.color }} />
            <TickerLogo ticker={l.ticker} size="sm" className="h-5 w-5" />
            <span className="truncate">{l.ticker}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
