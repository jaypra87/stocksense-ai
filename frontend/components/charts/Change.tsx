import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { fmtPercent, fmtSignedCurrency, isUp } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Text colour for a gain or loss; exactly zero stays plain. */
export function pnlColor(value: number): string {
  if (value === 0) return "text-muted-foreground";
  return isUp(value) ? "text-bullish" : "text-bearish";
}

// "+$12.30 (+0.45%) past month": a gain or loss with what it is measured over.
export function Change({
  amount,
  percent,
  currency,
  period,
  className,
}: {
  amount: number;
  percent: number;
  currency?: string;
  period: string;
  className?: string;
}) {
  const Arrow = isUp(amount) ? ArrowUpRight : ArrowDownRight;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums", className)}>
      <span className={cn("flex items-center gap-1 font-semibold", pnlColor(amount))}>
        {amount !== 0 && <Arrow className="h-4 w-4" aria-hidden />}
        {fmtSignedCurrency(amount, currency)} ({fmtPercent(percent)})
      </span>
      <span className="text-muted-foreground">{period}</span>
    </p>
  );
}
