"use client";

import { Reveal } from "@/components/shared/Reveal";
import { ALERT_PHRASES, fmtThreshold } from "@/lib/alerts";
import { useQuote } from "@/lib/hooks/useStocks";
import type { AlertEvent, AlertType } from "@/types/alert";

// Every time an alert fired, newest first, strung along a line.
export function AlertTimeline({ events }: { events: AlertEvent[] }) {
  return (
    <ol className="relative mt-4 max-h-[36rem] space-y-5 overflow-y-auto pr-2">
      {events.map((e, i) => (
        <Reveal
          as="li"
          key={e.id}
          delay={Math.min(i, 8) * 50}
          className="relative pl-6 text-sm before:absolute before:-bottom-5 before:left-[5px] before:top-3 before:w-px before:bg-border last:before:hidden"
        >
          <span
            aria-hidden
            className="absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full bg-accent"
          />
          <Fired event={e} />
        </Reveal>
      ))}
    </ol>
  );
}

function Fired({ event: { ticker, alert_type, payload, triggered_at } }: { event: AlertEvent }) {
  const currency = useQuote(ticker).data?.currency ?? "USD";
  const type = alert_type as AlertType;
  const { threshold, value, message } = payload;

  return (
    <>
      <p>
        {threshold != null && type in ALERT_PHRASES ? (
          <>
            <span className="font-semibold">{ticker}</span> {ALERT_PHRASES[type]}{" "}
            {fmtThreshold(type, threshold, currency)}
          </>
        ) : (
          message
        )}
      </p>
      <p className="text-xs tabular-nums text-muted-foreground">
        {value != null && type in ALERT_PHRASES && `It was ${fmtThreshold(type, value, currency)}`}
        {value != null && triggered_at && ", "}
        {triggered_at &&
          new Date(triggered_at).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
      </p>
    </>
  );
}
