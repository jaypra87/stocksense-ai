"use client";

import { Bell, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { TrendChart } from "@/components/charts/TrendChart";
import { SearchBar } from "@/components/shared/SearchBar";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { AmountInput } from "@/components/ui/AmountInput";
import { Button } from "@/components/ui/Button";
import { IconSwap } from "@/components/ui/IconSwap";
import { RubberSlider } from "@/components/ui/RubberSlider";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ALERT_PHRASES, fmtThreshold, isMet, isPriceAlert } from "@/lib/alerts";
import { fmtCurrency, fmtNumber } from "@/lib/format";
import { useAlertMutations } from "@/lib/hooks/useAlerts";
import { useHistory, useQuote, useRisk } from "@/lib/hooks/useStocks";
import { useWatchlist } from "@/lib/hooks/useWatchlist";
import { pulse } from "@/lib/motion";
import { POPULAR } from "@/lib/popular";
import { cn } from "@/lib/utils";
import type { AlertType } from "@/types/alert";

const TYPES = ["price_above", "price_below", "pct_change_above", "risk_above"] as const;
const TYPE_LABELS = {
  price_above: "Above",
  price_below: "Below",
  pct_change_above: "Daily move",
  risk_above: "Risk",
} as const;

const SUGGESTIONS = 5;
const CHART_HEIGHT = 260;
const CREATED_MS = 1800;
// Price alerts slide by distance from today's price.
const MAX_DISTANCE = 30;
const SUGGESTED_DISTANCE = 5;

const levelText = (price: number) => price.toFixed(price >= 500 ? 0 : 2);

// A rule written as a sentence, beside a picture of what it means: for prices,
// the alert's level drawn across the last month and moving with the slider.
export function AlertBuilder() {
  const watchlist = useWatchlist();
  const { create } = useAlertMutations();
  const { toast } = useToast();
  const button = useRef<HTMLButtonElement>(null);

  const [picked, setPicked] = useState<string | null>(null);
  const [type, setType] = useState<AlertType>("price_above");
  // null until the user sets a level; a sensible one is suggested meanwhile.
  const [typed, setTyped] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (!created) return;
    const timer = window.setTimeout(() => setCreated(false), CREATED_MS);
    return () => window.clearTimeout(timer);
  }, [created]);

  const saved = (watchlist.data ?? []).map((w) => w.ticker);
  const choices = [...new Set([...saved, ...POPULAR.map((p) => p.symbol)])].slice(0, SUGGESTIONS);
  const ticker = picked ?? (watchlist.isLoading ? "" : choices[0]);
  const shownChoices = ticker && !choices.includes(ticker) ? [ticker, ...choices] : choices;

  const quote = useQuote(ticker);
  const risk = useRisk(type === "risk_above" ? ticker : "");
  const price = quote.data?.price;
  const ccy = quote.data?.currency ?? "USD";

  const now =
    type === "risk_above"
      ? risk.data?.risk_score
      : type === "pct_change_above"
        ? quote.data?.change_percent != null
          ? Math.abs(quote.data.change_percent)
          : undefined
        : price;

  const direction = type === "price_below" ? -1 : 1;
  const atDistance = (percent: number) =>
    price ? levelText(price * (1 + (direction * percent) / 100)) : "";
  const suggested = isPriceAlert(type)
    ? atDistance(SUGGESTED_DISTANCE)
    : type === "risk_above"
      ? "70"
      : "5";
  const raw = typed ?? suggested;
  const threshold = Number(raw);
  const valid = raw !== "" && Number.isFinite(threshold) && threshold > 0;
  const met = valid && now != null && isMet(type, now, threshold);

  const distance = price && valid ? ((threshold - price) / price) * 100 * direction : 0;
  const slider = isPriceAlert(type)
    ? {
        value: distance,
        min: 0,
        max: MAX_DISTANCE,
        step: 0.5,
        onChange: (v: number) => setTyped(atDistance(v)),
      }
    : type === "risk_above"
      ? { value: threshold, min: 1, max: 99, step: 1, onChange: (v: number) => setTyped(String(v)) }
      : {
          value: threshold,
          min: 0.5,
          max: 15,
          step: 0.5,
          onChange: (v: number) => setTyped(String(v)),
        };

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!ticker || !valid) return;
    create.mutate(
      { ticker, alertType: type, threshold },
      {
        onSuccess: () => {
          setCreated(true);
          pulse(button.current);
          toast(`Alert set for ${ticker}`);
        },
        onError: () => toast("Couldn't create the alert. Check the ticker and try again.", "error"),
      },
    );
  }

  const note = !valid
    ? "Enter a level above zero."
    : met
      ? "That's already true, so it would fire on the next check."
      : isPriceAlert(type) && price
        ? `${fmtNumber(distance, 1)}% ${direction > 0 ? "above" : "below"} the price now, ${fmtCurrency(price, ccy)}`
        : now != null
          ? type === "risk_above"
            ? `The score is ${Math.round(now)} of 100 right now`
            : `Up or down. Today it has moved ${fmtNumber(now, 2)}%`
          : " ";

  return (
    <section aria-label="New alert" className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
      <form onSubmit={onCreate}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stock">
          {shownChoices.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === ticker}
              onClick={() => {
                setPicked(t);
                if (isPriceAlert(type)) setTyped(null);
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-sm font-semibold transition-[background-color,border-color,color] duration-300",
                t === ticker
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <TickerLogo ticker={t} size="sm" />
              {t}
            </button>
          ))}
        </div>
        <div className="relative z-10 mt-3">
          <SearchBar
            onPick={(t) => {
              setPicked(t);
              if (isPriceAlert(type)) setTyped(null);
            }}
            label="Choose another stock"
            placeholder="Or search for another stock"
          />
        </div>

        <div className="mt-6 flex">
          <SegmentedControl
            options={TYPES}
            value={type}
            onChange={(t) => {
              setType(t);
              setTyped(null);
            }}
            label="Condition"
            labels={TYPE_LABELS}
          />
        </div>

        <p className="mt-6 text-2xl font-bold leading-snug tracking-tight sm:text-3xl">
          Tell me when {ticker || "…"}{" "}
          <span key={type} className="blur-in inline-block">
            {ALERT_PHRASES[type]}
          </span>{" "}
          <label className="inline-flex items-baseline whitespace-nowrap border-b-2 border-accent/40 text-accent transition-colors focus-within:border-accent">
            <span className="sr-only">Level</span>
            {isPriceAlert(type) && <span aria-hidden>{ccy === "USD" ? "$" : `${ccy} `}</span>}
            <AmountInput value={raw} onValue={setTyped} />
            {type === "pct_change_above" && <span aria-hidden>%</span>}
          </label>
        </p>

        <div className="mt-4">
          <RubberSlider
            {...slider}
            disabled={isPriceAlert(type) && !price}
            label="Level"
            valueText={valid ? fmtThreshold(type, threshold, ccy) : undefined}
          />
          <p
            className={cn(
              "mt-1 min-h-5 text-sm tabular-nums",
              met || !valid ? "text-warning" : "text-muted-foreground",
            )}
          >
            {note}
          </p>
        </div>

        <Button
          ref={button}
          type="submit"
          className="mt-5 h-11 rounded-xl px-5"
          disabled={!ticker || !valid}
          loading={create.isPending}
        >
          {!create.isPending && (
            <IconSwap
              active={created}
              off={<Bell className="h-4 w-4" />}
              on={<Check className="h-4 w-4" />}
            />
          )}
          {created ? "Alert set" : "Set alert"}
        </Button>
      </form>

      <div className="min-w-0 self-center">
        {isPriceAlert(type) ? (
          <PricePicture
            key={ticker}
            ticker={ticker}
            target={
              valid ? { value: threshold, label: fmtThreshold(type, threshold, ccy) } : undefined
            }
          />
        ) : (
          <Scale
            key={type}
            now={now}
            threshold={valid ? threshold : 0}
            max={type === "risk_above" ? 100 : Math.max(15, threshold, now ?? 0)}
            unit={type === "pct_change_above" ? "%" : ""}
          />
        )}
      </div>
    </section>
  );
}

