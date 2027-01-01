"use client";

import { AlertCircle, RotateCcw } from "lucide-react";

import { Reveal } from "@/components/shared/Reveal";
import { Markdown } from "@/components/stockman/Markdown";
import { StockmanMark } from "@/components/stockman/StockmanMark";
import { useToast } from "@/components/ui/Toast";
import { useDigest, useRefreshDigest } from "@/lib/hooks/useStockman";
import { cn } from "@/lib/utils";
import type { DigestSource } from "@/types/stockman";

const TOOL_LABELS: Record<string, string> = {
  get_portfolio: "Portfolio",
  get_risk: "Risk",
  get_sentiment: "Sentiment",
  get_forecast: "7d forecast",
};

// Stock-man's note for the day, written on the first visit and cached. When
// he is offline or out of budget the card stays off the dashboard rather
// than explaining itself; the chat dock already says so.
export function DigestCard() {
  const digest = useDigest();
  const refresh = useRefreshDigest();
  const { toast } = useToast();

  if (digest.isError) return null;
  if (digest.data && !digest.data.available) return null;

  const writing = digest.isLoading || refresh.isPending;
  const data = digest.data;
  const unmatched = data?.grounding?.unmatched ?? [];

  function onRefresh() {
    refresh.mutate(undefined, {
      onError: () => toast("Couldn't rewrite the digest right now", "error"),
    });
  }

  const paragraphs = (data?.body ?? "").split(/\n\s*\n/).filter((p) => p.trim());

  return (
    <section aria-labelledby="digest-heading" className="min-w-0 lg:col-span-7">
      <div className="flex items-center justify-between gap-3">
        <h2 id="digest-heading" className="flex items-center gap-2.5 text-lg font-semibold">
          <StockmanMark /> Today&apos;s digest
          {data?.for_date && (
            <span className="text-sm font-normal text-muted-foreground">
              {new Date(`${data.for_date}T12:00:00`).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
          )}
        </h2>
        {data && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={writing}
            aria-label="Rewrite today's digest"
            title="Rewrite with the latest numbers"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <RotateCcw className={cn("h-4 w-4", writing && "animate-spin")} aria-hidden />
          </button>
        )}
      </div>

      {writing ? (
        <div className="mt-5 space-y-2.5" aria-live="polite">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1" aria-hidden>
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
            </span>
            Stock-man is writing today&apos;s digest…
          </p>
          <div className="h-3 w-11/12 animate-pulse rounded bg-muted" />
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        </div>
      ) : data && paragraphs.length > 0 ? (
        <Reveal group key={data.generated_at} className="mt-5 space-y-4">
          {/* The opening paragraph leads in larger type, the rest follows. */}
          {paragraphs.map((text, i) => (
            <div
              key={i}
              className={cn(
                "reveal-item",
                i === 0 ? "sm:text-lg" : "text-sm text-muted-foreground",
              )}
              style={{ "--i": i * 2 } as React.CSSProperties}
            >
              <Markdown text={text} />
            </div>
          ))}
          {unmatched.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-warning">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {unmatched.length === 1 ? "One figure" : `${unmatched.length} figures`} here
              couldn&apos;t be traced to a tool result: {unmatched.join(", ")}.
            </p>
          )}
          {data.sources.length > 0 && (
            <details className="faq-item text-xs text-muted-foreground">
              <summary className="cursor-pointer font-medium transition-colors hover:text-foreground">
                Based on {data.sources.length} {data.sources.length === 1 ? "source" : "sources"}
              </summary>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {data.sources.map((s) => (
                  <li key={sourceKey(s)}>
                    {TOOL_LABELS[s.tool] ?? s.tool}
                    {s.ticker ? ` ${s.ticker}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="text-xs text-muted-foreground">{data.disclaimer}</p>
        </Reveal>
      ) : null}
    </section>
  );
}

function sourceKey(s: DigestSource): string {
  return `${s.tool}:${s.ticker ?? ""}`;
}
