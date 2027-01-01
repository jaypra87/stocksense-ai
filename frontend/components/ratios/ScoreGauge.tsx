import { VerdictBadge } from "@/components/ratios/VerdictBadge";
import { CountUp } from "@/components/shared/CountUp";
import { cn } from "@/lib/utils";
import type { Verdict } from "@/types/ratios";

export const VERDICT_TEXT: Record<Verdict, string> = {
  bullish: "text-bullish",
  neutral: "text-muted-foreground",
  bearish: "text-bearish",
};

const ARC = "M 12 100 A 88 88 0 0 1 188 100";

// Half-circle score dial. Must sit inside a Reveal, which starts the arc.
export function ScoreGauge({ score, verdict }: { score: number; verdict: Verdict }) {
  return (
    <div className="relative mx-auto w-full max-w-[17rem]">
      <svg viewBox="0 0 200 110" className="w-full" fill="none" strokeWidth={13} aria-hidden>
        <path d={ARC} className="stroke-muted" strokeLinecap="round" />
        <path
          d={ARC}
          pathLength={100}
          strokeDasharray={`${score} 100`}
          strokeLinecap="round"
          stroke="currentColor"
          className={cn("gauge-arc", VERDICT_TEXT[verdict])}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-6xl font-bold tabular-nums leading-none tracking-tight">
          <CountUp value={Math.round(score)} />
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">out of 100</p>
      </div>
      <p className="absolute inset-x-0 top-full mt-3 text-center">
        <VerdictBadge verdict={verdict} />
      </p>
    </div>
  );
}
