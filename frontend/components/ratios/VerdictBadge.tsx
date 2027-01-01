import { Badge, type BadgeTone } from "@/components/ui/Badge";
import type { Verdict } from "@/types/ratios";

const META: Record<Verdict, { tone: BadgeTone; label: string }> = {
  bullish: { tone: "bull", label: "Bullish" },
  neutral: { tone: "neutral", label: "Neutral" },
  bearish: { tone: "bear", label: "Bearish" },
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <Badge tone={META[verdict].tone}>{META[verdict].label}</Badge>;
}
