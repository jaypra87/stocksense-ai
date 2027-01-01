"use client";

import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useState } from "react";

import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SplitSection } from "@/components/shared/SplitSection";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSentiment } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import type { Sentiment, SentimentItem, SentimentLabel } from "@/types/sentiment";

const OVERALL: Record<SentimentLabel, { color: string; text: string }> = {
  positive: { color: "text-bullish", text: "Positive" },
  negative: { color: "text-bearish", text: "Negative" },
  neutral: { color: "text-foreground", text: "Neutral" },
  mixed: { color: "text-warning", text: "Mixed" },
};
const TONES = [
  { key: "positive", bar: "bg-bullish" },
  { key: "neutral", bar: "bg-muted-foreground/50" },
  { key: "negative", bar: "bg-bearish" },
] as const;
const barOf = (label: string) => TONES.find((t) => t.key === label)?.bar;

const FIRST = 5;

export function SentimentPanel({ ticker }: { ticker: string }) {
  const { data, isLoading } = useSentiment(ticker);

  return (
    <SplitSection
      id="news"
      large
      title="News"
      note="What recent headlines say, each one read as good, bad or neither."
    >
      {isLoading ? (
        <div className="space-y-8">
          <Skeleton className="h-16 w-56" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Couldn&apos;t load news sentiment.</p>
      ) : data.headline_count === 0 ? (
        <p className="text-sm text-muted-foreground">No recent headlines found.</p>
      ) : (
        <Coverage key={ticker} data={data} />
      )}
    </SplitSection>
  );
}

function Coverage({ data }: { data: Sentiment }) {
  const [all, setAll] = useState(false);
  const overall = OVERALL[data.overall_label];
  const rest = data.items.slice(FIRST);

  return (
    <Reveal group className="space-y-8">
      <div>
        <p className={cn("text-5xl font-bold tracking-tight sm:text-6xl", overall.color)}>
          <MaskLine>{overall.text}</MaskLine>
        </p>
        <p
          className="reveal-item mt-2 text-muted-foreground"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          across {data.headline_count} recent headlines, scoring{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {data.overall_score >= 0 ? "+" : ""}
            {data.overall_score.toFixed(2)}
          </span>{" "}
          from -1 to +1
        </p>
      </div>

      <div className="reveal-item" style={{ "--i": 3 } as React.CSSProperties}>
        <div className="grow-bar flex h-3 gap-1 overflow-hidden rounded-full" aria-hidden>
          {TONES.map(
            ({ key, bar }) =>
              data.counts[key] > 0 && (
                <span key={key} className={bar} style={{ flexGrow: data.counts[key] }} />
              ),
          )}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {TONES.map(({ key, bar }) => (
            <span key={key} className="flex items-center gap-2 text-muted-foreground">
              <span className={cn("h-2 w-2 rounded-full", bar)} aria-hidden />
              <span>
                <span className="font-semibold tabular-nums text-foreground">
                  {data.counts[key]}
                </span>{" "}
                {key}
              </span>
            </span>
          ))}
        </p>
      </div>

      <div className="reveal-item" style={{ "--i": 4 } as React.CSSProperties}>
        <ul className="divide-y divide-border">
          {data.items.slice(0, FIRST).map((item, i) => (
            <Headline key={i} item={item} />
          ))}
        </ul>
        {all && (
          <ul className="mask-drop divide-y divide-border border-t border-border">
            {rest.map((item, i) => (
              <Headline key={i} item={item} />
            ))}
          </ul>
        )}
        {rest.length > 0 && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            aria-expanded={all}
            className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-accent"
          >
            {all ? "Show fewer" : `Show ${rest.length} more`}
            <ChevronDown
              className={cn("h-4 w-4 transition-transform duration-300", all && "rotate-180")}
              aria-hidden
            />
          </button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">{data.note}</p>
    </Reveal>
  );
}

function Headline({ item }: { item: SentimentItem }) {
  const body = (
    <>
      <span className={cn("mt-2 h-2 w-2 shrink-0 rounded-full", barOf(item.label))} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="sr-only">{item.label} sentiment: </span>
        <span className="font-medium transition-colors group-hover:text-accent">{item.title}</span>
        {item.publisher && (
          <span className="mt-0.5 block text-xs text-muted-foreground">{item.publisher}</span>
        )}
      </span>
    </>
  );
  return (
    <li>
      {item.url ? (
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer noopener"
          className="group flex items-start gap-4 py-4"
        >
          {body}
          <ArrowUpRight
            className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
            aria-hidden
          />
        </a>
      ) : (
        <div className="flex items-start gap-4 py-4">{body}</div>
      )}
    </li>
  );
}
