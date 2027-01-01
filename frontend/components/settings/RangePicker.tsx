"use client";

import { Sparkline } from "@/components/charts/Sparkline";
import { Change } from "@/components/charts/Change";
import { Reveal } from "@/components/shared/Reveal";
import { TickerLogo } from "@/components/shared/TickerLogo";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { isUp } from "@/lib/format";
import { useDefaultRange } from "@/lib/hooks/useDefaultRange";
import { useHistory, useQuote } from "@/lib/hooks/useStocks";
import { baselineOf, moveFrom, thin } from "@/lib/trend";
import { RANGES, RANGE_LABELS, type Range } from "@/types/stock";

const OPTIONS = ["auto", ...RANGES] as const;
const SAMPLE = { ticker: "AAPL", name: "Apple" };
const SAMPLE_POINTS = 120;

export function RangePicker() {
  const [range, setRange] = useDefaultRange();

  return (
    <div className="space-y-5">
      <div className="flex">
        <SegmentedControl
          options={OPTIONS}
          value={range ?? "auto"}
          onChange={(r) => setRange(r === "auto" ? null : r)}
          label="Default chart range"
        />
      </div>
      {range ? (
        <Preview range={range} />
      ) : (
        <p className="blur-in text-sm text-muted-foreground">
          Each page picks its own: a month on the dashboard, a year on a stock&apos;s page.
        </p>
      )}
    </div>
  );
}

// What a chart will open on, with a real stock.
function Preview({ range }: { range: Range }) {
  const quote = useQuote(SAMPLE.ticker).data;
  const history = useHistory(SAMPLE.ticker, range);
  const candles = history.data?.candles;
  const move = moveFrom(baselineOf(candles, quote, range), quote?.price ?? candles?.at(-1)?.close);

  return (
    <div>
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <TickerLogo ticker={SAMPLE.ticker} size="sm" /> {SAMPLE.name}
        </span>
        {candles && move ? (
          <Change
            key={range}
            className="blur-in"
            amount={move.amount}
            percent={move.percent}
            currency={quote?.currency ?? "USD"}
            period={RANGE_LABELS[range]}
          />
        ) : (
          <span className="text-sm text-muted-foreground">{RANGE_LABELS[range]}</span>
        )}
      </div>
      <div className="mt-3 h-28">
        {candles ? (
          <Reveal key={range} group className="h-full">
            <Sparkline
              values={thin(
                candles.map((c) => c.close),
                SAMPLE_POINTS,
              )}
              up={move ? isUp(move.amount) : undefined}
              className="h-full w-full"
            />
          </Reveal>
        ) : history.isLoading ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <p className="text-sm text-muted-foreground">
            No preview for this range right now. Your choice is saved.
          </p>
        )}
      </div>
    </div>
  );
}
