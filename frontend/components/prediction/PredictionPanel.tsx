"use client";

import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";

import { CountUp } from "@/components/shared/CountUp";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SplitSection } from "@/components/shared/SplitSection";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/client";
import { fmtCurrency } from "@/lib/format";
import { usePrediction } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import type { Horizon, Prediction } from "@/types/prediction";

const HORIZONS: readonly Horizon[] = ["1d", "7d", "30d"];
const HORIZON_TEXT: Record<string, string> = {
  "1d": "over the next day",
  "7d": "over the next 7 days",
  "30d": "over the next 30 days",
};

const OUTCOMES = {
  bullish: { label: "Bullish", text: "text-bullish", bar: "bg-bullish", Icon: TrendingUp },
  neutral: {
    label: "Neutral",
    text: "text-foreground",
    bar: "bg-muted-foreground/50",
    Icon: Minus,
  },
  bearish: { label: "Bearish", text: "text-bearish", bar: "bg-bearish", Icon: TrendingDown },
} as const;
const ORDER = ["bullish", "neutral", "bearish"] as const;

const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function PredictionPanel({ ticker, currency }: { ticker: string; currency: string }) {
  const [horizon, setHorizon] = useState<Horizon>("7d");
  const { data, isLoading, error } = usePrediction(ticker, horizon);

  return (
    <SplitSection
      id="forecast"
      large
      title="Forecast"
      note="Which way the model leans, how sure it is, and the range it expects."
      aside={
        <SegmentedControl
          options={HORIZONS}
          value={horizon}
          onChange={setHorizon}
          label="Forecast horizon"
        />
      }
    >
      {isLoading ? (
        <div className="space-y-8">
          <Skeleton className="h-16 w-64" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : data ? (
        // Keyed, so switching horizon plays the new forecast in.
        <Forecast key={`${ticker}-${horizon}`} data={data} currency={currency} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {/* 503 carries a human-readable reason from the server: the model is
              still warming up after a restart, or none has been trained. */}
          {error instanceof ApiError && error.status === 503 && error.message
            ? error.message
            : "Couldn't generate a forecast right now."}
        </p>
      )}
    </SplitSection>
  );
}

function Forecast({ data, currency }: { data: Prediction; currency: string }) {
  const outcome = OUTCOMES[data.trend];

  return (
    <Reveal group className="space-y-10">
      <div>
        <p
          className={cn(
            "flex items-center gap-3 text-5xl font-bold tracking-tight sm:text-6xl",
            outcome.text,
          )}
        >
          <MaskLine>{outcome.label}</MaskLine>
          <outcome.Icon className="reveal-item h-9 w-9 sm:h-11 sm:w-11" aria-hidden />
        </p>
        <p className="reveal-item mt-2 text-muted-foreground" style={stagger(2)}>
          {HORIZON_TEXT[data.horizon]}, with{" "}
          <span className="font-semibold tabular-nums text-foreground">
            <CountUp value={Math.round(data.confidence * 100)} />% confidence
          </span>
        </p>
      </div>

      <div className="reveal-item" style={stagger(3)}>
        <div className="grow-bar flex h-3 gap-1 overflow-hidden rounded-full" aria-hidden>
          {ORDER.map((key) => (
            <span
              key={key}
              className={OUTCOMES[key].bar}
              style={{ flexGrow: data.class_probabilities[key] ?? 0 }}
            />
          ))}
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {ORDER.map((key) => (
            <div key={key} className="flex items-center gap-2">
              <span className={cn("h-2 w-2 rounded-full", OUTCOMES[key].bar)} aria-hidden />
              <dt className="text-muted-foreground">{OUTCOMES[key].label}</dt>
              <dd className="font-semibold tabular-nums">
                {Math.round((data.class_probabilities[key] ?? 0) * 100)}%
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="reveal-item" style={stagger(4)}>
        <ExpectedRange data={data} currency={currency} />
      </div>

      <div className="reveal-item" style={stagger(5)}>
        <h3 className="font-semibold">Why this forecast</h3>
        <ul className="mt-2 divide-y divide-border">
          {data.top_factors.map((f) => (
            <li key={f.feature} className="py-3 text-sm">
              {f.description}
            </li>
          ))}
        </ul>
      </div>

      <p className="reveal-item text-sm text-muted-foreground" style={stagger(6)}>
        {data.notes}
        {data.risk_score != null &&
          ` Forecast risk is ${Math.round(data.risk_score)} out of 100, counting the model's own uncertainty.`}
      </p>
    </Reveal>
  );
}

// The expected low and high as a band, with the last close marked against it.
function ExpectedRange({ data, currency }: { data: Prediction; currency: string }) {
  const { expected_low: low, expected_high: high, last_close: last } = data;
  if (low == null || high == null || last == null) return null;

  const from = Math.min(low, last);
  const to = Math.max(high, last);
  const room = (to - from) * 0.15 || 1;
  const at = (price: number) => ((price - from + room) / (to - from + room * 2)) * 100;

  return (
    <div>
      <h3 className="font-semibold">Expected price range</h3>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">
        {fmtCurrency(low, currency)} to {fmtCurrency(high, currency)}
      </p>
      <div className="relative mt-5 h-3 rounded-full bg-muted" aria-hidden>
        <span
          className="grow-bar absolute inset-y-0 rounded-full bg-accent/60"
          style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }}
        />
        <span
          className="track-marker absolute -inset-y-1.5 -ml-0.5 w-1 rounded-full bg-foreground ring-2 ring-background"
          style={{ left: `${at(last)}%` }}
        />
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <span className="h-3 w-1 rounded-full bg-foreground" aria-hidden />
        Last close {fmtCurrency(last, currency)}
      </p>
    </div>
  );
}
