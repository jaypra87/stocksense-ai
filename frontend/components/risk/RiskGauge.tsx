import { CountUp } from "@/components/shared/CountUp";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/types/risk";

const LEVELS: Record<RiskLevel, { label: string; color: string }> = {
  low: { label: "Low", color: "text-bullish" },
  medium: { label: "Medium", color: "text-warning" },
  high: { label: "High", color: "text-warning" },
  very_high: { label: "Very high", color: "text-bearish" },
};

const ARC = "M 12 100 A 88 88 0 0 1 188 100";

// Half-circle dial, filling with risk. Must sit inside a Reveal.
export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const { label, color } = LEVELS[level];
  const shown = Math.round(Math.min(100, Math.max(0, score)));

  return (
    <div
      role="meter"
      aria-label="Composite risk score"
      aria-valuenow={shown}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${shown} out of 100, ${label} risk`}
      className="mx-auto w-full max-w-[17rem] text-center"
    >
      <div className="relative">
        <svg viewBox="0 0 200 110" className="w-full" fill="none" strokeWidth={13} aria-hidden>
          <path d={ARC} className="stroke-muted" strokeLinecap="round" />
          <path
            d={ARC}
            pathLength={100}
            strokeDasharray={`${shown} 100`}
            strokeLinecap="round"
            stroke="currentColor"
            className={cn("gauge-arc", color)}
          />
        </svg>
        <p className="absolute inset-x-0 bottom-0 text-6xl font-bold tabular-nums leading-none tracking-tight">
          <CountUp value={shown} />
        </p>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        out of 100, <span className={cn("font-semibold", color)}>{label.toLowerCase()} risk</span>
      </p>
    </div>
  );
}
