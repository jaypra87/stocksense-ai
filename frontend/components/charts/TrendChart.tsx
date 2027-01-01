"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TrendPoint {
  at: string;
  value: number;
}

// The large, axis-free chart behind a headline number. Points are spaced
// evenly, so nights and weekends leave no gaps. Moving along the line reports
// the point under the cursor, and the parent shows it in the headline.
export function TrendChart({
  points,
  baseline,
  target,
  height,
  label,
  onScrub,
}: {
  points: TrendPoint[];
  /** Value the change is measured from, drawn as a dashed line unless a target is. */
  baseline: number;
  /** A level to draw across the chart, such as an alert's price. */
  target?: { value: number; label: string };
  height: number;
  label: string;
  onScrub: (point: TrendPoint | null) => void;
}) {
  const gradient = useId();
  const data = points.map((p, i) => ({ i, value: p.value }));
  const last = data[data.length - 1];
  const up = last.value >= baseline;
  const color = up ? "hsl(var(--bullish))" : "hsl(var(--bearish))";

  const values = [...points.map((p) => p.value), baseline, ...(target ? [target.value] : [])];
  const low = Math.min(...values);
  const high = Math.max(...values);
  // A flat account still needs some height, or the line sits on the edge.
  const room = (high - low) * 0.12 || Math.abs(high) * 0.01 || 1;

  return (
    <div className="chart-trace touch-pan-y" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 14, bottom: 0, left: 0 }}
          onMouseMove={(e) => {
            const i = e.activeTooltipIndex;
            onScrub(e.isTooltipActive && i != null ? (points[i] ?? null) : null);
          }}
          onMouseLeave={() => onScrub(null)}
        >
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="i" type="number" domain={[0, "dataMax"]} hide />
          <YAxis domain={[low - room, high + room]} hide />
          {/* Kept for its cursor line; the headline shows the value. */}
          <Tooltip
            content={() => null}
            cursor={{ stroke: "hsl(var(--muted-foreground))", strokeWidth: 1 }}
          />
          {!target && (
            <ReferenceLine
              y={baseline}
              stroke="hsl(var(--muted-foreground))"
              strokeOpacity={0.45}
              strokeDasharray="2 6"
            />
          )}
          <Area
            type="linear"
            dataKey="value"
            stroke={color}
            strokeWidth={2.25}
            fill={`url(#${gradient})`}
            baseValue="dataMin"
            activeDot={{ r: 5, fill: color, stroke: "hsl(var(--background))", strokeWidth: 3 }}
            isAnimationActive={false}
          />
          {target && (
            <ReferenceLine
              y={target.value}
              stroke="hsl(var(--accent))"
              strokeWidth={2}
              label={{
                value: target.label,
                position: target.value >= last.value ? "insideTopLeft" : "insideBottomLeft",
                fill: "hsl(var(--accent))",
                fontSize: 13,
                fontWeight: 600,
              }}
            />
          )}
          <ReferenceDot
            x={last.i}
            y={last.value}
            shape={({ cx, cy }: { cx?: number; cy?: number }) => (
              <g fill={color}>
                <circle cx={cx} cy={cy} r={4} className="live-dot" />
                <circle cx={cx} cy={cy} r={4} />
              </g>
            )}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
