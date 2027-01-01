"use client";

import { PeerTrack } from "@/components/ratios/PeerTrack";
import { ScoreGauge, VERDICT_TEXT } from "@/components/ratios/ScoreGauge";
import { SectionNav } from "@/components/shared/SectionNav";
import { VerdictBadge } from "@/components/ratios/VerdictBadge";
import { VerdictBar } from "@/components/ratios/VerdictBar";
import { CountUp } from "@/components/shared/CountUp";
import { Reveal } from "@/components/shared/Reveal";
import { Words } from "@/components/shared/Words";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useRatios } from "@/lib/hooks/useStocks";
import { cn } from "@/lib/utils";
import type { Ratio, RatioGroup, Ratios, Verdict } from "@/types/ratios";

const QUESTIONS: Record<string, string> = {
  valuation: "How much you pay for what the company earns, owns and sells.",
  profitability: "How much of each sale, and of the money invested, turns into profit.",
  growth: "How fast sales and profit are rising compared with a year ago.",
  health: "Whether the company can comfortably pay its bills and its debts.",
  dividends:
    "What shareholders are paid, and whether profits cover it. Not part of the overall score.",
};

const HEADLINE: Record<Verdict, string> = {
  bullish: "looks stronger than most",
  neutral: "sits in the middle of its",
  bearish: "looks weaker than most",
};

const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

// The ratio analysis page: an overall score, then one section per category
// with every ratio placed on a track against its sector peers.
export function RatioReport({ ticker }: { ticker: string }) {
  const { data, isLoading, isError } = useRatios(ticker);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (isError || !data || !data.available) {
    return (
      <Card className="swap-in text-sm text-muted-foreground">
        {data?.message ?? "Couldn't load the company's financials right now."}
      </Card>
    );
  }
  return <Report key={data.ticker} data={data} />;
}

function Report({ data }: { data: Ratios }) {
  const groups = data.groups
    .map((g) => ({ ...g, ratios: g.ratios.filter((r) => r.verdict) }))
    .filter((g) => g.ratios.length > 0);
  const missing = data.groups.flatMap((g) => g.ratios.filter((r) => !r.verdict));

  return (
    <div>
      <Summary data={data} />
      <SectionNav
        label="Ratio categories"
        sections={groups.map((g) => ({ id: g.key, label: g.label }))}
      />

      {groups.map((group) => (
        <GroupSection key={group.key} group={group} />
      ))}

      <Reveal className="space-y-6 border-t border-border pt-8">
        {missing.length > 0 && (
          <details className="faq-item text-sm">
            <summary className="cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground">
              {missing.length} {missing.length === 1 ? "ratio" : "ratios"} not rated
            </summary>
            <ul className="mt-3 space-y-2">
              {missing.map((r) => (
                <li key={r.key}>
                  <span className="font-medium">{r.label}:</span>{" "}
                  <span className="text-muted-foreground">{r.reason}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
          Peers: {data.peer_count} largest US-listed companies, {data.peer_group}, as of{" "}
          {fmtDay(data.peers_as_of)}. Statements to {fmtDay(data.statements_as_of)}. The overall
          score averages valuation, profitability, growth and financial health equally. {data.note}
        </p>
      </Reveal>
    </div>
  );
}

function Summary({ data }: { data: Ratios }) {
  const peers = data.peer_group === "All sectors" ? "large-company" : data.peer_group;
  const headline = data.overall
    ? `${data.ticker} ${HEADLINE[data.overall]} ${peers} peers`
    : `Too few ratios to score ${data.ticker} overall`;
  const words = headline.split(" ").length;

  // Dividends stay out of this, as they do out of the overall score.
  const ranked = data.groups
    .filter((g) => g.score !== null && g.key !== "dividends")
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];

  return (
    <Reveal
      group
      className="grid items-center gap-x-14 gap-y-16 pb-14 pt-6 md:grid-cols-[17rem_1fr] md:pb-20 md:pt-10"
    >
      {data.overall && data.score !== null && (
        <div className="reveal-item pb-8">
          <ScoreGauge score={data.score} verdict={data.overall} />
        </div>
      )}
      <div className={cn("space-y-6", !data.overall && "md:col-span-2")}>
        <h2 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          <Words text={headline} />
        </h2>
        {best && worst && best.score !== worst.score && (
          <p className="reveal-item text-lg text-muted-foreground" style={stagger(words)}>
            Strongest on {best.label.toLowerCase()}, weakest on {worst.label.toLowerCase()}.
          </p>
        )}
        <div className="reveal-item" style={stagger(words + 2)}>
          <VerdictBar counts={data.counts} />
        </div>
      </div>
    </Reveal>
  );
}

function GroupSection({ group }: { group: RatioGroup }) {
  return (
    <section
      id={group.key}
      aria-label={group.label}
      tabIndex={-1}
      className="grid scroll-mt-[112px] gap-x-14 gap-y-4 py-14 outline-none md:py-20 lg:grid-cols-[17rem_1fr]"
    >
      <Reveal group className="lg:sticky lg:top-36 lg:self-start">
        <h2 className="text-3xl font-bold tracking-tight">
          <Words text={group.label} />
        </h2>
        <p className="reveal-item mt-3 text-sm text-muted-foreground" style={stagger(2)}>
          {QUESTIONS[group.key]}
        </p>
        {group.score !== null && group.verdict && (
          <p className="reveal-item mt-5 flex items-center gap-3" style={stagger(4)}>
            <span className={cn("text-5xl font-bold tabular-nums", VERDICT_TEXT[group.verdict])}>
              <CountUp value={Math.round(group.score)} />
            </span>
            <VerdictBadge verdict={group.verdict} />
          </p>
        )}
      </Reveal>
      <ul className="divide-y divide-border">
        {group.ratios.map((r) => (
          <RatioRow key={r.key} ratio={r} />
        ))}
      </ul>
    </section>
  );
}

function RatioRow({ ratio }: { ratio: Ratio }) {
  const { value, verdict, percentile } = ratio;
  const digits = ratio.unit === "percent" ? 1 : 2;
  const suffix = ratio.unit === "percent" ? "%" : "×";

  return (
    <Reveal as="li" group className="py-7 first:pt-0">
      <div className="reveal-item flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">
            {ratio.label}
            {verdict && <VerdictBadge verdict={verdict} />}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{ratio.description}</p>
        </div>
        <div className="shrink-0 text-right tabular-nums">
          <p className="text-3xl font-bold tracking-tight">
            {value === null ? (
              "n/a"
            ) : (
              <>
                <CountUp value={value} digits={digits} />
                {suffix}
              </>
            )}
          </p>
          {ratio.peer_median !== null && (
            <p className="mt-1 text-xs text-muted-foreground">
              typical {ratio.peer_median.toFixed(digits)}
              {suffix}
            </p>
          )}
        </div>
      </div>
      {/* Without a value there is no rank to place, only the reason. */}
      {value !== null && percentile !== null && verdict && (
        <div className="reveal-item mt-6" style={stagger(2)}>
          <PeerTrack percentile={percentile} verdict={verdict} />
        </div>
      )}
      <p className="reveal-item mt-4 text-sm" style={stagger(3)}>
        {ratio.reason}
      </p>
    </Reveal>
  );
}

// Dates arrive as plain days; pin them to UTC so no timezone shifts them.
function fmtDay(day: string | null): string {
  if (!day) return "n/a";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
