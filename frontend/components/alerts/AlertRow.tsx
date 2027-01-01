"use client";

import { Pause, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { TickerLogo } from "@/components/shared/TickerLogo";
import { IconSwap } from "@/components/ui/IconSwap";
import { useToast } from "@/components/ui/Toast";
import { ALERT_PHRASES, fmtThreshold, isMet, isPriceAlert } from "@/lib/alerts";
import { fmtCurrency, fmtNumber } from "@/lib/format";
import { useAlertMutations } from "@/lib/hooks/useAlerts";
import { useQuote, useRisk } from "@/lib/hooks/useStocks";
import { pulse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Alert } from "@/types/alert";

const EXIT_MS = 300; // .row-exit
// A price this many percent away leaves the bar empty.
const FAR = 25;

export function AlertRow({ alert }: { alert: Alert }) {
  const { update, remove } = useAlertMutations();
  const { toast } = useToast();
  const [leaving, setLeaving] = useState(false);
  const { ticker, alert_type: type, threshold, active } = alert;

  const quote = useQuote(type === "risk_above" ? "" : ticker).data;
  const risk = useRisk(type === "risk_above" ? ticker : "").data;
  const ccy = quote?.currency ?? "USD";
  const now =
    type === "risk_above"
      ? risk?.risk_score
      : type === "pct_change_above"
        ? quote?.change_percent != null
          ? Math.abs(quote.change_percent)
          : undefined
        : quote?.price;

  const met = now != null && isMet(type, now, threshold);
  const away = now ? (Math.abs(threshold - now) / now) * 100 : null;
  const closeness =
    now == null
      ? 0
      : met
        ? 1
        : isPriceAlert(type)
          ? Math.max(0, 1 - (away ?? FAR) / FAR)
          : Math.min(1, now / (threshold || 1));

  function onToggle(button: HTMLElement) {
    update.mutate(
      { id: alert.id, changes: { active: !active } },
      {
        onSuccess: () => pulse(button),
        onError: () => toast("Couldn't update the alert", "error"),
      },
    );
  }

  function onDelete() {
    setLeaving(true);
    window.setTimeout(async () => {
      try {
        await remove.mutateAsync(alert.id);
        toast("Alert deleted");
      } catch {
        setLeaving(false);
        toast("Couldn't delete the alert", "error");
      }
    }, EXIT_MS);
  }

  const status = !active
    ? "Paused"
    : now == null
      ? "Checking the latest figure…"
      : met
        ? "True right now"
        : isPriceAlert(type)
          ? `${fmtNumber(away, 1)}% to go, now ${fmtCurrency(now, ccy)}`
          : type === "risk_above"
            ? `Score is ${Math.round(now)}`
            : `Moved ${fmtNumber(now, 2)}% today`;

  return (
    <div data-leaving={leaving || undefined} className="row-exit flex items-center gap-4 py-4">
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 transition-opacity duration-300",
          !active && "opacity-50",
        )}
      >
        <Link href={`/stocks/${ticker}`} aria-label={ticker}>
          <TickerLogo ticker={ticker} size="lg" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm sm:text-base">
            <span className="font-bold">{ticker}</span> {ALERT_PHRASES[type]}{" "}
            <span className="font-semibold tabular-nums">{fmtThreshold(type, threshold, ccy)}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div
              className={cn(
                "h-full rounded-full transition-[width,background-color] duration-700",
                met && active ? "bg-warning" : "bg-accent",
              )}
              style={{ width: `${closeness * 100}%` }}
            />
          </div>
          <p
            className={cn(
              "mt-1.5 text-xs tabular-nums",
              met && active ? "font-semibold text-warning" : "text-muted-foreground",
            )}
          >
            {status}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={(e) => onToggle(e.currentTarget)}
          disabled={update.isPending}
          aria-label={active ? `Pause alert for ${ticker}` : `Resume alert for ${ticker}`}
          className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <IconSwap
            active={!active}
            off={<Pause className="h-4 w-4" />}
            on={<Play className="h-4 w-4" />}
          />
        </button>
        <button
          onClick={onDelete}
          disabled={leaving}
          aria-label={`Delete alert for ${ticker}`}
          className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-bearish/10 hover:text-bearish"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
