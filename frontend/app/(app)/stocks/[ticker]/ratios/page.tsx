"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { RatioReport } from "@/components/ratios/RatioReport";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { Words } from "@/components/shared/Words";
import { useStock } from "@/lib/hooks/useStocks";

export default function RatiosPage() {
  const params = useParams<{ ticker: string }>();
  const ticker = decodeURIComponent(params.ticker).toUpperCase();
  const stock = useStock(ticker);

  return (
    <div className="space-y-6">
      <Link
        href={`/stocks/${encodeURIComponent(ticker)}`}
        className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to {ticker}
      </Link>
      <Reveal group className="flex items-center gap-3">
        <span className="reveal-item">
          <TickerLogo ticker={ticker} size="lg" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            <Words text={`${ticker} ratio analysis`} start={1} />
          </h1>
          {stock.data?.company_name && (
            <p className="swap-in text-sm text-muted-foreground">{stock.data.company_name}</p>
          )}
        </div>
      </Reveal>
      <RatioReport ticker={ticker} />
    </div>
  );
}
