"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

import { BacktestPanel } from "@/components/backtest/BacktestPanel";
import { IndicatorsPanel } from "@/components/indicators/IndicatorsPanel";
import { PredictionPanel } from "@/components/prediction/PredictionPanel";
import { RiskPanel } from "@/components/risk/RiskPanel";
import { SentimentPanel } from "@/components/sentiment/SentimentPanel";
import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SectionNav } from "@/components/shared/SectionNav";
import { KeyStats } from "@/components/stock/KeyStats";
import { StockHero } from "@/components/stock/StockHero";
import { Button } from "@/components/ui/Button";
import { useDefaultRange } from "@/lib/hooks/useDefaultRange";
import { useHistory, useQuote } from "@/lib/hooks/useStocks";
import type { Range } from "@/types/stock";

const SECTIONS = [
  { id: "forecast", label: "Forecast" },
  { id: "risk", label: "Risk" },
  { id: "news", label: "News" },
  { id: "indicators", label: "Indicators" },
  { id: "backtest", label: "Backtest" },
];

export default function StockPage() {
  const params = useParams<{ ticker: string }>();
  const ticker = decodeURIComponent(params.ticker).toUpperCase();
  const [defaultRange] = useDefaultRange();
  const [pickedRange, setRange] = useState<Range | null>(null);
  const range = pickedRange ?? defaultRange ?? "1y";

  const quote = useQuote(ticker);
  const history = useHistory(ticker, range);
  const currency = quote.data?.currency ?? "USD";

  // Quote and history come from different upstream endpoints and fail
  // independently. Only when both are gone is there nothing to show; a lone
  // failure costs the live price or the chart, not the analysis below.
  if (quote.isError && history.isError) {
    return (
      <div className="space-y-8">
        <BackToDashboard />
        <Reveal group>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl" role="alert">
            <MaskLine>Couldn&apos;t load {ticker}</MaskLine>
          </h1>
          <p
            className="reveal-item mt-3 text-muted-foreground"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            The ticker may not exist, or the price feed isn&apos;t answering. Try again, or search
            for another stock above.
          </p>
          <Button
            className="reveal-item mt-6"
            onClick={() => {
              void quote.refetch();
              void history.refetch();
            }}
          >
            Try again
          </Button>
        </Reveal>
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-10 pb-12">
        <BackToDashboard />
        <StockHero key={ticker} ticker={ticker} range={range} onRange={setRange} />
        <KeyStats quote={quote.data} isLoading={quote.isLoading} />
      </div>
      <SectionNav label="Analysis" sections={SECTIONS} />
      <PredictionPanel ticker={ticker} currency={currency} />
      <RiskPanel ticker={ticker} />
      <SentimentPanel ticker={ticker} />
      <IndicatorsPanel ticker={ticker} range={range} currency={currency} />
      <BacktestPanel key={ticker} ticker={ticker} />
    </div>
  );
}
