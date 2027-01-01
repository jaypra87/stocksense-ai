"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SplitSection } from "@/components/shared/SplitSection";
import { Button } from "@/components/ui/Button";
import { IconSwap } from "@/components/ui/IconSwap";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { StatTile } from "@/components/ui/StatTile";
import { ApiError } from "@/lib/api/client";
import { chartAxisStroke, chartAxisTick, chartTooltipStyle } from "@/lib/chartTheme";
import { useRunBacktest } from "@/lib/hooks/useBacktest";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Backtest, Horizon } from "@/types/backtest";

const HORIZONS: readonly Horizon[] = ["1d", "7d", "30d"];

export function BacktestPanel({ ticker }: { ticker: string }) {
  const [horizon, setHorizon] = useState<Horizon>("7d");
  const { mutate, data, isPending, isError, error } = useRunBacktest();

  return (
    <SplitSection
      id="backtest"
      large
      title="Backtest"
      note="Replay history one step at a time and see how the model would have done against a simple guess."
      aside={
        <>
          <SegmentedControl
            options={HORIZONS}
            value={horizon}
            onChange={setHorizon}
            label="Backtest horizon"
          />
          <Button
            disabled={isPending}
            onClick={(e) => {
              pulse(e.currentTarget);
              mutate({ ticker, horizon });
            }}
          >
            <IconSwap
              active={isPending}
              off={<Play className="h-4 w-4" />}
              on={<Spinner className="h-4 w-4" />}
            />
            {isPending ? "Running" : data ? "Run again" : "Run backtest"}
          </Button>
        </>
      }
    >
      <div aria-live="polite">
        {isPending ? (
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Training the model across history. This can take a minute.
            </p>
            <Skeleton className="h-16 w-72" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">
            {error instanceof ApiError && error.status === 422
              ? "Not enough history for this horizon."
              : "Couldn't run the backtest."}
          </p>
        ) : data ? (
          <Results key={data.id} data={data} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Pick a horizon and run it. The result will show here.
          </p>
        )}
      </div>
    </SplitSection>
  );
}

function Results({ data }: { data: Backtest }) {
  const m = data.metrics;
  return (
    <Reveal group className="space-y-10">
      <div>
        <p
          className={cn(
            "text-4xl font-bold tracking-tight sm:text-5xl",
            m.beats_baseline && "text-bullish",
          )}
        >
          <MaskLine>{m.beats_baseline ? "Beat the baseline" : "Below the baseline"}</MaskLine>
        </p>
        <p
          className="reveal-item mt-2 text-muted-foreground"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          on calling the direction, over {m.n_predictions} predictions
          {data.start_date && data.end_date && ` from ${data.start_date} to ${data.end_date}`}
        </p>
      </div>

      <dl className="reveal-item space-y-4" style={{ "--i": 3 } as React.CSSProperties}>
        <Accuracy label="Model" value={m.directional_accuracy} bar="bg-accent" />
        <Accuracy label="Baseline" value={m.baseline_accuracy} bar="bg-muted-foreground/50" />
      </dl>

      <div
        className="reveal-item grid grid-cols-2 gap-x-8"
        style={{ "--i": 4 } as React.CSSProperties}
      >
        <StatTile
          label="Average error (return)"
          value={m.mae.toFixed(4)}
          sub={`baseline ${m.baseline_mae.toFixed(4)}`}
        />
        <StatTile label="RMSE" value={m.rmse.toFixed(4)} />
      </div>

      <div>
        <h3 className="font-semibold">Following the model, or just holding</h3>
        <p className="mb-4 mt-1 flex flex-wrap gap-x-6 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden /> Model
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-muted-foreground" aria-hidden /> Buy and hold
          </span>
        </p>
        <div className="chart-trace">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart
              data={data.chart_data.equity}
              margin={{ top: 4, right: 8, bottom: 0, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={chartAxisStroke} opacity={0.4} />
              <XAxis dataKey="date" tick={chartAxisTick} stroke={chartAxisStroke} minTickGap={48} />
              <YAxis
                tick={chartAxisTick}
                stroke={chartAxisStroke}
                width={44}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(v: number, name: string) => [
                  `${v}%`,
                  name === "model" ? "Model" : "Buy and hold",
                ]}
              />
              <Line
                type="monotone"
                dataKey="buy_hold"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="model"
                stroke="hsl(var(--accent))"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {data.note} {data.disclaimer}
      </p>
    </Reveal>
  );
}

function Accuracy({ label, value, bar }: { label: string; value: number; bar: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="font-semibold tabular-nums">{value}%</dd>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("grow-bar h-full rounded-full", bar)} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