function PricePicture({
  ticker,
  target,
}: {
  ticker: string;
  target?: { value: number; label: string };
}) {
  const history = useHistory(ticker, "1m");
  const points = (history.data?.candles ?? []).map((c) => ({ at: c.timestamp, value: c.close }));

  if (!ticker || history.isLoading) {
    return <Skeleton className="w-full" style={{ height: CHART_HEIGHT }} />;
  }
  if (points.length < 2) {
    return (
      <p
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height: CHART_HEIGHT }}
      >
        No price history for {ticker} right now.
      </p>
    );
  }
  return (
    <figure>
      <TrendChart
        points={points}
        baseline={points[0].value}
        target={target}
        height={CHART_HEIGHT}
        label={`${ticker} over the past month, with the alert level`}
        onScrub={() => {}}
      />
      <figcaption className="mt-2 text-xs text-muted-foreground">
        {ticker}, past month. The blue line is your alert.
      </figcaption>
    </figure>
  );
}

// Where the figure is now, and the mark it has to pass.
function Scale({
  now,
  threshold,
  max,
  unit,
}: {
  now?: number;
  threshold: number;
  max: number;
  unit: string;
}) {
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="blur-in">
      <p className="text-sm text-muted-foreground">Right now</p>
      <p className="mt-1 text-5xl font-bold tabular-nums tracking-tight">
        {now == null ? "…" : `${fmtNumber(now, unit ? 2 : 0)}${unit}`}
      </p>
      <div className="relative mt-10 h-4 rounded-full bg-muted" aria-hidden>
        <div
          className="h-full rounded-full bg-foreground/70 transition-[width] duration-700"
          style={{ width: at(now ?? 0) }}
        />
        <span
          className="absolute -inset-y-2 w-1 -translate-x-1/2 rounded-full bg-accent transition-[left] duration-200"
          style={{ left: at(threshold) }}
        />
      </div>
      <p className="mt-4 flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>0{unit}</span>
        <span>The blue mark is your alert</span>
        <span>
          {fmtNumber(max, 0)}
          {unit}
        </span>
      </p>
    </div>
  );
}
