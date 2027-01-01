"use client";

import { useQuery } from "@tanstack/react-query";

import { BackToDashboard } from "@/components/shared/BackToDashboard";
import { CountUp } from "@/components/shared/CountUp";
import { MaskLine } from "@/components/shared/MaskLine";
import { Reveal } from "@/components/shared/Reveal";
import { SectionNav } from "@/components/shared/SectionNav";
import { SplitSection } from "@/components/shared/SplitSection";
import { Words } from "@/components/shared/Words";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getModels } from "@/lib/api/models";
import { cn } from "@/lib/utils";
import type { ModelsInfo, ModelVersionInfo } from "@/types/models";

const SECTIONS = [
  { id: "method", label: "Method" },
  { id: "models", label: "Models" },
  { id: "data", label: "Data" },
  { id: "features", label: "Features" },
  { id: "stock-man", label: "Stock-man" },
  { id: "limits", label: "Limits" },
];

const STOCKMAN_RULES = [
  "Every number in an answer comes from a tool call over the data and models on this page. The tool chips under an answer open to the raw result.",
  "A server-side check matches the figures in an answer back to those tool results, retries once, and flags anything it cannot trace.",
  "Stock-man cannot place a trade. A trade idea is a draft you review in the same ticket you would use yourself, with practice money.",
  "Answers come from these models and are probabilistic. Nothing Stock-man says is financial advice.",
];

export default function TransparencyPage() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["models"], queryFn: getModels });

  return (
    <div>
      <div className="space-y-8 pb-12">
        <BackToDashboard />
        <Reveal group>
          <h1 className="text-lg font-medium text-muted-foreground">
            <Words text="Model transparency" />
          </h1>
          <p className="mt-1 text-4xl font-bold tracking-tight sm:text-6xl">
            <MaskLine i={2}>How the forecasts work</MaskLine>
          </p>
          <p
            className="reveal-item mt-3 max-w-xl text-muted-foreground"
            style={{ "--i": 5 } as React.CSSProperties}
          >
            What StockSense learns from, how each model is tested, and where it falls short.
          </p>
        </Reveal>
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : data ? (
        <Report data={data} />
      ) : (
        <div role="alert" className="border-t border-border py-10">
          <p className="text-lg font-semibold">Couldn&apos;t load the model details</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The server may be waking up. Give it a moment.
          </p>
          <Button className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

function Report({ data }: { data: ModelsInfo }) {
  const active = data.models
    .filter((m) => m.is_active)
    .sort((a, b) => parseInt(a.horizon) - parseInt(b.horizon));
  const archived = data.models.filter((m) => !m.is_active);

  return (
    <div>
      <SectionNav label="On this page" sections={SECTIONS} />

      <SplitSection id="method" large title="Method" note="From price history to a forecast.">
        <p className="text-lg leading-relaxed">{data.methodology}</p>
      </SplitSection>

      <SplitSection
        id="models"
        large
        title="Models"
        note="How often each model called the direction right on data it had not seen, against always guessing the most common outcome."
      >
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">No models trained yet.</p>
        ) : (
          <ul className="space-y-10">
            {active.map((m) => (
              <ActiveModel key={`${m.model_version}-${m.horizon}`} model={m} />
            ))}
          </ul>
        )}
        {archived.length > 0 && (
          <details className="faq-item mt-10 border-t border-border pt-4 text-sm">
            <summary className="cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground">
              {archived.length} earlier {archived.length === 1 ? "version" : "versions"}
            </summary>
            <ArchivedModels models={archived} />
          </details>
        )}
      </SplitSection>

      <SplitSection id="data" large title="Data" note="Where every number starts.">
        <Lines items={data.data_sources} />
      </SplitSection>

      <SplitSection
        id="features"
        large
        title="Features"
        note={`The ${data.features.length} signals a model reads before it makes a forecast.`}
      >
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {data.features.map((f) => (
            <div key={f.name} className="border-t border-border py-3">
              <dt className="font-mono text-xs text-accent">{f.name}</dt>
              <dd className="mt-1 text-sm">{f.description}</dd>
            </div>
          ))}
        </dl>
      </SplitSection>

      <SplitSection
        id="stock-man"
        large
        title="Stock-man"
        note="What keeps the assistant to the facts."
      >
        <Lines items={STOCKMAN_RULES} />
      </SplitSection>

      <SplitSection id="limits" large title="Limits" note="What to keep in mind.">
        <Lines items={data.limitations} />
        <p className="mt-6 font-semibold">{data.disclaimer}</p>
      </SplitSection>
    </div>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item, i) => (
        <li key={item} className="py-4 first:pt-0">
          <Reveal delay={Math.min(i, 6) * 60}>{item}</Reveal>
        </li>
      ))}
    </ul>
  );
}

const HORIZON_NAMES: Record<string, string> = {
  "1d": "Next day",
  "7d": "Next 7 days",
  "30d": "Next 30 days",
};

const percent = (share: number | undefined) => (share == null ? null : share * 100);

function ActiveModel({ model }: { model: ModelVersionInfo }) {
  const accuracy = percent(model.metrics.classifier?.accuracy);
  const baseline = percent(model.metrics.classifier?.baseline_accuracy);

  return (
    <li>
      <Reveal className="grid items-center gap-x-10 gap-y-4 sm:grid-cols-[11rem_1fr]">
        <div>
          <h3 className="text-sm text-muted-foreground">
            {HORIZON_NAMES[model.horizon] ?? model.horizon}
          </h3>
          <p className="text-5xl font-bold tabular-nums tracking-tight">
            {accuracy == null ? "n/a" : <CountUp value={accuracy} digits={1} />}
            {accuracy != null && <span className="text-2xl">%</span>}
          </p>
        </div>
        <dl className="space-y-3">
          <Bar label="Model" value={accuracy} bar="bg-accent" />
          <Bar label="Baseline" value={baseline} bar="bg-muted-foreground/50" />
        </dl>
      </Reveal>
    </li>
  );
}

function Bar({ label, value, bar }: { label: string; value: number | null; bar: string }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="order-last text-right font-semibold tabular-nums">
        {value == null ? "n/a" : `${value.toFixed(1)}%`}
      </dd>
      <div className="h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn("grow-bar h-full rounded-full", bar)}
          style={{ width: `${value ?? 0}%` }}
        />
      </div>
    </div>
  );
}

function ArchivedModels({ models }: { models: ModelVersionInfo[] }) {
  const show = (share: number | undefined) => {
    const value = percent(share);
    return value == null ? "n/a" : `${value.toFixed(1)}%`;
  };
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full">
        <caption className="sr-only">Earlier model versions with accuracy and baseline</caption>
        <thead className="text-left text-muted-foreground">
          <tr>
            {["Version", "Horizon", "Accuracy", "Baseline"].map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {models.map((m) => (
            <tr key={`${m.model_version}-${m.horizon}`} className="border-t border-border">
              <td className="py-2.5 pr-4 font-mono text-xs">{m.model_version}</td>
              <td className="py-2.5 pr-4">{m.horizon}</td>
              <td className="py-2.5 pr-4">{show(m.metrics.classifier?.accuracy)}</td>
              <td className="py-2.5 pr-4 text-muted-foreground">
                {show(m.metrics.classifier?.baseline_accuracy)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
